import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCan } from '../auth/context'
import { Button, Card, Field, Input, Loaded, Notice, Page, Pill, Select, StatusPill, Table, Textarea } from '../components/ui'
import { api } from '../lib/api'
import { ACTION, ago, changeText, count, date, dateTime, MODULE, PLAN, plural, ROLE, rupees } from '../lib/format'
import { useLoad } from '../lib/useLoad'

const PRICE = { free: 0, starter: 99900, business: 249900 }
const GST = { regular: 'Regular', composition: 'Composition', unregistered: 'Not registered' }

const Facts = ({ rows }) => (
  <dl className="flex flex-col text-sm">
    {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-t border-inner py-2.5 first:border-0"><dt className="text-ink2">{k}</dt><dd className="min-w-0 text-right font-semibold break-words">{v}</dd></div>)}
  </dl>
)

/** Fill in, check the sentence, confirm. The server refuses it if the garage changed since this page was loaded. */
function ActionForm({ title, ready, sentence, button, send, onDone, children }) {
  const [reason, setReason] = useState('')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ok = ready && reason.trim().length >= 3
  const go = async () => {
    setBusy(true)
    setError('')
    try {
      await send(reason.trim())
      setReason('')
      onDone()
    } catch (e) {
      setError(e.message)
      if (e.code === 'CHANGED' || e.code === 'SAME_PLAN' || e.code === 'ON_PAID_PLAN') onDone(true)
    }
    setAsking(false)
    setBusy(false)
  }
  return (
    <form className="flex flex-col gap-3 border-t border-inner pt-4 first:border-0 first:pt-0" onSubmit={(e) => { e.preventDefault(); setAsking(true) }}>
      <h3 className="font-semibold">{title}</h3>
      <fieldset disabled={asking} className="flex flex-col gap-3">
        {children}
        <Field label="Reason (kept in the audit log)"><Textarea rows={2} required minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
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

function Actions({ g, onDone }) {
  const canTrial = useCan('trial.extend') && g.status !== 'paid'
  const canPlan = useCan('plan.change')
  const [days, setDays] = useState('7')
  const [plan, setPlan] = useState('')
  const n = Number(days)
  if (!canTrial && !canPlan) return null
  return (
    <Card title="Actions">
      {canTrial && (
        <ActionForm title="Extend the trial" button="Extend the trial" ready={Number.isInteger(n) && n >= 1 && n <= 30} onDone={(failed) => onDone(failed ? '' : 'The trial was extended.')}
          sentence={`Give ${g.name} ${plural(n, 'more day')} of trial${g.status === 'trial' ? ', added to the days left' : ', starting today'}?`}
          send={(reason) => api(`/admin/garages/${encodeURIComponent(g.id)}/extend-trial`, { days: n, reason, expected: g.trialEndsAt })}>
          <Field label="Days (1 to 30)"><Input type="number" min={1} max={30} step={1} required value={days} onChange={(e) => setDays(e.target.value)} /></Field>
        </ActionForm>
      )}
      {canPlan && (
        <ActionForm title="Change the plan" button="Change the plan" ready={!!plan && plan !== g.plan} onDone={(failed) => { setPlan(''); onDone(failed ? '' : 'The plan was changed.') }}
          sentence={`Move ${g.name} from ${PLAN[g.plan]} to ${PLAN[plan]}? It works at once, and no payment is taken by this button.`}
          send={(reason) => api(`/admin/garages/${encodeURIComponent(g.id)}/plan`, { plan, reason, expected: g.plan })}>
          <Field label="New plan">
            <Select required value={plan} onChange={(e) => setPlan(e.target.value)}>
              <option value="">Choose a plan</option>
              {Object.keys(PLAN).filter((k) => k !== g.plan).map((k) => <option key={k} value={k}>{PLAN[k]}, {rupees(PRICE[k])} a month</option>)}
            </Select>
          </Field>
        </ActionForm>
      )}
    </Card>
  )
}

export default function GarageDetail() {
  const { id } = useParams()
  const s = useLoad(`/admin/garages/${encodeURIComponent(id)}`)
  const [done, setDone] = useState('')
  const back = <Link to="/garages" className="inline-flex min-h-11 items-center self-start text-sm font-semibold underline underline-offset-2">All garages</Link>
  if (!s.data) return <>{back}<Page title="Garage"><Loaded state={s}>{() => null}</Loaded></Page></>
  const g = s.data
  const of = (n, max) => (max == null ? count(n) : `${count(n)} of ${count(max)}`)
  return (
    <>
      {back}
      <Page title={g.name} sub={`Joined ${date(g.createdAt)}. Last active: ${ago(g.lastActiveAt).toLowerCase()}.`} action={<StatusPill garage={g} />}>
        {done && <Notice tone="good">{done}</Notice>}
        {s.error && <Notice tone="bad">{s.error.message}</Notice>}
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <Card title="Profile"><Facts rows={[['Owner', g.owner?.name ?? 'Not given'], ['Owner phone', g.owner?.phone ?? 'Not given'], ['Garage phone', g.phone || 'Not given'], ['City', g.city || 'Not given'], ['GST', GST[g.gstType] ?? g.gstType ?? 'Not given'], ['GSTIN', g.gstin || 'Not given']]} /></Card>
            <Card title="Plan"><Facts rows={[
              ['Plan', PLAN[g.plan]], ['List price', g.plan === 'free' ? 'None' : `${rupees(PRICE[g.plan])} a month`],
              ...(g.status === 'paid' ? [] : [[g.status === 'trial' ? 'Trial ends' : 'Trial ended', `${date(g.trialEndsAt)}${g.status === 'trial' ? ` (${plural(g.trialDaysLeft, 'day')} left)` : ''}`]]),
              ['Parts of the app', g.modules.map((m) => MODULE[m] ?? m).join(', ')],
            ]} /></Card>
            <Card title="Use this month"><Facts rows={[['Job cards', g.status === 'trial' ? `${count(g.usage.jobsThisMonth)} (no limit in the trial)` : of(g.usage.jobsThisMonth, g.usage.jobsIncluded)], ['Bills', count(g.usage.billsThisMonth)], ['Staff logins', of(g.logins, g.loginsIncluded)]]} /></Card>
          </div>
          <Actions key={g.plan + g.trialEndsAt} g={g} onDone={(msg) => { setDone(msg); s.reload() }} />
        </div>
        <Card title="Staff">
          <Table label="Staff" columns={[['Name'], ['Role'], ['Can sign in'], ['Last active']]} min={480}>
            {g.staff.map((m) => <tr key={m.id}><td className="font-semibold">{m.name ?? 'No name'}</td><td>{m.role}</td><td>{!m.active ? <Pill>Switched off</Pill> : m.canSignIn ? <Pill tone="good">Yes</Pill> : <Pill tone="warn">No PIN yet</Pill>}</td><td>{ago(m.lastActiveAt)}</td></tr>)}
          </Table>
        </Card>
        <Card title="Changes made by KEPLIX">
          {g.history.length === 0 ? <p className="text-muted">Nobody at KEPLIX has changed this garage.</p> : (
            <Table label="Changes made by KEPLIX" columns={[['When'], ['Who'], ['What'], ['Reason']]}>
              {g.history.map((h) => <tr key={h.id}><td className="whitespace-nowrap">{dateTime(h.at)}</td><td>{h.by.name}<span className="block text-[13px] text-muted">{ROLE[h.by.role]}</span></td><td>{ACTION[h.action] ?? h.action}<span className="block text-[13px] text-muted">{changeText(h)}</span></td><td>{h.reason}</td></tr>)}
            </Table>
          )}
        </Card>
      </Page>
    </>
  )
}
