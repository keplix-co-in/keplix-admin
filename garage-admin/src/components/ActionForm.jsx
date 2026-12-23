import { useState } from 'react'
import { Button, Field, Notice, Textarea } from './ui'

/**
 * Fill in, check the sentence, confirm. The server refuses it if things changed since this page was loaded.
 * reasonLabel null = no reason is asked. onDone(message) = refused because something changed, so reload.
 */
export default function ActionForm({ title, ready = true, sentence, button, send, onDone, children, reasonLabel = 'Reason (kept in the audit log)' }) {
  const [reason, setReason] = useState('')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ok = ready && (!reasonLabel || reason.trim().length >= 3)
  const go = async () => {
    setBusy(true)
    setError('')
    try {
      await send(reason.trim())
      setReason('')
      onDone()
    } catch (e) {
      setError(e.message)
      if (e.status === 409) onDone(e.message)
    }
    setAsking(false)
    setBusy(false)
  }
  return (
    <form className="flex flex-col gap-3 border-t border-inner pt-4 first:border-0 first:pt-0" onSubmit={(e) => { e.preventDefault(); setAsking(true) }}>
      <h3 className="font-semibold">{title}</h3>
      <fieldset disabled={asking} className="flex flex-col gap-3">
        {children}
        {reasonLabel && <Field label={reasonLabel}><Textarea rows={2} required minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>}
      </fieldset>
      {error && <Notice tone="bad">{error}</Notice>}
      {!asking ? <Button type="submit" kind="plain" disabled={!ok} className="self-start">{button}</Button> : (
        <div role="alertdialog" aria-label={title} className="flex flex-col gap-3 rounded-[10px] bg-page p-3.5">
          <p className="text-sm font-semibold">{sentence}</p>
          <div className="flex flex-wrap gap-2"><Button onClick={go} busy={busy} autoFocus>Yes, {button.toLowerCase()}</Button><Button kind="plain" disabled={busy} onClick={() => setAsking(false)}>Go back</Button></div>
        </div>
      )}
    </form>
  )
}
