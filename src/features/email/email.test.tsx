import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AuthProvider } from '@/features/auth/auth'
import { preferences } from '@/features/preferences/preferences'
import { Settings } from '@/pages/Settings'
import { Unsubscribe } from '@/pages/Unsubscribe'
import { dueIn, renderEmail, subjectOf, when, type Job } from '../../../supabase/functions/email-reminders/template.ts'
import { hourLabel } from './email'

const job = (over: Partial<Job> = {}): Job => ({
  log_id: 1,
  kind: 'daily',
  email: 'sam@example.com',
  name: 'Sam',
  day: '2026-12-07',
  time_zone: 'Asia/Colombo',
  unsubscribe_token: '11111111-2222-4333-8444-555555555555',
  assessments: [],
  study: null,
  ...over,
})
const links = { app: 'https://hub.example/', unsubscribe: 'https://hub.example/unsubscribe?token=11111111-2222-4333-8444-555555555555' }

describe('reminder email', () => {
  it('names the most urgent item in the subject and shows due dates in the student’s time zone', () => {
    const j = job({
      assessments: [
        { id: 'a', title: 'Essay', kind: 'assignment', unit_id: 'gbu100', due_at: '2026-12-10T03:30:00Z', lead: 3 },
        { id: 'b', title: 'Quiz 2', kind: 'quiz', unit_id: 'eco100', due_at: '2026-12-08T12:00:00Z', lead: 1 },
      ],
    })
    expect(subjectOf(j)).toBe('Due tomorrow: ECO100 Quiz 2 and 1 more')
    const mail = renderEmail(j, links)
    expect(mail.text).toContain('ECO100 Quiz: Quiz 2')
    expect(mail.text).toContain('Due in 3 days (Thu 10 Dec, 9:00 am)')
    expect(mail.text).toContain('https://hub.example/planner')
    expect(mail.html).toContain('University Learning Hub')
    expect(mail.html).toContain('https://hub.example/settings#email')
    expect(mail.html).toContain(links.unsubscribe)
    expect(mail.html.indexOf('Quiz 2')).toBeLessThan(mail.html.indexOf('Essay'))
  })

  it('escapes what students typed', () => {
    const mail = renderEmail(job({ assessments: [{ id: 'a', title: '<b>Lab & "report"</b>', kind: 'other', unit_id: 'acc100', due_at: '2026-12-07T18:00:00Z', lead: 0 }] }), links)
    expect(mail.html).toContain('&lt;b&gt;Lab &amp; &quot;report&quot;&lt;/b&gt;')
    expect(mail.html).not.toContain('<b>Lab')
  })

  it('lists study tasks, an unmet goal and flashcards', () => {
    const j = job({ study: { today: [{ id: 't', title: 'Read week 3', kind: 'lesson', unit_id: 'eco100', target: null, minutes: 30 }], overdue: [], goal: { kind: 'questions', target: 10, progress: 4 }, cards_due: 12 } })
    expect(subjectOf(j)).toBe('Your study plan for today')
    const mail = renderEmail(j, links)
    expect(mail.text).toContain('- Read week 3 (30 min)')
    expect(mail.text).toContain('Daily goal: 4 of 10 questions so far today.')
    expect(mail.text).toContain('12 flashcards are due')
    expect(subjectOf(job({ study: { today: [], overdue: [], goal: null, cards_due: 1 } }))).toBe('1 flashcard is due for review')
    expect(subjectOf(job({ study: { today: [], overdue: [], goal: { kind: 'any', target: 1, progress: 0 }, cards_due: null } }))).toBe('A reminder to study today')
  })

  it('marks a test email and still reads well with nothing due', () => {
    const mail = renderEmail(job({ kind: 'test' }), links)
    expect(mail.subject).toBe('Test email: Your Learning Hub reminders')
    expect(mail.text).toContain('Nothing is due right now')
  })

  it('writes times and countdowns simply', () => {
    expect([dueIn(0), dueIn(1), dueIn(7)]).toEqual(['Due today', 'Due tomorrow', 'Due in 7 days'])
    expect(when('2026-12-08T00:10:00Z', 'America/New_York')).toBe('Mon 7 Dec, 7:10 pm')
    expect([hourLabel(0), hourLabel(12), hourLabel(19)]).toEqual(['12:00 am', '12:00 pm', '7:00 pm'])
  })
})

const SESSION = { user: { id: 'u1', email: 'sam@example.com' } }
function fakeClient(session: unknown = SESSION) {
  const calls: unknown[] = []
  let settings = { enabled: false, deadlines: true, assessments: true, study: false, flashcards: false, lead_days: [1, 3], remind_hour: 19, study_days: [1, 2, 3, 4, 5], time_zone: 'UTC', email: 'sam@example.com', updated_at: null }
  let testReply: { data: unknown; error: unknown } = { data: { ok: true, email: 'sam@example.com' }, error: null }
  const log = [{ id: 1, day: '2026-12-06', kind: 'daily', status: 'failed', error: 'Email service said 401', created_at: '2026-12-06T14:00:00Z' }]
  const chain = (data: unknown) => {
    const q = { select: () => q, neq: () => q, order: () => q, limit: async () => ({ data, error: null }), eq: () => q, maybeSingle: async () => ({ data: { id: 'u1', display_name: 'Sam', role: 'student' }, error: null }) }
    return q
  }
  const client = {
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    from: (t: string) => chain(t === 'email_log' ? log : null),
    rpc: async (fn: string, args?: { p?: Record<string, unknown> }) => {
      calls.push([fn, args])
      if (fn === 'my_email_settings') return { data: settings, error: null }
      if (fn === 'save_email_settings') {
        settings = { ...settings, ...(args?.p ?? {}) } as typeof settings
        return { data: settings, error: null }
      }
      return { data: null, error: null }
    },
    functions: {
      invoke: async (name: string, opts: { body: unknown }) => {
        calls.push(['invoke', name, opts.body])
        if ((opts.body as { action: string }).action === 'unsubscribe') return { data: { ok: true }, error: null }
        return testReply
      },
    },
  }
  return { client: client as unknown as SupabaseClient, calls, failTests: (msg: string) => (testReply = { data: null, error: Object.assign(new Error('non-2xx'), { context: new Response(JSON.stringify({ error: msg }), { status: 429 }) }) }) }
}

const renderAt = (client: SupabaseClient, path: string) =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={[path]}>
      <AuthProvider client={client}>
        <Routes>
          <Route path="/settings" element={<Settings />} />
          <Route path="/unsubscribe" element={<Unsubscribe />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )

describe('email settings', () => {
  beforeEach(() => {
    preferences.reset()
    preferences.update({ timeZone: 'Asia/Colombo' })
  })

  it('asks signed-out visitors to sign in', () => {
    renderAt(fakeClient(null).client, '/settings')
    const section = screen.getByRole('region', { name: 'Email reminders' })
    expect(within(section).getByText(/to get reminder emails/)).toBeInTheDocument()
  })

  it('is off by default; turning it on saves with the time zone and shows the choices', async () => {
    const { client, calls } = fakeClient()
    renderAt(client, '/settings')
    const master = await screen.findByRole('switch', { name: /Send me reminder emails/ })
    expect(master).not.toBeChecked()
    expect(screen.queryByText('Remind me before a due date')).not.toBeInTheDocument()
    fireEvent.click(master)
    await screen.findByText('Saved.')
    expect(calls).toContainEqual(['save_email_settings', { p: { enabled: true, time_zone: 'Asia/Colombo' } }])
    expect(screen.getByText('sam@example.com')).toBeInTheDocument()
    expect(screen.getByText(/Your time zone: Asia\/Colombo/)).toBeInTheDocument()
    // The last chosen reminder day cannot be unticked.
    fireEvent.click(screen.getByRole('checkbox', { name: '3 days before' }))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: '1 day before' })).toBeDisabled())
    expect(calls).toContainEqual(['save_email_settings', { p: { lead_days: [1], time_zone: 'Asia/Colombo' } }])
    fireEvent.change(screen.getByLabelText(/Send at/), { target: { value: '7' } })
    await waitFor(() => expect(calls).toContainEqual(['save_email_settings', { p: { remind_hour: 7, time_zone: 'Asia/Colombo' } }]))
    fireEvent.click(screen.getByRole('switch', { name: /Study reminders/ }))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Saturday' }))
    await waitFor(() => expect(calls).toContainEqual(['save_email_settings', { p: { study_days: [1, 2, 3, 4, 5, 6], time_zone: 'Asia/Colombo' } }]))
  })

  it('sends a test email, explains a refusal, and shows delivery problems', async () => {
    const { client, calls, failTests } = fakeClient()
    renderAt(client, '/settings')
    expect(await screen.findByText(/Not delivered: Email service said 401/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Send me a test email/ }))
    expect(await screen.findByText(/Test email sent to sam@example.com/)).toBeInTheDocument()
    expect(calls).toContainEqual(['invoke', 'email-reminders', { action: 'test' }])
    failTests('You can send 3 test emails a day. Try again tomorrow.')
    fireEvent.click(screen.getByRole('button', { name: /Send me a test email/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You can send 3 test emails a day')
  })

  it('turns emails off from the link only after a click', async () => {
    const { client, calls } = fakeClient(null)
    renderAt(client, '/unsubscribe?token=11111111-2222-4333-8444-555555555555')
    expect(calls).toEqual([])
    fireEvent.click(await screen.findByRole('button', { name: 'Turn off reminder emails' }))
    expect(await screen.findByText(/You won't get any more reminder emails/)).toBeInTheDocument()
    expect(calls).toContainEqual(['invoke', 'email-reminders', { action: 'unsubscribe', token: '11111111-2222-4333-8444-555555555555' }])
  })

  it('says so when the link is broken', () => {
    renderAt(fakeClient(null).client, '/unsubscribe?token=abc')
    expect(screen.getByText(/This link is not complete/)).toBeInTheDocument()
  })
})
