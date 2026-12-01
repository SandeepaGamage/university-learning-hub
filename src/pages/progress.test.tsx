import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from '@/App'
import { progress, progressOutbox } from '@/features/progress/store'
import { preferences } from '@/features/preferences/preferences'
import { contentRepo } from '@/data/hooks'
import { addDays, dayKey, dayStart } from '@/lib/dates'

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

const TZ = 'Asia/Colombo'
const today = () => dayKey(Date.now(), TZ)
const noon = (day: string) => dayStart(day, TZ) + 12 * 3_600_000
const focus = (day: string, minutes: number) =>
  progress.recordFocus({ id: `f-${day}-${minutes}`, unitId: null, label: null, startedAt: noon(day), endedAt: noon(day) + minutes * 60_000, plannedSeconds: 1500, focusedSeconds: minutes * 60, completed: true })

beforeEach(() => {
  progress.reset()
  preferences.reset()
  preferences.update({ timeZone: TZ })
})

describe('my progress', () => {
  it('shows the streak and lets the student change the daily goal from today', async () => {
    // Studied yesterday and the day before; nothing yet today, so the streak is still 2.
    focus(addDays(today(), -1), 20)
    focus(addDays(today(), -2), 20)
    renderAt('/progress')
    expect(await screen.findByTestId('streak')).toHaveTextContent('2')
    expect(screen.getByText('Not studied yet today')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Change goal' }))
    fireEvent.change(screen.getByLabelText('What counts'), { target: { value: 'minutes' } })
    fireEvent.change(screen.getByLabelText('How many a day'), { target: { value: '45' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save goal' }))
    expect(progress.get().goals).toEqual([{ day: today(), kind: 'minutes', target: 45 }])
    expect(progressOutbox.get().filter((o) => o.type === 'goal')).toHaveLength(1)
    expect(screen.getByText('45 minutes of focus a day')).toBeInTheDocument()
    // Earlier days keep the old goal, so the streak is unchanged.
    expect(screen.getByTestId('streak')).toHaveTextContent('2')

    focus(today(), 50)
    expect(await screen.findByText('Goal met today')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: "Progress towards today's goal" })).toHaveAttribute('aria-valuenow', '100')
    expect(screen.getByTestId('streak')).toHaveTextContent('3')
  })

  it('the heatmap shades study days and has a table view', async () => {
    focus(today(), 65)
    renderAt('/progress')
    const map = await screen.findByRole('img', { name: /Study heatmap/ })
    expect(map.querySelector(`[data-day="${today()}"]`)).toHaveAttribute('data-level', '4')
    expect(map.querySelector(`[data-day="${addDays(today(), -1)}"]`)).toHaveAttribute('data-level', '0')
    expect(map.querySelectorAll('rect').length).toBeGreaterThan(360)
    fireEvent.click(screen.getByRole('button', { name: 'Show as table' }))
    const table = screen.getByRole('table')
    expect(within(table).getAllByRole('row').length).toBeGreaterThan(12)
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('65')
  })

  it('finds weak topics and links to practise the wrong answers', async () => {
    const week1 = (await contentRepo.listQuestions('eco100')).filter((q) => q.week === 1).slice(0, 4)
    week1.slice(0, 3).forEach((q) => progress.recordAnswer(q.key, false))
    progress.recordAnswer(week1[3].key, true)
    renderAt('/progress')
    const section = (await screen.findByRole('heading', { name: 'Topics to work on' })).closest('section')!
    const row = (await within(section).findByText('Weak')).closest('li')!
    expect(section).toHaveTextContent('1 group needs more practice, from 4 answers')
    expect(row).toHaveTextContent('1 of 4 answers right')
    expect(row).toHaveTextContent('25%')
    const link = within(row).getByRole('link', { name: 'Practise 3 wrong' })
    expect(link.getAttribute('href')).toContain(week1[0].key)
    fireEvent.change(within(section).getByLabelText('Group by'), { target: { value: 'kind' } })
    expect(within(section).getAllByRole('listitem').length).toBeGreaterThan(0)
  })

  it('the dashboard shows the streak', async () => {
    focus(today(), 10)
    renderAt('/')
    const strip = await screen.findByRole('region', { name: 'Coming up' })
    expect(within(strip).getByText('1 day streak')).toBeInTheDocument()
    expect(within(strip).getByText(/goal met/)).toBeInTheDocument()
  })

  it('shows badges, and the dashboard announces a new one once', async () => {
    localStorage.removeItem('ulh-badges-seen-v1')
    focus(today(), 65)
    const first = renderAt('/progress')
    const badges = await screen.findByRole('region', { name: 'Badges' })
    expect(within(badges).getByText(/of 21 earned/)).toBeInTheDocument()
    expect(within(badges).getByText('In the zone')).toBeInTheDocument()
    first.unmount()

    const dash = renderAt('/')
    const note = await screen.findByText('New badge earned!')
    expect(note.parentElement).toHaveTextContent('In the zone')
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByText('New badge earned!')).not.toBeInTheDocument()
    dash.unmount()
    renderAt('/')
    await screen.findByText(/badges$/)
    expect(screen.queryByText('New badge earned!')).not.toBeInTheDocument()
  })
})

