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
const projectId = 'demo-dayvia'
let env
before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: 8080 },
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
test('team invites, verified identity, task roles, revocation and shared file access', async () => {
  const {
    writeBatch,
    updateDoc,
    query,
    collection,
    where,
    FieldPath,
    getDocs,
    deleteField,
    Timestamp,
  } = await import('firebase/firestore')
  const account = (uid, verified = true) =>
    env.authenticatedContext(uid, { email: uid + '@example.test', email_verified: verified })
  const alice = account('alice'),
    bob = account('bob'),
    eve = account('eve')
  const a = alice.firestore(),
    b = bob.firestore(),
    e = eve.firestore()
  const project = 'teams/research'
  const team = {
    title: 'Research',
    description: '',
    due: null,
    owner: 'alice',
    roles: { alice: 'editor' },
    emails: { alice: 'alice@example.test' },
  }
  await assertSucceeds(setDoc(doc(a, project), team))
  await assertFails(getDoc(doc(b, project)))
  const teams = (db) =>
    getDocs(
      query(
        collection(db, 'teams'),
        where(new FieldPath('roles', 'bob'), 'in', ['viewer', 'editor']),
      ),
    )
  const key = 'teamInvites/research_bob@example.test'
  const invite = {
    team: 'research',
    owner: 'alice',
    role: 'viewer',
    email: 'bob@example.test',
    sent: serverTimestamp(),
    title: team.title,
  }
  await assertFails(setDoc(doc(e, key), invite))
  await assertFails(setDoc(doc(a, key), { ...invite, role: 'owner' }))
  await assertSucceeds(setDoc(doc(a, key), invite))
  await assertFails(getDoc(doc(e, key)))
  const join = (db, role = 'viewer') => {
    const batch = writeBatch(db)
    batch.update(doc(db, project), { 'roles.bob': role, 'emails.bob': invite.email })
    batch.delete(doc(db, key))
    return batch.commit()
  }
  await assertFails(join(account('bob', false).firestore()))
  await assertFails(join(e))
  await assertFails(join(b, 'editor'))
  await assertFails(
    updateDoc(doc(b, project), { 'roles.bob': 'viewer', 'emails.bob': invite.email }),
  )
  await assertSucceeds(join(b))
  assert.equal((await assertSucceeds(teams(b))).size, 1)
  await assertFails(setDoc(doc(a, key), invite))
  await assertFails(updateDoc(doc(b, project), { owner: 'bob' }))
  const taskPath = project + '/tasks/report'
  const work = { title: 'Report', status: 'todo', due: null }
  await assertFails(setDoc(doc(b, taskPath), work))
  await assertSucceeds(setDoc(doc(a, taskPath), work))
  await assertSucceeds(getDoc(doc(b, taskPath)))
  await assertFails(getDoc(doc(e, taskPath)))
  const path = project + '/files/notes'
  const entry = {
    id: 'notes',
    kind: 'project',
    target: project.split('/').pop(),
    size: 5,
    created: Date.now(),
    type: 'text/plain',
    name: 'Notes',
    driveId: 'example',
  }
  await assertSucceeds(setDoc(doc(a, path), entry))
  await assertSucceeds(getDoc(doc(b, path)))
  await assertFails(getDoc(doc(e, path)))
  await assertFails(deleteDoc(doc(b, path)))
  await assertSucceeds(updateDoc(doc(a, project), { 'roles.bob': 'editor' }))
  await assertSucceeds(updateDoc(doc(b, taskPath), { status: 'completed' }))
  await assertSucceeds(updateDoc(doc(b, project), { description: 'Ready' }))
  await assertFails(updateDoc(doc(b, project), { owner: 'bob' }))
  await assertFails(
    updateDoc(doc(b, project), { 'roles.eve': 'editor', 'emails.eve': 'eve@example.test' }),
  )
  await assertSucceeds(
    updateDoc(doc(a, project), { 'roles.bob': deleteField(), 'emails.bob': deleteField() }),
  )
  await assertFails(getDoc(doc(b, taskPath)))
  await assertFails(getDoc(doc(b, path)))
  await assertFails(join(b))
  await env.withSecurityRulesDisabled(async (ctx) =>
    setDoc(doc(ctx.firestore(), key), {
      ...invite,
      sent: Timestamp.fromMillis(Date.now() - 8 * 86400000),
    }),
  )
  await assertFails(join(b))
  await assertSucceeds(deleteDoc(doc(a, path)))
})

test('Firebase accepts a simulated Google identity in the local emulator', async () => {
  const { GoogleAuthProvider, signInWithCredential } = await import('firebase/auth')
  const app = initializeApp(
    { projectId, apiKey: 'demo-key', appId: '1:123:web:test' },
    'provider-integration',
  )
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  try {
    const credential = GoogleAuthProvider.credential(
      JSON.stringify({
        sub: 'dayvia-demo-student',
        email: 'demo-student@example.test',
        email_verified: true,
      }),
    )
    const result = await signInWithCredential(auth, credential)
    assert.equal(result.user.providerData[0].providerId, 'google.com')
    assert.equal(result.user.email, 'demo-student@example.test')
    await signOut(auth)
  } finally {
    await deleteApp(app)
  }
})

test('only verified users may opt in their own address and no one can list recipients', async () => {
  const { getDocs, collection } = await import('firebase/firestore')
  const a = env
    .authenticatedContext('alice', { email: 'ALICE@example.test', email_verified: true })
    .firestore()
  const b = env
    .authenticatedContext('bob', { email: 'bob@example.test', email_verified: true })
    .firestore()
  const c = env
    .authenticatedContext('chris', { email: 'chris@example.test', email_verified: false })
    .firestore()
  const key = 'vaultRecipients/alice@example.test'
  await assertSucceeds(setDoc(doc(a, key), { enabled: true }))
  await assertFails(setDoc(doc(b, key), { enabled: true }))
  await assertFails(setDoc(doc(a, key), { enabled: true, uid: 'alice' }))
  await assertSucceeds(getDoc(doc(b, key)))
  await assertFails(getDoc(doc(c, key)))
  await assertFails(getDocs(collection(b, 'vaultRecipients')))
  await assertFails(deleteDoc(doc(b, key)))
  await assertSucceeds(deleteDoc(doc(a, key)))
})

test('private file records require a Drive reference and reject embedded file contents', async () => {
  const db = env.authenticatedContext('alex').firestore()
  const key = 'users/alex/files/test'
  const entry = {
    id: 'test',
    kind: 'task',
    target: 't',
    size: 3,
    created: Date.now(),
    type: 'text/plain',
    name: 'Test.txt',
    updatedAtServer: serverTimestamp(),
  }
  await assertFails(setDoc(doc(db, key), entry))
  await assertFails(setDoc(doc(db, key), { ...entry, driveId: 'abc', contents: 'abc' }))
  await assertSucceeds(setDoc(doc(db, key), { ...entry, driveId: 'abc' }))
  await assertFails(getDoc(doc(env.authenticatedContext('other').firestore(), key)))
})
