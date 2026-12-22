import { count, date, plural } from '../lib/format'

/** One series, so no legend: the card title names it. Every bar carries its number, and a table holds the same data for screen readers. */
export default function SignupsChart({ weeks }) {
  const top = Math.max(1, ...weeks.map((w) => w.count))
  const short = (w) => date(w).replace(/ \d{4}$/, '')
  return (
    <figure className="m-0">
      <div aria-hidden="true" className="flex h-44 items-stretch gap-0.5 border-b border-line">
        {weeks.map((w, i) => (
          <div key={w.week} title={`Week of ${date(w.week)}: ${plural(w.count, 'garage')}`} className="group flex flex-1 flex-col items-center justify-end gap-1 rounded-t hover:bg-page">
            <span className="text-[13px] font-semibold tabular-nums">{count(w.count)}</span>
            <div className={`w-full max-w-9 rounded-t bg-accent ${i === weeks.length - 1 ? 'opacity-60' : ''} group-hover:opacity-85`} style={{ height: `${(w.count / top) * 78}%` }} />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex gap-0.5 text-center text-xs text-muted">{weeks.map((w, i) => <span key={w.week} className={`flex-1 ${i % 2 === weeks.length % 2 ? 'max-sm:invisible' : ''}`}>{short(w.week)}</span>)}</div>
      <figcaption className="mt-2 text-[13px] text-muted">Each bar is a week, starting on the Monday shown. The last, lighter one is still running.</figcaption>
      <table className="sr-only"><caption>Garages signed up per week</caption><tbody>{weeks.map((w) => <tr key={w.week}><th scope="row">Week of {date(w.week)}</th><td>{w.count}</td></tr>)}</tbody></table>
    </figure>
  )
}
