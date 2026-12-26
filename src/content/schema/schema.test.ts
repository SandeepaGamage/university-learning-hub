import { BlocksSchema } from './blocks'
import { QuestionSchema } from './questions'
import { LessonSchema, QuizSchema, UnitSchema, WeekSchema } from './structure'
import { contentRepository as repo } from '@/data/local/contentRepository'
import { StepDiagramProps } from '@/interactives/core/StepDiagram.schema'

describe('bundled content matches the structure schemas', () => {
  it('units, weeks, quizzes and lessons are valid', async () => {
    const units = await repo.listUnits()
    for (const u of units) {
      expect(UnitSchema.parse(u)).toBeTruthy()
      for (const w of await repo.listWeeks(u.id)) expect(WeekSchema.parse(w)).toBeTruthy()
      for (const q of await repo.listQuizzes(u.id)) expect(QuizSchema.parse(q)).toBeTruthy()
      const [first] = await repo.listLessons(u.id)
      expect(LessonSchema.parse(await repo.getLesson(u.id, first.key))).toBeTruthy()
    }
  })

  it('has the audited structure: 4 units (GBU100 has 8 topics, ECO100 has 5 and an assessment), HRM200 Quiz 2 is cumulative', async () => {
    const units = await repo.listUnits()
    expect(units.map((u) => u.code)).toEqual(['ECO100', 'GBU100', 'ACC100', 'HRM200'])
    const weekCount: Record<string, number> = { eco100: 6, gbu100: 8 }
    for (const u of units) expect(await repo.listWeeks(u.id)).toHaveLength(weekCount[u.id] ?? 5)
    expect((await repo.listWeeks('eco100')).at(-1)).toMatchObject({ number: 20, label: 'Assessment 2' })
    // Assignment material never leaks into the quizzes.
    for (const q of await repo.listQuizzes('eco100')) expect(q.weekNumbers).not.toContain(20)
    expect((await repo.listQuizzes('gbu100')).find((q) => q.id === 'gbu100.q3')?.weekNumbers).toEqual([6, 7, 8])
    expect((await repo.listQuizzes('hrm200')).find((q) => q.id === 'hrm200.q2')?.weekNumbers).toEqual([1, 2, 3, 4, 5])
    expect((await repo.listQuizzes('acc100')).find((q) => q.id === 'acc100.q2')?.weekNumbers).toEqual([3, 4, 5])
    expect((await repo.listQuestions('eco100')).length).toBe(132 + 45 + 61)
  })
})

describe('block schema', () => {
  it('rejects unknown block types and extra fields', () => {
    expect(BlocksSchema.safeParse([{ type: 'html', html: '<script>alert(1)</script>' }]).success).toBe(false)
    expect(BlocksSchema.safeParse([{ type: 'paragraph', text: 'hi', onClick: 'x' }]).success).toBe(false)
  })
  it('rejects tables with ragged rows', () => {
    expect(BlocksSchema.safeParse([{ type: 'table', header: ['a', 'b'], rows: [['1']] }]).success).toBe(false)
    expect(BlocksSchema.safeParse([{ type: 'table', header: ['a', 'b'], rows: [['1', '2']] }]).success).toBe(true)
  })
  it('accepts nested callouts and concept cards', () => {
    const ok = BlocksSchema.safeParse([
      { type: 'callout', variant: 'lecture', blocks: [{ type: 'list', style: 'bullet', items: ['a', { text: 'b', items: ['c'] }] }] },
      { type: 'concept', title: 'Opportunity cost', meaning: [{ type: 'paragraph', text: 'What you give up.' }] },
    ])
    expect(ok.success).toBe(true)
  })
  it('requires namespaced interactive keys', () => {
    expect(BlocksSchema.safeParse([{ type: 'interactive', component: 'StepDiagram', props: {} }]).success).toBe(false)
  })
})

describe('question schema', () => {
  const base = { key: 'eco100.t2-w1', prompt: 'Q?', explanation: 'Because.', source: 'workshop', kind: 'concept' }
  it('checks the MCQ answer index and whyWrong length', () => {
    expect(QuestionSchema.safeParse({ ...base, type: 'mcq', options: ['a', 'b'], answer: 2 }).success).toBe(false)
    expect(QuestionSchema.safeParse({ ...base, type: 'mcq', options: ['a', 'b'], answer: 1, whyWrong: ['x'] }).success).toBe(false)
    expect(QuestionSchema.safeParse({ ...base, type: 'mcq', options: ['a', 'b'], answer: 1, whyWrong: ['x', null] }).success).toBe(true)
  })
  it('requires unit-prefixed keys so ids never collide across units', () => {
    expect(QuestionSchema.safeParse({ ...base, key: 't2-w1', type: 'tf', answer: true }).success).toBe(false)
  })
  it('supports numeric, short-answer, multi-select and matching questions', () => {
    expect(QuestionSchema.safeParse({ ...base, type: 'num', answer: -0.25, tolerance: 0.01, absOk: true }).success).toBe(true)
    expect(QuestionSchema.safeParse({ ...base, type: 'short', modelAnswer: 'A model answer' }).success).toBe(true)
    expect(QuestionSchema.safeParse({ ...base, type: 'multi', options: ['a', 'b', 'c'], answers: [0, 2] }).success).toBe(true)
    expect(QuestionSchema.safeParse({ ...base, type: 'match', pairs: [{ left: 'A', right: '1' }, { left: 'B', right: '2' }] }).success).toBe(true)
  })
})

describe('StepDiagram props', () => {
  it('rejects steps that focus on unknown nodes', () => {
    const r = StepDiagramProps.safeParse({ nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], steps: [{ title: 't', text: 'x', focus: ['zzz'] }] })
    expect(r.success).toBe(false)
  })
})
