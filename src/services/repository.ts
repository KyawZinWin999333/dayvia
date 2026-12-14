import { collections, emptyData, type Collection, type Data, type Tables } from '@/domain/model'
export interface Repository {
  watch: (receive: (data: Data) => void, fail: (error: Error) => void) => () => void
  put: <K extends Collection>(kind: K, item: Tables[K]) => Promise<void>
  remove: (kind: Collection, key: string) => Promise<void>
  savePlan: (item: Tables['plans'], expected: string) => Promise<void>
}
export const prefix = 'dayvia.m2.'
function readLocal(): Data {
  const data = emptyData()
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key?.startsWith(prefix)) continue
    const kind = key.slice(prefix.length).split('.')[0] as Collection
    if (!collections.includes(kind)) continue
    const raw = localStorage.getItem(key)
    if (raw) {
      const record = JSON.parse(raw)
      if (record?.id) (data[kind] as { id: string }[]).push(record)
    }
  }
  return data
}
const notify = () => window.dispatchEvent(new Event('dayvia-data'))
export const localRepository: Repository = {
  watch(receive, fail) {
    const read = () => {
      try {
        receive(readLocal())
      } catch {
        fail(
          new Error(
            'Browser storage is unavailable or unreadable. Check site storage permissions.',
          ),
        )
      }
    }
    read()
    window.addEventListener('storage', read)
    window.addEventListener('dayvia-data', read)
    return () => {
      window.removeEventListener('storage', read)
      window.removeEventListener('dayvia-data', read)
    }
  },
  async put(kind, item) {
    localStorage.setItem(prefix + kind + '.' + item.id, JSON.stringify(item))
    notify()
  },
  async remove(kind, key) {
    localStorage.removeItem(prefix + kind + '.' + key)
    notify()
  },
  async savePlan(item, expected) {
    const save = async () => {
      const current = JSON.parse(localStorage.getItem(prefix + 'plans.' + item.id) || 'null')
      if ((current?.revision || '') !== expected)
        throw new Error('The saved plan changed. Generate a fresh draft.')
      await localRepository.put('plans', item)
    }
    if (navigator.locks) await navigator.locks.request(prefix + 'plan.' + item.id, save)
    else await save()
  },
}
