import { createItem, type Stored, type Item } from './model'

// Sample data lives only as long as its workspace, including across route changes.
const samples = new WeakMap<Map<string, Blob>, Map<string, Stored>>()
function examples() {
  const rows = new Map<string, Stored>()
  const add = (name: string, folder: string, body: string, extra: Partial<Item> = {}) => {
    const row = createItem(new File([body], name, { type: 'text/plain' }), folder, true)
    Object.assign(row.item, { modified: Date.now() - rows.size * 3600000 }, extra)
    rows.set(row.item.id, row)
    return row
  }
  const notes = add(
    'Neural networks • revision.txt',
    'Machine learning',
    'Exam checklist\n\n1. Explain a forward pass.\n2. Compare precision and recall.\n3. Sketch the validation curve.',
    { locked: true },
  )
  add(
    'Research proposal.txt',
    'Final year project',
    'Study question\nHow does feedback timing affect vocabulary retention?\n\nNext step\nReview the pilot results with the team.',
    { grants: [{ id: 'a', email: 'amira@example.test', role: 'writer' }] },
  )
  add(
    'Lab 04 — SQL joins.txt',
    'Databases',
    'Compare INNER JOIN and LEFT JOIN with an example from the library dataset.',
  )
  add(
    'Presentation outline.txt',
    'Final year project',
    '1. Problem\n2. Prototype\n3. Evaluation\n4. Demo',
  )
  add('Group report.txt', 'Databases', 'Add your observations from the last lab.', {
    role: 'writer',
    owner: 'kaung@example.test',
  })
  add('Marking rubric.txt', 'Machine learning', 'Methods 30% · Results 40% · Discussion 30%', {
    role: 'reader',
    owner: 'tutor@example.test',
  })
  add('Early draft.txt', 'Databases', 'Draft saved for recovery.', { trash: true })
  rows.set('pin:' + notes.item.id, { item: { ...notes.item, snapshot: true }, blob: notes.blob })
  return rows
}
export function localVault(uid?: string, sample?: Map<string, Blob>) {
  if (sample && !samples.has(sample)) samples.set(sample, examples())
  const memory = sample ? samples.get(sample) : undefined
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
      const rows: Stored[] = memory ? [...memory.values()] : await dbOp(false, (s) => s.getAll())
      return rows.map((row) => row.item)
    },
    async read(i: Item): Promise<Stored> {
      const row: Stored | undefined = memory
        ? memory.get(key(i))
        : await dbOp(false, (s) => s.get(key(i)))
      if (!row) throw Error('File no longer available. Refresh the library.')
      return row
    },
    async put(row: Stored) {
      if (memory) memory.set(key(row.item), row)
      else await dbOp(true, (s) => s.put(row, key(row.item)))
    },
    async remove(i: Item) {
      // Check and erase in one transaction. Another tab may have restored this row.
      const removable = (row?: Stored) =>
        row &&
        (i.snapshot ? row.item.snapshot : row.item.trash && !row.item.locked) &&
        row.item.modified === i.modified
      const conflict = () => Error('The file changed. Refresh the library before deleting it.')
      if (memory) {
        if (!removable(memory.get(key(i)))) throw conflict()
        memory.delete(key(i))
      } else {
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
      }
    },
  }
}
