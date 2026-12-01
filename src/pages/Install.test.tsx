import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { setInstallPromptForTests } from '@/lib/install'
import { Install } from './Install'

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/install']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="install" element={<Install />} />
        <Route path="account" element={<p>Account page</p>} />
      </Routes>
    </MemoryRouter>,
  )

describe('install page', () => {
  afterEach(() => setInstallPromptForTests(null))

  it('has step-by-step guidance for Windows, Mac, iPhone and Android', () => {
    renderPage()
    for (const name of ['Windows laptop or PC', 'MacBook or iMac', 'iPhone or iPad', 'Android phone or tablet'])
      expect(screen.getByRole('heading', { name })).toBeInTheDocument()
    expect(screen.getByText(/Add to Home Screen/)).toBeInTheDocument()
    expect(screen.getByText(/Make all units available offline/)).toBeInTheDocument()
  })

  it('offers one-click install when the browser allows it', async () => {
    const prompt = vi.fn(async () => {})
    act(() => setInstallPromptForTests(Object.assign(new Event('beforeinstallprompt'), { prompt, userChoice: Promise.resolve({ outcome: 'accepted' as const }) })))
    renderPage()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Install the Learning Hub/ })))
    expect(prompt).toHaveBeenCalled()
    expect(screen.getByText('Already installed')).toBeInTheDocument()
  })
})
