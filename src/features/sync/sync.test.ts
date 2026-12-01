import { progress, progressOutbox } from '@/features/progress/store'
import { syncOnce, syncStatus } from './sync'

const snapshot = { answers: {}, lessons: { 'eco100.w1.a': { status: 'completed', lastOpened: 1, completedAt: 1 } }, bookmarks: {}, cards: {}, attempts: [], focus: [] }

function fakeRpc(handler: (ops: { id: string; type: string }[]) => { data?: unknown; error?: { message: string } }) {
  const calls: string[] = []
  const rpc = async (fn: string, args?: Record<string, unknown>) => {
    calls.push(fn)
    if (fn === 'my_progress') return { data: snapshot, error: null }
    const r = handler(args!.ops as { id: string; type: string }[])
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
    expect(calls).toEqual(['apply_progress_ops', 'my_progress'])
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
})
