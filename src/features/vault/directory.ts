import { doc, deleteDoc, getDocFromServer, setDoc } from 'firebase/firestore'
import { db } from '@/services/firebase'
function address(email: string) {
  const value = email.trim().toLowerCase()
  if (value.includes('/') || !value) throw Error('Invalid email.')
  return doc(db, 'vaultRecipients', value)
}
export async function accepts(email: string) {
  return (await getDocFromServer(address(email))).exists()
}
export async function optIn(email: string, enabled: boolean) {
  if (enabled) await setDoc(address(email), { enabled: true })
  else await deleteDoc(address(email))
}
