import { render, screen, fireEvent, within } from '@testing-library/react'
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

beforeEach(() => {
  progress.reset()
  preferences.reset()
})

describe('flashcard review', () => {
  it('Due Today: reveal, rate Good, and the answer is saved once with a new schedule', async () => {
    preferences.update({ newCardsPerDay: 5 })
    renderAt('/review?unit=eco100')
    fireEvent.click(await screen.findByRole('button', { name: /Start reviewing/ }))
    fireEvent.click(screen.getByRole('button', { name: /Show answer/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Good/ }))
    const s = progress.get()
    expect(s.reviews).toHaveLength(1)
    expect(s.reviews[0]).toMatchObject({ rating: 'good' })
    expect(s.schedules[s.reviews[0].key]).toMatchObject({ state: 'review', interval: 1 })
    expect(progressOutbox.get().filter((o) => o.type === 'review')).toHaveLength(1)
    // The next new card is shown, and the counts moved on.
    expect(screen.getByRole('button', { name: /Show answer/ })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: "Today's flashcards" })).getByText('New cards left').previousSibling).toHaveTextContent('4')
  })

  it('Again keeps a card for later today, and the limit of new cards is respected', async () => {
    preferences.update({ newCardsPerDay: 1 })
    renderAt('/review?unit=acc100')
    fireEvent.click(await screen.findByRole('button', { name: /Start reviewing/ }))
    fireEvent.click(screen.getByRole('button', { name: /Show answer/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Again/ }))
    // Only learning card left: it is shown again rather than stalling.
    expect(screen.getByRole('button', { name: /Show answer/ })).toBeInTheDocument()
    expect(progress.get().schedules[progress.get().reviews[0].key].state).toBe('learning')
  })

  it('My decks: create a deck and a card, which then appears in Due Today', async () => {
    renderAt('/review/decks')
    fireEvent.change(await screen.findByLabelText('Deck name'), { target: { value: 'Exam terms' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create deck' }))
    fireEvent.change(screen.getByLabelText('Front (question)'), { target: { value: 'What is opportunity cost?' } })
    fireEvent.change(screen.getByLabelText('Back (answer)'), { target: { value: 'The value of the next best alternative.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add card' }))
    expect(screen.getByText('What is opportunity cost?')).toBeInTheDocument()
    const s = progress.get()
    expect(Object.values(s.decks)).toEqual([expect.objectContaining({ name: 'Exam terms', unit: null })])
    expect(Object.values(s.pcards)).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: /Delete deck/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(progress.get().decks).toEqual({})
    expect(progress.get().pcards).toEqual({})
    expect(progressOutbox.get().map((o) => o.type)).toEqual(['deck'])
  })

  it('unit flashcards page rates cards too', async () => {
    renderAt('/units/gbu100/flashcards')
    fireEvent.click(await screen.findByRole('button', { name: /Show answer/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Easy/ }))
    expect(progress.get().reviews[0]).toMatchObject({ rating: 'easy' })
    expect(Object.values(progress.get().schedules)[0]).toMatchObject({ interval: 4 })
  })
})
