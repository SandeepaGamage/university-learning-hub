import type { Preferences } from '@/features/preferences/preferences'

/**
 * Study reminders. They are shown inside the hub (on the home page), and, if the student turns
 * it on and the browser allows it, as one browser alert a day when the hub is opened.
 * Nothing is sent by email or from a server.
 */
export interface Reminder {
  id: string
  icon: 'cards' | 'clock' | 'flame'
  text: string
  to: string
}

export interface ReminderInput {
  cardsLeft: number | null
  assessments: { id: string; title: string; unitCode: string; days: number }[]
  goalMet: boolean
  /** Hour of the day (0–23) in the student's time zone. */
  hour: number
}

/** The goal reminder waits until the evening, so it does not nag first thing in the morning. */
export const GOAL_REMINDER_HOUR = 17

export function reminders(p: Pick<Preferences, 'remindDue' | 'remindAssessmentDays' | 'remindGoal'>, x: ReminderInput): Reminder[] {
  const out: Reminder[] = []
  if (p.remindAssessmentDays > 0)
    for (const a of x.assessments.filter((a) => a.days >= 0 && a.days <= p.remindAssessmentDays).sort((a, b) => a.days - b.days))
      out.push({ id: `assessment:${a.id}`, icon: 'clock', text: `${a.unitCode} ${a.title} is ${a.days === 0 ? 'today' : a.days === 1 ? 'tomorrow' : `in ${a.days} days`}`, to: '/planner' })
  if (p.remindDue && x.cardsLeft) out.push({ id: 'due', icon: 'cards', text: `${x.cardsLeft} flashcard${x.cardsLeft === 1 ? ' is' : 's are'} waiting for review today`, to: '/review' })
  if (p.remindGoal && !x.goalMet && x.hour >= GOAL_REMINDER_HOUR) out.push({ id: 'goal', icon: 'flame', text: "You haven't met today's study goal yet", to: '/progress' })
  return out
}

const DISMISSED = 'ulh-reminders-dismissed-v1'
const ALERTED = 'ulh-reminders-alerted-v1'

function read(key: string): { day: string; ids: string[] } {
  try {
    const x = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (x && typeof x.day === 'string' && Array.isArray(x.ids)) return x
  } catch {
    /* blocked or corrupted: nothing dismissed */
  }
  return { day: '', ids: [] }
}
function write(key: string, v: { day: string; ids: string[] }) {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* storage blocked: the reminder simply shows again */
  }
}

/** Reminders the student closed today stay closed until tomorrow. */
export function dismissedToday(today: string): Set<string> {
  const d = read(DISMISSED)
  return new Set(d.day === today ? d.ids : [])
}
export function dismiss(today: string, id: string) {
  write(DISMISSED, { day: today, ids: [...dismissedToday(today), id] })
}

/** The reminders that have not been shown as a browser alert today, and marks them as shown. */
export function takeUnalerted(today: string, list: Reminder[]): Reminder[] {
  const d = read(ALERTED)
  const seen = new Set(d.day === today ? d.ids : [])
  const fresh = list.filter((r) => !seen.has(r.id))
  if (fresh.length) write(ALERTED, { day: today, ids: [...seen, ...fresh.map((r) => r.id)] })
  return fresh
}

export const alertsSupported = () => typeof window !== 'undefined' && 'Notification' in window

/** Show one browser alert listing today's new reminders. Does nothing unless allowed. */
export function browserAlert(today: string, list: Reminder[]) {
  if (!alertsSupported() || Notification.permission !== 'granted') return
  const fresh = takeUnalerted(today, list)
  if (!fresh.length) return
  try {
    new Notification('Study reminders', { body: fresh.map((r) => r.text).join('\n'), tag: `ulh-${today}`, icon: '/pwa-192.png' })
  } catch {
    /* some phones only allow alerts from an installed app: the home page still shows them */
  }
}
