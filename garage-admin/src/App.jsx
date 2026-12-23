import { Link, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/context'
import SignIn from './auth/SignIn'
import Layout from './components/Layout'
import { Card, Page } from './components/ui'
import Audit from './pages/Audit'
import Dashboard from './pages/Dashboard'
import GarageDetail from './pages/GarageDetail'
import Garages from './pages/Garages'
import NotReady from './pages/NotReady'
import Payments from './pages/Payments'
import Plans from './pages/Plans'
import Team from './pages/Team'

function Only({ perm, children }) {
  const { me } = useAuth()
  if (me.permissions.includes(perm)) return children
  return <Page title="Not for your role"><Card><p>Your role cannot open this page. Ask the founder if you need it.</p></Card></Page>
}

export default function App() {
  const { phase } = useAuth()
  if (phase !== 'in') return <SignIn />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="garages" element={<Garages />} />
        <Route path="garages/:id" element={<GarageDetail />} />
        <Route path="plans" element={<Plans />} />
        <Route path="payments" element={<Only perm="payments.read"><Payments /></Only>} />
        <Route path="team" element={<Only perm="team.read"><Team /></Only>} />
        <Route path="audit" element={<Only perm="audit.read"><Audit /></Only>} />
        {['support', 'announcements', 'settings'].map((p) => <Route key={p} path={p} element={<NotReady page={p} />} />)}
        <Route path="*" element={<Page title="Page not found"><Card><Link to="/" className="inline-flex min-h-11 items-center font-semibold underline">Go to the dashboard</Link></Card></Page>} />
      </Route>
    </Routes>
  )
}
