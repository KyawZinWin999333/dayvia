import { type Stored, type Item } from './model'

export function localVault(uid?: string) {
  const name = 'dayvia-vault-v1-' + (uid ? 'account-' + uid : 'device')
  async function dbOp<T>(write: boolean, op: (s: IDBObjectStore) => IDBRequest<T>) {
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      const r = indexedDB.open(name, 1)
      r.onupgradeneeded = () => r.result.createObjectStore('files')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => fail(r.error)
    })
    try {
      return await new Promise<T>((ok, fail) => {
        const tx = db.transaction('files', write ? 'readwrite' : 'readonly')
        const request = op(tx.objectStore('files'))
        tx.oncomplete = () => ok(request.result)
        tx.onabort = () => fail(tx.error || Error('Could not save. Check browser storage space.'))
      })
    } finally {
      db.close()
    }
  }
  const key = (i: Item) => (i.snapshot ? 'pin:' : '') + i.id
  return {
    async list(): Promise<Item[]> {
      const rows: Stored[] = await dbOp(false, (s) => s.getAll())
      return rows.map((row) => row.item)
    },
    async read(i: Item): Promise<Stored> {
      const row: Stored | undefined = await dbOp(false, (s) => s.get(key(i)))
      if (!row) throw Error('File no longer available. Refresh the library.')
      return row
    },
    async put(row: Stored) {
      await dbOp(true, (s) => s.put(row, key(row.item)))
    },
    async remove(i: Item) {
      // Check and erase in one transaction. Another tab may have restored this row.
      const removable = (row?: Stored) =>
        row &&
        (i.snapshot ? row.item.snapshot : row.item.trash && !row.item.locked) &&
        row.item.modified === i.modified
      const conflict = () => Error('The file changed. Refresh the library before deleting it.')
      let changed = false
      await dbOp(true, (s) => {
        const read = s.get(key(i))
        read.onsuccess = () => {
          if (removable(read.result)) s.delete(key(i))
          else changed = true
        }
        return read
      })
      if (changed) throw conflict()
    },
  }
}
