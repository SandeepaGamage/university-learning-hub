import { periodName } from '@/content/period'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useQuestions, useQuizzes, useWeeks } from '@/data/hooks'
import { Badge, Bar, Callout, EmptyState, LoadingState, PageHeader } from '@/components/ui'
import { Icon, type IconName } from '@/components/Icon'
import { useProgress } from '@/features/progress/store'
import { SOURCE_FILTERS, TYPE_FILTERS, filterQuestions, statsFor, type SourceFilter, type TypeFilter } from '@/features/quiz/select'

function ModeCard({ icon, title, sub, to, disabled }: { icon: IconName; title: string; sub: string; to: string; disabled?: boolean }) {
  return (
    <Link to={to} aria-disabled={disabled} className={`card group flex items-start gap-3 p-4 transition hover:border-accent-300 dark:hover:border-accent-700 ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">{sub}</span>
      </span>
    </Link>
  )
}

export function QuizHub() {
  const unit = useOutletContext<Unit>()
  const questions = useQuestions(unit.id)
  const quizzes = useQuizzes(unit.id)
  const weeks = useWeeks(unit.id)
  const { answers, mistakes } = useProgress()
  const [src, setSrc] = useState<SourceFilter>('all')
  const [type, setType] = useState<TypeFilter>('all')
  if (questions.isLoading || quizzes.isLoading || weeks.isLoading) return <LoadingState label="Loading questions" />
  const all = questions.data ?? []
  const f = `&src=${src}&type=${type}`
  const base = `/units/${unit.slug}/practice?`
  const p = unit.periodLabel
  const wrong = all.filter((q) => mistakes[q.key])

  return (
    <div>
      <PageHeader eyebrow={`${unit.code} · Practice`} title="Quiz practice">
        Every question shows an explanation after you answer, and multiple-choice questions also explain why each wrong option is wrong. Options are shuffled each time, so you learn the answer rather than its position.
      </PageHeader>
      <Callout variant="warn" title="About these questions">
        <p>
          Questions labelled <strong>“From your tutorial / activity sheet”</strong> or <strong>“Based on a lecture example”</strong> come from your {unit.code} materials. Questions labelled{' '}
          <strong>“Extra practice (written by Claude)”</strong> were written to help you revise. None of them are real quiz questions, and the real quiz may be worded differently.
        </p>
      </Callout>

      <div className="mt-6 flex flex-wrap gap-4">
        <label className="text-sm">
          <span className="mb-1 block font-semibold">Source</span>
          <select className="input !w-auto" value={src} onChange={(e) => setSrc(e.target.value as SourceFilter)}>
            {SOURCE_FILTERS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-semibold">Question type</span>
          <select className="input !w-auto" value={type} onChange={(e) => setType(e.target.value as TypeFilter)}>
            {TYPE_FILTERS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>

      {wrong.length > 0 && (
        <div className="mt-6">
          <ModeCard icon="redo" title={`Retry my mistakes (${wrong.length})`} sub="Questions you got wrong last time. Answer one correctly and it leaves this list." to={`${base}mode=mistakes`} />
        </div>
      )}

      {(quizzes.data ?? []).map((quiz) => {
        const pool = filterQuestions(all, { weeks: quiz.weekNumbers, src, type })
        const st = statsFor(filterQuestions(all, { weeks: quiz.weekNumbers }), answers)
        return (
          <section key={quiz.id} className="mt-8">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">{quiz.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">{quiz.description}</p>
              </div>
              <div className="w-48 text-sm text-slate-500">
                {st.answered}/{st.total} tried · {st.answered ? Math.round((st.correct / st.answered) * 100) : 0}% correct
                <Bar value={st.total ? (st.answered / st.total) * 100 : 0} className="mt-1" />
              </div>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <ModeCard icon="notes" title="All questions in order" sub={`Work through all ${pool.length}, ${p.toLowerCase()} by ${p.toLowerCase()}.`} to={`${base}quiz=${quiz.id}&mode=ordered${f}`} disabled={!pool.length} />
              <ModeCard icon="shuffle" title="Random mixed set" sub={`10 random questions from ${p.toLowerCase()}s ${quiz.weekNumbers.join(', ')}.`} to={`${base}quiz=${quiz.id}&mode=random&n=10${f}`} disabled={!pool.length} />
              <ModeCard icon="trophy" title="Mock test" sub="20 random questions, results at the end." to={`${base}quiz=${quiz.id}&mode=random&n=20${f}`} disabled={!pool.length} />
            </div>
          </section>
        )
      })}

      <h2 className="mb-3 mt-10 text-lg font-bold">Practise one {p.toLowerCase()}</h2>
      {all.length === 0 && <EmptyState title="No questions yet">Questions for this unit will appear here once they are published.</EmptyState>}
      <div className="grid gap-3 md:grid-cols-2">
        {(weeks.data ?? []).map((w) => {
          const wq = filterQuestions(all, { weeks: [w.number], src, type })
          const ts = statsFor(filterQuestions(all, { weeks: [w.number] }), answers)
          const counts = { workshop: 0, lecture: 0, extra: 0 }
          wq.forEach((q) => counts[q.source]++)
          return (
            <div key={w.id} className="card flex flex-col p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {periodName(unit, w)}
              </div>
              <h3 className="mt-1 font-bold">{w.title}</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {counts.workshop > 0 && <Badge tone="accent">{counts.workshop} activity sheet</Badge>}
                {counts.lecture > 0 && <Badge tone="sky">{counts.lecture} lecture</Badge>}
                {counts.extra > 0 && <Badge tone="violet">{counts.extra} extra</Badge>}
              </div>
              <div className="mt-3 text-sm text-slate-500">
                {ts.answered}/{ts.total} tried · {ts.correct} correct
              </div>
              <Bar value={ts.total ? (ts.answered / ts.total) * 100 : 0} className="mt-1" />
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to={`${base}week=${w.number}&mode=ordered${f}`} className={`btn-primary ${wq.length ? '' : 'pointer-events-none opacity-50'}`}>
                  Start ({wq.length})
                </Link>
                <Link to={`${base}week=${w.number}&mode=random${f}`} className={`btn-soft ${wq.length ? '' : 'pointer-events-none opacity-50'}`}>
                  <Icon name="shuffle" className="h-4 w-4" /> Shuffled
                </Link>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
