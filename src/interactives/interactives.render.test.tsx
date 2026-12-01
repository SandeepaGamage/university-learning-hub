import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { InteractiveBlock } from './InteractiveBlock'
import type { Block } from '@/content/schema/blocks'
import type { WeekFile } from '@/content/schema/files'

// Renders every interactive used in the migrated content and checks none of them crashes.
const root = join(__dirname, '../../content')
const uses: Extract<Block, { type: 'interactive' }>[] = []
const walk = (blocks: Block[]) => {
  for (const b of blocks) {
    if (b.type === 'interactive') uses.push(b)
    if (b.type === 'callout' || b.type === 'collapsible') walk(b.blocks)
    if (b.type === 'concept') for (const k of ['meaning', 'why', 'identify', 'everyday', 'business', 'quiz', 'answer'] as const) walk(b[k] ?? [])
    if (b.type === 'example') [b.problem, ...b.steps].forEach(walk)
  }
}
if (existsSync(root))
  for (const unit of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name))
    for (const f of readdirSync(join(root, unit, 'weeks'))) {
      const w: WeekFile = JSON.parse(readFileSync(join(root, unit, 'weeks', f), 'utf8'))
      walk(w.intro)
      w.lessons.forEach((l) => walk(l.blocks))
    }

describe.skipIf(uses.length === 0)('every interactive renders', () => {
  it.each(uses.map((u, i) => [`${i + 1}. ${u.component}`, u] as const))('%s', async (_, b) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container, unmount } = render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <InteractiveBlock component={b.component} props={b.props} title={b.title} caption={b.caption} frame={b.frame} />
      </MemoryRouter>,
    )
    await waitFor(() => expect(container.querySelector('.animate-pulse')).toBeNull())
    expect(screen.queryByRole('alert')).toBeNull()
    expect(container.textContent?.length).toBeGreaterThan(0)
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
    unmount()
  })
})
