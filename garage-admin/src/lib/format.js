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
export const ACTION = { 'platform.plan': 'Changed the plan', 'platform.trial': 'Extended the trial' }

/** What a row of the audit log changed, in words. */
export function changeText(log) {
  const b = log.before ?? {}
  const a = log.after ?? {}
  if (log.action === 'platform.plan') return `${PLAN[b.plan] ?? b.plan} to ${PLAN[a.plan] ?? a.plan}`
  if (log.action === 'platform.trial') return `Trial end moved from ${date(b.trialEndsAt)} to ${date(a.trialEndsAt)}`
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
