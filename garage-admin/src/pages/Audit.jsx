import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, Loaded, Notice, Page, Pill, Table } from '../components/ui'
import { api } from '../lib/api'
import { ACTION, changeText, dateTime, download, plural, ROLE, toCsv } from '../lib/format'
import { useLoad } from '../lib/useLoad'

function List({ first }) {
  const [extra, setExtra] = useState([])
  const [more, setMore] = useState(first.more)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const logs = [...first.logs, ...extra]
  const older = async () => {
    setBusy(true)
    setError('')
    try {
      const r = await api(`/admin/audit?before=${encodeURIComponent(logs.at(-1).at)}`)
      setExtra([...extra, ...r.logs])
      setMore(r.more)
    } catch (e) { setError(e.message) }
    setBusy(false)
  }
  const save = () => download('keplix-admin-audit.csv', toCsv([
    ['When', 'Who', 'Role', 'What', 'Garage', 'Change', 'Reason'],
    ...logs.map((l) => [dateTime(l.at), l.by.name, ROLE[l.by.role], ACTION[l.action] ?? l.action, l.garage?.name, changeText(l), l.reason]),
  ]))
  if (!logs.length) return <Card><p className="text-muted">Nothing has been changed from this panel yet. Plan and trial changes will show here.</p></Card>
  return (
    <Card title={`${plural(logs.length, 'change')} shown`} action={<Button kind="plain" onClick={save}>Export these as CSV</Button>}>
      <Table label="Audit log" min={820} columns={[['When'], ['Who'], ['What'], ['Garage'], ['Reason']]}>
        {logs.map((l) => (
          <tr key={l.id}>
            <td className="whitespace-nowrap">{dateTime(l.at)}</td>
            <td>{l.by.name}<span className="block text-[13px] text-muted">{ROLE[l.by.role]}</span></td>
            <td><Pill>{ACTION[l.action] ?? l.action}</Pill><span className="mt-1 block text-[13px] text-muted">{changeText(l)}</span></td>
            <td>{l.garage && <Link to={`/garages/${l.garage.id}`} className="font-semibold underline-offset-2 hover:underline">{l.garage.name}</Link>}</td>
            <td className="break-words">{l.reason}</td>
          </tr>
        ))}
      </Table>
      {error && <Notice tone="bad">{error}</Notice>}
      {more && <Button kind="plain" className="self-start" busy={busy} onClick={older}>Show older changes</Button>}
    </Card>
  )
}

export default function Audit() {
  const s = useLoad('/admin/audit')
  return <Page title="Audit log" sub="Every change made from this panel. Nobody can edit or delete an entry here."><Loaded state={s}>{(d) => <List first={d} />}</Loaded></Page>
}
