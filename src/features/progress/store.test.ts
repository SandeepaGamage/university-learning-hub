import { emptyProgress, mergeProgress, progress, progressOutbox } from './store'

beforeEach(() => progress.reset())

describe('progress outbox', () => {
  it('records every change as an action to send, replacing repeated ones', () => {
    progress.openLesson('eco100.w1.a')
    progress.openLesson('eco100.w1.a')
    progress.toggleBookmark('eco100.w1.a')
    progress.toggleBookmark('eco100.w1.a')
    progress.setCard('eco100.w1.term-1', 'known')
    progress.recordAnswer('eco100.t1-m1', false, { attemptId: 'a1', mode: 'ordered', title: 'Topic 1 practice' })
    const ops = progressOutbox.get()
    expect(ops.map((o) => o.type)).toEqual(['lesson_open', 'bookmark', 'card', 'answer'])
    expect(ops.find((o) => o.type === 'bookmark')).toMatchObject({ on: false })
    expect(ops.find((o) => o.type === 'card')).toMatchObject({ unit: 'eco100', status: 'known' })
    expect(progress.get().mistakes['eco100.t1-m1']).toBeTruthy()
  })

  it('removes accepted actions and clears everything on sign-out', () => {
    progress.openLesson('eco100.w1.a')
    progressOutbox.remove(progressOutbox.get().map((o) => o.id))
    expect(progressOutbox.get()).toEqual([])
    progress.openLesson('eco100.w1.b')
    progress.clearDevice()
    expect(progressOutbox.get()).toEqual([])
    expect(progress.get()).toEqual(emptyProgress())
  })
})

describe('merging account progress', () => {
  const server = {
    answers: { q1: { correct: false, at: 5 } },
    lessons: { l1: { status: 'completed' as const, lastOpened: 10, completedAt: 10 }, l2: { status: 'in_progress' as const, lastOpened: 3, completedAt: null as unknown as undefined } },
    bookmarks: { l1: 10 },
    cards: { c1: 'known' as const },
    attempts: [{ id: 'att-server', unitId: 'eco100', mode: 'ordered', title: 'Server', score: 1, total: 2, finishedAt: 20 }],
    focus: [],
  }

  it('takes the account as the source of truth and derives mistakes from answers', () => {
    const local = { ...emptyProgress(), bookmarks: { stale: 1 } }
    const m = mergeProgress(local, server, [])
    expect(m.bookmarks).toEqual({ l1: 10 })
    expect(m.mistakes).toEqual({ q1: 5 })
    expect(m.lessons.l2).toEqual({ status: 'in_progress', lastOpened: 3 })
  })

  it('keeps local changes that are still waiting to be sent', () => {
    const local = { ...emptyProgress(), bookmarks: { l3: 30 }, cards: {}, attempts: [{ id: 'att-local', unitId: 'eco100', mode: 'random', title: 'Local', score: 2, total: 2, finishedAt: 40 }] }
    const pending = [
      { id: '1', at: '', type: 'bookmark' as const, key: 'l3', on: true },
      { id: '2', at: '', type: 'card' as const, key: 'c1', unit: 'eco100', status: null },
      { id: '3', at: '', type: 'attempt_finish' as const, attemptId: 'att-local', unit: 'eco100', mode: 'random', title: 'Local', score: 2, total: 2 },
    ]
    const m = mergeProgress(local, server, pending)
    expect(m.bookmarks).toEqual({ l1: 10, l3: 30 })
    expect(m.cards).toEqual({}) // un-marked locally, not yet sent
    expect(m.attempts.map((a) => a.id)).toEqual(['att-local', 'att-server'])
  })
})
