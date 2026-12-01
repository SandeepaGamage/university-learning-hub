import type { ContentRepository } from '@/data/repository'
import { offlineState, resetOfflineStateForTests, saveAllForOffline } from './offline'

function fakeRepo(fail = false) {
  const calls: string[] = []
  const log =
    (name: string) =>
    async (id?: string): Promise<never[]> => {
      calls.push(id ? `${name}:${id}` : name)
      if (fail && name === 'listLessons') throw new Error('offline')
      return []
    }
  const repo = {
    listUnits: async () => (calls.push('listUnits'), [{ id: 'eco100' }, { id: 'acc100' }]),
    listWeeks: log('listWeeks'),
    listLessons: log('listLessons'),
    listQuizzes: log('listQuizzes'),
    listQuestions: log('listQuestions'),
    listWeekMaterials: log('listWeekMaterials'),
  } as unknown as ContentRepository
  return { repo, calls }
}

describe('saving for offline use', () => {
  beforeEach(() => {
    localStorage.clear()
    resetOfflineStateForTests()
  })

  it('fetches every unit once and remembers when', async () => {
    const { repo, calls } = fakeRepo()
    await saveAllForOffline(repo)
    expect(calls).toContain('listLessons:eco100')
    expect(calls).toContain('listQuestions:acc100')
    expect(offlineState.get()).toMatchObject({ busy: false, done: 2, total: 2, error: null })
    expect(offlineState.get().savedAt).toBeGreaterThan(0)
    expect(Number(localStorage.getItem('ulh-offline-saved-v1'))).toBe(offlineState.get().savedAt)
  })

  it('reports a failure without pretending it saved', async () => {
    const { repo } = fakeRepo(true)
    await saveAllForOffline(repo)
    expect(offlineState.get()).toMatchObject({ busy: false, savedAt: null, error: 'offline' })
  })
})
