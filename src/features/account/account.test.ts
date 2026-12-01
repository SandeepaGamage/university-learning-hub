import type { Note } from '@/features/progress/store'
import { checkAvatar, initials, notesMarkdown } from './account'

const note = (x: Partial<Note>): Note => ({ unit: null, lesson: null, title: 'T', body: '', tags: [], pinned: false, createdAt: 0, editedAt: 0, ...x })

describe('account helpers', () => {
  it('writes notes as Markdown grouped by unit, newest first', () => {
    const md = notesMarkdown(
      {
        a: note({ unit: 'eco100', title: 'Demand', body: 'Price up, quantity down.', tags: ['week 2'], editedAt: 1 }),
        b: note({ unit: 'eco100', title: 'Supply', body: 'More at higher prices.', editedAt: 2 }),
        c: note({ unit: null, title: 'Exam tips', body: '' }),
      },
      (id) => (id === 'eco100' ? 'ECO100 Economics for Business' : 'Not linked to a unit'),
      new Date('2026-12-01T10:00:00Z'),
    )
    expect(md).toContain('Downloaded from the University Learning Hub on 2026-12-01.')
    expect(md.indexOf('## ECO100 Economics for Business')).toBeLessThan(md.indexOf('## Not linked to a unit'))
    expect(md.indexOf('### Supply')).toBeLessThan(md.indexOf('### Demand'))
    expect(md).toContain('Tags: week 2')
    expect(md).toContain('### Exam tips\n\n_(empty)_')
    expect(notesMarkdown({}, () => '')).toContain('You have no notes yet.')
  })

  it('accepts only small, ordinary pictures', () => {
    expect(checkAvatar({ type: 'image/png', size: 1000 })).toBeNull()
    expect(checkAvatar({ type: 'image/svg+xml', size: 1000 })).toMatch(/PNG, JPEG or WebP/)
    expect(checkAvatar({ type: 'image/jpeg', size: 20 * 1024 * 1024 })).toMatch(/too big/)
  })

  it('makes initials from the name, or the email', () => {
    expect(initials('Sam Perera')).toBe('SP')
    expect(initials('  sandeepa ')).toBe('S')
    expect(initials('', 'me@example.com')).toBe('M')
  })
})
