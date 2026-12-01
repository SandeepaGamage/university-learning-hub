import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INTERACTIVES } from './registry'
import type { Block } from '@/content/schema/blocks'
import type { WeekFile } from '@/content/schema/files'

// Every interactive used in the content must exist, load, and accept its settings.
const root = join(__dirname, '../../content')
const uses: { where: string; block: Extract<Block, { type: 'interactive' }> }[] = []
function walk(blocks: Block[], where: string) {
  for (const b of blocks) {
    if (b.type === 'interactive') uses.push({ where, block: b })
    if (b.type === 'callout' || b.type === 'collapsible') walk(b.blocks, where)
    if (b.type === 'concept') for (const k of ['meaning', 'why', 'identify', 'everyday', 'business', 'quiz', 'answer'] as const) walk(b[k] ?? [], where)
    if (b.type === 'example') {
      walk(b.problem, where)
      b.steps.forEach((s) => walk(s, where))
    }
  }
}
if (existsSync(root))
  for (const unit of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name))
    for (const f of readdirSync(join(root, unit, 'weeks'))) {
      const w: WeekFile = JSON.parse(readFileSync(join(root, unit, 'weeks', f), 'utf8'))
      walk(w.intro, `${unit} week ${w.number} intro`)
      for (const l of w.lessons) walk(l.blocks, l.key)
    }

describe('interactive registry', () => {
  it('knows every component used in the content', () => {
    const missing = [...new Set(uses.map((u) => u.block.component).filter((k) => !INTERACTIVES[k]))]
    expect(missing).toEqual([])
  })

  it('every registered component loads', async () => {
    for (const def of Object.values(INTERACTIVES)) {
      const mod = await def.load()
      expect(typeof mod.default, def.key).toBe('function')
    }
  })

  it('every use passes its settings check', async () => {
    const problems: string[] = []
    for (const { where, block } of uses) {
      const def = INTERACTIVES[block.component]
      if (!def) continue
      const r = (await def.loadSchema()).safeParse(block.props)
      if (!r.success) problems.push(`${where} ${block.component}: ${r.error.issues.slice(0, 2).map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`)
    }
    expect(problems).toEqual([])
  })
})
