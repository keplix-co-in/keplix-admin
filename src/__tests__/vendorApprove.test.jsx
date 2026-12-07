/**
 * Vendor review page (/vendors/:id/review): checklist gating, reject reason,
 * view-only for a regular admin, missing documents, and the VendorsView
 * "Review" button navigating to the page.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../services/supabaseClient.js', () => ({
  supabase: { auth: { onAuthStateChange: vi.fn(), signOut: vi.fn(), refreshSession: vi.fn() } },
}));
vi.mock('../services/vendorsApi', () => ({
  getVendors: vi.fn(),
  getVendorMetrics: vi.fn(),
  setVendorStatus: vi.fn(),
  getVendorDetail: vi.fn(),
  getVendorApprovals: vi.fn(),
}));

import VendorsView from '../components/views/VendorsView.jsx';
import VendorReviewPage from '../components/views/VendorReviewPage.jsx';
import { ToastProvider } from '../components/ui/toast.jsx';
import { getVendors, setVendorStatus, getVendorDetail } from '../services/vendorsApi';

const asRole = (role) => localStorage.setItem('adminUser', JSON.stringify({ id: 1, role }));
const detail = (over = {}) => ({
  account: { name: 'Raj', email: 'r@x.in', phone: '99', emailVerified: true },
  business: { name: 'Raj Motors', city: 'Pune', hasGst: true, gstNumber: '27ABCDE1234F1Z5', latitude: 18.5, longitude: 73.8, image: 'https://img/garage.jpg' },
  bank: { accountNumber: '****7890' },
  documents: [
    { id: 1, type: 'pan', status: 'pending', url: 'https://img/pan.jpg' },
    { id: 2, type: 'weird_doc', status: 'pending', url: 'https://img/w.pdf' },
  ],
  servicesCount: 2, status: 'pending', onboarding: { complete: true, missing: [] }, ...over,
});

const page = () => render(
  <ToastProvider>
    <MemoryRouter initialEntries={['/vendors/7/review']}>
      <Routes>
        <Route path="/vendors/:id/review" element={<VendorReviewPage />} />
        <Route path="/vendor-approvals" element={<div>APPROVALS LIST</div>} />
      </Routes>
    </MemoryRouter>
  </ToastProvider>,
);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem('adminToken', 'tok');
  setVendorStatus.mockResolvedValue({});
  getVendorDetail.mockResolvedValue(detail());
});

describe('vendor review page', () => {
  it('lets a regular admin view details but not decide', async () => {
    asRole('admin');
    page();
    await screen.findByText('****7890');
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.getByText(/Only a super admin/)).toBeInTheDocument();
  });

  it('shows one card per known document, uploaded vs missing, with map link', async () => {
    asRole('admin');
    page();
    await screen.findByText('****7890');
    const pan = screen.getByTestId('doc-PAN card');
    expect(within(pan).getByText('Uploaded')).toBeInTheDocument();
    expect(within(pan).getByRole('link')).toHaveAttribute('href', 'https://img/pan.jpg');
    expect(within(pan).getByRole('link')).toHaveAttribute('target', '_blank');
    expect(within(screen.getByTestId('doc-Aadhaar card')).getByText('Missing')).toBeInTheDocument();
    expect(within(screen.getByTestId('doc-GST certificate')).getByText('Missing')).toBeInTheDocument();
    // unknown type + PDF -> link, garage photo shown
    expect(within(screen.getByTestId('doc-Weird doc')).getByRole('link')).toHaveTextContent('Open PDF');
    expect(screen.getByTestId('doc-Garage photo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Google Maps/ })).toHaveAttribute('href', expect.stringContaining('18.5%2C73.8'));
    expect(screen.getByText('27ABCDE1234F1Z5')).toBeInTheDocument();
  });

  it('keeps Approve disabled until every checklist item is ticked, then approves and returns to the list', async () => {
    asRole('super_admin');
    page();
    const approve = await screen.findByRole('button', { name: 'Approve' });
    expect(approve).toBeDisabled();
    for (const box of screen.getAllByRole('checkbox')) await userEvent.click(box);
    expect(approve).toBeEnabled();
    await userEvent.click(approve);
    // L-12: a confirm step sits between the click and the API call.
    expect(setVendorStatus).not.toHaveBeenCalled();
    const dlg = await screen.findByText('Approve this vendor?');
    const dialogApprove = within(dlg.closest('[role="dialog"]') || document.body).getAllByRole('button', { name: 'Approve' }).pop();
    await userEvent.click(dialogApprove);
    // L-03: approval carries a reason.
    await waitFor(() => expect(setVendorStatus).toHaveBeenCalledWith('7', 'approved', expect.stringContaining('Approved after checklist')));
    await screen.findByText('APPROVALS LIST');
  });

  it('disables Approve and lists missing fields when onboarding is incomplete', async () => {
    asRole('super_admin');
    getVendorDetail.mockResolvedValue(detail({ onboarding: { complete: false, missing: ['city'] } }));
    page();
    await screen.findByText(/Missing: city/);
    for (const box of screen.getAllByRole('checkbox')) await userEvent.click(box);
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
  });

  it('reject needs a reason', async () => {
    asRole('super_admin');
    page();
    await userEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    const confirm = screen.getByRole('button', { name: 'Confirm reject' });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Rejection reason/), 'Blurry PAN');
    await userEvent.click(confirm);
    await waitFor(() => expect(setVendorStatus).toHaveBeenCalledWith('7', 'rejected', 'Blurry PAN'));
  });

  it('shows an error with retry when the vendor cannot be loaded', async () => {
    asRole('admin');
    getVendorDetail.mockRejectedValueOnce(new Error('boom'));
    page();
    await screen.findByText('boom');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('****7890');
  });
});

describe('VendorsView Review button', () => {
  it('navigates to the review page', async () => {
    asRole('admin');
    getVendors.mockResolvedValue([{ id: 7, vendor: 'Raj Motors', status: 'pending', city: 'Pune' }]);
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/vendors']}>
          <Routes>
            <Route path="/vendors" element={<VendorsView filter="All" setFilter={() => {}} />} />
            <Route path="/vendors/:id/review" element={<div>REVIEW PAGE</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Review Raj Motors' }));
    await screen.findByText('REVIEW PAGE');
  });
});
