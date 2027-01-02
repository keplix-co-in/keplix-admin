import { expect, test } from 'vitest'
import { ago, changeText, date, ends, rupees, toCsv } from './format'

test('money is shown in rupees with Indian commas', () => {
  expect(rupees(99900)).toBe('₹999')
  expect(rupees(12345650)).toBe('₹1,23,456.5')
})

test('days are counted in Indian time, not UTC', () => {
  const now = new Date('2026-12-22T19:00:00Z') // 00:30 on the 23rd in India
  expect(ago('2026-12-22T18:45:00Z', now)).toBe('Today')
  expect(ago('2026-12-22T18:00:00Z', now)).toBe('Yesterday')
  expect(ago(null, now)).toBe('Never')
})

test('the change is written with the plan names garages see', () => {
  expect(changeText({ action: 'platform.plan', before: { plan: 'starter' }, after: { plan: 'business' } })).toBe('Workshop Starter to Workshop Pro')
})

test('a payment entry names the amount, UTR, reference and end date', () => {
  expect(changeText({ action: 'platform.payment', after: { plan: 'starter', planEndsAt: '2027-01-22T06:00:00.000Z', amountPaise: 117882, utr: '123456789012' } })).toMatch(/^₹1,178.82, UTR 123456789012, Workshop Starter until 22 Jan/)
  expect(changeText({ action: 'platform.payment', after: { amountPaise: 117882, paymentId: 'pay_Test1' } })).toBe('₹1,178.82, Razorpay pay_Test1')
  expect(changeText({ action: 'platform.refund_declined', after: { utr: '123456789012' } })).toBe('UTR 123456789012')
  expect(changeText({ action: 'platform.payment_refund', after: { amountPaise: 100000, ref: 'REF123' } })).toContain('reference REF123')
})

test('a CSV cell can never run as a formula, and quotes are escaped', () => {
  expect(toCsv([['=1+1', '+9', '-2', '@x', 'a "b"', null]])).toBe(`"'=1+1","'+9","'-2","'@x","a ""b""",""`)
})

test('the garage list says when each plan ends', () => {
  const now = new Date('2026-12-24T06:00:00Z')
  const trial = '2026-12-30T06:00:00Z', later = '2027-01-20T06:00:00Z', past = '2026-12-10T06:00:00Z', soon = '2026-12-26T06:00:00Z'
  expect(ends({ status: 'trial', trialEndsAt: trial, trialDaysLeft: 1 }, now)).toBe(`${date(trial)} (1 day left)`)
  expect(ends({ status: 'paid', planEndsAt: later, checkingUntil: soon }, now)).toBe(date(later))
  expect(ends({ status: 'paid', planEndsAt: past, checkingUntil: soon }, now)).toBe(`${date(soon)} (payment being checked)`)
  expect(ends({ status: 'paid', planEndsAt: null }, now)).toBe('No end date')
  expect(ends({ status: 'free', planEndsAt: past, trialEndsAt: '2026-11-01T06:00:00Z' }, now)).toBe(`Ended ${date(past)}`)
  expect(ends({ status: 'free' }, now)).toBe('Ended')
})
