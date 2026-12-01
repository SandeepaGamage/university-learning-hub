import { z } from 'zod'

export const StepDiagramProps = z
  .object({
    /** Boxes in the order they appear, left to right (top to bottom on narrow screens). */
    nodes: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), label: z.string().min(1).max(40) }).strict()).min(2).max(8),
    /** Each step reveals the nodes it names (and all earlier ones) and highlights them. */
    steps: z
      .array(z.object({ title: z.string().min(1), text: z.string().min(1), focus: z.array(z.string()).min(1) }).strict())
      .min(1)
      .max(20),
    loop: z.boolean().optional(),
  })
  .strict()
  .superRefine((p, ctx) => {
    const ids = new Set(p.nodes.map((n) => n.id))
    p.steps.forEach((s, i) =>
      s.focus.forEach((f) => {
        if (!ids.has(f)) ctx.addIssue({ code: 'custom', path: ['steps', i, 'focus'], message: `Unknown node "${f}"` })
      }),
    )
  })

export type StepDiagramProps = z.infer<typeof StepDiagramProps>
