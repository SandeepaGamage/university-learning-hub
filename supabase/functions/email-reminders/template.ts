/**
 * The reminder email: subject, HTML and plain text, built from one job that the database prepared
 * (see email_claim_batch). Plain TypeScript with no Deno or browser APIs, so the app's tests can
 * check it too.
 */

export type JobAssessment = { id: string; title: string; kind: string; unit_id: string; due_at: string; lead: number }
export type JobTask = { id: string; title: string; kind: string; unit_id: string | null; target: string | null; minutes: number; day?: string }
export type Job = {
  log_id: number
  kind: 'daily' | 'test'
  email: string
  name: string | null
  day: string
  time_zone: string
  unsubscribe_token: string
  assessments: JobAssessment[]
  study: null | {
    today: JobTask[]
    overdue: JobTask[]
    goal: null | { kind: string; target: number; progress: number }
    cards_due: number | null
  }
}
export type Links = { app: string; unsubscribe: string }
export type Email = { subject: string; html: string; text: string }

const KIND: Record<string, string> = { quiz: 'Quiz', test: 'Test', exam: 'Exam', assignment: 'Assignment', presentation: 'Presentation', other: 'Deadline' }
const GOAL: Record<string, [string, string]> = { minutes: ['minute', 'minutes'], questions: ['question', 'questions'], cards: ['flashcard', 'flashcards'], lessons: ['lesson', 'lessons'] }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const unit = (id: string | null) => (id ? id.toUpperCase() : '')
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "Due today" / "Due tomorrow" / "Due in 3 days". */
export function dueIn(lead: number): string {
  if (lead <= 0) return 'Due today'
  if (lead === 1) return 'Due tomorrow'
  return `Due in ${lead} days`
}

/** "Thu 10 Dec, 9:00 am" in the student's time zone. */
export function when(iso: string, timeZone: string): string {
  const d = new Date(iso)
  const date = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short' }).format(d)
  const time = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit', hour12: true }).format(d).toLowerCase().replace(/\s+/g, ' ')
  return `${date}, ${time}`
}

function goalLine(g: { kind: string; target: number; progress: number }): string {
  if (!GOAL[g.kind]) return "You haven't studied yet today."
  const [one, many] = GOAL[g.kind]
  return `Daily goal: ${g.progress} of ${plural(g.target, one, many)} so far today.`
}

export function subjectOf(job: Job): string {
  const prefix = job.kind === 'test' ? 'Test email: ' : ''
  const a = [...job.assessments].sort((x, y) => x.lead - y.lead || x.due_at.localeCompare(y.due_at))
  if (a.length) {
    const first = a[0]
    const more = a.length > 1 ? ` and ${a.length - 1} more` : ''
    return `${prefix}${dueIn(first.lead)}: ${unit(first.unit_id)} ${first.title}${more}`
  }
  const s = job.study
  if (s && (s.today.length || s.overdue.length)) return `${prefix}Your study plan for today`
  if (s?.cards_due) return `${prefix}${plural(s.cards_due, 'flashcard is', 'flashcards are')} due for review`
  if (s?.goal) return `${prefix}A reminder to study today`
  return `${prefix}Your Learning Hub reminders`
}

/** Build the email for one job. */
export function renderEmail(job: Job, links: Links): Email {
  const app = links.app.replace(/\/+$/, '')
  const subject = subjectOf(job)
  const hello = job.name ? `Hi ${job.name},` : 'Hi,'
  const a = [...job.assessments].sort((x, y) => x.lead - y.lead || x.due_at.localeCompare(y.due_at))
  const s = job.study
  const empty = !a.length && !s
  const tasks = s ? [...s.today, ...s.overdue] : []

  // ---------- Plain text ----------
  const text: string[] = [hello, '']
  if (job.kind === 'test') text.push('This is the test email you asked for. Real reminders look like this.', '')
  if (empty) text.push('Nothing is due right now. When something is, your reminder will list it here.', '')
  if (a.length) {
    text.push('COMING UP')
    for (const x of a) text.push(`- ${unit(x.unit_id)} ${KIND[x.kind] ?? 'Deadline'}: ${x.title}`, `  ${dueIn(x.lead)} (${when(x.due_at, job.time_zone)})`)
    text.push(`Open your planner: ${app}/planner`, '')
  }
  if (s) {
    text.push('STUDY TODAY')
    for (const t of s.today) text.push(`- ${t.title} (${t.minutes} min)`)
    for (const t of s.overdue) text.push(`- ${t.title} (${t.minutes} min, from an earlier day)`)
    if (s.goal) text.push(goalLine(s.goal))
    if (s.cards_due) text.push(`${plural(s.cards_due, 'flashcard is', 'flashcards are')} due. Review them: ${app}/review`)
    if (tasks.length) text.push(`Open your plan: ${app}/planner`)
    text.push('')
  }
  text.push(
    '--',
    'You get this because you turned on email reminders in University Learning Hub.',
    `Change your email settings: ${app}/settings#email`,
    `Turn off all reminder emails: ${links.unsubscribe}`,
  )

  // ---------- HTML ----------
  const button = (href: string, label: string) =>
    `<a href="${esc(href)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;padding:10px 16px;border-radius:8px;font-size:14px">${esc(label)}</a>`
  const card = (inner: string) => `<tr><td style="padding:0 0 12px 0"><div style="border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;background:#ffffff">${inner}</div></td></tr>`
  const heading = (t: string) => `<tr><td style="padding:16px 0 8px 0;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#64748b">${esc(t)}</td></tr>`

  const rows: string[] = []
  rows.push(`<tr><td style="padding:0 0 8px 0;font-size:16px;color:#0f172a">${esc(hello)}</td></tr>`)
  if (job.kind === 'test') rows.push(`<tr><td style="padding:0 0 8px 0;font-size:14px;color:#334155">This is the test email you asked for. Real reminders look like this.</td></tr>`)
  if (empty) rows.push(`<tr><td style="padding:0 0 8px 0;font-size:14px;color:#334155">Nothing is due right now. When something is, your reminder will list it here.</td></tr>`)
  if (a.length) {
    rows.push(heading('Coming up'))
    for (const x of a) {
      const urgent = x.lead <= 1
      rows.push(
        card(
          `<div style="font-size:12px;font-weight:700;color:#4f46e5">${esc(unit(x.unit_id))} &middot; ${esc(KIND[x.kind] ?? 'Deadline')}</div>` +
            `<div style="font-size:16px;font-weight:700;color:#0f172a;margin-top:2px">${esc(x.title)}</div>` +
            `<div style="font-size:14px;color:${urgent ? '#b45309' : '#334155'};margin-top:4px"><strong>${esc(dueIn(x.lead))}</strong> &middot; ${esc(when(x.due_at, job.time_zone))}</div>`,
        ),
      )
    }
    rows.push(`<tr><td style="padding:0 0 8px 0">${button(`${app}/planner`, 'Open your planner')}</td></tr>`)
  }
  if (s) {
    rows.push(heading('Study today'))
    const lines: string[] = []
    if (tasks.length)
      lines.push(
        `<ul style="margin:0;padding-left:18px;font-size:14px;color:#0f172a">${s.today.map((t) => `<li style="margin:2px 0">${esc(t.title)} <span style="color:#64748b">(${t.minutes} min)</span></li>`).join('')}${s.overdue.map((t) => `<li style="margin:2px 0">${esc(t.title)} <span style="color:#64748b">(${t.minutes} min, from an earlier day)</span></li>`).join('')}</ul>`,
      )
    if (s.goal) lines.push(`<div style="font-size:14px;color:#334155;margin-top:8px">${esc(goalLine(s.goal))}</div>`)
    if (s.cards_due) lines.push(`<div style="font-size:14px;color:#334155;margin-top:8px">${esc(plural(s.cards_due, 'flashcard is', 'flashcards are'))} due for review. <a href="${esc(`${app}/review`)}" style="color:#4f46e5">Review now</a></div>`)
    rows.push(card(lines.join('')))
    if (tasks.length) rows.push(`<tr><td style="padding:0 0 8px 0">${button(`${app}/planner`, 'Open your study plan')}</td></tr>`)
  }

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 0 16px 0"><span style="display:inline-block;width:28px;height:28px;border-radius:8px;background:#4f46e5;color:#fff;font-weight:800;text-align:center;line-height:28px;font-size:14px;vertical-align:middle">U</span> <span style="font-size:16px;font-weight:800;color:#0f172a;vertical-align:middle">University Learning Hub</span></td></tr>
${rows.join('\n')}
<tr><td style="padding:24px 0 0 0;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b">You get this because you turned on email reminders in University Learning Hub.<br><a href="${esc(`${app}/settings#email`)}" style="color:#4f46e5">Change email settings</a> &middot; <a href="${esc(links.unsubscribe)}" style="color:#4f46e5">Turn off all reminder emails</a></td></tr>
</table></td></tr></table></body></html>`

  return { subject, html, text: text.join('\n') }
}
