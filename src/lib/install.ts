import { useSyncExternalStore } from 'react'

/**
 * Installing the site as an app (PWA). Chrome and Edge on Windows, Mac, Android and ChromeOS fire
 * `beforeinstallprompt`, which lets the site show its own Install button. Safari (iPhone, iPad, Mac)
 * never does, so those devices get step-by-step guidance on the /install page instead.
 */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type Platform = 'windows' | 'mac' | 'iphone' | 'android' | 'other'
type State = { canPrompt: boolean; installed: boolean }

let deferred: InstallPromptEvent | null = null
const standalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
let state: State = { canPrompt: false, installed: standalone() }
const listeners = new Set<() => void>()
const set = (s: Partial<State>) => {
  state = { ...state, ...s }
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // Show our own button instead of the browser's mini bar.
    deferred = e as InstallPromptEvent
    set({ canPrompt: true })
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    set({ canPrompt: false, installed: true })
  })
}

export const useInstall = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
    () => state,
  )

/** Opens the browser's own install window. Returns false when this browser cannot do that. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  const e = deferred
  deferred = null
  set({ canPrompt: false })
  await e.prompt()
  const { outcome } = await e.userChoice
  if (outcome === 'accepted') set({ installed: true })
  return true
}

export function detectPlatform(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints ?? 0): Platform {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iphone'
  // iPadOS reports itself as a Mac; a touch screen gives it away.
  if (/Macintosh/i.test(ua) && touchPoints > 1) return 'iphone'
  if (/Android/i.test(ua)) return 'android'
  if (/Windows/i.test(ua)) return 'windows'
  if (/Macintosh|Mac OS X/i.test(ua)) return 'mac'
  return 'other'
}

/** Test helper: pretend the browser offered (or stopped offering) an install prompt. */
export function setInstallPromptForTests(e: InstallPromptEvent | null, installed = false) {
  deferred = e
  state = { canPrompt: !!e, installed }
  listeners.forEach((l) => l())
}
