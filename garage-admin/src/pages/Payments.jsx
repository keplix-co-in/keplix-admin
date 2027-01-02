import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCan } from '../auth/context'
import ActionForm from '../components/ActionForm'
import { Button, Card, Field, Input, Loaded, Notice, Page, Pill } from '../components/ui'
import { api } from '../lib/api'
import { count, date, dateTime, PLAN, plural, rupees } from '../lib/format'
import { useLoad } from '../lib/useLoad'

const VIEWS = { waiting: 'To check', refunds: 'Refunds asked', all: 'All payments' }
const EMPTY = { waiting: 'No payment is waiting to be checked.', refunds: 'Nobody has asked for a refund.', all: 'No garage has paid for a plan yet.' }

function State({ p }) {
  if (p.refundStatus === 'done') return <Pill>Refunded</Pill>
  if (p.refundStatus === 'asked') return <Pill tone="warn">Refund asked</Pill>
  if (p.status === 'paid') return <Pill tone="good">Approved</Pill>
  if (p.status === 'rejected') return <Pill tone="bad">Refused</Pill>
  return <Pill tone="warn">To check</Pill>
}

/** Paid on Razorpay's page: the money is already with Razorpay, so there is no UTR to look for in the bank. */
const isOnline = (p) => p.method === 'online'

const Fact = ({ label, children }) => <div className="min-w-0"><dt className="text-[13px] text-muted">{label}</dt><dd className="font-semibold break-words">{children}</dd></div>

function RefundForm({ p, post, onDone }) {
  const [amount, setAmount] = useState(String(p.amountPaise / 100))
  const [ref, setRef] = useState('')
  const [back, setBack] = useState(true)
  const paise = /^\d+(\.\d{1,2})?$/.test(amount.trim()) ? Math.round(Number(amount) * 100) : 0
  return (
    <ActionForm title="Record a refund" button="Record the refund" reasonLabel="Note (kept in the audit log)" onDone={(failed) => onDone(failed || 'The refund was recorded.', !!failed)}
      ready={paise >= 1 && paise <= p.amountPaise && ref.trim().length >= 6}
      sentence={`Have you already sent ${rupees(paise)} back to ${p.garage.name}? This only records it, it does not send money. ${back ? 'The days this payment gave are taken away.' : 'The garage keeps its days.'}`}
      send={(note) => post('refunded', { amountPaise: paise, ref: ref.trim(), takeBackDays: back, note })}>
      <p className="text-sm text-ink2">{isOnline(p) ? 'Refund this payment in the Razorpay dashboard first, so the money goes back the way it came. Then write it down here.' : 'Send the money from your bank or UPI app first, then write it down here.'}</p>
      <Field label={`Amount in rupees (up to ${rupees(p.amountPaise)})`}><Input inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      <Field label={isOnline(p) ? 'Razorpay reference of the refund (starts with rfnd_)' : 'Bank or UPI reference of the refund'}><Input required minLength={6} maxLength={40} value={ref} onChange={(e) => setRef(e.target.value)} autoComplete="off" /></Field>
      <label className="flex min-h-11 items-center gap-2.5 text-sm font-semibold"><input type="checkbox" className="size-5" checked={back} onChange={(e) => setBack(e.target.checked)} />Take back the days this payment gave</label>
    </ActionForm>
  )
}

function Payment({ p, onDone }) {
  const review = useCan('payments.review')
  const post = (what, body = {}) => api(`/admin/payments/${encodeURIComponent(p.id)}/${what}`, body)
  const pending = p.status === 'pending_check'
  const refundable = p.status === 'paid' && p.refundStatus !== 'done'
  const asked = p.refundStatus === 'asked'
  const online = isOnline(p)
  const refund = <RefundForm p={p} post={post} onDone={onDone} />
  return (
    <Card title={<Link to={`/garages/${p.garage.id}`} className="underline-offset-2 hover:underline">{p.garage.name}</Link>} action={<State p={p} />}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
        <Fact label={pending && !online ? 'Amount to look for' : 'Amount'}>{rupees(p.amountPaise)}</Fact>
        <Fact label={online ? 'Razorpay payment' : 'UTR'}><span className="tabular-nums">{online ? p.paymentId : p.utr}</span></Fact>
        <Fact label="Plan">{PLAN[p.plan] ?? p.plan}</Fact>
        <Fact label="Sent">{dateTime(p.submittedAt)}</Fact>
        <Fact label="GST inside the amount">{rupees(p.gstPaise)}</Fact>
        <Fact label="KEPLIX reference">{p.ref}</Fact>
        <Fact label="GSTIN">{p.garage.gstin || 'Not given'}</Fact>
        {p.periodTo && <Fact label="Paid for">{date(p.periodFrom)} to {date(p.periodTo)}</Fact>}
      </dl>
      {pending && p.earlierRejected > 0 && <Notice>{plural(p.earlierRejected, 'earlier payment')} from this garage {p.earlierRejected === 1 ? 'was' : 'were'} refused. Look carefully.</Notice>}
      {pending && p.checkUntil && <p className="text-sm text-ink2">The plan is open for this garage until {dateTime(p.checkUntil)} while you check.</p>}
      {p.rejectReason && <p className="text-sm text-ink2">Refused: {p.rejectReason}</p>}
      {p.refundReason && <p className="text-sm text-ink2">Asked for a refund on {date(p.refundAskedAt)}: {p.refundReason}</p>}
      {p.refundStatus === 'done' && <p className="text-sm text-ink2">{rupees(p.refundPaise)} sent back on {date(p.refundedAt)}, reference {p.refundRef}.</p>}
      {p.refundStatus === 'declined' && <p className="text-sm text-ink2">Refund not given: {p.refundAnswer}</p>}
      {p.reviewedBy && <p className="text-[13px] text-muted">Checked by {p.reviewedBy}, {dateTime(p.reviewedAt)}</p>}
      {review && pending && (
        <div className="grid items-start gap-5 border-t border-inner pt-4 md:grid-cols-2 md:[&>form]:border-0 md:[&>form]:pt-0">
          <ActionForm title={online ? 'Start the plan' : 'The money arrived'} button="Approve the payment" reasonLabel={null} onDone={(failed) => onDone(failed || 'The payment was approved and the plan is on.', !!failed)}
            sentence={`${online ? `Does the Razorpay dashboard show payment ${p.paymentId} of ${rupees(p.amountPaise)} as captured and not refunded?` : `Did you see ${rupees(p.amountPaise)} with UTR ${p.utr} in the KEPLIX bank account?`} ${p.garage.name} gets one month of ${PLAN[p.plan]}.`} send={() => post('approve')}>
            <p className="text-sm text-ink2">{online ? 'This payment came through Razorpay but could not start the plan by itself. Find it in the Razorpay dashboard first.' : 'Find this UTR and this exact amount in your bank app first.'}</p>
          </ActionForm>
          <ActionForm title={online ? 'Do not start the plan' : 'The money did not arrive'} button="Refuse the payment" reasonLabel="Reason (the garage sees this)" onDone={(failed) => onDone(failed || 'The payment was refused.', !!failed)}
            sentence={`Refuse this payment from ${p.garage.name}? ${online ? 'Refund it in the Razorpay dashboard first. ' : ''}The garage is told, and the plan stops being open while checking.`} send={(reason) => post('reject', { reason })} />
        </div>
      )}
      {review && refundable && asked && (
        <div className="grid items-start gap-5 border-t border-inner pt-4 md:grid-cols-2 md:[&>form]:border-0 md:[&>form]:pt-0">
          {refund}
          <ActionForm title="Do not refund" button="Decline the refund" reasonLabel="Reason (the garage sees this)" onDone={(failed) => onDone(failed || 'The refund was declined.', !!failed)}
            sentence={`Tell ${p.garage.name} that there is no refund? Our terms promise a full refund when it is asked for within 7 days.`} send={(reason) => post('refund-declined', { reason })} />
        </div>
      )}
      {review && refundable && !asked && <details className="border-t border-inner pt-2"><summary className="flex min-h-11 items-center text-sm font-semibold underline underline-offset-2">Record a refund, for example when they paid twice</summary><div className="pt-2">{refund}</div></details>}
    </Card>
  )
}

export default function Payments() {
  const [params, setParams] = useSearchParams()
  const view = Object.hasOwn(VIEWS, params.get('view') ?? '') ? params.get('view') : 'waiting'
  const [page, setPage] = useState(1)
  const [done, setDone] = useState(null)
  const s = useLoad(`/admin/payments?view=${view}&page=${page}`)
  const go = (v) => { setParams(v === 'waiting' ? {} : { view: v }, { replace: true }); setPage(1); setDone(null) }
  const after = (text, bad) => {
    setDone({ text, bad })
    // the last payment on a later page just left this list
    if (page > 1 && s.data?.payments.length === 1) setPage(page - 1)
    else s.reload()
  }
  const n = { waiting: s.data?.waiting, refunds: s.data?.refunds }
  return (
    <Page title="Plan payments" sub="Razorpay payments start the plan by themselves. Check the ones waiting here: match a UTR with the bank, or a Razorpay payment with its dashboard." action={<Button kind="plain" onClick={s.reload} busy={s.loading && !!s.data}>Refresh</Button>}>
      <div role="group" aria-label="Which payments" className="flex flex-wrap gap-2">
        {Object.entries(VIEWS).map(([k, label]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => go(k)} className={`min-h-11 rounded-[10px] border px-4 text-sm font-semibold ${view === k ? 'border-ink bg-ink text-white' : 'border-strong bg-white hover:bg-page'}`}>{label}{n[k] ? ` (${count(n[k])})` : ''}</button>)}
      </div>
      {done && <Notice tone={done.bad ? 'bad' : 'good'}>{done.text}</Notice>}
      <Loaded state={s}>
        {(d) => (
          <>
            <Card title="This month"><dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3"><Fact label="Received">{rupees(d.month.receivedPaise)}</Fact><Fact label="GST inside it">{rupees(d.month.gstPaise)}</Fact><Fact label="Sent back">{rupees(d.month.refundedPaise)}</Fact></dl></Card>
            {d.payments.length === 0 && <Card><p className="text-muted">{EMPTY[view]}</p></Card>}
            {d.payments.map((p) => <Payment key={p.id + p.status + p.refundStatus} p={p} onDone={after} />)}
            {d.pages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-ink2">Page {d.page} of {count(d.pages)}</span>
                <span className="flex gap-2"><Button kind="plain" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><Button kind="plain" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next</Button></span>
              </div>
            )}
          </>
        )}
      </Loaded>
    </Page>
  )
}
