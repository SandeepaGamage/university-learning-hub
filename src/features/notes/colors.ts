import type { HighlightColor } from '@/features/progress/store'

/** Highlight colours. `paint` matches the ::highlight() styles in styles/index.css. */
export const HIGHLIGHT_COLORS: { id: Exclude<HighlightColor, 'none'>; label: string; swatch: string }[] = [
  { id: 'yellow', label: 'Yellow', swatch: 'bg-[#fde047]' },
  { id: 'green', label: 'Green', swatch: 'bg-[#6ee7b7]' },
  { id: 'blue', label: 'Blue', swatch: 'bg-[#7dd3fc]' },
  { id: 'pink', label: 'Pink', swatch: 'bg-[#f9a8d4]' },
]

export const swatchOf = (c: HighlightColor) => HIGHLIGHT_COLORS.find((x) => x.id === c)?.swatch ?? 'bg-slate-300'
