import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { Blocks } from './BlockRenderer'
import type { WeekFile } from '@/content/schema/files'

// Smoke test: every migrated lesson renders without throwing and shows its text.
const root = join(__dirname, '../../../content')
const weeks: WeekFile[] = existsSync(root)
  ? readdirSync(root).flatMap((u) => {
      const dir = join(root, u, 'weeks')
      return existsSync(dir) ? readdirSync(dir).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))) : []
    })
  : []

describe.skipIf(weeks.length === 0)('migrated lessons render', () => {
  it.each(weeks.map((w) => [`${w.unitId} week ${w.number}`, w] as const))('%s', (_, w) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const l of [{ key: 'intro', blocks: w.intro }, ...w.lessons]) {
      const { container, unmount } = render(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Blocks blocks={l.blocks} />
        </MemoryRouter>,
      )
      if (l.blocks.some((b) => b.type !== 'interactive')) expect(container.textContent?.length, l.key).toBeGreaterThan(0)
      unmount()
    }
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })
})
