import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from '@/App'
import { contentRepo } from '@/data/hooks'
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

beforeEach(() => preferences.reset())

describe('reading comfort', () => {
  it('focus reading hides everything around the lesson until Esc', async () => {
    const [first] = await contentRepo.listLessons('eco100')
    const { unmount } = renderAt(`/units/eco100/lessons/${first.key}`)
    const html = document.documentElement
    fireEvent.click(await screen.findByRole('button', { name: 'Focus reading' }))
    expect(html).toHaveClass('focus-reading')
    expect(document.querySelector('header[data-chrome]')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(html).not.toHaveClass('focus-reading')
    fireEvent.click(screen.getByRole('button', { name: 'Focus reading' }))
    fireEvent.click(screen.getByRole('button', { name: /Exit focus reading/ }))
    expect(html).not.toHaveClass('focus-reading')
    // Leaving the lesson always switches it off.
    fireEvent.click(screen.getByRole('button', { name: 'Focus reading' }))
    unmount()
    expect(html).not.toHaveClass('focus-reading')
  })

  it('the chosen text size and spacing reach the page', async () => {
    preferences.update({ textSize: 'large', lineSpacing: 'loose' })
    renderAt('/settings')
    await screen.findByRole('heading', { name: 'Reading comfort' })
    expect(document.documentElement.style.fontSize).toBe('112.5%')
    expect(document.documentElement.style.getPropertyValue('--read-leading')).toBe('2.3')
  })
})
