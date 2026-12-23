import { Link } from 'react-router-dom'
import SignupsChart from '../components/SignupsChart'
import { Button, Card, Loaded, Page, Table } from '../components/ui'
import { useCan } from '../auth/context'
import { ago, count, date, plural, rupees } from '../lib/format'
import { useLoad } from '../lib/useLoad'

const Tile = ({ label, value, note, to }) => (
  <Link to={to} className="flex flex-col gap-1.5 rounded-xl border border-line bg-white p-4.5 hover:border-ink2">
    <span className="text-[13px] text-ink2">{label}</span>
    <span className="font-head text-3xl font-bold">{value}</span>
    <span className="text-[13px] text-muted">{note}</span>
  </Link>
)

function ToCheck() {
  const d = useLoad('/admin/payments?view=waiting&page=1').data
  if (!d?.waiting && !d?.refunds) return null
  const what = [d.waiting && `${plural(d.waiting, 'plan payment')} to check`, d.refunds && `${plural(d.refunds, 'refund')} asked for`].filter(Boolean).join(', ')
  return <Link to={d.waiting ? '/payments' : '/payments?view=refunds'} className="flex min-h-11 items-center rounded-[10px] bg-[#fdf0c8] px-3.5 py-2.5 text-sm font-semibold text-[#7a4b05] underline underline-offset-2">{what}</Link>
}

export default function Dashboard() {
  const seesPayments = useCan('payments.read')
  const s = useLoad('/admin/summary')
  return (
    <Page title="Dashboard" sub="How KEPLIX is doing across all garages." action={<Button kind="plain" onClick={s.reload} busy={s.loading && !!s.data}>Refresh</Button>}>
      {seesPayments && <ToCheck />}
      <Loaded state={s}>
        {(d) => {
          const [, basic, full] = d.plans
          return (
            <>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(190px,100%),1fr))] gap-4">
                <Tile label="Garages signed up" value={count(d.total)} note={`${count(d.joinedThisWeek)} joined this week`} to="/garages" />
                <Tile label="Active in the last 7 days" value={count(d.activeThisWeek)} note="Someone used the app" to="/garages" />
                <Tile label="On trial" value={count(d.onTrial)} note={`${d.trialsEnding.length === 20 ? '20 or more' : count(d.trialsEnding.length)} end within 7 days`} to="/garages?status=trial" />
                <Tile label="On a paid plan" value={count(d.paying)} note={`${count(basic.garages)} Starter, ${count(full.garages)} Pro`} to="/garages?status=paid" />
                <Tile label="Paid plans at list price" value={rupees(d.listValuePaise)} note="Per month. Not money received" to="/plans" />
              </div>
              <Card title="Garages signed up, last 8 weeks"><SignupsChart weeks={d.signups} /></Card>
              <Card title="Trials ending within 7 days">
                {d.trialsEnding.length === 0 ? <p className="text-muted">No trial ends in the next 7 days.</p> : (
                  <Table label="Trials ending within 7 days" columns={[['Garage'], ['Owner'], ['Trial ends'], ['Days left', true], ['Last active']]}>
                    {d.trialsEnding.map((g) => (
                      <tr key={g.id}>
                        <td><Link to={`/garages/${g.id}`} className="font-semibold underline-offset-2 hover:underline">{g.name}</Link></td>
                        <td>{g.owner?.name ?? 'Not given'}</td>
                        <td>{date(g.trialEndsAt)}</td>
                        <td className="text-right tabular-nums">{plural(g.trialDaysLeft, 'day')}</td>
                        <td>{ago(g.lastActiveAt)}</td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Card>
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}
