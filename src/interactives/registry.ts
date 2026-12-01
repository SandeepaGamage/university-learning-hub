import type { ComponentType } from 'react'
import type { ZodType } from 'zod'

/**
 * The only place interactive components are wired up. Lessons reference a component by key
 * (e.g. "core.StepDiagram") and pass JSON props; the props are validated against the component's
 * schema before rendering. Unit-specific components are lazy-loaded so each unit's tools only
 * download when that unit is opened.
 */
export interface InteractiveDefinition {
  key: string
  title: string
  description: string
  load: () => Promise<{ default: ComponentType<Record<string, unknown>> }>
  loadSchema: () => Promise<ZodType>
}

const defs: InteractiveDefinition[] = [
  {
    key: 'core.StepDiagram',
    title: 'Step-through diagram',
    description: 'Builds a process or flow one step at a time, with play, pause, replay and step controls.',
    load: () => import('./core/StepDiagram') as unknown as Promise<{ default: ComponentType<Record<string, unknown>> }>,
    loadSchema: () => import('./core/StepDiagram.schema').then((m) => m.StepDiagramProps),
  },
]

export const INTERACTIVES: Record<string, InteractiveDefinition> = Object.fromEntries(defs.map((d) => [d.key, d]))
