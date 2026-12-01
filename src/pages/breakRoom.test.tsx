import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from '@/App'
import { games } from '@/features/games/games'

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

describe('break room', () => {
  beforeEach(() => games.reset())

  it('lists the eight games with personal bests and a way back to study', async () => {
    games.record('2048', 1500)
    renderAt('/break')
    expect(await screen.findByRole('heading', { level: 1, name: 'Take a short break' })).toBeInTheDocument()
    for (const name of ['2048', 'Snake', 'Sudoku', 'Minesweeper', 'Memory Match', 'Word Guess', 'Reaction Time', 'Tic-Tac-Toe']) expect(screen.getByRole('link', { name: new RegExp(`^.{0,3}${name}`) })).toBeInTheDocument()
    expect(screen.getByText('Best score: 1,500')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Break' })).getByRole('link', { name: /Return to study/ })).toHaveAttribute('href', '/')
  })

  it('plays Tic-Tac-Toe against the computer', async () => {
    renderAt('/break/tic-tac-toe')
    fireEvent.click(await screen.findByRole('gridcell', { name: 'Square 5: empty' }))
    expect(screen.getByRole('gridcell', { name: 'Square 5: X' })).toBeInTheDocument()
    expect(await screen.findAllByRole('gridcell', { name: /: O$/ })).toHaveLength(1)
    expect(screen.getByText('Your turn: you are X.')).toBeInTheDocument()
  })

  it('Word Guess takes typed letters and marks the guess', async () => {
    renderAt('/break/word')
    await screen.findByRole('button', { name: 'Enter' })
    for (const k of 'abc') fireEvent.keyDown(window, { key: k })
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(await screen.findByText('Type five letters first.')).toBeInTheDocument()
    for (const k of 'de') fireEvent.keyDown(window, { key: k })
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(screen.getByLabelText(/^Guess 1: A /)).toBeInTheDocument()
  })

  it('an unknown game shows the not-found page', async () => {
    renderAt('/break/chess')
    expect(await screen.findByText(/not found|can't find|cannot find/i)).toBeInTheDocument()
  })

  it('shows today\'s challenges and the rest tools', async () => {
    const { dailyResults } = await import('@/features/games/dailyResults')
    dailyResults.reset()
    renderAt('/break')
    expect(await screen.findByRole('heading', { name: "Today's challenges" })).toBeInTheDocument()
    expect(screen.getByText(/0 of 5 solved/)).toBeInTheDocument()
    for (const t of ['Daily word', 'Number pattern', 'Mini Sudoku', 'Memory digits', 'Riddle', 'Breathing exercise', 'Break timer', 'Desk stretches']) expect(screen.getByText(t)).toBeInTheDocument()
  })

  it('a riddle can be answered and the outcome stays', async () => {
    const { dailyResults } = await import('@/features/games/dailyResults')
    const { dailyRiddle } = await import('@/features/games/daily')
    const { datesFor, effectiveTimeZone, preferences } = await import('@/features/preferences/preferences')
    dailyResults.reset()
    const today = datesFor(effectiveTimeZone(preferences.get().prefs)).today()
    renderAt('/break/daily/riddle')
    const box = await screen.findByLabelText('Your answer')
    fireEvent.change(box, { target: { value: 'definitely wrong' } })
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(await screen.findByText(/2 tries left/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: dailyRiddle(today).answers[0] } })
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(await screen.findByText('Solved in 2 tries!')).toBeInTheDocument()
    expect(dailyResults.get().days[today]?.riddle).toEqual({ solved: true, tries: 2 })
  })

  it('opens the breathing exercise and the stretches', async () => {
    renderAt('/break/breathe')
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
    expect(screen.getByText('Breathe in')).toBeInTheDocument()
    renderAt('/break/stretch')
    expect(await screen.findByText(/not medical advice/)).toBeInTheDocument()
  })
})
