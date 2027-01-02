import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

vi.mock('./lib/supabase', () => ({ supabase: { auth: {} } }))
vi.mock('./lib/api', () => ({ api: vi.fn(), setSignedOutHandler: vi.fn() }))
import App from './App'
import { AuthContext } from './auth/context'
import { api } from './lib/api'

const PERMS = { founder: ['garages.read', 'trial.extend', 'plan.change', 'audit.read', 'team.read', 'payments.read', 'payments.review'], finance: ['garages.read', 'audit.read', 'payments.read'], support: ['garages.read', 'trial.extend'] }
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

const payment = { id: 'p1', ref: 'KPXTEST0001', plan: 'starter', basePaise: 99900, gstPaise: 17982, amountPaise: 117882, status: 'pending_check', utr: '123456789012', submittedAt: '2026-12-22T05:00:00.000Z', checkUntil: '2026-12-24T05:00:00.000Z', reviewedAt: null, rejectReason: null, periodFrom: null, periodTo: null, refundStatus: null, refundPaise: null, refundRef: null, refundedAt: null, refundAnswer: null, refundReason: null, refundAskedAt: null, refundNote: null, reviewedBy: null, earlierRejected: 0, garage: { id: 'g1', name: 'Test Motors', gstin: null } }
const list = (...payments) => ({ total: payments.length, page: 1, pages: 1, waiting: payments.filter((p) => p.status === 'pending_check').length, refunds: payments.filter((p) => p.refundStatus === 'asked').length, month: { receivedPaise: 0, gstPaise: 0, refundedPaise: 0 }, payments })
const formOf = async (name) => within((await screen.findByRole('heading', { name })).closest('form'))

test('approving needs a yes that names the amount and UTR, then the payment leaves the list', async () => {
  answers['/admin/payments'] = list(payment)
  open('/payments')
  const f = await formOf('The money arrived')
  await userEvent.click(f.getByRole('button', { name: 'Approve the payment' }))
  expect(f.getByRole('alertdialog')).toHaveTextContent('1,178.82 with UTR 123456789012')
  expect(posts()).toEqual([])
  answers['/admin/payments'] = list()
  await userEvent.click(f.getByRole('button', { name: 'Yes, approve the payment' }))
  expect(posts()).toEqual([['/admin/payments/p1/approve', {}]])
  expect(await screen.findByText('No payment is waiting to be checked.')).toBeVisible()
  expect(screen.getByText('The payment was approved and the plan is on.')).toBeVisible()
})

test('a held Razorpay payment is matched in the Razorpay dashboard, not by UTR', async () => {
  answers['/admin/payments'] = list({ ...payment, method: 'online', utr: null, paymentId: 'pay_Test1' })
  open('/payments')
  const f = await formOf('Start the plan')
  expect(screen.getByText('Razorpay payment')).toBeVisible()
  expect(screen.queryByText('UTR')).toBeNull()
  await userEvent.click(f.getByRole('button', { name: 'Approve the payment' }))
  expect(f.getByRole('alertdialog')).toHaveTextContent('payment pay_Test1 of ₹1,178.82 as captured')
  const no = await formOf('Do not start the plan')
  await userEvent.type(no.getByLabelText(/Reason/), 'Paid twice')
  await userEvent.click(no.getByRole('button', { name: 'Refuse the payment' }))
  expect(no.getByRole('alertdialog')).toHaveTextContent('Refund it in the Razorpay dashboard first')
})

test('a Razorpay refund asks for the Razorpay reference', async () => {
  answers['/admin/payments'] = list({ ...payment, method: 'online', utr: null, paymentId: 'pay_Test1', status: 'paid', refundStatus: 'asked', refundReason: 'Wrong plan', refundAskedAt: '2026-12-23T05:00:00.000Z' })
  open('/payments?view=refunds')
  const f = await formOf('Record a refund')
  expect(f.getByLabelText(/Razorpay reference of the refund/)).toBeVisible()
  expect(f.getByText(/Refund this payment in the Razorpay dashboard first/)).toBeVisible()
})

test('refusing a payment sends the reason', async () => {
  answers['/admin/payments'] = list({ ...payment, earlierRejected: 1 })
  open('/payments')
  const f = await formOf('The money did not arrive')
  expect(screen.getByText(/1 earlier payment from this garage was refused/)).toBeVisible()
  expect(f.getByRole('button', { name: 'Refuse the payment' })).toBeDisabled()
  await userEvent.type(f.getByLabelText(/Reason/), 'Not in the bank')
  await userEvent.click(f.getByRole('button', { name: 'Refuse the payment' }))
  await userEvent.click(f.getByRole('button', { name: 'Yes, refuse the payment' }))
  expect(posts()).toEqual([['/admin/payments/p1/reject', { reason: 'Not in the bank' }]])
})

test('someone else checked it first: the reason stays on the page after the reload', async () => {
  answers['/admin/payments'] = list(payment)
  open('/payments')
  const f = await formOf('The money arrived')
  await userEvent.click(f.getByRole('button', { name: 'Approve the payment' }))
  api.mockImplementation(async (path, body) => {
    if (body) throw Object.assign(new Error('This payment was already checked.'), { status: 409 })
    return list()
  })
  await userEvent.click(f.getByRole('button', { name: 'Yes, approve the payment' }))
  expect(await screen.findByText('No payment is waiting to be checked.')).toBeVisible()
  expect(screen.getByText('This payment was already checked.')).toBeVisible()
})

test('a refund is recorded in paise and never above what was paid', async () => {
  answers['/admin/payments'] = list({ ...payment, status: 'paid', refundStatus: 'asked', refundReason: 'Wrong plan', refundAskedAt: '2026-12-23T05:00:00.000Z' })
  open('/payments?view=refunds')
  const f = await formOf('Record a refund')
  expect(api).toHaveBeenLastCalledWith('/admin/payments?view=refunds&page=1')
  const amount = f.getByLabelText(/Amount in rupees/)
  expect(amount).toHaveValue('1178.82')
  await userEvent.type(f.getByLabelText(/reference/), 'REF123456')
  await userEvent.type(f.getByLabelText(/Note/), 'Sent by UPI')
  await userEvent.clear(amount)
  await userEvent.type(amount, '1178.83')
  expect(f.getByRole('button', { name: 'Record the refund' })).toBeDisabled()
  await userEvent.clear(amount)
  await userEvent.type(amount, '1178.82')
  await userEvent.click(f.getByLabelText(/Take back the days/))
  await userEvent.click(f.getByRole('button', { name: 'Record the refund' }))
  await userEvent.click(f.getByRole('button', { name: 'Yes, record the refund' }))
  expect(posts()).toEqual([['/admin/payments/p1/refunded', { amountPaise: 117882, ref: 'REF123456', takeBackDays: false, note: 'Sent by UPI' }]])
})

test('declining a refund sends the reason', async () => {
  answers['/admin/payments'] = list({ ...payment, status: 'paid', refundStatus: 'asked', refundReason: 'Wrong plan', refundAskedAt: '2026-12-23T05:00:00.000Z' })
  open('/payments?view=refunds')
  const f = await formOf('Do not refund')
  await userEvent.type(f.getByLabelText(/Reason/), 'Already used')
  await userEvent.click(f.getByRole('button', { name: 'Decline the refund' }))
  await userEvent.click(f.getByRole('button', { name: 'Yes, decline the refund' }))
  expect(posts()).toEqual([['/admin/payments/p1/refund-declined', { reason: 'Already used' }]])
})

test('finance sees the payments but gets no buttons to change them', async () => {
  answers['/admin/payments'] = list(payment, { ...payment, id: 'p2', status: 'paid', refundStatus: 'asked', refundReason: 'Wrong plan', refundAskedAt: '2026-12-23T05:00:00.000Z' })
  open('/payments?view=all', 'finance')
  expect(await screen.findAllByText('123456789012')).toHaveLength(2)
  expect(screen.queryByRole('button', { name: /Approve|Refuse|Record|Decline/ })).toBeNull()
})

test('support cannot open the payments page', async () => {
  open('/payments', 'support')
  expect(await screen.findByRole('heading', { name: 'Not for your role' })).toBeVisible()
  expect(api).not.toHaveBeenCalled()
  expect(screen.queryByRole('link', { name: 'Plan payments' })).toBeNull()
})

test('the dashboard points to payments that wait', async () => {
  answers['/admin/payments'] = list(payment)
  answers['/admin/summary'] = { total: 1, joinedThisWeek: 0, activeThisWeek: 0, onTrial: 1, paying: 0, listValuePaise: 0, plans: [{ garages: 1 }, { garages: 0 }, { garages: 0 }], signups: [], trialsEnding: [] }
  open('/')
  expect(await screen.findByRole('link', { name: '1 plan payment to check' })).toHaveAttribute('href', '/payments')
})

test.each(['support', 'announcements', 'settings'])('%s says it is not set up and shows no made-up data', (p) => {
  open(`/${p}`)
  expect(screen.getByRole('heading', { name: 'Not set up yet' })).toBeVisible()
  expect(api).not.toHaveBeenCalled()
})

test('the garage list shows the end date', async () => {
  open('/garages')
  expect(await screen.findByText(/\(8 days left\)/)).toBeVisible()
  expect(screen.getByRole('columnheader', { name: 'Ends' })).toBeVisible()
})
