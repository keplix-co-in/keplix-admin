import { Card, Page } from '../components/ui'

const INFO = {
  payments: ['Subscription payments', 'Match the UPI payments garages make for their plan, then switch the plan on.', 'KEPLIX does not record subscription payments yet. Until it does, check the payment yourself and change the plan on the garage page.'],
  support: ['Support', 'Read and answer questions garages send from the app.', 'The app has no way to send a support request yet.'],
  announcements: ['Announcements', 'Write a message that every garage, or some of them, sees in the app.', 'The app has no place to store or show announcements yet.'],
  settings: ['Platform settings', 'Trial length, UPI ID for subscriptions, maintenance mode and switches for new features.', 'These are fixed in the code or in the server settings today.'],
}

export default function NotReady({ page }) {
  const [title, what, why] = INFO[page]
  return <Page title={title} sub={what}><Card title="Not set up yet"><p className="text-ink2">{why}</p><p className="text-sm text-muted">It needs new tables in the database, so nothing is shown here instead of made-up numbers.</p></Card></Page>
}
