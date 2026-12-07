/** L-05 / L-19: fee cap, confirm-before-save, current fee-on-top copy. */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../services/platformSettingsApi', () => ({
  getPlatformSettings: vi.fn(),
  updatePlatformSettings: vi.fn(),
}));
import CommissionSettings from '../components/views/settings/CommissionSettings.jsx';
import { getPlatformSettings, updatePlatformSettings } from '../services/platformSettingsApi';

beforeEach(() => {
  vi.clearAllMocks();
  getPlatformSettings.mockResolvedValue({ isPlatformFeeEnabled: true, platformFeePercentage: 0.1 });
  updatePlatformSettings.mockImplementation(async (u) => ({ isPlatformFeeEnabled: true, platformFeePercentage: 0.1, ...u }));
});

const setRate = async (v) => {
  const input = await screen.findByLabelText(/COMMISSION RATE/);
  await userEvent.clear(input);
  await userEvent.type(input, v);
  await userEvent.click(screen.getByRole('button', { name: 'Save rate' }));
};

describe('CommissionSettings', () => {
  it('rejects a rate above 30% without saving', async () => {
    render(<CommissionSettings />);
    await setRate('50');
    expect(await screen.findByText(/between 0 and 30 percent/)).toBeInTheDocument();
    expect(updatePlatformSettings).not.toHaveBeenCalled();
  });

  it('asks for confirmation, then saves as a 0-1 fraction', async () => {
    render(<CommissionSettings />);
    await setRate('12');
    expect(updatePlatformSettings).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Save fee' }));
    await waitFor(() => expect(updatePlatformSettings).toHaveBeenCalledWith({ platformFeePercentage: 0.12 }));
  });

  it('cancelling the confirm saves nothing', async () => {
    render(<CommissionSettings />);
    await setRate('12');
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(updatePlatformSettings).not.toHaveBeenCalled();
  });

  it('describes fee-on-top, not the stale deducted/legacy model', async () => {
    render(<CommissionSettings />);
    await screen.findByText(/fee on top/);
    expect(screen.queryByText(/no longer applies/)).not.toBeInTheDocument();
    expect(screen.queryByText(/not added on top/)).not.toBeInTheDocument();
  });
});
