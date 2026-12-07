import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Button from '../ui/Button.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import ErrorState from '../ui/ErrorState.jsx';
import { useToast } from '../ui/toastContext.js';
import { getVendorDetail, setVendorStatus } from '../../services/vendorsApi';
import { isSuperAdmin } from '../../services/authApi';

// WHY: owner decision 2026-11-24 -- an admin must verify each of these before
// Approve is enabled. The ticks are a UI guard only; the backend independently
// refuses approval of an incomplete onboarding (ONBOARDING_INCOMPLETE).
const CHECKS = [
  ['identity', 'Identity verified (owner name / ID matches documents)'],
  ['documents', 'Documents verified (KYC images are genuine and legible)'],
  ['address', 'Address and location verified'],
  ['bank', 'Bank / UPI details verified'],
];

// Known document slots, in review order. PAN and Aadhaar NUMBERS are not stored
// (owner decision): the admin reads them from the photo.
const DOC_SLOTS = [
  { key: 'aadhar_card', label: 'Aadhaar card', types: ['aadhar_card'] },
  { key: 'pan_card', label: 'PAN card', types: ['pan_card', 'pan'] },
  { key: 'gst_certificate', label: 'GST certificate', types: ['gst_certificate'] },
  { key: 'shop_license', label: 'Shop license', types: ['shop_license'] },
  { key: 'trade_license', label: 'Trade license', types: ['trade_license'] },
  { key: 'insurance_certificate', label: 'Insurance certificate', types: ['insurance_certificate'] },
  { key: 'pollution_certificate', label: 'Pollution certificate', types: ['pollution_certificate'] },
];
const norm = (t) => String(t || '').trim().toLowerCase();
const isPdf = (url) => /\.pdf(\?|#|$)/i.test(String(url || ''));
const titleCase = (t) => String(t).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-1 text-xs">
    <span className="text-brand-gray-600">{label}</span>
    <span className="text-white text-right break-words">
      {children === null || children === undefined || children === '' ? '—' : children}
    </span>
  </div>
);

const Section = ({ title, children }) => (
  <section className="mb-5 bg-white/[0.03] border border-white/10 rounded-xl p-4">
    <h2 className="text-[10px] font-bold uppercase tracking-wider text-brand-gray-600 mb-2">{title}</h2>
    {children}
  </section>
);

function Preview({ url, label }) {
  if (isPdf(url)) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-300 underline">
        Open PDF: {label}
      </a>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${label} full size`} className="block">
      <img src={url} alt={label} className="w-full h-56 object-contain rounded-lg border border-white/10 bg-black/30" />
    </a>
  );
}

function DocCard({ label, items }) {
  const uploaded = items.length > 0;
  return (
    <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3" data-testid={`doc-${label}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-white">{label}</span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${uploaded ? 'text-green-300 bg-green-500/10' : 'text-red-300 bg-red-500/10'}`}>
          {uploaded ? 'Uploaded' : 'Missing'}
        </span>
      </div>
      {uploaded ? (
        <div className="space-y-2">
          {items.map((it, i) => (
            <div key={it.id ?? i}>
              <Preview url={it.url} label={label} />
              {it.status && <div className="text-[10px] text-brand-gray-600 mt-1">Status: {it.status}</div>}
            </div>
          ))}
        </div>
      ) : (
        <div className="h-24 flex items-center justify-center text-xs text-brand-gray-600 border border-dashed border-white/10 rounded-lg">
          Not uploaded
        </div>
      )}
    </div>
  );
}

function buildDocCards(d) {
  const docs = d.documents || [];
  const used = new Set();
  const cards = DOC_SLOTS.map((slot) => {
    const items = docs.filter((x) => slot.types.includes(norm(x.type)));
    items.forEach((x) => used.add(x));
    return { key: slot.key, label: slot.label, items };
  });
  // Any other uploaded type, grouped by type.
  const others = {};
  docs.filter((x) => !used.has(x)).forEach((x) => { (others[norm(x.type) || 'other'] ||= []).push(x); });
  Object.entries(others).forEach(([t, items]) => cards.push({ key: t, label: titleCase(t), items }));
  if (d.business?.image) cards.push({ key: 'garage_photo', label: 'Garage photo', items: [{ id: 'garage', url: d.business.image }] });
  if (d.business?.coverImage) cards.push({ key: 'cover_photo', label: 'Cover photo', items: [{ id: 'cover', url: d.business.coverImage }] });
  return cards;
}

export default function VendorReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const canDecide = isSuperAdmin();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [checked, setChecked] = useState({});
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [confirmApprove, setConfirmApprove] = useState(false);

  useEffect(() => {
    let live = true;
    getVendorDetail(id)
      .then((x) => { if (live) setD(x); })
      .catch((e) => { if (live) setError(e.message || 'Could not load vendor details.'); });
    return () => { live = false; };
  }, [id, attempt]);

  const allChecked = CHECKS.every(([k]) => checked[k]);
  const complete = d?.onboarding?.complete;
  const pending = d?.status === 'pending';
  const reasonOk = reason.trim().length >= 3;

  const decide = async (status, why) => {
    setBusy(true);
    try {
      await setVendorStatus(id, status, why);
      toast.success(`${d.business?.name || 'Vendor'} ${status}.`);
      // Back to the list; it refetches on mount, so it shows the new status.
      navigate('/vendor-approvals');
    } catch (err) {
      toast.error(err.message || 'Could not update this vendor.');
      setBusy(false);
    }
  };

  const mapUrl = d && d.business?.latitude != null && d.business?.longitude != null
    ? `https://www.google.com/maps?q=${encodeURIComponent(`${d.business.latitude},${d.business.longitude}`)}`
    : null;

  return (
    <div className="max-w-5xl">
      <Link to="/vendor-approvals" className="text-xs text-brand-gray-600 hover:text-white">&larr; Back to Vendor Approvals</Link>
      <h1 className="text-lg font-bold text-white mt-2 mb-4">{d?.business?.name ? `Review: ${d.business.name}` : 'Vendor review'}</h1>

      {!d && !error && <div className="text-xs text-brand-gray-600 py-6">Loading vendor details…</div>}
      {error && <ErrorState message={error} onRetry={() => { setError(''); setD(null); setAttempt((n) => n + 1); }} />}

      {d && (
        <>
          {!complete && (
            <div role="alert" className="mb-4 text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg p-3">
              Onboarding incomplete. Missing: {d.onboarding.missing.join(', ')}. This vendor cannot be approved yet.
            </div>
          )}
          <div className="grid md:grid-cols-2 gap-x-5">
            <Section title="Owner and contact">
              <Row label="Owner">{d.account.name}</Row>
              <Row label="Email">{d.account.email}</Row>
              <Row label="Email verified">{d.account.emailVerified ? 'Yes' : 'No'}</Row>
              <Row label="Phone">{d.account.phone}</Row>
              <Row label="Alternate phone">{d.account.alternatePhone}</Row>
              <Row label="Date of birth">{d.account.dateOfBirth}</Row>
              <Row label="Joined">{d.account.createdAt && new Date(d.account.createdAt).toLocaleString()}</Row>
              <Row label="Status">{d.status}</Row>
            </Section>
            <Section title="Garage">
              <Row label="Garage name">{d.business.name}</Row>
              <Row label="Type">{d.business.type}</Row>
              <Row label="Description">{d.business.description}</Row>
              <Row label="Address">{[d.business.address, d.business.street, d.business.area, d.business.landmark].filter(Boolean).join(', ')}</Row>
              <Row label="City / State / PIN">{[d.business.city, d.business.state, d.business.pincode].filter(Boolean).join(' / ')}</Row>
              <Row label="Location">
                {mapUrl ? <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="text-blue-300 underline">View on Google Maps</a> : null}
              </Row>
              <Row label="Operating hours">{d.business.operatingHours}</Row>
              <Row label="Breaks">{d.business.breaks}</Row>
              <Row label="Holidays">{d.business.holidays}</Row>
              <Row label="GST number">{d.business.hasGst ? d.business.gstNumber || 'Yes (no number)' : 'No GST'}</Row>
              <Row label="Services listed">{d.servicesCount}</Row>
            </Section>
          </div>
          <Section title="Bank / UPI (masked)">
            <Row label="Account holder">{d.bank.accountHolder}</Row>
            <Row label="Account number">{d.bank.accountNumber}</Row>
            <Row label="IFSC">{d.bank.ifsc}</Row>
            <Row label="UPI">{d.bank.upi}</Row>
          </Section>

          <Section title="Documents and photos">
            <p className="text-[10px] text-brand-gray-600 mb-3">PAN and Aadhaar numbers are not stored. Read them from the photos. Click an image to open it full size.</p>
            <div className="grid md:grid-cols-2 gap-4">
              {buildDocCards(d).map((c) => <DocCard key={c.key} label={c.label} items={c.items} />)}
            </div>
          </Section>

          {!canDecide && <div className="text-xs text-brand-gray-600 mb-4">Only a super admin can approve or reject vendors.</div>}
          {canDecide && !pending && <div className="text-xs text-brand-gray-600 mb-4">This vendor is already {d.status}.</div>}
          {canDecide && pending && (
            <Section title="Verification checklist">
              {CHECKS.map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 text-xs text-white py-1 cursor-pointer">
                  <input type="checkbox" checked={!!checked[k]} onChange={(e) => setChecked((c) => ({ ...c, [k]: e.target.checked }))} />
                  {label}
                </label>
              ))}
              {rejecting && (
                <div className="mt-3">
                  <label className="text-xs text-white" htmlFor="reject-reason">Rejection reason (required)</label>
                  <textarea id="reject-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3}
                    className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white" />
                </div>
              )}
              <div className="flex justify-end gap-2 mt-4">
                <Button variant="secondary" onClick={() => navigate('/vendor-approvals')} disabled={busy}>Back</Button>
                {!rejecting ? (
                  <Button variant="danger" onClick={() => setRejecting(true)} disabled={busy}>Reject</Button>
                ) : (
                  <Button variant="danger" onClick={() => decide('rejected', reason.trim())} disabled={busy || !reasonOk}>Confirm reject</Button>
                )}
                <Button onClick={() => setConfirmApprove(true)} disabled={busy || !allChecked || !complete}>Approve</Button>
              </div>
            </Section>
          )}
          {confirmApprove && (
            <ConfirmDialog
              title="Approve this vendor?"
              message={`${d.business?.name || 'This vendor'} will go live and be visible to customers.`}
              confirmLabel="Approve"
              loading={busy}
              onCancel={() => setConfirmApprove(false)}
              // L-03: send a reason so the backend can persist what was verified.
              onConfirm={() => decide('approved', `Approved after checklist: ${CHECKS.map(([k]) => k).join(', ')}`)}
            />
          )}
        </>
      )}
    </div>
  );
}
