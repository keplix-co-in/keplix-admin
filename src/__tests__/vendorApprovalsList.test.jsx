/** Vendor Approvals list: default pending filter, filters call the API with the right params. */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../services/supabaseClient.js', () => ({
  supabase: { auth: { onAuthStateChange: vi.fn(), signOut: vi.fn(), refreshSession: vi.fn() } },
}));
vi.mock('../services/vendorsApi', () => ({ getVendorApprovals: vi.fn() }));

import VendorApprovalsView from '../components/views/VendorApprovalsView.jsx';
import { getVendorApprovals } from '../services/vendorsApi';

const row = (over = {}) => ({ id: 7, business: 'Raj Motors', owner: 'Raj', city: 'Pune', joinedAt: '2026-11-02T00:00:00Z',
  status: 'pending', documentsCount: 2, onboardingComplete: false, missingCount: 3, ...over });
const meta = (over = {}) => ({ page: 1, limit: 20, total: 1, totalPages: 1, ...over });
const view = () => render(<MemoryRouter><VendorApprovalsView /></MemoryRouter>);
const last = () => getVendorApprovals.mock.calls.at(-1)[0];

beforeEach(() => {
  vi.clearAllMocks();
  getVendorApprovals.mockResolvedValue({ data: [row()], meta: meta() });
});

describe('vendor approvals list', () => {
  it('loads pending by default and renders the row with badge and Open link', async () => {
    view();
    await screen.findByText('Raj Motors');
    expect(last()).toMatchObject({ status: 'pending', onboarding: '', page: 1 });
    expect(screen.getByText('Missing 3')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Raj Motors' })).toHaveAttribute('href', '/vendors/7/review');
  });

  it('filters send the right params', async () => {
    view();
    await screen.findByText('Raj Motors');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'approved');
    await userEvent.selectOptions(screen.getByLabelText('Onboarding'), 'incomplete');
    await userEvent.type(screen.getByLabelText('City'), 'Pune');
    await userEvent.type(screen.getByLabelText('Search'), 'raj');
    await userEvent.type(screen.getByLabelText('Joined from'), '2026-11-01');
    await waitFor(() => expect(last()).toMatchObject({
      status: 'approved', onboarding: 'incomplete', city: 'Pune', q: 'raj', from: '2026-11-01', page: 1,
    }));
  });

  it('paginates', async () => {
    getVendorApprovals.mockResolvedValue({ data: [row()], meta: meta({ total: 45, totalPages: 3 }) });
    view();
    await screen.findByText('Raj Motors');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(last().page).toBe(2));
  });

  it('shows empty and error states', async () => {
    getVendorApprovals.mockResolvedValueOnce({ data: [], meta: meta({ total: 0 }) });
    view();
    await screen.findByText('No vendors match these filters');
    getVendorApprovals.mockRejectedValueOnce(new Error('down'));
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'all');
    await screen.findByText('down');
  });
});
