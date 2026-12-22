import { Link } from 'react-router-dom'
import { Card, Loaded, Page } from '../components/ui'
import { count, MODULE, plural, rupees } from '../lib/format'
import { useLoad } from '../lib/useLoad'

export default function Plans() {
  const s = useLoad('/admin/summary')
  return (
    <Page title="Plans" sub="What garages get today. Prices and limits are set in the app's code, so they cannot be edited here yet.">
      <Loaded state={s}>
        {(d) => (
          <div className="grid gap-4 md:grid-cols-3">
            {d.plans.map((p) => (
              <Card key={p.key} title={p.name}>
                <p><span className="font-head text-3xl font-bold">{rupees(p.pricePaise)}</span> <span className="text-sm text-ink2">a month</span></p>
                <ul className="flex flex-col text-sm [&>li]:border-t [&>li]:border-inner [&>li]:py-2.5">
                  <li>{p.modules.map((m) => MODULE[m] ?? m).join(', ')}</li>
                  <li>{p.jobs == null ? 'No limit on job cards' : `${count(p.jobs)} job cards a month after the trial`}</li>
                  <li>{p.logins == null ? 'No limit on staff logins' : plural(p.logins, 'staff login')}</li>
                </ul>
                <Link to={`/garages?plan=${p.key}`} className="mt-auto inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-2">{plural(p.garages, 'garage')} on {p.name}</Link>
              </Card>
            ))}
          </div>
        )}
      </Loaded>
    </Page>
  )
}
