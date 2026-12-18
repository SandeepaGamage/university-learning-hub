import { useEffect, useSyncExternalStore } from 'react'
import type { Preferences } from './preferences'

/**
 * Reading comfort: applies the student's text size, font, line spacing, reading width, contrast and
 * motion settings to the page through classes and CSS variables on <html>, so every page follows
 * them without changes of its own.
 */
export const TEXT_SIZE: Record<Preferences['textSize'], string> = { small: '93.75%', normal: '100%', large: '112.5%', xlarge: '125%' }
export const LINE_SPACING: Record<Preferences['lineSpacing'], string> = { compact: '1.55', normal: '1.8', relaxed: '2.05', loose: '2.3' }
export const READING_WIDTH: Record<Preferences['readingWidth'], string> = { narrow: '38rem', normal: '48rem', wide: '64rem' }
export const FONT_STACK: Record<Preferences['font'], string> = {
  default: "Lexend, system-ui, sans-serif",
  serif: "'Source Serif 4', Georgia, serif",
  legible: "'Atkinson Hyperlegible', Inter, system-ui, sans-serif",
  dyslexic: "OpenDyslexic, 'Atkinson Hyperlegible', system-ui, sans-serif",
}

/** The extra fonts are part of the site (free, open licence) and load only when chosen, so they also work offline. */
const FONT_FILES: Partial<Record<Preferences['font'], () => Promise<unknown>>> = {
  serif: () => Promise.all([import('@fontsource/source-serif-4/latin-400.css'), import('@fontsource/source-serif-4/latin-700.css')]),
  legible: () => Promise.all([import('@fontsource/atkinson-hyperlegible/latin-400.css'), import('@fontsource/atkinson-hyperlegible/latin-700.css')]),
  dyslexic: () => Promise.all([import('@fontsource/opendyslexic/latin-400.css'), import('@fontsource/opendyslexic/latin-700.css')]),
}

export function applyReading(p: Preferences, root: HTMLElement = document.documentElement) {
  root.style.fontSize = TEXT_SIZE[p.textSize]
  root.style.setProperty('--font-read', FONT_STACK[p.font])
  root.style.setProperty('--read-leading', LINE_SPACING[p.lineSpacing])
  root.style.setProperty('--read-width', READING_WIDTH[p.readingWidth])
  root.classList.toggle('hc', p.contrast === 'high')
  root.classList.toggle('reduce-motion', p.motion === 'reduce')
  root.classList.toggle('motion-full', p.motion === 'full')
  FONT_FILES[p.font]?.().catch(() => {
    /* offline before the font was saved: the fallback font is used */
  })
}

export function useApplyReading(p: Preferences) {
  useEffect(() => {
    applyReading(p)
  }, [p])
}

// ---- Focus reading: hides everything around a lesson until switched off ----

let focusReading = false
const listeners = new Set<() => void>()
export const focusReadingMode = {
  get: () => focusReading,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  set(on: boolean) {
    focusReading = on
    document.documentElement.classList.toggle('focus-reading', on)
    listeners.forEach((l) => l())
  },
}
export const useFocusReading = () => useSyncExternalStore(focusReadingMode.subscribe, focusReadingMode.get, focusReadingMode.get)
