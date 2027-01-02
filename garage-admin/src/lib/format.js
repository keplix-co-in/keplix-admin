const TZ = 'Asia/Kolkata'
const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ })
const full = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TZ })
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ })
const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

export const count = (n) => num.format(n)
export const rupees = (paise) => `₹${num.format(paise / 100)}`
export const date = (v) => (v ? day.format(new Date(v)) : '')
export const dateTime = (v) => (v ? full.format(new Date(v)) : '')
export const plural = (n, one, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`

/** When a garage's access stops, in words. A payment still being checked opens the plan for a short time, before any paid date exists. */
export function ends(g, now = new Date()) {
  const later = (v) => !!v && new Date(v) > now
  if (g.status === 'trial') return `${date(g.trialEndsAt)} (${plural(g.trialDaysLeft, 'day')} left)`
  if (g.status === 'paid') {
    if (later(g.planEndsAt)) return date(g.planEndsAt)
    if (later(g.checkingUntil)) return `${date(g.checkingUntil)} (payment being checked)`
    return 'No end date'
  }
  const last = [g.planEndsAt, g.trialEndsAt].filter(Boolean).sort((a, b) => new Date(b) - new Date(a))[0]
  return last ? `Ended ${date(last)}` : 'Ended'
}

/** "Today", "Yesterday", "5 days ago", then the date. Indian days. */
export function ago(v, now = new Date()) {
  if (!v) return 'Never'
  const n = Math.round((Date.parse(dayKey.format(now)) - Date.parse(dayKey.format(new Date(v)))) / 86400000)
  if (n <= 0) return 'Today'
  if (n === 1) return 'Yesterday'
  return n < 30 ? `${n} days ago` : date(v)
}

export const PLAN = { free: 'No plan', starter: 'Workshop Starter', business: 'Workshop Pro' }
export const MODULE = { work: 'Work', finance: 'Finance', stock: 'Stock', grow: 'Grow', reports: 'Reports', attendance: 'Attendance', payroll: 'Salaries' }
export const ROLE = { founder: 'Founder', finance: 'Finance', support: 'Support' }
export const ACTION = { 'platform.plan': 'Changed the plan', 'platform.trial': 'Extended the trial', 'platform.payment': 'Approved a payment', 'platform.payment_refused': 'Refused a payment', 'platform.payment_refund': 'Recorded a refund', 'platform.refund_declined': 'Declined a refund' }

/** What a row of the audit log changed, in words. */
export function changeText(log) {
  const b = log.before ?? {}
  const a = log.after ?? {}
  if (log.action === 'platform.plan') return `${PLAN[b.plan] ?? b.plan} to ${PLAN[a.plan] ?? a.plan}`
  if (log.action === 'platform.trial') return `Trial end moved from ${date(b.trialEndsAt)} to ${date(a.trialEndsAt)}`
  if (log.action?.startsWith('platform.payment') || log.action === 'platform.refund_declined') {
    return [
      a.amountPaise != null && rupees(a.amountPaise),
      a.utr && `UTR ${a.utr}`,
      a.paymentId && `Razorpay ${a.paymentId}`,
      a.ref && `reference ${a.ref}`,
      a.planEndsAt && `${PLAN[a.plan] ?? 'Plan'} until ${date(a.planEndsAt)}`,
    ].filter(Boolean).join(', ')
  }
  return ''
}

/** A cell starting with = + - @ would run as a formula in a spreadsheet, so it gets a quote in front. */
export function toCsv(rows) {
  const cell = (v) => {
    let s = v == null ? '' : String(v)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return `"${s.replace(/"/g, '""')}"`
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n')
}

export function download(name, text) {
  const url = URL.createObjectURL(new Blob([`\ufeff${text}`], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
