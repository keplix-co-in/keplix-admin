import { Children, cloneElement } from 'react'
const KIND = {
  main: 'bg-accent text-white border-accent hover:bg-[#a5370a]',
  plain: 'bg-white text-ink border-strong hover:bg-page',
}
const btn = (kind = 'main') => `inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border px-4 text-sm font-semibold disabled:opacity-55 ${KIND[kind]}`

export function Button({ kind, busy, disabled, className = '', children, type = 'button', ...p }) {
  return <button type={type} disabled={busy || disabled} aria-busy={busy || undefined} className={`${btn(kind)} ${className}`} {...p}>{busy ? 'Please wait' : children}</button>
}

const box = 'min-h-11 w-full rounded-[10px] border border-strong bg-white px-3 text-[15px]'
export const Input = ({ className = '', ...p }) => <input className={`${box} ${className}`} {...p} />
export const Select = ({ className = '', ...p }) => <select className={`${box} ${className}`} {...p} />
export const Textarea = ({ className = '', ...p }) => <textarea className={`${box} py-2 ${className}`} {...p} />
export const Field = ({ label, children, className = '' }) => (
  <label className={`flex flex-col gap-1.5 text-sm font-semibold ${className}`}>{label}{children}</label>
)

const TONE = { good: 'bg-[#d8f3e1] text-[#135c32]', warn: 'bg-[#fdf0c8] text-[#7a4b05]', bad: 'bg-[#fde0dc] text-[#9b1c1c]', info: 'bg-[#dde8fd] text-[#1d3f99]', grey: 'bg-inner text-ink2' }
export const Notice = ({ tone = 'warn', children }) => <p role={tone === 'bad' ? 'alert' : 'status'} className={`rounded-[10px] px-3.5 py-2.5 text-sm font-semibold ${TONE[tone]}`}>{children}</p>
export const Pill = ({ tone = 'grey', children }) => <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONE[tone]}`}>{children}</span>

export function StatusPill({ garage: g }) {
  if (g.status === 'paid') return <Pill tone="good">Paid plan</Pill>
  if (g.status === 'trial') return <Pill tone={g.trialDaysLeft <= 7 ? 'warn' : 'info'}>On trial</Pill>
  return <Pill>Free plan</Pill>
}

export const Card = ({ title, action, children, className = '' }) => (
  <section className={`flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-white p-4.5 ${className}`}>
    {title && <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-[17px] font-semibold">{title}</h2>{action}</div>}
    {children}
  </section>
)

export const Page = ({ title, sub, action, children }) => (
  <>
    <title>{`${title} | KEPLIX admin`}</title>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="text-[28px] leading-tight font-bold tracking-tight break-words">{title}</h1>
        {sub && <p className="text-[15px] text-ink2">{sub}</p>}
      </div>
      {action}
    </div>
    {children}
  </>
)

/** Real table that scrolls sideways inside its card on a narrow screen. columns: [label, align?] */
export function Table({ label, columns, children, min = 640 }) {
  // On a phone each row becomes a block with the column name beside each value. The roles are spelled out
  // because browsers drop table meaning once a table is not laid out as one.
  const rows = Children.toArray(children).map((row) => cloneElement(row, { role: 'row' }, Children.toArray(row.props.children).map((cell, i) => cloneElement(cell, { role: 'cell', 'data-label': i ? columns[i]?.[0] : undefined }))))
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
      <table role="table" className="stack w-full border-collapse text-sm sm:min-w-(--min) sm:[&_td]:border-t sm:[&_td]:border-inner sm:[&_td]:px-2 sm:[&_td]:py-3 sm:[&_td]:align-top" style={{ '--min': `${min}px` }}>
        <thead role="rowgroup"><tr role="row">{columns.map(([c, right]) => <th key={c} scope="col" role="columnheader" className={`px-2 py-2 text-[13px] font-semibold text-ink2 ${right ? 'text-right' : 'text-left'}`}>{c}</th>)}</tr></thead>
        <tbody role="rowgroup">{rows}</tbody>
      </table>
    </div>
  )
}

/** Loading, failed or ready. */
export function Loaded({ state, children }) {
  if (state.error) return <Card><Notice tone="bad">{state.error.message}</Notice><Button kind="plain" className="self-start" onClick={state.reload}>Try again</Button></Card>
  if (!state.data) return <p role="status" className="py-10 text-center text-muted">Loading</p>
  return children(state.data)
}
