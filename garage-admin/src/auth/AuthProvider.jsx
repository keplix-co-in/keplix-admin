import { useCallback, useEffect, useState } from 'react'
import { api, setSignedOutHandler } from '../lib/api'
import { supabase } from '../lib/supabase'
import { AuthContext } from './context'

const IDLE_MS = 30 * 60 * 1000

/**
 * Where this person is in the sign-in: loading, signin (email + password), setup (first time: add the authenticator app),
 * code (enter the 6 digits), denied (not on the KEPLIX staff list), error (server not reachable), in.
 * The server decides every step. It says "not on the list" before it asks for a code, so a garage owner who lands here
 * by mistake is never told to put an authenticator on their garage account.
 */
async function whereAmI() {
  const { data } = await supabase.auth.getSession()
  if (!data.session) return { phase: 'signin' }
  try {
    return { phase: 'in', me: await api('/admin/me') }
  } catch (e) {
    if (e.code === 'NOT_ADMIN') return { phase: 'denied', userId: data.session.user.id, email: data.session.user.email }
    if (e.code === 'MFA_REQUIRED') {
      const f = await supabase.auth.mfa.listFactors()
      if (f.error) return { phase: 'error', message: 'Could not check your authenticator. Try again.' }
      const ready = f.data.totp[0]
      return ready ? { phase: 'code', factorId: ready.id } : { phase: 'setup' }
    }
    if (e.status === 401) {
      await supabase.auth.signOut({ scope: 'local' })
      return { phase: 'signin', notice: 'You were signed out. Sign in again.' }
    }
    return { phase: 'error', message: e.message }
  }
}

export function AuthProvider({ children }) {
  const [state, setState] = useState({ phase: 'loading' })

  const check = useCallback(async () => setState(await whereAmI()), [])
  const signOut = useCallback(async (notice) => {
    await supabase.auth.signOut({ scope: 'local' })
    setState({ phase: 'signin', notice: typeof notice === 'string' ? notice : undefined })
  }, [])

  useEffect(() => {
    let on = true
    whereAmI().then((s) => on && setState(s))
    setSignedOutHandler(check)
    return () => { on = false; setSignedOutHandler(() => {}) }
  }, [check])

  // a forgotten open panel signs itself out
  const signedIn = state.phase === 'in'
  useEffect(() => {
    if (!signedIn) return
    let t
    const reset = () => { clearTimeout(t); t = setTimeout(() => signOut('You were signed out after 30 minutes without activity.'), IDLE_MS) }
    reset()
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart']
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    return () => { clearTimeout(t); events.forEach((e) => window.removeEventListener(e, reset)) }
  }, [signedIn, signOut])

  return <AuthContext value={{ ...state, check, signOut }}>{children}</AuthContext>
}
