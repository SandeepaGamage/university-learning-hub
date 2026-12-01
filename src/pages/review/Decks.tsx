import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUnits } from '@/data/hooks'
import { Badge, EmptyState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { newId, progress, useProgress, type PersonalCard } from '@/features/progress/store'
import { useDates } from '@/features/preferences/preferences'
import { addDays } from '@/lib/dates'

/** The student's own flashcard decks. Their cards join Due Today like the built-in cards. */
export function Decks() {
  const state = useProgress()
  const units = useUnits()
  const dates = useDates()
  const [open, setOpen] = useState<string | null>(null)
  const decks = Object.entries(state.decks).sort(([, a], [, b]) => a.name.localeCompare(b.name))
  const endOfToday = dates.dayStart(addDays(dates.today(), 1))
  const unitCode = (id: string | null) => (id ? units.data?.find((u) => u.id === id)?.code : null)

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader
        eyebrow="Flashcards"
        title="My flashcard decks"
        actions={
          <Link to="/review" className="btn-soft">
            <Icon name="cards" className="h-4 w-4" /> Due today
          </Link>
        }
      >
        Make your own cards for anything you want to remember. They are private to you and are mixed into your daily review with the cards from your units.
      </PageHeader>

      <DeckForm
        submitLabel="Create deck"
        units={units.data ?? []}
        onSubmit={(name, unit) => {
          const id = newId()
          progress.saveDeck(id, { name, unit })
          setOpen(id)
        }}
      />

      {decks.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No decks yet" icon="layers">
            Create a deck above, for example "ECO100 formulas" or "Exam definitions", then add cards to it.
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {decks.map(([id, deck]) => {
            const cards = Object.entries(state.pcards).filter(([, c]) => c.deck === id).sort(([, a], [, b]) => a.createdAt - b.createdAt)
            const due = cards.filter(([cid]) => {
              const s = state.schedules[`p.${cid}`]
              return !s || s.due < endOfToday
            }).length
            const isOpen = open === id
            return (
              <li key={id} className="card">
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : id)} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left">
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{deck.name}</span>
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {unitCode(deck.unit) && <Badge tone="accent">{unitCode(deck.unit)}</Badge>}
                      <Badge>{cards.length === 1 ? '1 card' : `${cards.length} cards`}</Badge>
                      {due > 0 && <Badge tone="amber">{due} due today</Badge>}
                    </span>
                  </span>
                  <Icon name="down" className={`h-5 w-5 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && <DeckBody id={id} deck={deck} cards={cards} units={units.data ?? []} />}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

type UnitLite = { id: string; code: string; name: string }

function DeckForm({ units, onSubmit, submitLabel, initial }: { units: UnitLite[]; onSubmit: (name: string, unit: string | null) => void; submitLabel: string; initial?: { name: string; unit: string | null } }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [unit, setUnit] = useState(initial?.unit ?? '')
  const unitId = useId()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    onSubmit(name.trim().slice(0, 80), unit || null)
    if (!initial) setName('')
  }
  return (
    <form onSubmit={submit} className={initial ? 'flex flex-wrap items-end gap-2' : 'card flex flex-wrap items-end gap-3 p-5'}>
      <label className="min-w-[12rem] flex-1">
        <span className="mb-1 block text-sm font-bold">Deck name</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. ECO100 exam definitions" required />
      </label>
      <div>
        <label htmlFor={unitId} className="mb-1 block text-sm font-bold">
          Unit
        </label>
        <select id={unitId} className="input !w-auto" value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="">No unit</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.code}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="btn-primary">
        {submitLabel}
      </button>
    </form>
  )
}

function DeckBody({ id, deck, cards, units }: { id: string; deck: { name: string; unit: string | null }; cards: [string, PersonalCard][]; units: UnitLite[] }) {
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  return (
    <div className="border-t border-slate-200 px-5 pb-5 pt-4 dark:border-slate-800">
      <CardForm key={cards.length} onSubmit={(front, back) => progress.saveCard(newId(), { deck: id, front, back })} submitLabel="Add card" />
      {cards.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
          {cards.map(([cid, c]) => (
            <CardRow key={cid} id={cid} card={c} />
          ))}
        </ul>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        {editing ? (
          <DeckForm
            units={units}
            initial={deck}
            submitLabel="Save"
            onSubmit={(name, unit) => {
              progress.saveDeck(id, { name, unit })
              setEditing(false)
            }}
          />
        ) : (
          <button type="button" className="btn-ghost" onClick={() => setEditing(true)}>
            Rename or change unit
          </button>
        )}
        {confirmDelete ? (
          <span className="flex flex-wrap items-center gap-2 text-sm">
            Delete "{deck.name}" and its {cards.length} {cards.length === 1 ? 'card' : 'cards'}? This cannot be undone.
            <button type="button" className="btn bg-rose-600 text-white hover:bg-rose-700" onClick={() => progress.deleteDeck(id)}>
              Yes, delete
            </button>
            <button type="button" className="btn-ghost" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" className="btn-ghost text-rose-600 dark:text-rose-400" onClick={() => setConfirmDelete(true)}>
            Delete deck
          </button>
        )}
      </div>
    </div>
  )
}

function CardForm({ onSubmit, submitLabel, initial, onCancel }: { onSubmit: (front: string, back: string) => void; submitLabel: string; initial?: { front: string; back: string }; onCancel?: () => void }) {
  const [front, setFront] = useState(initial?.front ?? '')
  const [back, setBack] = useState(initial?.back ?? '')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!front.trim() || !back.trim()) return
    onSubmit(front.trim().slice(0, 1000), back.trim().slice(0, 2000))
  }
  return (
    <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2">
      <label>
        <span className="mb-1 block text-sm font-bold">Front (question)</span>
        <textarea className="input min-h-[80px]" value={front} onChange={(e) => setFront(e.target.value)} maxLength={1000} required />
      </label>
      <label>
        <span className="mb-1 block text-sm font-bold">Back (answer)</span>
        <textarea className="input min-h-[80px]" value={back} onChange={(e) => setBack(e.target.value)} maxLength={2000} required />
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="btn-primary">
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

function CardRow({ id, card }: { id: string; card: PersonalCard }) {
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState(false)
  if (editing)
    return (
      <li className="py-3">
        <CardForm
          initial={card}
          submitLabel="Save card"
          onCancel={() => setEditing(false)}
          onSubmit={(front, back) => {
            progress.saveCard(id, { deck: card.deck, front, back })
            setEditing(false)
          }}
        />
      </li>
    )
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
      <div className="min-w-0 flex-1">
        <div className="whitespace-pre-line font-semibold">{card.front}</div>
        <div className="mt-0.5 whitespace-pre-line text-slate-600 dark:text-slate-400">{card.back}</div>
      </div>
      {confirm ? (
        <span className="flex items-center gap-1">
          <button type="button" className="btn bg-rose-600 !px-2.5 !py-1 text-white hover:bg-rose-700" onClick={() => progress.deleteCard(id)}>
            Delete
          </button>
          <button type="button" className="btn-ghost !px-2.5 !py-1" onClick={() => setConfirm(false)}>
            Keep
          </button>
        </span>
      ) : (
        <span className="flex gap-1">
          <button type="button" className="btn-ghost !px-2.5 !py-1" onClick={() => setEditing(true)} aria-label={`Edit card: ${card.front}`}>
            Edit
          </button>
          <button type="button" className="btn-ghost !px-2.5 !py-1 text-rose-600 dark:text-rose-400" onClick={() => setConfirm(true)} aria-label={`Delete card: ${card.front}`}>
            Delete
          </button>
        </span>
      )}
    </li>
  )
}
