import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { progress } from '@/features/progress/store'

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

describe('navigation', () => {
  it('dashboard lists all four units', async () => {
    renderAt('/')
    for (const name of ['Economics for Business', 'Business Communications', 'Principles of Accounting', 'Human Resource Management']) expect(await screen.findByText(name)).toBeInTheDocument()
  })

  it('the main menu lists the sections and units and opens Settings', async () => {
    renderAt('/')
    fireEvent.click(await screen.findByRole('button', { name: 'Open menu' }))
    const menu = screen.getByRole('navigation', { name: 'Main menu' })
    expect(menu).toHaveTextContent('Focus timer')
    expect(await screen.findAllByText('Human Resource Management')).not.toHaveLength(0)
    fireEvent.click(screen.getByRole('link', { name: /Settings/ }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main menu' })).not.toBeInTheDocument()
  })

  it('unit page shows the unit label, quizzes and weeks', async () => {
    renderAt('/units/hrm200')
    expect(await screen.findByRole('heading', { level: 1, name: 'Human Resource Management' })).toBeInTheDocument()
    expect(await screen.findByText(/Cumulative: Weeks 1–2 again/)).toBeInTheDocument()
    expect(await screen.findByText('Recruitment and Selection')).toBeInTheDocument()
  })

  it('ECO100 uses "Topic" labels', async () => {
    renderAt('/units/eco100/weeks/2')
    expect(await screen.findByText('ECO100 · Topic 2')).toBeInTheDocument()
  })

  it('assessment material uses its own label instead of a topic number', async () => {
    renderAt('/units/eco100/weeks/20')
    expect(await screen.findByText('ECO100 · Assessment 2')).toBeInTheDocument()
    expect(screen.queryByText(/Topic 20/)).not.toBeInTheDocument()
  })

  it('a lesson check at the end of a lesson saves answers and shows a result', async () => {
    progress.reset()
    renderAt('/units/eco100/lessons/eco100.w20.long-run')
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
    for (let i = 1; i <= 5; i++) {
      expect(await screen.findByText(`Question ${i} of 5`)).toBeInTheDocument()
      const form = screen.getByRole('radiogroup')
      const right = form.querySelectorAll('[role=radio]')
      const wanted = /prices and promotions|A few large firms|shift left|True/
      fireEvent.click([...right].find((r) => wanted.test(r.textContent!))!)
      fireEvent.click(screen.getByRole('button', { name: 'Check answer' }))
      fireEvent.click(screen.getByRole('button', { name: /Next question|See result/ }))
    }
    expect(await screen.findByText('5 of 5 correct')).toBeInTheDocument()
    // The account's database only accepts known modes.
    expect(progress.get().attempts[0]).toMatchObject({ unitId: 'eco100', mode: 'practice', score: 5, total: 5 })
  })

  it('a missed question in the lesson check leads back to the part to reread', async () => {
    progress.reset()
    renderAt('/units/acc100/lessons/acc100.w1.what')
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
    const answers = JSON.parse(readFileSync(join(__dirname, '../content/acc100/questions/w1.json'), 'utf8')).questions as { key: string; answer: boolean }[]
    const warmUp = answers.find((q) => q.key === 'acc100.w1-warm-what')!
    fireEvent.click(screen.getByRole('radio', { name: warmUp.answer ? /False/ : /True/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }))
    fireEvent.click(await screen.findByRole('button', { name: /Show me the part to reread/ }))
    expect(document.querySelector('.prose-lesson .reread-flash')).toBeInTheDocument()
  })

  it('a glossary word in a lesson shows its meaning when tapped', async () => {
    renderAt('/units/acc100/lessons/acc100.w1.what')
    const word = (await screen.findAllByRole('button', { name: /: show meaning$/ }))[0]
    expect(word).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(word)
    expect(word).toHaveAttribute('aria-expanded', 'true')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(word).toHaveAttribute('aria-expanded', 'false')
  })

  it('lesson page tracks completion and bookmarks', async () => {
    progress.reset()
    renderAt('/units/acc100/lessons/acc100.w1.what')
    expect(await screen.findByRole('heading', { level: 1, name: 'What is accounting, and why does it matter?' })).toBeInTheDocument()
    expect(progress.get().lessons['acc100.w1.what']?.status).toBe('in_progress')
    fireEvent.click(screen.getByRole('button', { name: /Mark as complete/ }))
    expect(progress.get().lessons['acc100.w1.what']?.status).toBe('completed')
    fireEvent.click(screen.getByRole('button', { name: /Bookmark/ }))
    expect(progress.get().bookmarks['acc100.w1.what']).toBeTruthy()
    expect(await screen.findByText('Who uses accounting information?')).toBeInTheDocument()
  })

  it('a practice run records answers, scores and offers a retry', async () => {
    progress.reset()
    renderAt('/units/acc100/practice?keys=acc100.t1-m1&mode=retry')
    await screen.findByText('Which of the following is not a business transaction?')
    fireEvent.click(screen.getByRole('radio', { name: /Purchasing inventory/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(progress.get().mistakes['acc100.t1-m1']).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /See results/ }))
    expect(await screen.findByText('0 of 1 correct')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry the 1 I got wrong/ })).toBeInTheDocument()
    expect(progress.get().attempts[0]).toMatchObject({ unitId: 'acc100', score: 0, total: 1 })
  })

  it('moving to the next question keeps the page when scrollIntoView returns a Promise (newer Chrome)', async () => {
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = (() => Promise.resolve()) as unknown as typeof original
    try {
      progress.reset()
      renderAt('/units/gbu100/practice?keys=gbu100.t6-3,gbu100.t6-6&mode=retry')
      fireEvent.click(await screen.findByRole('radio', { name: /True/ }))
      fireEvent.click(screen.getByRole('button', { name: 'Check answer' }))
      fireEvent.click(screen.getByRole('button', { name: /Next question/ }))
      expect(await screen.findByText(/quickly learn and keep up with the evolution of technology/)).toBeInTheDocument()
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })

  it('every study tool page opens', async () => {
    for (const [path, heading] of [
      ['quiz', 'Quiz practice'],
      ['flashcards', 'Flashcards'],
      ['glossary', 'Glossary'],
      ['formulas', 'Formulas'],
      ['compare', 'Comparisons'],
      ['revision', 'Revision summary'],
      ['coverage', 'Lecture coverage'],
    ]) {
      const { unmount } = renderAt(`/units/eco100/${path}`)
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
      unmount()
    }
  })

  it('account page explains when accounts are not switched on', async () => {
    renderAt('/account')
    expect(await screen.findByRole('heading', { level: 1, name: 'Accounts are not switched on here' })).toBeInTheDocument()
  })

  it('focus timer starts and shows in the header', async () => {
    renderAt('/focus')
    fireEvent.click(await screen.findByRole('button', { name: /45/ }))
    fireEvent.click(screen.getByRole('button', { name: /Start focusing/ }))
    expect(await screen.findByRole('button', { name: /Pause/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Focus timer: (45:00|44:59) left/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /End session/ }))
    expect(await screen.findByRole('button', { name: /Start focusing/ })).toBeInTheDocument()
  })

  it('unknown pages and units show not found', async () => {
    renderAt('/units/xyz999')
    expect(await screen.findByText('Page not found')).toBeInTheDocument()
  })
})
