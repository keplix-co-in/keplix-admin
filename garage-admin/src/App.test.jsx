import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

vi.mock('./lib/supabase', () => ({ supabase: { auth: {} } }))
vi.mock('./lib/api', () => ({ api: vi.fn(), setSignedOutHandler: vi.fn() }))
import App from './App'
import { AuthContext } from './auth/context'
import { api } from './lib/api'

const PERMS = { founder: ['garages.read', 'trial.extend', 'plan.change', 'audit.read', 'team.read'], finance: ['garages.read', 'audit.read'], support: ['garages.read', 'trial.extend'] }
const garage = { id: 'g1', name: 'Test Motors', city: 'Pune', plan: 'free', trialEndsAt: '2026-12-30T00:00:00.000Z', trialDaysLeft: 8, createdAt: '2026-12-01T00:00:00.000Z', status: 'trial', owner: { name: 'Owner One', phone: '6000000000' }, logins: 2, loginsIncluded: 5, lastActiveAt: null }
const detail = { ...garage, phone: '', gstin: null, gstType: 'unregistered', modules: ['work', 'finance'], usage: { jobsThisMonth: 3, billsThisMonth: 1, jobsIncluded: 40 }, staff: [], history: [] }
let answers

const open = (path, role = 'founder') => render(
  <AuthContext value={{ phase: 'in', me: { name: 'Asha', role, permissions: PERMS[role] }, signOut: vi.fn(), check: vi.fn() }}>
    <MemoryRouter initialEntries={[path]}><App /></MemoryRouter>
  </AuthContext>,
)
const posts = () => api.mock.calls.filter(([, body]) => body)

beforeEach(() => {
  answers = { '/admin/garages/g1': detail, '/admin/garages': { total: 1, page: 1, pages: 1, garages: [garage] }, '/admin/audit': { more: false, logs: [] }, '/admin/team': { team: [] } }
  api.mockReset()
  api.mockImplementation(async (path, body) => (body ? { ok: true } : answers[path.split('?')[0]] ?? { plans: [], signups: [], trialsEnding: [] }))
})

test.each([
  ['founder', { audit: true, team: true, trial: true, plan: true }],
  ['finance', { audit: true, team: false, trial: false, plan: false }],
  ['support', { audit: false, team: false, trial: true, plan: false }],
])('%s sees only what the role allows', async (role, can) => {
  open('/garages/g1', role)
  await screen.findByRole('heading', { name: 'Test Motors' })
  const seen = (q) => q !== null
  expect(seen(screen.queryByRole('link', { name: 'Audit log' }))).toBe(can.audit)
  expect(seen(screen.queryByRole('link', { name: 'KEPLIX team' }))).toBe(can.team)
  expect(seen(screen.queryByRole('button', { name: 'Extend the trial' }))).toBe(can.trial)
  expect(seen(screen.queryByRole('button', { name: 'Change the plan' }))).toBe(can.plan)
})

test.each([['/audit', 'support'], ['/team', 'finance']])('typing %s as %s asks the server for nothing', async (path, role) => {
  open(path, role)
  expect(await screen.findByRole('heading', { name: 'Not for your role' })).toBeVisible()
  expect(api).not.toHaveBeenCalled()
})

test('a plan change needs a reason and a yes, and sends the plan it was made from', async () => {
  open('/garages/g1')
  const form = (await screen.findByRole('heading', { name: 'Change the plan' })).closest('form')
  const f = within(form)
  await userEvent.selectOptions(f.getByLabelText('New plan'), 'business')
  expect(f.getByRole('button', { name: 'Change the plan' })).toBeDisabled()
  await userEvent.type(f.getByLabelText(/Reason/), ' Paid by UPI ')
  await userEvent.click(f.getByRole('button', { name: 'Change the plan' }))
  expect(f.getByRole('alertdialog')).toHaveTextContent('Move Test Motors from No plan to Workshop Pro?')
  expect(posts()).toEqual([])
  answers['/admin/garages/g1'] = { ...detail, plan: 'business', status: 'paid' }
  await userEvent.click(f.getByRole('button', { name: 'Yes, change the plan' }))
  expect(await screen.findByText('The plan was changed.')).toBeVisible()
  expect(posts()).toEqual([['/admin/garages/g1/plan', { plan: 'business', reason: 'Paid by UPI', expected: 'free' }]])
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Extend the trial' })).toBeNull())
})

test('a refused trial change shows why, says nothing was done, and reloads the garage', async () => {
  api.mockImplementation(async (path, body) => {
    if (body) throw Object.assign(new Error('This garage changed. Check it again.'), { status: 409, code: 'CHANGED' })
    return detail
  })
  open('/garages/g1', 'support')
  const f = within((await screen.findByRole('heading', { name: 'Extend the trial' })).closest('form'))
  await userEvent.type(f.getByLabelText(/Reason/), 'Asked by phone')
  await userEvent.click(f.getByRole('button', { name: 'Extend the trial' }))
  await userEvent.click(f.getByRole('button', { name: 'Yes, extend the trial' }))
  expect(await screen.findByText('This garage changed. Check it again.')).toBeVisible()
  expect(screen.queryByText('The trial was extended.')).toBeNull()
  expect(posts()[0][1]).toEqual({ days: 7, reason: 'Asked by phone', expected: detail.trialEndsAt })
  expect(api.mock.calls.filter(([p, b]) => !b && p === '/admin/garages/g1')).toHaveLength(2)
})

test('garage filters come from the address and reach the server; junk in the address does not', async () => {
  open('/garages?status=trial&plan=nonsense')
  await screen.findByRole('link', { name: 'Test Motors' })
  expect(api).toHaveBeenLastCalledWith('/admin/garages?page=1&status=trial')
  await userEvent.type(screen.getByLabelText('Search'), 'pune')
  await waitFor(() => expect(api).toHaveBeenLastCalledWith('/admin/garages?page=1&q=pune&status=trial'))
})

test('a failed page says why and can be tried again', async () => {
  api.mockRejectedValueOnce(new Error('Could not reach the server.'))
  open('/audit')
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.')
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText(/Nothing has been changed/)).toBeVisible()
})

test.each(['payments', 'support', 'announcements', 'settings'])('%s says it is not set up and shows no made-up data', (p) => {
  open(`/${p}`)
  expect(screen.getByRole('heading', { name: 'Not set up yet' })).toBeVisible()
  expect(api).not.toHaveBeenCalled()
})
