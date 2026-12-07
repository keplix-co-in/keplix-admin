import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../services/authApi.js', () => ({ authFetch: vi.fn() }));
vi.mock('../services/apiConfig.js', () => ({ API_URL: 'http://api' }));

import { authFetch } from '../services/authApi.js';
import {
  listPendingUpi, approveUpiPayment, rejectUpiPayment,
  listSubscriptionRefunds, markRefunded, declineRefund,
} from '../services/subscriptionsApi.js';

const ok = (body = []) => ({ ok: true, json: async () => body });
beforeEach(() => { authFetch.mockReset(); authFetch.mockResolvedValue(ok()); });
const call = () => authFetch.mock.calls[0];

describe('UPI admin API', () => {
  it('lists pending UPI payments', async () => {
    await listPendingUpi();
    expect(call()[0]).toBe('http://api/admin/subscriptions/upi/pending');
  });
  it('approves and rejects', async () => {
    await approveUpiPayment(5);
    expect(call()[0]).toBe('http://api/admin/subscriptions/payments/5/approve');
    expect(call()[1].method).toBe('POST');
    authFetch.mockClear();
    await rejectUpiPayment(5, 'Amount did not match');
    expect(call()[0]).toBe('http://api/admin/subscriptions/payments/5/reject');
    expect(JSON.parse(call()[1].body)).toEqual({ reason: 'Amount did not match' });
  });
  it('lists refunds by status', async () => {
    await listSubscriptionRefunds('declined');
    expect(call()[0]).toBe('http://api/admin/subscriptions/refunds?status=declined');
  });
  it('marks refunded and declines', async () => {
    await markRefunded(9, { refund_amount: 999, refund_ref: 'R1', take_back_days: false });
    expect(call()[0]).toBe('http://api/admin/subscriptions/payments/9/refund');
    expect(JSON.parse(call()[1].body)).toEqual({ refund_amount: 999, refund_ref: 'R1', take_back_days: false });
    authFetch.mockClear();
    await declineRefund(9, 'Not eligible');
    expect(call()[0]).toBe('http://api/admin/subscriptions/payments/9/refund-decline');
  });
  it('surfaces the server error message', async () => {
    authFetch.mockResolvedValue({ ok: false, status: 409, json: async () => ({ error: { code: 'NOT_PENDING', message: 'Not pending' } }) });
    await expect(approveUpiPayment(5)).rejects.toThrow('Not pending');
  });
});
