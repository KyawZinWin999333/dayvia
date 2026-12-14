import { TextEncoder } from 'node:util'
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing'
import { initializeApp, deleteApp } from 'firebase/app'
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
} from 'firebase/auth'
import {
  getFirestore,
  connectFirestoreEmulator,
  setDoc,
  getDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  terminate,
} from 'firebase/firestore'
import { ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage'
const projectId = 'demo-dayvia'
let env
before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: 8080 },
    storage: { host: '127.0.0.1', port: 9199 },
  })
})
after(async () => {
  await env?.cleanup()
})
const task = {
  id: 'task1',
  title: 'ML assignment',
  description: '',
  category: 'Assignment',
  importance: 80,
  manual: '',
  due: Date.now() + 86400000,
  minutes: 90,
  actual: null,
  status: 'todo',
  completed: null,
  created: Date.now(),
  project: '',
  subtasks: [],
}
const wrap = (d) => ({ ...d, updatedAtServer: serverTimestamp() })
test('register, profile, verified-email request, reset request, logout and login with stored task', async () => {
  const app = initializeApp(
    { projectId, apiKey: 'demo-key', appId: '1:123:web:test' },
    'auth-integration',
  )
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  try {
    const email = 'student-' + Date.now() + '@example.test',
      password = 'example-pass-365'
    const { user } = await createUserWithEmailAndPassword(auth, email, password)
    const profile = doc(db, 'users', user.uid)
    await setDoc(profile, { uid: user.uid, createdAt: serverTimestamp() })
    const pointer = doc(profile, 'tasks', task.id)
    await setDoc(pointer, wrap(task))
    await sendEmailVerification(user)
    await sendPasswordResetEmail(auth, email)
    await signOut(auth)
    await assertFails(getDoc(pointer))
    const login = await signInWithEmailAndPassword(auth, email, password)
    assert.equal(login.user.uid, user.uid)
    assert.equal((await getDoc(pointer)).data().title, task.title)
    await setDoc(pointer, wrap({ ...task, status: 'completed', completed: Date.now() }))
    assert.equal((await getDoc(pointer)).data().status, 'completed')
    await setDoc(pointer, wrap(task))
    await deleteDoc(pointer)
    assert.equal((await getDoc(pointer)).exists(), false)
  } finally {
    await terminate(db)
    await deleteApp(app)
  }
})
test('private tasks, profiles, projects, role exclusion and validation', async () => {
  const a = env.authenticatedContext('alice').firestore(),
    b = env.authenticatedContext('bob').firestore(),
    guest = env.unauthenticatedContext().firestore()
  const path = 'users/alice/tasks/task1',
    profile = 'users/alice',
    project = 'users/alice/projects/p'
  await assertSucceeds(setDoc(doc(a, path), wrap(task)))
  await assertSucceeds(getDoc(doc(a, path)))
  for (const outsider of [b, guest]) {
    await assertFails(getDoc(doc(outsider, path)))
    await assertFails(setDoc(doc(outsider, path), wrap(task)))
  }
  await assertFails(setDoc(doc(a, path), wrap({ ...task, minutes: -1 })))
  await assertSucceeds(setDoc(doc(a, profile), { uid: 'alice', createdAt: serverTimestamp() }))
  await assertFails(getDoc(doc(b, profile)))
  await assertFails(setDoc(doc(b, profile), { uid: 'bob', createdAt: serverTimestamp() }))
  await assertSucceeds(
    setDoc(
      doc(a, project),
      wrap({ id: 'p', title: 'Private', due: null, start: '2026-12-14', archived: false }),
    ),
  )
  await assertFails(getDoc(doc(b, project)))
  await assertFails(setDoc(doc(b, 'projects/p/members/bob'), { role: 'owner' }))
  await assertFails(setDoc(doc(b, 'projects/p/tasks/t'), wrap(task)))
  await assertSucceeds(
    setDoc(
      doc(a, 'users/alice/preferences/main'),
      wrap({
        id: 'main',
        name: 'Kyaw',
        start: '09:00',
        end: '17:00',
        days: [1, 2, 3, 4, 5],
        cap: 360,
        session: 50,
        pause: 10,
        alerts: true,
      }),
    ),
  )
})
test('owner file upload, read, download and delete; reject other users, guests, type and size', async () => {
  const location = 'gs://demo-dayvia.appspot.com'
  const store = env.authenticatedContext('alice').storage(location),
    path = 'users/alice/files/f'
  const file = ref(store, path),
    bytes = new TextEncoder().encode('Dayvia test attachment')
  await assertSucceeds(uploadBytes(file, bytes, { contentType: 'text/plain' }))
  assert.deepEqual(new Uint8Array(await getBytes(file)), bytes)
  for (const ctx of [env.authenticatedContext('bob'), env.unauthenticatedContext()]) {
    const other = ref(ctx.storage(location), path)
    await assertFails(getBytes(other))
    await assertFails(deleteObject(other))
  }
  await assertFails(
    uploadBytes(ref(store, 'users/alice/files/bad'), bytes, { contentType: 'text/html' }),
  )
  await assertFails(
    uploadBytes(ref(store, 'users/alice/files/big'), new Uint8Array(5242881), {
      contentType: 'text/plain',
    }),
  )
  await assertSucceeds(deleteObject(file))
})
