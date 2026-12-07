import React, { useCallback, useEffect, useRef, useState } from 'react';
import { listSubscriptionRefunds, markRefunded, declineRefund } from '../../../services/subscriptionsApi';
import { isSuperAdmin } from '../../../services/authApi';
import Button from '../../ui/Button.jsx';
import Modal from '../../ui/Modal.jsx';
import Spinner from '../../ui/Spinner.jsx';
import ErrorState from '../../ui/ErrorState.jsx';
import { useToast } from '../../ui/toastContext.js';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/table';
import { inputClass, formatInr, formatDate, reasonError, refundError } from './shared.js';

const FILTERS = ['requested', 'refunded', 'declined'];

// Owner decision 2026-12-05: direct UPI, no gateway. Keplix never sends a
// refund itself; the owner pays from the bank/UPI app and records it here.
function MarkRefundedDialog({ row, onClose, onDone }) {
  const toast = useToast();
  const [amount, setAmount] = useState(String(row.amount));
  const [ref, setRef] = useState('');
  const [takeBack, setTakeBack] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    const bad = refundError({ amount, paid: row.amount, ref });
    if (bad) return setError(bad);
    setBusy(true);
    setError('');
    try {
      await markRefunded(row.id, { refund_amount: Number(amount), refund_ref: ref.trim(), take_back_days: takeBack });
      toast.success('Refund recorded.');
      onDone();
    } catch (err) {
      setError(err.message || 'Failed to record refund.');
      setBusy(false);
    }
  };
  return (
    <Modal title="Mark refunded" width="w-[440px]" closeOnBackdrop={!busy} onClose={busy ? undefined : onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div role="note" className="rounded-xl border border-[rgba(255,153,68,0.25)] bg-[rgba(255,153,68,0.06)] px-3 py-2 text-xs text-[#ff9944]">
          Keplix does not send refunds automatically. Send the money from your bank/UPI app first, then record it here.
        </div>
        <label className="text-xs font-semibold text-white/60" htmlFor="refund-amount">Refund amount (max {formatInr(row.amount)})</label>
        <input id="refund-amount" type="number" step="any" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <label className="text-xs font-semibold text-white/60" htmlFor="refund-ref">Refund reference (bank/UPI ref of the money you sent)</label>
        <input id="refund-ref" className={inputClass} value={ref} onChange={(e) => setRef(e.target.value)} />
        <label className="flex items-center gap-2 text-sm text-white/80">
          <input type="checkbox" checked={takeBack} onChange={(e) => setTakeBack(e.target.checked)} />
          Take back the 30 days
        </label>
        {error && <div role="alert" className="rounded-xl bg-red-500/10 border border-red-500/30 px-3 py-2 text-sm text-red-300">{error}</div>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" loading={busy}>Record refund</Button>
        </div>
      </form>
    </Modal>
  );
}

function DeclineDialog({ row, onClose, onDone }) {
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
      await declineRefund(row.id, reason.trim());
      toast.success('Refund declined.');
      onDone();
    } catch (err) {
      setError(err.message || 'Failed to decline.');
      setBusy(false);
    }
  };
  return (
    <Modal title="Decline refund" width="w-[440px]" closeOnBackdrop={!busy} onClose={busy ? undefined : onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="text-xs font-semibold text-white/60" htmlFor="decline-reason">Reason (3 to 300 characters)</label>
        <textarea id="decline-reason" rows={3} className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} />
        {error && <div role="alert" className="rounded-xl bg-red-500/10 border border-red-500/30 px-3 py-2 text-sm text-red-300">{error}</div>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" loading={busy}>Decline</Button>
        </div>
      </form>
    </Modal>
  );
}

// onChanged: lets the page refresh its Payments list after a refund is marked or declined.
export default function RefundRequestsPanel({ onChanged } = {}) {
  const canEdit = isSuperAdmin();
  const [status, setStatus] = useState('requested');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [marking, setMarking] = useState(null);
  const [declining, setDeclining] = useState(null);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    setError('');
    try {
      const data = await listSubscriptionRefunds(status);
      if (mine === seq.current) setRows(data);
    } catch (err) {
      if (mine === seq.current) setError(err?.message || 'Failed to load.');
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [status]);
  useEffect(() => { load(); }, [load]);
  const done = () => { setMarking(null); setDeclining(null); load(); onChanged?.(); };

  return (
    <section className="mb-8" aria-label="Refund requests">
      <h3 className="font-syne text-lg font-bold mb-3">Refund requests</h3>
      <div className="flex gap-2 mb-3" role="group" aria-label="Filter refunds by status">
        {FILTERS.map((s) => (
          <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border capitalize ${status === s ? 'bg-brand-red text-white border-brand-red' : 'text-white/60 border-white/10 hover:text-white'}`}>
            {s}
          </button>
        ))}
      </div>
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={load} /> : !rows.length ? (
        <p className="text-sm text-white/40">No {status} refunds.</p>
      ) : (
        <div className="bg-brand-gray-100 rounded-[20px] border border-white/5 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Garage</TableHead><TableHead>Paid</TableHead><TableHead>Method</TableHead>
                <TableHead>UTR</TableHead><TableHead>Paid on</TableHead><TableHead>Reason</TableHead>
                <TableHead>Requested</TableHead>
                {status === 'refunded' && <><TableHead>Refunded</TableHead><TableHead>Bank ref</TableHead><TableHead>Refunded on</TableHead></>}
                {status === 'declined' && <TableHead>Decline reason</TableHead>}
                {canEdit && status === 'requested' && <TableHead>Action</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <div className="font-semibold">{r.vendor_name}</div>
                    <div className="text-xs text-white/50">{r.vendor_email}</div>
                  </TableCell>
                  <TableCell>{formatInr(r.amount)}</TableCell>
                  <TableCell>{r.method}</TableCell>
                  <TableCell className="font-mono">{r.utr || '—'}</TableCell>
                  <TableCell>{formatDate(r.paid_at)}</TableCell>
                  <TableCell>{r.refund_reason || '—'}</TableCell>
                  <TableCell>{formatDate(r.refund_requested_at)}</TableCell>
                  {status === 'refunded' && (
                    <>
                      <TableCell>{r.refund_amount != null ? formatInr(r.refund_amount) : '—'}</TableCell>
                      <TableCell className="font-mono">{r.refund_ref || '—'}</TableCell>
                      <TableCell>{formatDate(r.refunded_at)}</TableCell>
                    </>
                  )}
                  {status === 'declined' && <TableCell>{r.refund_decline_reason || '—'}</TableCell>}
                  {canEdit && status === 'requested' && (
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => setMarking(r)} aria-label={`Mark refunded ${r.id}`}>Mark refunded</Button>
                        <Button size="sm" variant="secondary" onClick={() => setDeclining(r)} aria-label={`Decline ${r.id}`}>Decline</Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {marking && <MarkRefundedDialog row={marking} onClose={() => setMarking(null)} onDone={done} />}
      {declining && <DeclineDialog row={declining} onClose={() => setDeclining(null)} onDone={done} />}
    </section>
  );
}
