import { useCallback, useEffect, useState } from 'react'

const KEY = 'ulh-theme'

/** Light/dark theme. Stored in localStorage only as an interface preference. */
export function useTheme(): [boolean, () => void] {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try {
      localStorage.setItem(KEY, dark ? 'dark' : 'light')
    } catch {
      /* storage unavailable: theme just won't persist */
    }
  }, [dark])
  return [dark, useCallback(() => setDark((d) => !d), [])]
}
