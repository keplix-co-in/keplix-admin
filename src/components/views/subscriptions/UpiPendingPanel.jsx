import React, { useCallback, useEffect, useRef, useState } from 'react';
import { listPendingUpi, approveUpiPayment, rejectUpiPayment } from '../../../services/subscriptionsApi';
import { isSuperAdmin } from '../../../services/authApi';
import Button from '../../ui/Button.jsx';
import Modal from '../../ui/Modal.jsx';
import Spinner from '../../ui/Spinner.jsx';
import ErrorState from '../../ui/ErrorState.jsx';
import { useToast } from '../../ui/toastContext.js';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/table';
import { inputClass, formatInr, formatDateTime, reasonError, REJECT_QUICK_PICKS } from './shared.js';

// Owner decision 2026-12-05: garages pay by direct UPI with no gateway, so
// nothing proves the amount automatically (a garage can edit 999 to 9 in its UPI
// app). The owner checks every UTR + amount against the bank statement here
// before approving; the dialogs below are deliberately explicit about that.

function ApproveDialog({ row, onClose, onDone }) {
  const toast = useToast();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await approveUpiPayment(row.id);
      toast.success('Payment approved.');
      onDone();
    } catch (err) {
      setError(err.message || 'Failed to approve.');
      setBusy(false);
    }
  };
  return (
    <Modal title="Approve UPI payment" width="w-[440px]" closeOnBackdrop={!busy} onClose={busy ? undefined : onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-white/80">
          Approve only if your bank statement shows UTR <strong>{row.utr}</strong> for exactly {formatInr(row.expected_amount)}.
        </p>
        <label className="flex items-center gap-2 text-sm text-white/80">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          I checked the bank statement
        </label>
        {error && <div role="alert" className="rounded-xl bg-red-500/10 border border-red-500/30 px-3 py-2 text-sm text-red-300">{error}</div>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} loading={busy} disabled={!checked || busy}>Approve</Button>
        </div>
      </div>
    </Modal>
  );
}

function RejectDialog({ row, onClose, onDone }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    const bad = reasonError(reason);
    if (bad) return setError(bad);
    setBusy(true);
    setError('');
    try {
      await rejectUpiPayment(row.id, reason.trim());
      toast.success('Payment rejected.');
      onDone();
    } catch (err) {
      setError(err.message || 'Failed to reject.');
      setBusy(false);
    }
  };
  return (
    <Modal title="Reject UPI payment" width="w-[440px]" closeOnBackdrop={!busy} onClose={busy ? undefined : onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-xs text-white/60">Rejecting takes back any provisional access at once.</p>
        <div className="flex flex-wrap gap-2">
          {REJECT_QUICK_PICKS.map((q) => (
            <button key={q} type="button" onClick={() => setReason(q)}
              className="px-2.5 py-1 rounded-lg text-xs border border-white/10 text-white/70 hover:text-white">{q}</button>
          ))}
        </div>
        <label className="text-xs font-semibold text-white/60" htmlFor="upi-reject-reason">Reason (3 to 300 characters)</label>
        <textarea id="upi-reject-reason" rows={3} className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} />
        {error && <div role="alert" className="rounded-xl bg-red-500/10 border border-red-500/30 px-3 py-2 text-sm text-red-300">{error}</div>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" loading={busy}>Reject</Button>
        </div>
      </form>
    </Modal>
  );
}

function CopyUtr({ utr }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(utr);
      toast.success('UTR copied.');
    } catch {
      toast.error('Could not copy.');
    }
  };
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-mono">{utr}</span>
      <button type="button" onClick={copy} aria-label={`Copy UTR ${utr}`} className="text-xs text-white/50 hover:text-white underline">Copy</button>
    </span>
  );
}

// onChanged: lets the page refresh its other lists (Payments, Garages) after an approve/reject.
export default function UpiPendingPanel({ onChanged } = {}) {
  const canEdit = isSuperAdmin();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approving, setApproving] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    setError('');
    try {
      const data = await listPendingUpi();
      if (mine === seq.current) setRows(data);
    } catch (err) {
      if (mine === seq.current) setError(err?.code === 'SESSION_EXPIRED' ? 'Your session has expired. Please log in again.' : err?.message || 'Failed to load.');
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  const done = () => { setApproving(null); setRejecting(null); load(); onChanged?.(); };

  return (
    <section className="mb-8" aria-label="UPI payments to check">
      <div className="flex items-center gap-3 mb-3">
        <h3 className="font-syne text-lg font-bold">UPI payments to check</h3>
        <span data-testid="upi-count" aria-label={`${rows.length} pending`} className="px-2 py-0.5 rounded-full text-xs font-bold bg-brand-red text-white">{rows.length}</span>
      </div>
      {!canEdit && (
        <div className="mb-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-white/60">
          Only a super admin can approve or reject. You can view the list here.
        </div>
      )}
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={load} /> : !rows.length ? (
        <p className="text-sm text-white/40">Nothing waiting for a check.</p>
      ) : (
        <div className="bg-brand-gray-100 rounded-[20px] border border-white/5 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Garage</TableHead><TableHead>Order ref</TableHead><TableHead>Expected</TableHead>
                <TableHead>UTR</TableHead><TableHead>Submitted</TableHead><TableHead>Access</TableHead>
                <TableHead>Prior rejections</TableHead>
                {canEdit && <TableHead>Action</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id} data-testid={`upi-row-${r.id}`} className={r.prior_rejections > 0 ? 'bg-red-500/10' : ''}>
                  <TableCell>
                    <div className="font-semibold">{r.vendor_name}</div>
                    <div className="text-xs text-white/50">{r.vendor_email}</div>
                    <div className="text-xs text-white/50">{r.vendor_phone}</div>
                  </TableCell>
                  <TableCell className="font-mono">{r.order_ref}</TableCell>
                  <TableCell><span className="text-xl font-bold">{formatInr(r.expected_amount)}</span></TableCell>
                  <TableCell><CopyUtr utr={r.utr} /></TableCell>
                  <TableCell>{formatDateTime(r.submitted_at)}</TableCell>
                  <TableCell>
                    {r.provisional_until
                      ? `Plan on until ${formatDateTime(r.provisional_until)}`
                      : 'No provisional access'}
                  </TableCell>
                  <TableCell>{r.prior_rejections > 0 ? <strong className="text-red-300">{r.prior_rejections}</strong> : 0}</TableCell>
                  {canEdit && (
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => setApproving(r)} aria-label={`Approve ${r.order_ref}`}>Approve</Button>
                        <Button size="sm" variant="secondary" onClick={() => setRejecting(r)} aria-label={`Reject ${r.order_ref}`}>Reject</Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {approving && <ApproveDialog row={approving} onClose={() => setApproving(null)} onDone={done} />}
      {rejecting && <RejectDialog row={rejecting} onClose={() => setRejecting(null)} onDone={done} />}
    </section>
  );
}
