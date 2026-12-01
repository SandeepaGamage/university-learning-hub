import { progress, progressOutbox } from '@/features/progress/store'
import { syncOnce, syncStatus } from './sync'

const snapshot = { answers: {}, lessons: { 'eco100.w1.a': { status: 'completed', lastOpened: 1, completedAt: 1 } }, bookmarks: {}, cards: {}, attempts: [], focus: [] }

const MISSING = { message: 'Could not find the function public.my_flashcards', code: 'PGRST202' }

function fakeRpc(handler: (ops: { id: string; type: string }[], fn: string) => { data?: unknown; error?: { message: string; code?: string } }, flashcards: unknown = { schedules: {}, reviews: [], decks: {}, pcards: {} }, notes: unknown = { notes: {}, highlights: {} }) {
  const calls: string[] = []
  const rpc = async (fn: string, args?: Record<string, unknown>) => {
    calls.push(fn)
    if (fn === 'my_progress') return { data: snapshot, error: null }
    if (fn === 'my_flashcards') return flashcards ? { data: flashcards, error: null } : { data: null, error: MISSING }
    if (fn === 'my_notes') return notes ? { data: notes, error: null } : { data: null, error: MISSING }
    if (fn === 'my_planner') return { data: { assessments: {}, plan: {} }, error: null }
    if (fn === 'my_library') return { data: { links: {}, collections: {} }, error: null }
    const r = handler(args!.ops as { id: string; type: string }[], fn)
    return { data: r.data ?? null, error: r.error ?? null }
  }
  return { rpc, calls }
}

beforeEach(() => progress.reset())

describe('sync', () => {
  it('sends the outbox, removes accepted actions and keeps pending ones, then pulls the account', async () => {
    progress.openLesson('eco100.w1.a')
    progress.openLesson('eco100.w9.unpublished')
    const [a, b] = progressOutbox.get()
    const { rpc, calls } = fakeRpc(() => ({ data: { applied: [a.id], pending: [b.id] } }))
    await syncOnce(rpc, true)
    expect(calls).toEqual(['apply_progress_ops', 'my_progress', 'my_flashcards', 'my_notes', 'my_planner', 'my_library'])
    expect(progressOutbox.get().map((o) => o.id)).toEqual([b.id])
    expect(progress.get().lessons['eco100.w1.a'].status).toBe('completed')
    // The unpublished lesson is still remembered locally.
    expect(progress.get().lessons['eco100.w9.unpublished']).toBeTruthy()
    expect(syncStatus.get().state).toBe('idle')
  })

  it('a bad action is dropped without blocking the others', async () => {
    progress.openLesson('eco100.w1.a')
    progress.setCard('eco100.w1.term-1', 'known')
    const bad = progressOutbox.get()[1].id
    const { rpc } = fakeRpc((ops) => (ops.some((o) => o.id === bad) ? { error: { message: 'violates check constraint' } } : { data: { applied: ops.map((o) => o.id), pending: [] } }))
    await syncOnce(rpc, true)
    expect(progressOutbox.get()).toEqual([])
  })

  it('when the network is down, nothing is lost', async () => {
    progress.openLesson('eco100.w1.a')
    const { rpc } = fakeRpc(() => ({ error: { message: 'TypeError: Failed to fetch' } }))
    await syncOnce(rpc, true)
    expect(progressOutbox.get()).toHaveLength(1)
    expect(syncStatus.get().state).toBe('offline')
    await syncOnce(rpc, false)
    expect(progressOutbox.get()).toHaveLength(1)
  })

  it('flashcard answers go to their own database function, in order with other actions', async () => {
    const schedule = { state: 'review' as const, due: Date.now() + 86_400_000, interval: 1, ease: 2.5, reps: 1, lapses: 0, step: 0, last: Date.now() }
    progress.openLesson('eco100.w1.a')
    progress.recordReview('eco100.w1.term-1', 'good', schedule, '2026-12-01')
    const sentTo: [string, string[]][] = []
    const { rpc } = fakeRpc((ops, fn) => (sentTo.push([fn, ops.map((o) => o.type)]), { data: { applied: ops.map((o) => o.id), pending: [] } }), {
      schedules: { 'eco100.w1.term-1': schedule },
      reviews: [],
      decks: {},
      pcards: {},
    })
    await syncOnce(rpc, true)
    expect(sentTo).toEqual([
      ['apply_progress_ops', ['lesson_open']],
      ['apply_flashcard_ops', ['review']],
    ])
    expect(progressOutbox.get()).toEqual([])
    expect(progress.get().schedules['eco100.w1.term-1'].interval).toBe(1)
  })

  it('if the database does not have the flashcard update yet, answers wait and nothing else breaks', async () => {
    const schedule = { state: 'review' as const, due: Date.now(), interval: 1, ease: 2.5, reps: 1, lapses: 0, step: 0, last: Date.now() }
    progress.recordReview('eco100.w1.term-1', 'good', schedule, '2026-12-01')
    progress.openLesson('eco100.w1.a')
    const { rpc } = fakeRpc((ops, fn) => (fn === 'apply_flashcard_ops' ? { error: MISSING } : { data: { applied: ops.map((o) => o.id), pending: [] } }), null)
    await syncOnce(rpc, true)
    expect(progressOutbox.get().map((o) => o.type)).toEqual(['review'])
    expect(progress.get().schedules['eco100.w1.term-1']).toBeTruthy()
    expect(progress.get().reviews).toHaveLength(1)
    expect(syncStatus.get().state).toBe('idle')
  })

  it('notes and highlights go to their own database function and wait if it is missing', async () => {
    progress.saveNote('n1', { unit: 'eco100', lesson: null, title: 'Tip', body: 'b', tags: ['Exam', 'exam', ' #Key '], pinned: false })
    progress.saveHighlight('h1', { unit: 'eco100', lesson: 'eco100.w1.a', version: 1, block: 0, pos: 0, quote: 'q', prefix: '', suffix: '', color: 'yellow', note: '' })
    expect(progress.get().notes.n1.tags).toEqual(['exam', 'key'])
    const sentTo: string[] = []
    const missing = fakeRpc((ops, fn) => (fn === 'apply_note_ops' ? { error: MISSING } : { data: { applied: ops.map((o) => o.id), pending: [] } }), undefined, null)
    await syncOnce(missing.rpc, true)
    expect(progressOutbox.get().map((o) => o.type)).toEqual(['note', 'highlight'])
    expect(progress.get().notes.n1.title).toBe('Tip')

    const ok = fakeRpc((ops, fn) => (sentTo.push(fn), { data: { applied: ops.map((o) => o.id), pending: [] } }), undefined, {
      notes: { n1: { ...progress.get().notes.n1, title: 'Tip' } },
      highlights: { h1: progress.get().highlights.h1 },
    })
    await syncOnce(ok.rpc, true)
    expect(sentTo).toEqual(['apply_note_ops'])
    expect(progressOutbox.get()).toEqual([])
    expect(progress.get().highlights.h1.color).toBe('yellow')
  })
  it('goal changes go to their own database function; a later change for the same day replaces an unsent one', async () => {
    progress.setGoal('2026-12-01', 'minutes', 30)
    progress.setGoal('2026-12-01', 'questions', 10)
    expect(progressOutbox.get()).toHaveLength(1)
    const sentTo: string[] = []
    const ok = fakeRpc((ops, fn) => (sentTo.push(fn), { data: { applied: ops.map((o) => o.id), pending: [] } }))
    await syncOnce(ok.rpc, true)
    expect(sentTo).toEqual(['apply_goal_ops'])
    expect(progress.get().goals).toEqual([{ day: '2026-12-01', kind: 'questions', target: 10 }])
    // The account's goals arrive with the activity; ones not sent yet are kept.
    progress.setGoal('2026-12-02', 'cards', 20)
    progress.mergeGoals([{ day: '2026-11-01', kind: 'any', target: 1 }])
    expect(progress.get().goals.map((g) => g.day)).toEqual(['2026-11-01', '2026-12-02'])
  })
})
