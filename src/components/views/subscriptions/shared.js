// Small helpers shared by the UPI-check and refund panels.
export const inputClass =
  'w-full bg-[rgba(255,255,255,0.03)] border border-white/10 rounded-xl py-2.5 px-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[rgba(217,4,13,0.5)]';
// Review 2026-12-05: keep paise (up to 2 decimals) so "Expected ₹999" and a
// ₹998.50 refund cap are never shown rounded. Whole rupees still print as ₹999.
export const formatInr = (v) => {
  const n = Number(v) || 0;
  // Whole rupees print as ₹999; anything else always shows 2 decimals (₹998.50, never ₹998.5).
  const digits = Number.isInteger(n) ? 0 : 2;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
};
export const formatDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Backend rule for reject/decline reasons: 3-300 characters. Returns an error string or ''. */
export const reasonError = (value) => {
  const r = (value || '').trim();
  return r.length < 3 || r.length > 300 ? 'Reason must be 3 to 300 characters.' : '';
};

/** Refund form validation (SUBSCRIPTIONS_API.md, admin refund). Returns an error string or ''. */
export const refundError = ({ amount, paid, ref }) => {
  const a = Number(amount);
  if (amount === '' || !Number.isFinite(a) || a <= 0) return 'Refund amount must be more than 0.';
  if (a > Number(paid)) return `Refund amount cannot be more than ${paid}.`;
  const r = (ref || '').trim();
  if (r.length < 3 || r.length > 100) return 'Refund reference must be 3 to 100 characters.';
  return '';
};

export const REJECT_QUICK_PICKS = [
  'Amount did not match',
  'UTR not found in bank statement',
  'Duplicate / already used UTR',
];

// Owner decision 2026-12-05 (direct UPI). // Same format the backend enforces (SUBSCRIPTIONS_API.md, Settings).
export const UPI_ID_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

/** Returns an error string, or '' when the three fields are valid. */
export const validateSubscriptionPayment = ({ mode, upiId, upiName }) => {
  if (mode !== 'upi' && mode !== 'razorpay') return 'Choose UPI or Razorpay.';
  const id = (upiId || '').trim();
  if (id && !UPI_ID_RE.test(id)) return 'Enter a valid UPI ID, like keplix@okaxis.';
  const name = (upiName || '').trim();
  // Matches the backend (validators/Admin/platformSettingsValidator.js: min 2, max 50).
  if (name.length < 2 || name.length > 50) return 'Payee name must be 2 to 50 characters.';
  return '';
};

