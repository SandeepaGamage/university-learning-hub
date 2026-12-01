import { useSyncExternalStore } from 'react'

const subscribe = (l: () => void) => {
  window.addEventListener('online', l)
  window.addEventListener('offline', l)
  return () => {
    window.removeEventListener('online', l)
    window.removeEventListener('offline', l)
  }
}

/** True while the browser believes it has a network connection. */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
