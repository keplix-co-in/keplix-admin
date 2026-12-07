import { useState } from 'react';
import ConfirmDialog from './ConfirmDialog.jsx';

// L-12: replaces window.prompt for destructive admin actions that need an
// audit-log reason. Wraps ConfirmDialog; the reason is required and capped at
// 500 chars to match the backend limit (L-11).
export const REASON_MAX = 500;

export default function ReasonConfirmDialog({
  title,
  message,
  confirmLabel,
  danger = true,
  loading = false,
  error = '',
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const missing = !reason.trim();

  return (
    <ConfirmDialog
      title={title}
      confirmLabel={confirmLabel}
      danger={danger}
      loading={loading}
      onCancel={onCancel}
      onConfirm={() => {
        setTouched(true);
        if (missing) return;
        onConfirm(reason.trim());
      }}
      message={
        <div className="space-y-3">
          <p>{message}</p>
          <label className="block text-xs text-white/60" htmlFor="reason-confirm-input">
            Reason (audit log, required)
          </label>
          <textarea
            id="reason-confirm-input"
            value={reason}
            maxLength={REASON_MAX}
            rows={3}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-lg bg-white/5 border border-white/10 p-2 text-sm text-white"
          />
          <div className="text-[11px] text-white/40 text-right">{reason.length}/{REASON_MAX}</div>
          {touched && missing && <p className="text-xs text-red-300">A reason is required.</p>}
          {error && <p className="text-xs text-red-300">{error}</p>}
        </div>
      }
    />
  );
}
