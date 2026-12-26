import { useMemo, useRef, useState, type RefObject } from 'react'
import type { Question } from '@/content/schema/questions'
import type { Lesson, Unit } from '@/content/schema/structure'
import { useQuestions } from '@/data/hooks'
import { inlineToText } from '@/content/inlineParse'
import { Icon } from '@/components/Icon'
import { newId, progress } from '@/features/progress/store'
import { QuestionCard } from './QuestionCard'
import { blockToReread, easiestFirst } from './reread'

/**
 * A short check at the end of a lesson, built from the questions that name this lesson as the one to
 * revise. Answers count like any other practice, so missed ones join "Retry my mistakes".
 */
export function LessonCheck({ unit, lesson, bodyRef, period }: { unit: Unit; lesson: Lesson; bodyRef: RefObject<HTMLElement | null>; period?: string }) {
  const questions = useQuestions(unit.id)
  const list = useMemo(() => easiestFirst((questions.data ?? []).filter((q) => q.reviseLessonKey === lesson.key)), [questions.data, lesson.key])
  const [run, setRun] = useState<{ id: string; seed: number } | null>(null)
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<Record<string, boolean>>({})
  const top = useRef<HTMLElement>(null)
  if (list.length === 0) return null

  const title = 'Lesson check'
  const right = Object.values(results).filter(Boolean).length
  const finished = index >= list.length
  const start = () => {
    setRun({ id: newId(), seed: Date.now() % 100000 })
    setIndex(0)
    setResults({})
  }
  const next = () => {
    if (index === list.length - 1) progress.recordAttempt({ id: run!.id, unitId: unit.id, mode: 'practice', title, score: right, total: list.length })
    setIndex(index + 1)
    top.current?.scrollIntoView?.({ block: 'start', behavior: 'auto' })
  }

  const reread = (q: Question) => {
    const block = blockToReread(q, lesson.blocks)
    // Blocks are wrapped in a box with no layout of its own, so scroll to what is inside it.
    const el = bodyRef.current?.querySelector(`[data-block="${block}"]`)?.firstElementChild
    if (!el) return
    el.scrollIntoView?.({ block: 'center', behavior: 'auto' })
    el.classList.add('reread-flash')
    setTimeout(() => el.classList.remove('reread-flash'), 2500)
  }

  return (
    <section ref={top} className="mt-6 scroll-mt-24" aria-labelledby="lesson-check">
      <h2 id="lesson-check" className="text-lg font-bold">
        Check yourself
      </h2>
      {!run ? (
        <div className="card mt-3 flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="min-w-0 flex-1 text-[15px]">
            {list.length} {list.length === 1 ? 'question' : 'questions'} on this lesson. They start easy and build up to quiz level. Try to answer without scrolling up.
          </p>
          <button type="button" className="btn-primary" onClick={start}>
            <Icon name="play" className="h-4 w-4" /> Start
          </button>
        </div>
      ) : finished ? (
        <div className="card mt-3 p-5" role="status">
          <p className="font-bold">
            {right} of {list.length} correct
          </p>
          {right < list.length ? (
            <>
              <p className="mt-1 text-[15px]">These are worth another look. They are saved under “Retry my mistakes” in quiz practice.</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">
                {list.filter((q) => !results[q.key]).map((q) => (
                  <li key={q.key}>
                    {inlineToText(q.prompt)}{' '}
                    <button type="button" className="font-semibold underline underline-offset-2" onClick={() => reread(q)}>
                      Reread this part
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-1 text-[15px]">You got everything right.</p>
          )}
          <button type="button" className="btn-soft mt-4" onClick={start}>
            <Icon name="redo" className="h-4 w-4" /> Try again
          </button>
        </div>
      ) : (
        <div className="mt-3">
          <QuestionCard
            key={`${run.id}-${list[index].key}`}
            q={list[index]}
            period={period}
            number={index + 1}
            total={list.length}
            seed={run.seed + index}
            onAnswer={(ok, response) => {
              setResults((r) => ({ ...r, [list[index].key]: ok }))
              progress.recordAnswer(list[index].key, ok, { attemptId: run.id, mode: 'practice', title, response })
            }}
            footer={
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary" onClick={next}>
                  {index === list.length - 1 ? 'See result' : 'Next question'} <Icon name="chevron" className="h-4 w-4" />
                </button>
                {results[list[index].key] === false && (
                  <button type="button" className="btn-soft" onClick={() => reread(list[index])}>
                    <Icon name="book" className="h-4 w-4" /> Show me the part to reread
                  </button>
                )}
              </div>
            }
          />
        </div>
      )}
    </section>
  )
}
