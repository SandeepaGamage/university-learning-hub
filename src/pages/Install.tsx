import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Callout, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { detectPlatform, promptInstall, useInstall, type Platform } from '@/lib/install'

type Guide = { id: Exclude<Platform, 'other'>; title: string; browser: string; steps: ReactNode[]; after: string }

const GUIDES: Guide[] = [
  {
    id: 'windows',
    title: 'Windows laptop or PC',
    browser: 'Use Google Chrome or Microsoft Edge.',
    steps: [
      'Open the Learning Hub in Chrome or Edge.',
      <>
        Click the <b>Install</b> icon at the right end of the address bar (a small screen with a down arrow).
      </>,
      <>
        No icon? In Chrome open the <b>⋮</b> menu, then <b>Cast, save and share</b>, then <b>Install page as app</b>. In Edge open the <b>…</b> menu,
        then <b>Apps</b>, then <b>Install this site as an app</b>.
      </>,
      <>
        Click <b>Install</b>.
      </>,
    ],
    after: 'The Learning Hub opens in its own window and appears in the Start menu. Right-click its taskbar icon and choose "Pin to taskbar" to keep it there.',
  },
  {
    id: 'mac',
    title: 'MacBook or iMac',
    browser: 'Use Safari (macOS Sonoma or newer) or Google Chrome.',
    steps: [
      <>
        <b>Safari:</b> open the Learning Hub, then choose <b>File</b>, then <b>Add to Dock</b> in the menu bar, and click <b>Add</b>.
      </>,
      <>
        <b>Chrome:</b> click the <b>Install</b> icon at the right end of the address bar, or open the <b>⋮</b> menu, then <b>Cast, save and share</b>,
        then <b>Install page as app</b>.
      </>,
    ],
    after: 'The Learning Hub appears in your Dock and in Launchpad, and opens in its own window.',
  },
  {
    id: 'iphone',
    title: 'iPhone or iPad',
    browser: 'Use Safari. This is the most reliable browser for installing on an iPhone.',
    steps: [
      'Open the Learning Hub in Safari.',
      <>
        Tap the <b>Share</b> button (a square with an arrow pointing up). On iPhone it is at the bottom of the screen, on iPad at the top.
      </>,
      <>
        Scroll down and tap <b>Add to Home Screen</b>.
      </>,
      <>
        Tap <b>Add</b> in the top-right corner.
      </>,
    ],
    after: 'The Learning Hub icon appears on your Home Screen. Open it from there and it fills the whole screen like an app.',
  },
  {
    id: 'android',
    title: 'Android phone or tablet',
    browser: 'Use Google Chrome.',
    steps: [
      'Open the Learning Hub in Chrome.',
      <>
        If an <b>Install</b> bar appears at the bottom, tap it. Otherwise tap the <b>⋮</b> menu at the top right, then <b>Install app</b> (on some phones
        it says <b>Add to Home screen</b>).
      </>,
      <>
        Tap <b>Install</b>.
      </>,
    ],
    after: 'The Learning Hub appears on your Home screen and in your app list.',
  },
]

export function Install() {
  const { canPrompt, installed } = useInstall()
  const mine = detectPlatform()
  const guides = [...GUIDES].sort((a, b) => Number(b.id === mine) - Number(a.id === mine))

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="Download" title="Put the Learning Hub on your device">
        Install it like an app: it gets its own icon, opens in its own window, and keeps working without internet. It is free and takes less than a
        minute. Nothing is downloaded from an app store.
      </PageHeader>

      {installed ? (
        <Callout variant="info" title="Already installed">
          You are using the installed Learning Hub on this device.
        </Callout>
      ) : canPrompt ? (
        <section className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-5" aria-label="Install now">
          <div>
            <div className="font-bold">Your browser can install it in one click</div>
            <p className="text-sm text-slate-600 dark:text-slate-400">Click the button, then choose Install in the window that opens.</p>
          </div>
          <button type="button" className="btn-primary" onClick={() => void promptInstall()}>
            <Icon name="download" className="h-4 w-4" /> Install the Learning Hub
          </button>
        </section>
      ) : (
        <p className="mb-6 text-sm text-slate-600 dark:text-slate-400">Follow the steps for your device below. Your device is shown first.</p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {guides.map((g) => (
          <section key={g.id} className={`card p-5 ${g.id === mine ? 'ring-2 ring-accent-500' : ''}`} aria-labelledby={`install-${g.id}`}>
            <div className="mb-1 flex items-center justify-between gap-2">
              <h2 id={`install-${g.id}`} className="text-lg font-bold">
                {g.title}
              </h2>
              {g.id === mine && <Badge tone="accent">Your device</Badge>}
            </div>
            <p className="mb-3 text-sm text-slate-500">{g.browser}</p>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-6">
              {g.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{g.after}</p>
          </section>
        ))}
      </div>

      <section className="card mt-6 p-5" aria-label="After installing">
        <h2 className="mb-2 text-lg font-bold">After installing</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-6">
          <li>Open the Learning Hub from its new icon and sign in. You only need to do this once on each device.</li>
          <li>
            Go to{' '}
            <Link to="/account" className="font-semibold text-accent-700 underline dark:text-accent-300">
              Account
            </Link>{' '}
            and tap <b>Make all units available offline</b>, so every lesson, flashcard and quiz works without internet.
          </li>
          <li>Your progress is saved to your account, so it follows you between your laptop and phone.</li>
        </ol>
      </section>
    </div>
  )
}
