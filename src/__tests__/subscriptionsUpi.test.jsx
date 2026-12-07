import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import UpiPendingPanel from '../components/views/subscriptions/UpiPendingPanel.jsx';
import RefundRequestsPanel from '../components/views/subscriptions/RefundRequestsPanel.jsx';
import SubscriptionPaymentSettings from '../components/views/settings/SubscriptionPaymentSettings.jsx';
import { refundError, validateSubscriptionPayment, formatInr } from '../components/views/subscriptions/shared.js';
import { ToastProvider } from '../components/ui/toast.jsx';
import * as api from '../services/subscriptionsApi.js';
import { getPlatformSettings, updatePlatformSettings } from '../services/platformSettingsApi.js';

vi.mock('../services/supabaseClient.js', () => ({
  supabase: { auth: { onAuthStateChange: vi.fn(), signOut: vi.fn(), refreshSession: vi.fn() } },
}));
vi.mock('../services/platformSettingsApi.js', () => ({
  getPlatformSettings: vi.fn(),
  updatePlatformSettings: vi.fn(),
}));
vi.mock('../services/subscriptionsApi.js', () => ({
  listPendingUpi: vi.fn(),
  approveUpiPayment: vi.fn(),
  rejectUpiPayment: vi.fn(),
  listSubscriptionRefunds: vi.fn(),
  markRefunded: vi.fn(),
  declineRefund: vi.fn(),
}));

const asRole = (role) => localStorage.setItem('adminUser', JSON.stringify({ id: 1, role }));
const wrap = (ui) => render(<ToastProvider>{ui}</ToastProvider>);
const pending = [{
  id: 5, vendor_id: 7, vendor_name: 'Raj Motors', vendor_email: 'r@x.in', vendor_phone: '999',
  order_ref: 'KPX7Q2M9D4A', expected_amount: 999, utr: '123456789012',
  submitted_at: '2026-12-05T10:00:00Z', provisional_until: null, provisional_active: false, prior_rejections: 1,
}];
const refunds = [{ id: 9, vendor_name: 'Raj Motors', vendor_email: 'r@x.in', amount: 999, method: 'upi', utr: '123456789012', paid_at: '2026-12-01T00:00:00Z', refund_reason: 'Closed shop', refund_requested_at: '2026-12-04T00:00:00Z' }];

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem('adminToken', 'tok');
  api.listPendingUpi.mockResolvedValue(pending);
  api.listSubscriptionRefunds.mockResolvedValue(refunds);
});

describe('UPI pending list', () => {
  it('shows the expected amount, count and red highlight for prior rejections', async () => {
    asRole('super_admin');
    wrap(<UpiPendingPanel />);
    expect(await screen.findByText('₹999')).toBeInTheDocument();
    expect(screen.getByTestId('upi-count')).toHaveTextContent('1');
    expect(screen.getByTestId('upi-row-5').className).toMatch(/red/);
    expect(screen.getByText('No provisional access')).toBeInTheDocument();
  });

  it('is read-only for a plain admin', async () => {
    asRole('admin');
    wrap(<UpiPendingPanel />);
    await screen.findByText('₹999');
    expect(screen.queryByRole('button', { name: /Approve/ })).toBeNull();
  });

  it('keeps Approve disabled until the bank-statement box is ticked', async () => {
    asRole('super_admin');
    api.approveUpiPayment.mockResolvedValue({});
    wrap(<UpiPendingPanel />);
    await userEvent.click(await screen.findByRole('button', { name: 'Approve KPX7Q2M9D4A' }));
    expect(screen.getByText(/Approve only if your bank statement shows UTR/)).toBeInTheDocument();
    const dialog = screen.getByRole('dialog');
    const approve = within(dialog).getByRole('button', { name: 'Approve' });
    expect(approve).toBeDisabled();
    await userEvent.click(within(dialog).getByLabelText('I checked the bank statement'));
    expect(approve).toBeEnabled();
    await userEvent.click(approve);
    await waitFor(() => expect(api.approveUpiPayment).toHaveBeenCalledWith(5));
  });

  it('tells the page to refresh its other lists after an approve', async () => {
    asRole('super_admin');
    api.approveUpiPayment.mockResolvedValue({});
    const onChanged = vi.fn();
    wrap(<UpiPendingPanel onChanged={onChanged} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Approve KPX7Q2M9D4A' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByLabelText('I checked the bank statement'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
  });

  it('shows paise instead of rounding the amount', () => {
    expect(formatInr(999)).toBe('₹999');
    expect(formatInr(998.5)).toBe('₹998.50');
  });

  it('requires a reason to reject and shows server errors', async () => {
    asRole('super_admin');
    api.rejectUpiPayment.mockRejectedValue(new Error('Payment is not pending'));
    wrap(<UpiPendingPanel />);
    await userEvent.click(await screen.findByRole('button', { name: 'Reject KPX7Q2M9D4A' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/3 to 300/);
    expect(api.rejectUpiPayment).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Amount did not match' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(api.rejectUpiPayment).toHaveBeenCalledWith(5, 'Amount did not match'));
    expect(await within(dialog).findByText('Payment is not pending')).toBeInTheDocument();
  });
});

describe('Refund requests', () => {
  it('validates the refund amount and reference', () => {
    expect(refundError({ amount: '0', paid: 999, ref: 'abc' })).toMatch(/more than 0/);
    expect(refundError({ amount: '1000', paid: 999, ref: 'abc' })).toMatch(/cannot be more/);
    expect(refundError({ amount: '500', paid: 999, ref: 'ab' })).toMatch(/3 to 100/);
    expect(refundError({ amount: '999', paid: 999, ref: 'abc' })).toBe('');
  });

  it('submits a refund with the default amount and take-back on', async () => {
    asRole('super_admin');
    api.markRefunded.mockResolvedValue({});
    wrap(<RefundRequestsPanel />);
    await userEvent.click(await screen.findByRole('button', { name: 'Mark refunded 9' }));
    expect(screen.getByText(/does not send refunds automatically/)).toBeInTheDocument();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText(/Refund amount/)).toHaveValue(999);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record refund' }));
    expect(api.markRefunded).not.toHaveBeenCalled();
    await userEvent.type(within(dialog).getByLabelText(/Refund reference/), 'UPI123');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record refund' }));
    await waitFor(() => expect(api.markRefunded).toHaveBeenCalledWith(9, { refund_amount: 999, refund_ref: 'UPI123', take_back_days: true }));
  });

  it('reloads with the chosen status filter', async () => {
    asRole('super_admin');
    wrap(<RefundRequestsPanel />);
    await screen.findByText('Closed shop');
    await userEvent.click(screen.getByRole('button', { name: 'declined' }));
    await waitFor(() => expect(api.listSubscriptionRefunds).toHaveBeenLastCalledWith('declined'));
  });

  it('shows the refund amount, bank ref and date on the Refunded filter', async () => {
    asRole('super_admin');
    api.listSubscriptionRefunds.mockImplementation(async (status) => (status === 'refunded'
      ? [{ ...refunds[0], refund_status: 'refunded', refund_amount: 500, refund_ref: 'UPIREF77', refunded_at: '2026-12-05T00:00:00Z' }]
      : refunds));
    wrap(<RefundRequestsPanel />);
    await screen.findByText('Closed shop');
    await userEvent.click(screen.getByRole('button', { name: 'refunded' }));
    expect(await screen.findByText('UPIREF77')).toBeInTheDocument();
    expect(screen.getByText('₹500')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mark refunded/ })).toBeNull();
  });

  it('tells the page to refresh after a refund is recorded', async () => {
    asRole('super_admin');
    api.markRefunded.mockResolvedValue({});
    const onChanged = vi.fn();
    wrap(<RefundRequestsPanel onChanged={onChanged} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Mark refunded 9' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Refund reference/), 'UPI123');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record refund' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
  });
});

describe('Subscription payment settings', () => {
  it('validates the UPI ID format', () => {
    const base = { mode: 'upi', upiName: 'Keplix' };
    expect(validateSubscriptionPayment({ ...base, upiId: 'keplix@okaxis' })).toBe('');
    expect(validateSubscriptionPayment({ ...base, upiId: 'nope' })).toMatch(/valid UPI ID/);
    expect(validateSubscriptionPayment({ ...base, upiId: 'a@b' })).toMatch(/valid UPI ID/);
    expect(validateSubscriptionPayment({ ...base, upiId: '', upiName: '' })).toMatch(/2 to 50/);
    // Backend needs at least 2 characters; a 1-letter name must be caught here, not as a save error.
    expect(validateSubscriptionPayment({ ...base, upiId: '', upiName: 'K' })).toMatch(/2 to 50/);
    expect(validateSubscriptionPayment({ ...base, upiId: '', upiName: 'KP' })).toBe('');
  });

  it('warns on empty UPI ID, rejects a bad one, and saves a good one', async () => {
    getPlatformSettings.mockResolvedValue({ subscriptionPaymentMode: 'upi', subscriptionUpiId: null, subscriptionUpiName: 'Keplix' });
    updatePlatformSettings.mockResolvedValue({ subscriptionPaymentMode: 'upi', subscriptionUpiId: 'keplix@okaxis', subscriptionUpiName: 'Keplix' });
    render(<SubscriptionPaymentSettings />);
    expect(await screen.findByText('Garages cannot pay until a UPI ID is set.')).toBeInTheDocument();
    const input = screen.getByLabelText('BUSINESS UPI ID');
    await userEvent.type(input, 'bad');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/valid UPI ID/)).toBeInTheDocument();
    expect(updatePlatformSettings).not.toHaveBeenCalled();
    await userEvent.clear(input);
    await userEvent.type(input, 'keplix@okaxis');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(updatePlatformSettings).toHaveBeenCalledWith({
      subscriptionPaymentMode: 'upi', subscriptionUpiId: 'keplix@okaxis', subscriptionUpiName: 'Keplix',
    }));
  });
});
