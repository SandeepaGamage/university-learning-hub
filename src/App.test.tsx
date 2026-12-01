import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'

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

  it('unit page shows the unit label, quizzes and weeks', async () => {
    renderAt('/units/hrm200')
    expect(await screen.findByRole('heading', { level: 1, name: 'Human Resource Management' })).toBeInTheDocument()
    expect(await screen.findByText('Covers Weeks 1-5 (cumulative)')).toBeInTheDocument()
    expect(await screen.findByText('Recruitment and Selection')).toBeInTheDocument()
  })

  it('ECO100 uses "Topic" labels', async () => {
    renderAt('/units/eco100/weeks/2')
    expect(await screen.findByText('ECO100 · Topic 2')).toBeInTheDocument()
  })

  it('lesson page renders blocks and the step-through diagram works', async () => {
    renderAt('/units/acc100/lessons/acc100.w1.platform-preview')
    expect(await screen.findByRole('heading', { level: 1, name: 'How lessons work in the Learning Hub' })).toBeInTheDocument()
    expect(await screen.findByText('Step 1 of 4')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
    expect(await screen.findByText('Step 2 of 4')).toBeInTheDocument()
  })

  it('unknown pages and units show not found', async () => {
    renderAt('/units/xyz999')
    expect(await screen.findByText('Page not found')).toBeInTheDocument()
  })
})
