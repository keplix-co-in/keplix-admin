import { Card, Page } from '../components/ui'

const INFO = {
  support: ['Support', 'Read and answer questions garages send from the app.', 'The app has no way to send a support request yet.'],
  announcements: ['Announcements', 'Write a message that every garage, or some of them, sees in the app.', 'The app has no place to store or show announcements yet.'],
  settings: ['Platform settings', 'Trial length, the UPI ID garages pay to, maintenance mode and switches for new features.', 'These are fixed in the code or in the server settings today.'],
}

export default function NotReady({ page }) {
  const [title, what, why] = INFO[page]
  return <Page title={title} sub={what}><Card title="Not set up yet"><p className="text-ink2">{why}</p><p className="text-sm text-muted">It needs new tables in the database, so nothing is shown here instead of made-up numbers.</p></Card></Page>
}
