import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from '@/App'
import { progress, progressOutbox } from '@/features/progress/store'
import { contentRepo } from '@/data/hooks'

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

beforeEach(() => progress.reset())

describe('My Resources', () => {
  it('shows saved lessons, questions and mistakes, and searches them', async () => {
    const [lesson] = await contentRepo.listLessons('eco100')
    const [q1, q2] = await contentRepo.listQuestions('eco100')
    progress.toggleBookmark(lesson.key)
    progress.toggleBookmark(q1.key)
    progress.recordAnswer(q2.key, false)
    renderAt('/library')
    expect(await screen.findByRole('button', { name: /Saved lessons/ })).toHaveTextContent('1')
    fireEvent.click(screen.getByRole('tab', { name: /Saved/ }))
    const panel = screen.getByRole('tabpanel')
    expect(within(panel).getAllByRole('listitem')).toHaveLength(2)
    fireEvent.click(screen.getByRole('tab', { name: /Mistakes/ }))
    expect(screen.getByRole('link', { name: /Retry 1/ }).getAttribute('href')).toContain(q2.key)
    fireEvent.click(screen.getByRole('tab', { name: /Overview/ }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search My Resources' }), { target: { value: 'zzz-nothing' } })
    expect(screen.getByText('Nothing matches your search.')).toBeInTheDocument()
  })

  it('adds, edits and deletes a link, refusing unsafe addresses', async () => {
    renderAt('/library?tab=links')
    fireEvent.click(await screen.findByRole('button', { name: 'Add a link' }))
    fireEvent.change(screen.getByLabelText('Web address'), { target: { value: 'javascript:alert(1)' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save link' }))
    expect(screen.getByText(/full web address/)).toBeInTheDocument()
    expect(progress.get().links).toEqual({})
    fireEvent.change(screen.getByLabelText('Web address'), { target: { value: 'https://www.rba.gov.au/education/' } })
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'RBA education' } })
    fireEvent.change(screen.getByLabelText(/Tags/), { target: { value: 'Inflation, rates' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save link' }))
    const [id, link] = Object.entries(progress.get().links)[0]
    expect(link).toMatchObject({ url: 'https://www.rba.gov.au/education/', title: 'RBA education', tags: ['inflation', 'rates'] })
    expect(screen.getByRole('link', { name: /RBA education/ })).toHaveAttribute('rel', 'noopener noreferrer nofollow')
    fireEvent.click(screen.getByRole('button', { name: 'Edit link RBA education' }))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Reserve Bank lessons' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save link' }))
    expect(progress.get().links[id].title).toBe('Reserve Bank lessons')
    fireEvent.click(screen.getByRole('button', { name: 'Delete link Reserve Bank lessons' }))
    expect(progress.get().links).toEqual({})
    expect(progressOutbox.get().filter((o) => o.type === 'link').at(-1)).toMatchObject({ deleted: true })
  })

  it('collections hold references to items and can be renamed and deleted', async () => {
    const [lesson] = await contentRepo.listLessons('eco100')
    progress.toggleBookmark(lesson.key)
    renderAt('/library?tab=saved')
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`Add .* to a collection`) }))
    fireEvent.change(screen.getByLabelText('New collection name'), { target: { value: 'Quiz 1 revision' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    const [cid, c] = Object.entries(progress.get().collections)[0]
    expect(c).toMatchObject({ name: 'Quiz 1 revision', items: [`lesson:${lesson.key}`] })

    fireEvent.click(screen.getByRole('tab', { name: /Collections/ }))
    fireEvent.click(screen.getByRole('button', { name: /Quiz 1 revision/ }))
    const section = screen.getByRole('region', { name: 'Quiz 1 revision' })
    expect(within(section).getAllByRole('listitem')).toHaveLength(1)
    fireEvent.click(within(section).getByRole('button', { name: /Remove .* from this collection/ }))
    expect(progress.get().collections[cid].items).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete collection' })[0])
    expect(progress.get().collections).toEqual({})
    // The lesson itself is still saved.
    expect(progress.get().bookmarks[lesson.key]).toBeTruthy()
  })

  it('questions can be saved from practice', async () => {
    const [q] = await contentRepo.listQuestions('eco100')
    renderAt(`/units/eco100/practice?keys=${q.key}&mode=search`)
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }))
    expect(progress.get().bookmarks[q.key]).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Saved' })).toHaveAttribute('aria-pressed', 'true')
  })
})
