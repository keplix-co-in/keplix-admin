import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({
  supabase: { auth: { getSession: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn(async () => ({})), mfa: { listFactors: vi.fn(), enroll: vi.fn(), unenroll: vi.fn(), challengeAndVerify: vi.fn() } } },
}))
vi.mock('../lib/api', () => ({ api: vi.fn(), setSignedOutHandler: vi.fn() }))
import { api } from '../lib/api'
import { supabase } from '../lib/supabase'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './context'
import SignIn from './SignIn'

const { auth } = supabase
const Gate = () => { const a = useAuth(); return a.phase === 'in' ? <p>Hello {a.me.name}</p> : <SignIn /> }
const show = () => render(<AuthProvider><Gate /></AuthProvider>)
const session = (s = { access_token: 't', user: { id: 'user-1', email: 'a@b.test' } }) => auth.getSession.mockResolvedValue({ data: { session: s } })
const refuse = (status, code) => api.mockRejectedValue(Object.assign(new Error('Server said no'), { status, code }))

beforeEach(() => { session(); api.mockReset(); auth.mfa.listFactors.mockResolvedValue({ data: { totp: [], all: [] } }) })
afterEach(() => vi.useRealTimers())

test('nobody signed in: asks for email and password, and a wrong one says so', async () => {
  session(null)
  auth.signInWithPassword.mockResolvedValue({ error: { status: 400 } })
  show()
  await userEvent.type(await screen.findByLabelText('Work email'), 'a@b.test')
  await userEvent.type(screen.getByLabelText('Password'), 'nope')
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password')
  expect(api).not.toHaveBeenCalled()
})

test('a garage owner is turned away and never asked to add an authenticator', async () => {
  refuse(403, 'NOT_ADMIN')
  show()
  expect(await screen.findByRole('heading', { name: 'This account has no access' })).toBeVisible()
  expect(screen.getByText('user-1')).toBeVisible()
  expect(auth.mfa.listFactors).not.toHaveBeenCalled()
})

test('staff with an authenticator must give the code before getting in', async () => {
  refuse(403, 'MFA_REQUIRED')
  auth.mfa.listFactors.mockResolvedValue({ data: { totp: [{ id: 'f1' }], all: [] } })
  auth.mfa.challengeAndVerify.mockResolvedValueOnce({ error: { status: 422 } }).mockResolvedValueOnce({ data: {} })
  show()
  const box = await screen.findByLabelText(/6-digit code/)
  const go = screen.getByRole('button', { name: 'Sign in' })
  await userEvent.type(box, '12a3')
  expect(box).toHaveValue('123')
  expect(go).toBeDisabled()
  await userEvent.type(box, '456')
  await userEvent.click(go)
  expect(await screen.findByRole('alert')).toHaveTextContent('not right')
  api.mockResolvedValue({ name: 'Asha', role: 'founder', permissions: [] })
  await userEvent.type(box, '654321')
  await userEvent.click(go)
  expect(await screen.findByText('Hello Asha')).toBeVisible()
  expect(auth.mfa.challengeAndVerify).toHaveBeenLastCalledWith({ factorId: 'f1', code: '654321' })
})

test('first sign-in sets up the authenticator and clears a half-finished one', async () => {
  refuse(403, 'MFA_REQUIRED')
  auth.mfa.listFactors.mockResolvedValue({ data: { totp: [], all: [{ id: 'old', status: 'unverified' }, { id: 'ok', status: 'verified' }] } })
  auth.mfa.enroll.mockResolvedValue({ data: { id: 'new', totp: { qr_code: 'data:image/svg+xml,x', secret: 'KEY' } } })
  show()
  await userEvent.click(await screen.findByRole('button', { name: 'Show the QR code' }))
  expect(await screen.findByAltText(/QR code/)).toBeInTheDocument()
  expect(auth.mfa.unenroll.mock.calls).toEqual([[{ factorId: 'old' }]])
})

test('an expired session signs out; a server that is down offers another try', async () => {
  refuse(401, 'UNAUTHENTICATED')
  const { unmount } = show()
  expect(await screen.findByText(/signed out\. Sign in again/)).toBeVisible()
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  unmount()
  refuse(0, 'OFFLINE')
  show()
  await screen.findByRole('heading', { name: 'Could not sign you in' })
  api.mockResolvedValue({ name: 'Asha', role: 'support', permissions: [] })
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('Hello Asha')).toBeVisible()
})

test('signs out after 30 minutes without activity, and activity restarts the clock', async () => {
  vi.useFakeTimers()
  api.mockResolvedValue({ name: 'Asha', role: 'founder', permissions: [] })
  show()
  await act(() => vi.advanceTimersByTimeAsync(0))
  expect(screen.getByText('Hello Asha')).toBeVisible()
  await act(() => vi.advanceTimersByTimeAsync(29 * 60000))
  fireEvent.keyDown(window)
  await act(() => vi.advanceTimersByTimeAsync(29 * 60000))
  expect(screen.getByText('Hello Asha')).toBeVisible()
  await act(() => vi.advanceTimersByTimeAsync(2 * 60000))
  expect(screen.getByText(/30 minutes without activity/)).toBeVisible()
})
