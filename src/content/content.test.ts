import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Block } from './schema/blocks'
import { QuestionFileSchema, UnitFileSchema, WeekFileSchema } from './schema/files'

// Validates every content file in content/<unit>/ against the schemas, plus rules that span files.
const root = join(__dirname, '../../content')
const units = existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
const jsonIn = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [])

function* walk(blocks: Block[]): Generator<Block> {
  for (const b of blocks) {
    yield b
    if (b.type === 'callout' || b.type === 'collapsible') yield* walk(b.blocks)
    if (b.type === 'concept') for (const k of ['meaning', 'why', 'identify', 'everyday', 'business', 'quiz', 'answer'] as const) yield* walk(b[k] ?? [])
    if (b.type === 'example') {
      yield* walk(b.problem)
      for (const s of b.steps) yield* walk(s)
    }
  }
}

describe.skipIf(units.length === 0)('content files', () => {
  const questionKeys = new Map<string, string>()

  for (const unit of units) {
    describe(unit, () => {
      const unitFile = UnitFileSchema.safeParse(read(join(root, unit, 'unit.json')))
      it('unit.json is valid', () => expect(unitFile.error?.issues ?? []).toEqual([]))

      const weekFiles = jsonIn(join(root, unit, 'weeks'))
      it('has a week file for every quiz week', () => {
        const nums = weekFiles.map((f) => Number(f.match(/\d+/)![0]))
        for (const q of unitFile.data?.quizzes ?? []) for (const n of q.weekNumbers) expect(nums).toContain(n)
      })

      for (const f of weekFiles) {
        it(`weeks/${f} is valid`, () => {
          const r = WeekFileSchema.safeParse(read(join(root, unit, 'weeks', f)))
          expect(r.error?.issues.slice(0, 3) ?? []).toEqual([])
          expect(r.data!.unitId).toBe(unit)
          for (const l of r.data!.lessons)
            for (const b of walk(l.blocks))
              if (b.type === 'interactive') expect(b.component.startsWith('core.') || b.component.startsWith(`${unit}.`), b.component).toBe(true)
        })
      }

      it('every lesson follows the beginner pattern and ends with its own questions', () => {
        const lessons = weekFiles.flatMap((f) => WeekFileSchema.parse(read(join(root, unit, 'weeks', f))).lessons)
        const questions = jsonIn(join(root, unit, 'questions')).flatMap((f) => QuestionFileSchema.parse(read(join(root, unit, 'questions', f))).questions)
        const known = new Set(lessons.map((l) => l.key))
        const linked = new Set(questions.map((q) => q.reviseLessonKey))
        const missing: string[] = []
        for (const l of lessons) {
          const titles = l.blocks.flatMap((b) => (b.type === 'callout' ? [b.title] : []))
          if (!titles.includes('Start here: the easy version (not from the slides)')) missing.push(`${l.key}: Start here`)
          if (!l.blocks.some((b) => b.type === 'interactive' && b.component === 'core.Predict')) missing.push(`${l.key}: quick question`)
          if (!titles.includes('In short')) missing.push(`${l.key}: In short`)
          if (!linked.has(l.key)) missing.push(`${l.key}: linked question`)
        }
        for (const q of questions) if (!q.reviseLessonKey || !known.has(q.reviseLessonKey)) missing.push(`${q.key}: lesson to reread`)
        expect(missing).toEqual([])
      })

      for (const f of jsonIn(join(root, unit, 'questions'))) {
        it(`questions/${f} is valid with unique keys`, () => {
          const r = QuestionFileSchema.safeParse(read(join(root, unit, 'questions', f)))
          expect(r.error?.issues.slice(0, 3) ?? []).toEqual([])
          expect(r.data!.unitId).toBe(unit)
          for (const q of r.data!.questions) {
            expect(questionKeys.get(q.key), `duplicate key ${q.key}`).toBeUndefined()
            questionKeys.set(q.key, f)
          }
        })
      }
    })
  }
})
