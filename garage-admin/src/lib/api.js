import { supabase } from './supabase'

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

let onSignedOut = () => {}
/** Called when the server no longer accepts this session, so the panel goes back to the sign-in screen. */
export const setSignedOutHandler = (fn) => { onSignedOut = fn }

export async function api(path, body) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  let res
  try {
    res = await fetch(`${import.meta.env.VITE_API_URL}/v1${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    })
  } catch {
    throw new ApiError(0, 'OFFLINE', 'Could not reach the server. Check your internet and try again.')
  }
  const json = await res.json().catch(() => null)
  if (res.ok && json) return json
  const err = new ApiError(res.status, json?.error?.code ?? 'UNKNOWN', json?.error?.message ?? 'The server did not answer properly. Try again in a minute.')
  if (path !== '/admin/me' && (err.status === 401 || err.code === 'NOT_ADMIN' || err.code === 'MFA_REQUIRED')) onSignedOut()
  throw err
}
