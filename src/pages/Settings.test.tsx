import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Settings } from './Settings'
import { preferences } from '@/features/preferences/preferences'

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
})
