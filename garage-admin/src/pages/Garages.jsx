import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, Card, Field, Input, Loaded, Page, Select, StatusPill, Table } from '../components/ui'
import { ago, count, PLAN, plural } from '../lib/format'
import { useLoad } from '../lib/useLoad'

export default function Garages() {
  // plan and status live in the address so a link can open them; the search text does not, because it can be a phone number
  const [params, setParams] = useSearchParams()
  const plan = params.get('plan') ?? ''
  const status = params.get('status') ?? ''
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => {
    const t = setTimeout(() => { setQ(text.trim()); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [text])
  const set = (key, v) => {
    const next = new URLSearchParams(params)
    if (v) next.set(key, v)
    else next.delete(key)
    setParams(next, { replace: true })
    setPage(1)
  }
  const ask = new URLSearchParams({ page: String(page), ...(q && { q }), ...(PLAN[plan] && { plan }), ...(['trial', 'paid', 'free'].includes(status) && { status }) })
  const s = useLoad(`/admin/garages?${ask}`)
  const filtered = !!(q || plan || status)
  return (
    <Page title="Garages" sub="Every garage that has signed up, newest first.">
      <Card>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_1fr_1fr]">
          <Field label="Search"><Input type="search" maxLength={80} placeholder="Garage, owner, city, phone or GSTIN" value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <Field label="Plan"><Select value={plan} onChange={(e) => set('plan', e.target.value)}><option value="">All plans</option>{Object.entries(PLAN).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          <Field label="Status"><Select value={status} onChange={(e) => set('status', e.target.value)}><option value="">All</option><option value="trial">On trial</option><option value="paid">Paid plan</option><option value="free">No plan, trial over</option></Select></Field>
        </div>
      </Card>
      <Loaded state={s}>
        {(d) => (
          <Card title={plural(d.total, 'garage')}>
            {d.garages.length === 0 ? <p className="text-muted">{filtered ? 'No garage matches. Try fewer words or clear a filter.' : 'No garage has signed up yet.'}</p> : (
              <Table label="Garages" min={860} columns={[['Garage'], ['Owner'], ['City'], ['Plan'], ['Status'], ['Trial left', true], ['Staff logins', true], ['Last active']]}>
                {d.garages.map((g) => (
                  <tr key={g.id}>
                    <td><Link to={`/garages/${g.id}`} className="font-semibold underline-offset-2 hover:underline">{g.name}</Link></td>
                    <td>{g.owner?.name ?? 'Not given'}{g.owner?.phone && <span className="block text-[13px] text-muted tabular-nums">{g.owner.phone}</span>}</td>
                    <td>{g.city || 'Not given'}</td>
                    <td>{PLAN[g.plan]}</td>
                    <td><StatusPill garage={g} /></td>
                    <td className="text-right tabular-nums">{g.status === 'trial' ? plural(g.trialDaysLeft, 'day') : 'None'}</td>
                    <td className="text-right tabular-nums">{g.loginsIncluded == null ? count(g.logins) : `${g.logins} of ${g.loginsIncluded}`}</td>
                    <td>{ago(g.lastActiveAt)}</td>
                  </tr>
                ))}
              </Table>
            )}
            {d.pages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-inner pt-3">
                <span className="text-sm text-ink2">Page {d.page} of {count(d.pages)}</span>
                <span className="flex gap-2">
                  <Button kind="plain" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                  <Button kind="plain" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next</Button>
                </span>
              </div>
            )}
          </Card>
        )}
      </Loaded>
    </Page>
  )
}
