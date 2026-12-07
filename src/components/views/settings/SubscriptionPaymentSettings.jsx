import { useEffect, useState } from 'react';
import { validateSubscriptionPayment } from '../subscriptions/shared.js';
import { getPlatformSettings, updatePlatformSettings } from '../../../services/platformSettingsApi';

// Owner decision 2026-12-05: garages pay the subscription by direct UPI to the
// business account (no gateway); Razorpay stays available behind this switch.
export default function SubscriptionPaymentSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState('upi');
  const [upiId, setUpiId] = useState('');
  const [upiName, setUpiName] = useState('Keplix');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const apply = (s) => {
    setMode(s?.subscriptionPaymentMode || 'upi');
    setUpiId(s?.subscriptionUpiId || '');
    setUpiName(s?.subscriptionUpiName || 'Keplix');
  };

  useEffect(() => {
    getPlatformSettings().then(apply).catch(() => setError('Failed to load settings.')).finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaved(false);
    const bad = validateSubscriptionPayment({ mode, upiId, upiName });
    if (bad) return setError(bad);
    setError('');
    setSaving(true);
    try {
      const updated = await updatePlatformSettings({
        subscriptionPaymentMode: mode,
        subscriptionUpiId: upiId.trim() || null,
        subscriptionUpiName: upiName.trim(),
      });
      apply(updated);
      setSaved(true);
    } catch (err) {
      setError(err.message || 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-white/40">Loading…</p>;
  const field = 'bg-[#1a1a25] border border-white/10 rounded-lg py-2.5 px-4 text-sm text-white focus:outline-none focus:border-brand-red/50';
  return (
    <div className="flex flex-col gap-5 max-w-xl animate-[fadeInUp_0.3s_ease_forwards]">
      <div>
        <h3 className="text-lg font-syne font-bold text-white mb-1">Subscription payments</h3>
        <p className="text-xs text-white/40">How garages pay the monthly plan. With UPI, money goes straight to your bank account and you approve each payment under Subscriptions.</p>
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-white/60 tracking-wider" htmlFor="sub-mode">PAYMENT MODE</label>
        <select id="sub-mode" className={field} value={mode} disabled={saving} onChange={(e) => setMode(e.target.value)}>
          <option value="upi">UPI</option>
          <option value="razorpay">Razorpay</option>
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-white/60 tracking-wider" htmlFor="sub-upi-id">BUSINESS UPI ID</label>
        <input id="sub-upi-id" className={field} placeholder="keplix@okaxis" value={upiId} disabled={saving} onChange={(e) => setUpiId(e.target.value)} />
        {mode === 'upi' && !upiId.trim() && (
          <p role="alert" className="text-xs text-[#ff9944]">Garages cannot pay until a UPI ID is set.</p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-white/60 tracking-wider" htmlFor="sub-upi-name">PAYEE NAME</label>
        <input id="sub-upi-name" className={field} maxLength={50} value={upiName} disabled={saving} onChange={(e) => setUpiName(e.target.value)} />
      </div>
      <div>
        <button type="button" onClick={save} disabled={saving}
          className="py-2 px-5 rounded-lg bg-linear-to-r from-brand-red to-[#ff4400] text-white text-sm font-semibold disabled:opacity-40">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      {error && <div role="alert" className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>}
      {saved && !error && <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300">Saved.</div>}
    </div>
  );
}
