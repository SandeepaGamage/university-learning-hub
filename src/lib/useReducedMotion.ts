import { useEffect, useState } from 'react'
import { usePreferences } from '@/features/preferences/preferences'

/** Whether to avoid animation: the student's own choice in Settings, or else the device's setting. */
export function useReducedMotion(): boolean {
  const { motion } = usePreferences()
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return motion === 'reduce' ? true : motion === 'full' ? false : reduced
}
