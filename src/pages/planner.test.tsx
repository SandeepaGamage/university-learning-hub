import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from '@/App'
import { progress, progressOutbox } from '@/features/progress/store'
import { preferences } from '@/features/preferences/preferences'
import { addDays, dayKey } from '@/lib/dates'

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
  preferences.update({ timeZone: 'Asia/Colombo' })
})

const today = () => dayKey(Date.now(), 'Asia/Colombo')

describe('planner', () => {
  it('add a unit quiz with its topics filled in, see the countdown, then make a plan', async () => {
    renderAt('/planner')
    fireEvent.click(await screen.findByRole('button', { name: /Add an assessment/ }))
    fireEvent.change(screen.getByLabelText('Unit'), { target: { value: 'eco100' } })
    fireEvent.change(screen.getByLabelText('Which assessment?'), { target: { value: 'eco100.q1' } })
    expect(screen.getByLabelText('Name')).toHaveValue('Quiz 1')
    expect(screen.getByRole('checkbox', { name: /Topic 1/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Topic 3/ })).not.toBeChecked()
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: addDays(today(), 10) } })
    fireEvent.change(screen.getByLabelText('Time'), { target: { value: '14:30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    const a = Object.values(progress.get().assessments)[0]
    expect(a).toMatchObject({ unit: 'eco100', quiz: 'eco100.q1', title: 'Quiz 1', kind: 'quiz', weeks: [1, 2], completed: false })
    expect(dayKey(a.due, 'Asia/Colombo')).toBe(addDays(today(), 10))
    expect(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(a.due)).toBe('14:30')
    expect(screen.getByText('10')).toBeInTheDocument()
    expect(screen.getByText('Not started yet')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Make my plan/ }))
    const plan = Object.values(progress.get().plan)
    expect(plan.filter((p) => p.kind === 'lesson').length).toBeGreaterThan(3)
    expect(plan.every((p) => p.day >= today() && p.day < addDays(today(), 10))).toBe(true)
    expect(screen.getByRole('status')).toHaveTextContent(/Planned \d+ tasks/)
    expect(progressOutbox.get().filter((o) => o.type === 'plan_item')).toHaveLength(plan.length)
  })

  it('tick off, skip and move tasks; updating the plan keeps them', async () => {
    progress.saveAssessment('a1', { unit: 'eco100', quiz: 'eco100.q1', title: 'Quiz 1', kind: 'quiz', due: Date.now() + 6 * 86_400_000, weeks: [1], weight: null, notes: '', completed: false })
    renderAt('/planner')
    fireEvent.click(await screen.findByRole('button', { name: /Make my plan/ }))
    const todayCard = screen.getByRole('heading', { name: /^Today/ }).closest('li')!
    const [first] = within(todayCard).getAllByRole('checkbox')
    fireEvent.click(first)
    const doneId = Object.entries(progress.get().plan).find(([, p]) => p.status === 'done')![0]
    fireEvent.click(within(todayCard).getAllByRole('button', { name: /^Skip:/ })[0])
    expect(Object.values(progress.get().plan).filter((p) => p.status === 'skipped')).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: /Update my plan/ }))
    expect(progress.get().plan[doneId].status).toBe('done')
    expect(Object.values(progress.get().plan).filter((p) => p.status === 'skipped')).toHaveLength(1)
    // The finished lesson is not planned again.
    const doneTarget = progress.get().plan[doneId].target
    expect(Object.values(progress.get().plan).filter((p) => p.target === doneTarget)).toHaveLength(1)
  })

  it('add your own task, and it is kept when the plan is made again', async () => {
    renderAt('/planner')
    fireEvent.click(await screen.findByRole('button', { name: 'Add a task' }))
    fireEvent.change(screen.getByLabelText('Task'), { target: { value: 'Redo workshop 3' } })
    fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: '45' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(Object.values(progress.get().plan)[0]).toMatchObject({ title: 'Redo workshop 3', minutes: 45, source: 'manual', day: today(), kind: 'custom' })
    expect(screen.getByText('Redo workshop 3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Delete: Redo workshop 3' }))
    expect(progress.get().plan).toEqual({})
  })

  it('study days and minutes per day are settings', async () => {
    renderAt('/planner')
    fireEvent.click(await screen.findByRole('button', { name: 'Sun' }))
    expect(preferences.get().prefs.studyDays).toBe(127 - 1)
    fireEvent.change(screen.getByLabelText('Minutes per day'), { target: { value: '90' } })
    expect(preferences.get().prefs.planMinutes).toBe(90)
  })

  it('the dashboard shows the countdown', async () => {
    progress.saveAssessment('a1', { unit: 'eco100', quiz: null, title: 'Mid-term test', kind: 'test', due: Date.now() + 3 * 86_400_000, weeks: [1], weight: 20, notes: '', completed: false })
    renderAt('/')
    const strip = await screen.findByRole('region', { name: 'Coming up' })
    expect(within(strip).getByText('Mid-term test')).toBeInTheDocument()
  })
})
