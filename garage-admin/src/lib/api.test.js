import { afterEach, beforeEach, expect, test, vi } from 'vitest'

vi.mock('./supabase', () => ({ supabase: { auth: { getSession: vi.fn() } } }))
import { api, setSignedOutHandler } from './api'
import { supabase } from './supabase'

const reply = (status, body) => fetch.mockResolvedValue({ ok: status < 400, status, json: async () => { if (body === undefined) throw new Error('not json'); return body } })
const out = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  supabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } })
  setSignedOutHandler(out)
})
afterEach(() => vi.unstubAllGlobals())

test('sends the session with every call and posts JSON', async () => {
  reply(200, { ok: true })
  await api('/admin/x', { a: 1 })
  const [url, opt] = fetch.mock.calls[0]
  expect(url).toBe('http://test.local/v1/admin/x')
  expect(opt).toMatchObject({ method: 'POST', body: '{"a":1}', headers: { Authorization: 'Bearer tok' } })
})

test.each([[401, 'UNAUTHENTICATED'], [403, 'NOT_ADMIN'], [403, 'MFA_REQUIRED']])('%s %s goes back to sign-in', async (status, code) => {
  reply(status, { error: { code, message: 'no' } })
  await expect(api('/admin/garages')).rejects.toMatchObject({ code })
  expect(out).toHaveBeenCalledOnce()
})

test('a missing permission or the sign-in check itself does not sign out', async () => {
  reply(403, { error: { code: 'FORBIDDEN', message: 'no' } })
  await expect(api('/admin/team')).rejects.toMatchObject({ code: 'FORBIDDEN' })
  reply(401, { error: { code: 'UNAUTHENTICATED', message: 'no' } })
  await expect(api('/admin/me')).rejects.toMatchObject({ status: 401 })
  expect(out).not.toHaveBeenCalled()
})

test('no internet and a broken answer both give a sentence a person can act on', async () => {
  fetch.mockRejectedValue(new TypeError('Failed to fetch'))
  await expect(api('/admin/x')).rejects.toMatchObject({ code: 'OFFLINE', message: expect.stringContaining('internet') })
  reply(502, undefined)
  await expect(api('/admin/x')).rejects.toMatchObject({ code: 'UNKNOWN', message: expect.stringContaining('Try again') })
})
