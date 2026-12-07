import { useEffect, useState } from 'react'
import { supabase } from './supabase'
// Current customer session (email-link sign-in). undefined = still loading, null = signed out.
export function useSession() {
  const [s, setS] = useState(supabase ? undefined : null)
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setS(data.session || null))
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setS(session || null))
    return () => data.subscription.unsubscribe()
  }, [])
  return s
}
