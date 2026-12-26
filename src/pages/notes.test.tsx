import { render, screen, fireEvent, within, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from '@/App'
import { progress, progressOutbox } from '@/features/progress/store'
import { preferences } from '@/features/preferences/preferences'

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/** Select some words inside an element, as a student would with the mouse. */
async function select(el: Node, words: string) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const i = (n as Text).data.indexOf(words)
    if (i >= 0) {
      const r = document.createRange()
      r.setStart(n, i)
      r.setEnd(n, i + words.length)
      const sel = document.getSelection()!
      sel.removeAllRanges()
      sel.addRange(r)
      await act(async () => {
        document.dispatchEvent(new Event('selectionchange'))
        await new Promise((ok) => setTimeout(ok, 200))
      })
      return
    }
  }
  throw new Error(`"${words}" is not on the page`)
}

const LESSON = '/units/eco100/lessons/eco100.w1.what'

beforeEach(() => {
  progress.reset()
  preferences.reset()
})

describe('lesson highlights', () => {
  it('select words, highlight them, then add a note from the list', async () => {
    renderAt(LESSON)
    const intro = await screen.findByText(/They say the same thing in different words/)
    // The quick question above loads on its own; wait for it so the words do not move while selecting.
    await screen.findByText('Which of these is an economic question?')
    await select(intro, 'two definitions')
    fireEvent.click(screen.getByRole('button', { name: 'Highlight green' }))

    const saved = Object.values(progress.get().highlights)
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ lesson: 'eco100.w1.what', quote: 'two definitions', color: 'green', block: 3, note: '' })
    expect(saved[0].prefix.endsWith('Your lecture gives ')).toBe(true)
    expect(progressOutbox.get().filter((o) => o.type === 'highlight')).toHaveLength(1)

    const list = screen.getByRole('list', { name: 'Highlights in this lesson' })
    expect(within(list).getByText('"two definitions"')).toBeInTheDocument()
    fireEvent.click(within(list).getByRole('button', { name: /Edit highlight/ }))
    const dialog = screen.getByRole('dialog', { name: 'Edit highlight' })
    fireEvent.change(within(dialog).getByLabelText(/Note/), { target: { value: 'Learn both for the quiz' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Pink' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(Object.values(progress.get().highlights)[0]).toMatchObject({ color: 'pink', note: 'Learn both for the quiz', quote: 'two definitions' })
    expect(within(list).getByText('Learn both for the quiz')).toBeInTheDocument()
    // Later changes replace the unsent one, so only one action waits to be sent.
    expect(progressOutbox.get().filter((o) => o.type === 'highlight')).toHaveLength(1)
  })

  it('"Add note" on a selection opens the note box, and Cancel saves nothing', async () => {
    renderAt(LESSON)
    const intro = await screen.findByText(/They say the same thing in different words/)
    await select(intro, 'same thing')
    fireEvent.click(screen.getByRole('button', { name: /Add note/ }))
    const dialog = screen.getByRole('dialog', { name: 'New highlight' })
    expect(within(dialog).getByText('same thing')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(progress.get().highlights).toEqual({})
  })

  it('shows "text changed" when the highlighted words are no longer in the lesson', async () => {
    progress.saveHighlight('old', { unit: 'eco100', lesson: 'eco100.w1.what', version: 1, block: 0, pos: 0, quote: 'words the lecturer removed', prefix: '', suffix: '', color: 'yellow', note: '' })
    renderAt(LESSON)
    const list = await screen.findByRole('list', { name: 'Highlights in this lesson' })
    expect(within(list).getByText(/Text changed/)).toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: /Show in lesson/ })).toBeNull()
  })

  it('adds a note to the lesson', async () => {
    renderAt(LESSON)
    fireEvent.click(await screen.findByRole('button', { name: 'Add a note to this lesson' }))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Two definitions' } })
    fireEvent.change(screen.getByLabelText(/Tags/), { target: { value: 'Exam, definitions, exam' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
    const n = Object.values(progress.get().notes)[0]
    expect(n).toMatchObject({ title: 'Two definitions', unit: 'eco100', lesson: 'eco100.w1.what', tags: ['exam', 'definitions'] })
    expect(within(screen.getByRole('list', { name: 'Notes for this lesson' })).getByText('Two definitions')).toBeInTheDocument()
  })
})

describe('My notes page', () => {
  it('write, find, filter by tag, edit and delete a note', async () => {
    progress.saveHighlight('h1', { unit: 'eco100', lesson: 'eco100.w1.what', version: 1, block: 0, pos: 0, quote: 'two definitions', prefix: '', suffix: '', color: 'yellow', note: 'remember' })
    renderAt('/notes')
    fireEvent.click(await screen.findByRole('button', { name: /New note/ }))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Elasticity formula' } })
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: '% change in quantity / % change in price' } })
    fireEvent.change(screen.getByLabelText(/Tags/), { target: { value: 'formulas' } })
    fireEvent.change(screen.getByLabelText('Unit'), { target: { value: 'eco100' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
    expect(Object.values(progress.get().notes)[0]).toMatchObject({ title: 'Elasticity formula', unit: 'eco100', tags: ['formulas'] })

    // The highlight is listed under its lesson.
    expect(await screen.findByText('"two definitions"')).toBeInTheDocument()

    const search = screen.getByRole('searchbox', { name: 'Search my notes' })
    fireEvent.change(search, { target: { value: 'quantity' } })
    expect(screen.getByText('Elasticity formula')).toBeInTheDocument()
    expect(screen.queryByText('"two definitions"')).toBeNull()
    fireEvent.change(search, { target: { value: 'nothing like this' } })
    expect(screen.queryByText('Elasticity formula')).toBeNull()
    fireEvent.change(search, { target: { value: '' } })

    fireEvent.click(within(screen.getByRole('group', { name: 'Filter by tag' })).getByRole('button', { name: '#formulas' }))
    expect(screen.getByText('Elasticity formula')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Edit note: Elasticity formula' }))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Price elasticity formula' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
    expect(screen.getByText('Price elasticity formula')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Edit note: Price elasticity formula' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete note' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(progress.get().notes).toEqual({})
    expect(progressOutbox.get().filter((o) => o.type === 'note')).toEqual([expect.objectContaining({ deleted: true })])
  })

  it('explains how to start when there is nothing yet', async () => {
    renderAt('/notes')
    expect(await screen.findByText('No notes yet')).toBeInTheDocument()
  })
})
