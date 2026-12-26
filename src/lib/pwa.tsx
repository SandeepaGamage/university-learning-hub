import { useRegisterSW } from 'virtual:pwa-register/react'

/** Shows a bar when a new version of the site has downloaded, so the student picks when to switch. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Check for a new version every hour while the site is open.
      if (reg) setInterval(() => reg.update(), 60 * 60_000)
    },
  })
  if (!needRefresh && !offlineReady) return null
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 bg-accent-50 px-4 py-2 text-sm text-accent-900 dark:bg-accent-950/50 dark:text-accent-100">
      {needRefresh ? (
        <>
          <span>A new version of the Learning Hub is ready.</span>
          <button type="button" className="btn-primary !py-1" onClick={() => updateServiceWorker(true)}>
            Update now
          </button>
          <button type="button" className="underline" onClick={() => setNeedRefresh(false)}>
            Later
          </button>
        </>
      ) : (
        <>
          <span>The Learning Hub now works offline on this device.</span>
          <button type="button" className="underline" onClick={() => setOfflineReady(false)}>
            OK
          </button>
        </>
      )}
    </div>
  )
}
