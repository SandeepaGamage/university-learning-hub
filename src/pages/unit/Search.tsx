import { periodNameOf } from '@/content/period'
import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useFullLessons, useQuestions, useWeekMaterials } from '@/data/hooks'
import { blocksToText } from '@/content/blockText'
import { inlineToText } from '@/content/inlineParse'
import { LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'

type Hit = { kind: 'Lesson' | 'Key term' | 'Formula' | 'Question'; title: string; snippet: string; to: string; week: number }

function snippet(text: string, q: string) {
  const i = text.toLowerCase().indexOf(q)
  if (i < 0) return text.slice(0, 140)
  const start = Math.max(0, i - 60)
  return `${start > 0 ? '…' : ''}${text.slice(start, i + q.length + 80)}${i + q.length + 80 < text.length ? '…' : ''}`
}

/** Searches lessons (full text), key terms, formulas and practice questions in this unit. */
export function Search() {
  const unit = useOutletContext<Unit>()
  const lessons = useFullLessons(unit.id)
  const materials = useWeekMaterials(unit.id)
  const questions = useQuestions(unit.id)
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query.trim().toLowerCase())

  const index = useMemo(() => {
    const items: (Hit & { text: string })[] = []
    for (const l of lessons.data ?? [])
      items.push({ kind: 'Lesson', title: l.title, text: `${l.title} ${l.summary} ${blocksToText(l.blocks)}`, snippet: '', to: `/units/${unit.slug}/lessons/${l.key}`, week: Number(l.weekId.split('.w')[1]) })
    for (const w of materials.data ?? []) {
      for (const g of w.glossary)
        items.push({ kind: 'Key term', title: inlineToText(g.term), text: `${inlineToText(g.term)} ${inlineToText(g.definition)}`, snippet: '', to: `/units/${unit.slug}/glossary`, week: w.number })
      for (const f of w.formulas)
        items.push({ kind: 'Formula', title: inlineToText(f.name), text: [f.name, f.formula, f.use, f.example].filter(Boolean).map((x) => inlineToText(x!)).join(' '), snippet: '', to: `/units/${unit.slug}/formulas`, week: w.number })
    }
    for (const x of questions.data ?? [])
      items.push({ kind: 'Question', title: inlineToText(x.prompt).slice(0, 120), text: `${inlineToText(x.prompt)} ${inlineToText(x.explanation)}`, snippet: '', to: `/units/${unit.slug}/practice?keys=${x.key}&mode=search`, week: x.week })
    return items
  }, [lessons.data, materials.data, questions.data, unit.slug])

  const hits = useMemo(() => {
    if (q.length < 2) return []
    const words = q.split(/\s+/)
    return index
      .filter((it) => {
        const t = it.text.toLowerCase()
        return words.every((w) => t.includes(w))
      })
      .map((it) => ({ ...it, snippet: snippet(it.text, words[0]), score: (it.title.toLowerCase().includes(q) ? 10 : 0) + (it.kind === 'Lesson' ? 2 : it.kind === 'Key term' ? 3 : 0) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 60)
  }, [index, q])

  const loading = lessons.isLoading || materials.isLoading || questions.isLoading
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={`${unit.code} · Search`} title="Search">
        Find any lesson, key term, formula or practice question in {unit.code}.
      </PageHeader>
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input type="search" autoFocus className="input pl-9" placeholder="e.g. elasticity, accrual, Tuckman" aria-label={`Search ${unit.code}`} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {loading && <LoadingState label="Building the search index" />}
      {q.length >= 2 && !loading && (
        <p className="mt-3 text-sm text-slate-500" aria-live="polite">
          {hits.length === 60 ? 'Showing the first 60 results' : `${hits.length} result${hits.length === 1 ? '' : 's'}`}
        </p>
      )}
      <ul className="mt-3 space-y-2">
        {hits.map((h, i) => (
          <li key={i}>
            <Link to={h.to} className="card block p-4 transition hover:border-accent-300 dark:hover:border-accent-700">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">{h.kind}</span>
                {periodNameOf(unit, materials.data, h.week)}
              </div>
              <div className="mt-1 font-semibold">{h.title}</div>
              <div className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{h.snippet}</div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
