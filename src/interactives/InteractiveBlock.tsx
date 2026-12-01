import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType } from 'react'
import { INTERACTIVES } from './registry'
import { renderInline } from '@/content/inline'
import { ErrorState, Skeleton } from '@/components/ui'
import { Icon } from '@/components/Icon'

type Status = { state: 'checking' } | { state: 'ok'; props: Record<string, unknown> } | { state: 'invalid'; message: string }

export function InteractiveBlock({ component, props, title, caption, frame = 'card' }: { component: string; props: Record<string, unknown>; title?: string; caption?: string; frame?: 'card' | 'plain' }) {
  const def = INTERACTIVES[component]
  const Lazy = useMemo<ComponentType<Record<string, unknown>> | null>(() => (def ? lazy(def.load) : null), [def])
  const [status, setStatus] = useState<Status>({ state: 'checking' })

  useEffect(() => {
    if (!def) return
    let alive = true
    def
      .loadSchema()
      .then((schema) => {
        const parsed = schema.safeParse(props)
        if (!alive) return
        setStatus(parsed.success ? { state: 'ok', props: parsed.data as Record<string, unknown> } : { state: 'invalid', message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') })
      })
      .catch(() => alive && setStatus({ state: 'invalid', message: 'Could not load this activity.' }))
    return () => {
      alive = false
    }
  }, [def, props])

  if (!def || !Lazy) return <ErrorState title="Activity unavailable" message={`Unknown interactive "${component}".`} />

  const body = (
    <>
      {status.state === 'checking' && <Skeleton className="h-48 w-full" />}
      {status.state === 'invalid' && <ErrorState title="This activity's settings are invalid" message={status.message} />}
      {status.state === 'ok' && (
        <Suspense fallback={<Skeleton className="h-48 w-full" />}>
          <Lazy {...status.props} />
        </Suspense>
      )}
    </>
  )
  if (frame === 'plain') return <div className="my-4">{body}</div>

  return (
    <section className="card my-6 overflow-hidden" aria-label={title ?? def.title}>
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold dark:border-slate-800 dark:bg-slate-900/60">
        <Icon name="play" className="h-4 w-4 text-accent-600 dark:text-accent-400" />
        {title ? renderInline(title) : def.title}
      </div>
      <div className="p-4 sm:p-5">{body}</div>
      {caption && <p className="border-t border-slate-200 px-5 py-3 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">{renderInline(caption)}</p>}
    </section>
  )
}
