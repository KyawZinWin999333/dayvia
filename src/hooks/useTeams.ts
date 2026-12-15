import { useEffect, useState } from 'react'
import type { Team, Invite } from '@/services/teams'

export function useTeams(user: { uid: string; email: string; verified: boolean } | null) {
  const [teams, setTeams] = useState<Team[]>([])
  const [invites, setInvites] = useState<Invite[]>([])
  const [teamError, error] = useState('')
  useEffect(() => {
    if (!user) return
    let active = true
    const stops: (() => void)[] = []
    const fail = () => {
      if (active)
        error(
          'Could not load shared projects. Check your connection and the current Firestore rules.',
        )
    }
    import('@/services/teams')
      .then((api) => {
        if (!active) return
        stops.push(api.followProjects(user, setTeams, fail))
        if (user.verified) stops.push(api.followInvites(user, setInvites, fail))
      })
      .catch(fail)
    return () => {
      active = false
      stops.forEach((stop) => stop())
    }
  }, [user])
  return { teams, invites, teamError }
}
