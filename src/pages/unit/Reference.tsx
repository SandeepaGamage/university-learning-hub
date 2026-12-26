/** Reference pages built from each week's materials: glossary, formulas, comparisons, revision, coverage. */
import { periodName } from '@/content/period'
import { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useLessons, useWeekMaterials } from '@/data/hooks'
import type { WeekMaterials } from '@/data/repository'
import { inlineToText } from '@/content/inlineParse'
import { renderInline } from '@/content/inline'
import { Callout, EmptyState, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'

const R = renderInline
const norm = (s: string) => inlineToText(s).toLowerCase()

function useMaterials() {
  const unit = useOutletContext<Unit>()
  const m = useWeekMaterials(unit.id)
  return { unit, weeks: m.data ?? [], loading: m.isLoading }
}

function WeekHeading({ unit, w }: { unit: Unit; w: WeekMaterials }) {
  return (
    <h2 className="mb-3 mt-8 flex items-baseline gap-2 text-lg font-bold">
      <span className="text-sm font-bold uppercase tracking-wider text-accent-600 dark:text-accent-400">
        {periodName(unit, w)}
      </span>
      <Link to={`/units/${unit.slug}/weeks/${w.number}`} className="hover:underline">
        {w.title}
      </Link>
    </h2>
  )
}

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative mb-2 max-w-md">
      <Icon name="search" className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
      <input type="search" className="input pl-9" placeholder={label} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function Glossary() {
  const { unit, weeks, loading } = useMaterials()
  const [q, setQ] = useState('')
  const [sortAZ, setSortAZ] = useState(false)
  if (loading) return <LoadingState />
  const match = (t: { term: string; definition: string }) => !q || norm(t.term).includes(q.toLowerCase()) || norm(t.definition).includes(q.toLowerCase())
  const total = weeks.reduce((n, w) => n + w.glossary.length, 0)
  const az = weeks.flatMap((w) => w.glossary.filter(match).map((g) => ({ ...g, week: periodName(unit, w) }))).sort((a, b) => norm(a.term).localeCompare(norm(b.term)))

  return (
    <div>
      <PageHeader eyebrow={`${unit.code} · Glossary`} title="Glossary">
        All {total} key terms, explained in plain English.
      </PageHeader>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={q} onChange={setQ} label="Search terms and definitions" />
        <label className="mb-2 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={sortAZ} onChange={(e) => setSortAZ(e.target.checked)} /> A to Z
        </label>
      </div>
      {sortAZ ? (
        <TermList items={az} unit={unit} />
      ) : (
        weeks.map((w) => {
          const items = w.glossary.filter(match)
          return items.length ? (
            <section key={w.number}>
              <WeekHeading unit={unit} w={w} />
              <TermList items={items} />
            </section>
          ) : null
        })
      )}
      {q && !weeks.some((w) => w.glossary.some(match)) && <EmptyState title="No matching terms">Try a shorter word.</EmptyState>}
    </div>
  )
}

function TermList({ items, unit }: { items: { key: string; term: string; definition: string; week?: string }[]; unit?: Unit }) {
  return (
    <dl className="grid gap-3 md:grid-cols-2">
      {items.map((t) => (
        <div key={t.key} className="card p-4">
          <dt className="font-semibold text-slate-900 dark:text-white">
            {R(t.term)}
            {unit && t.week && (
              <span className="ml-2 text-xs font-normal text-slate-500">
                {t.week}
              </span>
            )}
          </dt>
          <dd className="mt-1 text-[15px] leading-7 text-slate-600 dark:text-slate-400">{R(t.definition)}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Formulas() {
  const { unit, weeks, loading } = useMaterials()
  if (loading) return <LoadingState />
  const label = unit.id === 'eco100' || unit.id === 'acc100' ? 'Formulas' : 'Frameworks and models'
  return (
    <div>
      <PageHeader eyebrow={`${unit.code} · ${label}`} title={label}>
        Each one with what it is for and a worked example. Open the {unit.periodLabel.toLowerCase()} to see it taught step by step.
      </PageHeader>
      {weeks.map((w) =>
        w.formulas.length ? (
          <section key={w.number}>
            <WeekHeading unit={unit} w={w} />
            <div className="grid gap-3 md:grid-cols-2">
              {w.formulas.map((f, i) => (
                <div key={i} className="card p-4">
                  <div className="font-semibold">{R(f.name)}</div>
                  <div className="formula !text-left">{R(f.formula)}</div>
                  {f.use && <p className="text-sm text-slate-600 dark:text-slate-400">{R(f.use)}</p>}
                  {f.example && (
                    <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60">
                      <span className="font-semibold">Example: </span>
                      {R(f.example)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        ) : null,
      )}
    </div>
  )
}

export function Comparisons() {
  const { unit, weeks, loading } = useMaterials()
  if (loading) return <LoadingState />
  return (
    <div>
      <PageHeader eyebrow={`${unit.code} · Comparisons`} title="Comparisons">
        Ideas that are easy to mix up, side by side.
      </PageHeader>
      {weeks.map((w) =>
        w.comparisons.length ? (
          <section key={w.number}>
            <WeekHeading unit={unit} w={w} />
            <div className="space-y-4">
              {w.comparisons.map((c) => (
                <div key={c.key} className="card overflow-hidden">
                  <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 font-bold dark:border-slate-800 dark:bg-slate-900/60">{R(c.title)}</div>
                  <div className="prose-lesson overflow-x-auto px-4">
                    <table>
                      <thead>
                        <tr>
                          <th>
                            <span className="sr-only">Aspect</span>
                          </th>
                          <th>{R(c.a)}</th>
                          <th>{R(c.b)}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {c.rows.map((r, i) => (
                          <tr key={i}>
                            <td className="font-semibold">{R(r[0])}</td>
                            <td>{R(r[1])}</td>
                            <td>{R(r[2])}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {c.tip && (
                    <div className="flex gap-2 border-t border-slate-200 px-4 py-3 text-sm dark:border-slate-800">
                      <Icon name="bulb" className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      <span>{R(c.tip)}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        ) : null,
      )}
    </div>
  )
}

export function Revision() {
  const { unit, weeks, loading } = useMaterials()
  if (loading) return <LoadingState />
  return (
    <div>
      <PageHeader eyebrow={`${unit.code} · Revision`} title="Revision summary">
        The key takeaways and the most common mistakes for every {unit.periodLabel.toLowerCase()}, on one page.
      </PageHeader>
      {weeks.map((w) => (
        <section key={w.number}>
          <WeekHeading unit={unit} w={w} />
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card p-4">
              <h3 className="mb-2 flex items-center gap-2 font-bold">
                <Icon name="check" className="h-4 w-4 text-emerald-600" /> Key takeaways
              </h3>
              <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-7 [overflow-wrap:anywhere]">
                {w.keyTakeaways.map((t, i) => (
                  <li key={i}>{R(t)}</li>
                ))}
              </ul>
            </div>
            <div className="card p-4">
              <h3 className="mb-2 flex items-center gap-2 font-bold">
                <Icon name="alert" className="h-4 w-4 text-rose-600" /> Common mistakes
              </h3>
              <ul className="space-y-2 text-[15px] leading-7">
                {w.commonMistakes.map((m, i) => (
                  <li key={i} className="[overflow-wrap:anywhere]">
                    <span className="text-rose-700 line-through decoration-rose-300 dark:text-rose-300">{R(m.wrong)}</span>
                    <br />
                    <span className="text-emerald-700 dark:text-emerald-300">{R(m.right)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ))}
    </div>
  )
}

/** Which lecture material is taught in which lesson, so nothing from the slides is missed. */
export function Coverage() {
  const { unit, weeks, loading } = useMaterials()
  const lessons = useLessons(unit.id)
  const titles = useMemo(() => new Map((lessons.data ?? []).map((l) => [l.key, l.title])), [lessons.data])
  if (loading || lessons.isLoading) return <LoadingState />
  return (
    <div>
      <PageHeader eyebrow={`${unit.code} · Coverage`} title="Lecture coverage">
        Every part of the lecture materials and where it is taught. Use it to check nothing from the slides was skipped.
      </PageHeader>
      <Callout variant="info">
        <p>Rows without a lesson are slides such as title pages, housekeeping or references.</p>
      </Callout>
      {weeks.map((w) => (
        <section key={w.number}>
          <WeekHeading unit={unit} w={w} />
          {w.sources && <p className="-mt-2 mb-3 text-sm text-slate-500">Sources: {w.sources}</p>}
          <div className="prose-lesson overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Material</th>
                  <th>What it covers</th>
                  <th>Taught in</th>
                </tr>
              </thead>
              <tbody>
                {w.coverage.map((c, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap">{c.material}</td>
                    <td>
                      {c.covers}
                      {c.note && <div className="mt-1 text-xs text-orange-700 dark:text-orange-300">{c.note}</div>}
                    </td>
                    <td>
                      {c.lessonKey ? (
                        <Link to={`/units/${unit.slug}/lessons/${c.lessonKey}`} className="text-accent-700 underline dark:text-accent-300">
                          {titles.get(c.lessonKey) ?? 'Lesson'}
                        </Link>
                      ) : (
                        <span className="text-slate-400">n/a</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  )
}
