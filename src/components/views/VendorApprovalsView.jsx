import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getVendorApprovals } from '../../services/vendorsApi';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import ErrorState from '../ui/ErrorState.jsx';

const STATUSES = ['pending', 'approved', 'rejected', 'suspended', 'all'];
const STATUS_BADGE = {
  pending: { label: 'Pending', color: '#facc15', bg: 'rgba(250,204,21,0.12)', border: 'rgba(250,204,21,0.3)' },
  approved: { label: 'Approved', color: '#4ade80', bg: 'rgba(74,222,128,0.12)', border: 'rgba(74,222,128,0.3)' },
  rejected: { label: 'Rejected', color: '#f87171', bg: 'rgba(248,113,113,0.12)', border: 'rgba(248,113,113,0.3)' },
  suspended: { label: 'Suspended', color: '#fb923c', bg: 'rgba(251,146,60,0.12)', border: 'rgba(251,146,60,0.3)' },
};
const INPUT = 'bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white';
const PAGE_SIZE = 20;

const EMPTY = { status: 'pending', from: '', to: '', city: '', onboarding: 'all', q: '' };

export default function VendorApprovalsView() {
  const [filters, setFilters] = useState(EMPTY);
  // Text boxes are applied after a short pause so each keystroke is not a request.
  const [applied, setApplied] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => { setApplied(filters); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [filters]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const res = await getVendorApprovals({
        ...applied,
        onboarding: applied.onboarding === 'all' ? '' : applied.onboarding,
        page,
        limit: PAGE_SIZE,
      });
      if (id !== reqId.current) return; // a newer request superseded this one
      setRows(res.data);
      setMeta(res.meta);
    } catch (e) {
      if (id === reqId.current) setError(e.message || 'Could not load vendors.');
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div>
      <h1 className="text-lg font-bold text-white mb-1">Vendor Approvals</h1>
      <p className="text-xs text-brand-gray-600 mb-4">Newest first. Open a vendor to check every detail and document before deciding.</p>

      <div className="flex flex-wrap items-end gap-3 mb-4">
        <label className="text-[10px] text-brand-gray-600 flex flex-col gap-1">Search
          <input aria-label="Search" placeholder="Business, owner, phone, email" value={filters.q} onChange={set('q')} className={`${INPUT} w-56`} />
        </label>
        <label className="text-[10px] text-brand-gray-600 flex flex-col gap-1">Status
          <select aria-label="Status" value={filters.status} onChange={set('status')} className={INPUT}>
            {STATUSES.map((s) => <option key={s} value={s} className="text-black">{s === 'all' ? 'All' : STATUS_BADGE[s].label}</option>)}
          </select>
        </label>
        <label className="text-[10px] text-brand-gray-600 flex flex-col gap-1">Joined from
          <input aria-label="Joined from" type="date" value={filters.from} onChange={set('from')} className={INPUT} />
        </label>
        <label className="text-[10px] text-brand-gray-600 flex flex-col gap-1">Joined to
          <input aria-label="Joined to" type="date" value={filters.to} onChange={set('to')} className={INPUT} />
        </label>
        <label className="text-[10px] text-brand-gray-600 flex flex-col gap-1">City
          <input aria-label="City" value={filters.city} onChange={set('city')} className={`${INPUT} w-32`} />
        </label>
        <label className="text-[10px] text-brand-gray-600 flex flex-col gap-1">Onboarding
          <select aria-label="Onboarding" value={filters.onboarding} onChange={set('onboarding')} className={INPUT}>
            <option value="all" className="text-black">All</option>
            <option value="complete" className="text-black">Complete</option>
            <option value="incomplete" className="text-black">Incomplete</option>
          </select>
        </label>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!error && loading && <div className="text-xs text-brand-gray-600 py-8">Loading vendors…</div>}
      {!error && !loading && rows.length === 0 && (
        <EmptyState title="No vendors match these filters" message="Try a different status or clear the search." />
      )}
      {!error && !loading && rows.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              {['Business', 'Owner', 'City', 'Joined', 'Status', 'Docs', 'Onboarding', ''].map((h) => (
                <TableHead key={h || 'open'}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="text-sm font-semibold text-white">{v.business || '—'}</TableCell>
                <TableCell className="text-xs text-brand-gray-800">{v.owner || '—'}</TableCell>
                <TableCell className="text-xs text-brand-gray-800">{v.city || '—'}</TableCell>
                <TableCell className="text-xs text-brand-gray-800">{v.joinedAt ? new Date(v.joinedAt).toLocaleDateString() : '—'}</TableCell>
                <TableCell><Badge config={STATUS_BADGE[v.status] || STATUS_BADGE.pending} size="sm" /></TableCell>
                <TableCell className="text-xs text-white">{v.documentsCount}</TableCell>
                <TableCell>
                  {v.onboardingComplete
                    ? <Badge label="Complete" color="#4ade80" bg="rgba(74,222,128,0.12)" size="sm" />
                    : <Badge label={`Missing ${v.missingCount}`} color="#f87171" bg="rgba(248,113,113,0.12)" size="sm" />}
                </TableCell>
                <TableCell>
                  <Link to={`/vendors/${v.id}/review`} aria-label={`Open ${v.business || 'vendor'}`}
                    className="py-1.5 px-3 rounded-lg text-[11px] font-semibold bg-white/10 text-white border border-white/10 hover:bg-white/15">
                    Open
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {!error && !loading && meta.totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 mt-4">
          <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Prev</Button>
          <span className="text-xs text-brand-gray-600 px-2">Page {meta.page} of {meta.totalPages} ({meta.total})</span>
          <Button variant="secondary" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= meta.totalPages}>Next</Button>
        </div>
      )}
    </div>
  );
}
