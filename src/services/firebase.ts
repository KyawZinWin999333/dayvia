import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import { connectStorageEmulator, getStorage } from 'firebase/storage'
import { collections, emptyData, type Data, type Tables } from '@/domain/model'
import type { Repository } from './repository'
const env = import.meta.env
const emulator = env.MODE === 'emulator' || env.VITE_USE_EMULATORS === 'true'
const projectId = emulator ? 'demo-dayvia' : env.VITE_FIREBASE_PROJECT_ID
if (
  !emulator &&
  (!projectId ||
    !env.VITE_FIREBASE_API_KEY ||
    !env.VITE_FIREBASE_AUTH_DOMAIN ||
    !env.VITE_FIREBASE_APP_ID)
)
  throw new Error('Complete the Firebase web configuration in .env.local and restart Vite.')
const app = initializeApp({
  projectId,
  apiKey: emulator ? 'demo-key' : env.VITE_FIREBASE_API_KEY,
  authDomain: emulator ? 'demo-dayvia.firebaseapp.com' : env.VITE_FIREBASE_AUTH_DOMAIN,
  appId: emulator ? '1:123:web:demo' : env.VITE_FIREBASE_APP_ID,
  storageBucket: emulator ? 'demo-dayvia.appspot.com' : env.VITE_FIREBASE_STORAGE_BUCKET,
})
export const auth = getAuth(app),
  db = getFirestore(app)
export const bucket = emulator || env.VITE_FIREBASE_STORAGE_BUCKET ? getStorage(app) : null
if (emulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  if (bucket) connectStorageEmulator(bucket, '127.0.0.1', 9199)
}
export const ensureProfile = (uid: string) =>
  runTransaction(db, async (tx) => {
    const ref = doc(db, 'users', uid)
    const snap = await tx.get(ref)
    if (!snap.exists()) tx.set(ref, { uid, createdAt: serverTimestamp() })
  })
export function cloudRepository(uid: string): Repository {
  const record = (kind: string, key: string) => doc(db, 'users', uid, kind, key)
  return {
    watch(receive, fail) {
      const snapshot = emptyData()
      const loaded = new Set<string>()
      const off = collections.map((kind) =>
        onSnapshot(
          collection(db, 'users', uid, kind),
          (result) => {
            Object.assign(snapshot, { [kind]: result.docs.map((d) => ({ ...d.data(), id: d.id })) })
            loaded.add(kind)
            if (loaded.size === collections.length) receive({ ...snapshot } as Data)
          },
          fail,
        ),
      )
      return () => off.forEach((stop) => stop())
    },
    put: (kind, item) =>
      setDoc(record(kind, item.id), { ...item, updatedAtServer: serverTimestamp() }),
    remove: (kind, key) => deleteDoc(record(kind, key)),
    savePlan: (item, expected) =>
      runTransaction(db, async (tx) => {
        const ref = record('plans', item.id)
        const current = (await tx.get(ref)).data() as Tables['plans'] | undefined
        if ((current?.revision || '') !== expected)
          throw new Error('The saved plan changed. Generate a fresh draft.')
        tx.set(ref, { ...item, updatedAtServer: serverTimestamp() })
      }),
  }
}
