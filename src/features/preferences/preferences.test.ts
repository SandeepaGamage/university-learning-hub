import { defaultPreferences, parsePreferences, preferences, reconcile, serverBody, type Preferences, type StoredPreferences } from './preferences'

const stored = (p: Omit<Partial<StoredPreferences>, 'prefs'> & { prefs?: Partial<Preferences> }): StoredPreferences => ({ v: 1, updatedAt: 0, dirty: false, ...p, prefs: { ...defaultPreferences(), ...p.prefs } })

describe('preferences', () => {
  beforeEach(() => preferences.reset())

  it('falls back to defaults for missing or invalid values', () => {
    expect(parsePreferences(null)).toEqual({ theme: 'system', timeZone: null, dateFormat: 'auto', timeFormat: 'auto', newCardsPerDay: 20, studyDays: 127, planMinutes: 60, textSize: 'normal', font: 'default', lineSpacing: 'normal', readingWidth: 'normal', contrast: 'normal', motion: 'system', remindDue: true, remindAssessmentDays: 3, remindGoal: true, browserAlerts: false })
    expect(parsePreferences({ theme: 'purple', timeZone: 'Mars/Olympus', dateFormat: 'dmy' })).toEqual({ theme: 'system', timeZone: null, dateFormat: 'dmy', timeFormat: 'auto', newCardsPerDay: 20, studyDays: 127, planMinutes: 60, textSize: 'normal', font: 'default', lineSpacing: 'normal', readingWidth: 'normal', contrast: 'normal', motion: 'system', remindDue: true, remindAssessmentDays: 3, remindGoal: true, browserAlerts: false })
  })

  it('a change is saved on the device and waits to be sent', () => {
    preferences.update({ theme: 'dark' })
    expect(preferences.get()).toMatchObject({ prefs: { theme: 'dark' }, dirty: true })
    expect(JSON.parse(localStorage.getItem('ulh-prefs-v1')!).prefs.theme).toBe('dark')
    const at = preferences.get().updatedAt
    preferences.markSaved(at - 1) // an older save does not clear a newer change
    expect(preferences.get().dirty).toBe(true)
    preferences.markSaved(at)
    expect(preferences.get().dirty).toBe(false)
  })

  it('the account copy wins unless this device has a newer unsaved change', () => {
    const server = { theme: 'dark', timeZone: 'Asia/Colombo', updatedAt: 2000 }
    expect(reconcile(stored({}), server)).toMatchObject({ result: 'adopted', next: { prefs: { theme: 'dark', timeZone: 'Asia/Colombo' }, dirty: false } })
    expect(reconcile(stored({ dirty: true, updatedAt: 3000, prefs: { theme: 'light' } }), server).result).toBe('push')
    expect(reconcile(stored({ dirty: true, updatedAt: 1000, prefs: { theme: 'light' } }), server)).toMatchObject({ result: 'adopted', next: { prefs: { theme: 'dark' } } })
  })

  it('an account with no settings yet receives the device changes, and nothing is sent otherwise', () => {
    expect(reconcile(stored({ dirty: true, updatedAt: 5 }), {}).result).toBe('push')
    expect(reconcile(stored({}), {}).result).toBe('same')
  })

  it('keeps account settings this version does not know about', () => {
    const body = serverBody({ readingSize: 'large', theme: 'dark', updatedAt: 1 }, stored({ updatedAt: 9, prefs: { theme: 'light' } }))
    expect(body).toMatchObject({ readingSize: 'large', theme: 'light', updatedAt: 9 })
  })

  it('restore defaults resets every setting', () => {
    preferences.update({ theme: 'dark', dateFormat: 'ymd' })
    preferences.restoreDefaults()
    expect(preferences.get().prefs).toEqual(defaultPreferences())
    expect(preferences.get().dirty).toBe(true)
  })
})
