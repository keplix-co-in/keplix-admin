import { Card, Loaded, Page, Pill, Table } from '../components/ui'
import { ROLE } from '../lib/format'
import { useLoad } from '../lib/useLoad'

// Same table as the server (garage-os-backend/src/modules/admin/access.ts), which is what decides.
const CAN = [
  ['See garages, plans and use', ['founder', 'finance', 'support']],
  ['Extend a trial', ['founder', 'support']],
  ['Change a plan', ['founder']],
  ['Read the audit log', ['founder', 'finance']],
  ['See this page', ['founder']],
]

export default function Team() {
  const s = useLoad('/admin/team')
  return (
    <Page title="KEPLIX team" sub="Who can open this panel and what each role can do.">
      <Loaded state={s}>
        {(d) => (
          <Card title="People">
            <Table label="People" columns={[['Name'], ['Role']]} min={300}>{d.team.map((t, i) => <tr key={i}><td className="font-semibold">{t.name} {t.you && <Pill tone="info">You</Pill>}</td><td>{ROLE[t.role]}</td></tr>)}</Table>
            <p className="text-sm text-muted">People are added and removed in the server settings (PLATFORM_ADMINS), not here. That way nobody can give themselves access from a browser.</p>
          </Card>
        )}
      </Loaded>
      <Card title="What each role can do">
        <Table label="What each role can do" columns={[['Permission'], ...Object.values(ROLE).map((r) => [r])]} min={480}>
          {CAN.map(([label, roles]) => <tr key={label}><td className="font-semibold">{label}</td>{Object.keys(ROLE).map((r) => <td key={r}>{roles.includes(r) ? <Pill tone="good">Yes</Pill> : <span className="text-muted">No</span>}</td>)}</tr>)}
        </Table>
      </Card>
    </Page>
  )
}
