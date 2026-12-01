import type { HighlightColor } from '@/features/progress/store'

/** Highlight colours. `paint` matches the ::highlight() styles in styles/index.css. */
export const HIGHLIGHT_COLORS: { id: Exclude<HighlightColor, 'none'>; label: string; swatch: string }[] = [
  { id: 'yellow', label: 'Yellow', swatch: 'bg-yellow-300' },
  { id: 'green', label: 'Green', swatch: 'bg-emerald-300' },
  { id: 'blue', label: 'Blue', swatch: 'bg-sky-300' },
  { id: 'pink', label: 'Pink', swatch: 'bg-pink-300' },
]

export const swatchOf = (c: HighlightColor) => HIGHLIGHT_COLORS.find((x) => x.id === c)?.swatch ?? 'bg-slate-300'
