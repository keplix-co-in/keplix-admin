/**
 * Subscriptions API Service (admin). Contract: keplix-backend/docs/SUBSCRIPTIONS_API.md.
 * Reads: any admin. Writes (plan edit, extend): super_admin only (enforced by the backend).
 * List endpoints may reply with a bare array or { data | plans | vendors | payments }.
 */
import { API_URL } from './apiConfig.js';
import { authFetch } from './authApi.js';

const unwrap = (json, key) => {
  if (Array.isArray(json)) return json;
  return json?.[key] || json?.data || [];
};

const fail = async (response, fallback) => {
  const err = await response.json().catch(() => ({}));
  throw new Error(err.error?.message || err.message || fallback);
};

export const getSubscriptionPlans = async () => {
  const response = await authFetch(`${API_URL}/admin/subscriptions/plans`, { method: 'GET' });
  if (!response.ok) await fail(response, `Failed to fetch plans: ${response.status}`);
  return unwrap(await response.json(), 'plans');
};

export const updateSubscriptionPlan = async (code, updates) => {
  const response = await authFetch(`${API_URL}/admin/subscriptions/plans/${encodeURIComponent(code)}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  if (!response.ok) await fail(response, 'Failed to update plan');
  return response.json();
};

export const getSubscriptionVendors = async ({ status = '' } = {}) => {
  const qs = status ? `?${new URLSearchParams({ status })}` : '';
  const response = await authFetch(`${API_URL}/admin/subscriptions/vendors${qs}`, { method: 'GET' });
  if (!response.ok) await fail(response, `Failed to fetch subscriptions: ${response.status}`);
  return unwrap(await response.json(), 'vendors');
};

export const extendSubscription = async (vendorId, { days, reason }) => {
  const response = await authFetch(`${API_URL}/admin/subscriptions/vendors/${vendorId}/extend`, {
    method: 'POST',
    body: JSON.stringify({ days, reason }),
  });
  if (!response.ok) await fail(response, 'Failed to extend subscription');
  return response.json();
};

export const getSubscriptionPayments = async () => {
  const response = await authFetch(`${API_URL}/admin/subscriptions/payments`, { method: 'GET' });
  if (!response.ok) await fail(response, `Failed to fetch payments: ${response.status}`);
  return unwrap(await response.json(), 'payments');
};

// Owner decision 2026-12-05: direct UPI, no gateway. The owner checks each UTR
// and amount against the bank statement, then approves/rejects here; refunds are
// sent by hand and only recorded. Writes are super_admin only (backend-enforced).
const post = async (path, body, fallback) => {
  const response = await authFetch(`${API_URL}/admin/subscriptions/${path}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!response.ok) await fail(response, fallback);
  return response.json();
};

export const listPendingUpi = async () => {
  const response = await authFetch(`${API_URL}/admin/subscriptions/upi/pending`, { method: 'GET' });
  if (!response.ok) await fail(response, `Failed to fetch pending UPI payments: ${response.status}`);
  return unwrap(await response.json(), 'payments');
};

export const approveUpiPayment = (id) =>
  post(`payments/${id}/approve`, {}, 'Failed to approve payment');

export const rejectUpiPayment = (id, reason) =>
  post(`payments/${id}/reject`, { reason }, 'Failed to reject payment');

export const listSubscriptionRefunds = async (status = 'requested') => {
  const qs = new URLSearchParams({ status });
  const response = await authFetch(`${API_URL}/admin/subscriptions/refunds?${qs}`, { method: 'GET' });
  if (!response.ok) await fail(response, `Failed to fetch refunds: ${response.status}`);
  return unwrap(await response.json(), 'refunds');
};

export const markRefunded = (id, { refund_amount, refund_ref, take_back_days }) =>
  post(`payments/${id}/refund`, { refund_amount, refund_ref, take_back_days }, 'Failed to record refund');

export const declineRefund = (id, reason) =>
  post(`payments/${id}/refund-decline`, { reason }, 'Failed to decline refund');
