import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Settings } from './Settings'
import { preferences } from '@/features/preferences/preferences'
import { applyReading } from '@/features/preferences/reading'

const renderSettings = () =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Settings />
    </MemoryRouter>,
  )

describe('settings page', () => {
  beforeEach(() => preferences.reset())

  it('changes the theme, time zone and formats', () => {
    renderSettings()
    fireEvent.click(screen.getByRole('radio', { name: /^Dark/ }))
    expect(preferences.get().prefs.theme).toBe('dark')
    fireEvent.change(screen.getByLabelText('Time zone'), { target: { value: 'Asia/Colombo' } })
    expect(preferences.get().prefs.timeZone).toBe('Asia/Colombo')
    fireEvent.click(screen.getByRole('radio', { name: /31\/12\/2026/ }))
    expect(preferences.get().prefs.dateFormat).toBe('dmy')
    expect(screen.getByText(/Asia\/Colombo/, { selector: 'span' })).toBeInTheDocument()
  })

  it('restoring defaults asks first', () => {
    preferences.update({ theme: 'dark' })
    renderSettings()
    fireEvent.click(screen.getByRole('button', { name: /Restore default settings/ }))
    expect(preferences.get().prefs.theme).toBe('dark')
    fireEvent.click(screen.getByRole('button', { name: 'Yes, restore defaults' }))
    expect(preferences.get().prefs.theme).toBe('system')
  })

  it('reading comfort settings are saved and applied to the page', () => {
    renderSettings()
    fireEvent.click(screen.getByRole('radio', { name: 'Extra large' }))
    fireEvent.click(screen.getByRole('radio', { name: /Dyslexia-friendly/ }))
    fireEvent.click(screen.getByRole('radio', { name: 'Roomy' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Narrow' }))
    fireEvent.click(screen.getByRole('radio', { name: 'High' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Fewer' }))
    const p = preferences.get().prefs
    expect(p).toMatchObject({ textSize: 'xlarge', font: 'dyslexic', lineSpacing: 'relaxed', readingWidth: 'narrow', contrast: 'high', motion: 'reduce' })
    const html = document.createElement('html')
    applyReading(p, html)
    expect(html.style.fontSize).toBe('125%')
    expect(html.style.getPropertyValue('--read-leading')).toBe('2.05')
    expect(html.style.getPropertyValue('--read-width')).toBe('38rem')
    expect(html.style.getPropertyValue('--font-read')).toMatch(/OpenDyslexic/)
    expect([...html.classList].sort()).toEqual(['hc', 'reduce-motion'])
    applyReading({ ...p, contrast: 'normal', motion: 'full', font: 'default' }, html)
    expect([...html.classList]).toEqual(['motion-full'])
  })

  it('reminder settings are saved, and browser alerts need permission', async () => {
    renderSettings()
    fireEvent.click(screen.getByRole('switch', { name: /Flashcards waiting for review/ }))
    fireEvent.click(screen.getByRole('radio', { name: '1 week before' }))
    expect(preferences.get().prefs).toMatchObject({ remindDue: false, remindAssessmentDays: 7, remindGoal: true, browserAlerts: false })

    const ask = vi.fn(async () => 'denied')
    vi.stubGlobal('Notification', Object.assign(function () {}, { permission: 'default', requestPermission: ask }))
    fireEvent.click(screen.getByRole('switch', { name: /browser alert/ }))
    expect(await screen.findByText(/blocking alerts/)).toBeInTheDocument()
    expect(ask).toHaveBeenCalled()
    expect(preferences.get().prefs.browserAlerts).toBe(false)

    vi.stubGlobal('Notification', Object.assign(function () {}, { permission: 'granted', requestPermission: ask }))
    fireEvent.click(screen.getByRole('switch', { name: /browser alert/ }))
    await vi.waitFor(() => expect(preferences.get().prefs.browserAlerts).toBe(true))
    vi.unstubAllGlobals()
  })
})
