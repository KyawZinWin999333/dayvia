import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  FieldPath,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Query,
} from 'firebase/firestore'
import { db } from './firebase'
import { id, type Attachment, type Status } from '@/domain/model'

export type Role = 'editor' | 'viewer'
export type TeamDetails = { title: string; description: string; due: number | null }
export type Team = TeamDetails & {
  id: string
  owner: string
  roles: Record<string, Role>
  emails: Record<string, string>
}
export type Invite = {
  id: string
  owner: string
  team: string
  title: string
  email: string
  role: Role
  sent: Timestamp | null
}
export type Work = { id: string; title: string; status: Status; due: number | null }
type Account = { uid: string; email: string; verified: boolean }
type Failure = (e: Error) => void

function watch<T>(rows: Query, receive: (items: T[]) => void, fail: Failure) {
  return onSnapshot(rows, (s) => receive(s.docs.map((d) => ({ ...d.data(), id: d.id }) as T)), fail)
}
export function followProjects(user: Account, receive: (items: Team[]) => void, fail: Failure) {
  return watch(
    query(
      collection(db, 'teams'),
      where(new FieldPath('roles', user.uid), 'in', ['editor', 'viewer']),
    ),
    receive,
    fail,
  )
}
export function followInvites(user: Account, receive: (items: Invite[]) => void, fail: Failure) {
  return watch(
    query(collection(db, 'teamInvites'), where('email', '==', user.email.toLowerCase())),
    receive,
    fail,
  )
}
export function followWork(
  team: Pick<Team, 'id' | 'owner'>,
  uid: string,
  tasks: (items: Work[]) => void,
  files: (items: Attachment[]) => void,
  sent: (items: Invite[]) => void,
  fail: Failure,
) {
  const stops = [
    watch(collection(db, 'teams', team.id, 'tasks'), tasks, fail),
    watch(collection(db, 'teams', team.id, 'files'), files, fail),
  ]
  if (team.owner === uid)
    stops.push(
      watch<Invite>(
        query(collection(db, 'teamInvites'), where('owner', '==', uid)),
        (rows) => sent(rows.filter((i) => i.team === team.id)),
        fail,
      ),
    )
  return () => stops.forEach((stop) => stop())
}
export async function saveTeam(user: Account, details: TeamDetails, team?: Team) {
  if (team) return updateDoc(doc(db, 'teams', team.id), details)
  await setDoc(doc(db, 'teams', id()), {
    ...details,
    owner: user.uid,
    roles: { [user.uid]: 'editor' },
    emails: { [user.uid]: user.email.toLowerCase() },
  })
}
export function invite(team: Team, address: string, role: Role) {
  const email = address.trim().toLowerCase()
  if (!/^[^/ @]+@[^/ @]+$/.test(email)) throw Error('Enter the email used to sign in to Dayvia.')
  if (Object.values(team.emails).includes(email)) throw Error('This person is already a member.')
  return setDoc(doc(db, 'teamInvites', team.id + '_' + email), {
    team: team.id,
    owner: team.owner,
    title: team.title,
    email,
    role,
    sent: serverTimestamp(),
  })
}
export function dismiss(invite: Invite) {
  return deleteDoc(doc(db, 'teamInvites', invite.id))
}
export async function accept(invite: Invite, uid: string) {
  const batch = writeBatch(db)
  batch.update(
    doc(db, 'teams', invite.team),
    new FieldPath('roles', uid),
    invite.role,
    new FieldPath('emails', uid),
    invite.email,
  )
  batch.delete(doc(db, 'teamInvites', invite.id))
  await batch.commit()
}
export function changeMember(team: Team, uid: string, role: Role | null) {
  const ref = doc(db, 'teams', team.id)
  if (role) return updateDoc(ref, new FieldPath('roles', uid), role)
  return updateDoc(
    ref,
    new FieldPath('roles', uid),
    deleteField(),
    new FieldPath('emails', uid),
    deleteField(),
  )
}
export function addWork(team: Team, title: string, due: number | null) {
  return setDoc(doc(db, 'teams', team.id, 'tasks', id()), { title, status: 'todo', due })
}
export function changeStatus(team: Team, task: Work, status: Status) {
  return updateDoc(doc(db, 'teams', team.id, 'tasks', task.id), { status })
}
export function removeWork(team: Team, task: Work) {
  return deleteDoc(doc(db, 'teams', team.id, 'tasks', task.id))
}
export function attach(teamId: string, file: Attachment) {
  return setDoc(doc(db, 'teams', teamId, 'files', file.id), file)
}
export function detach(teamId: string, key: string) {
  return deleteDoc(doc(db, 'teams', teamId, 'files', key))
}
