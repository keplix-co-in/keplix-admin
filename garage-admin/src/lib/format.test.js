import { expect, test } from 'vitest'
import { ago, changeText, rupees, toCsv } from './format'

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
  expect(changeText({ action: 'platform.refund_declined', after: { utr: '123456789012' } })).toBe('UTR 123456789012')
  expect(changeText({ action: 'platform.payment_refund', after: { amountPaise: 100000, ref: 'REF123' } })).toContain('reference REF123')
})

test('a CSV cell can never run as a formula, and quotes are escaped', () => {
  expect(toCsv([['=1+1', '+9', '-2', '@x', 'a "b"', null]])).toBe(`"'=1+1","'+9","'-2","'@x","a ""b""",""`)
})
