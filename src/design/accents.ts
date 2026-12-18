/**
 * Unit accent palettes. A unit stores only the palette NAME in the database (validated against this list),
 * so colours always come from a tested, accessible set and no raw CSS reaches the page from data.
 * Values are Tailwind's palettes as "r g b" triplets for use in rgb(var(--accent-600) / alpha).
 */
export const ACCENTS = {
  indigo: ['238 242 255', '224 231 255', '199 210 254', '165 180 252', '129 140 248', '99 102 241', '79 70 229', '67 56 202', '55 48 163', '49 46 129', '30 27 75'],
  teal: ['240 253 250', '204 251 241', '153 246 228', '94 234 212', '45 212 191', '20 184 166', '13 148 136', '15 118 110', '17 94 89', '19 78 74', '4 47 46'],
  blue: ['239 246 255', '219 234 254', '191 219 254', '147 197 253', '96 165 250', '59 130 246', '37 99 235', '29 78 216', '30 64 175', '30 58 138', '23 37 84'],
  purple: ['250 245 255', '243 232 255', '233 213 255', '216 180 254', '192 132 252', '168 85 247', '147 51 234', '126 34 206', '107 33 168', '88 28 135', '59 7 100'],
  emerald: ['236 253 245', '209 250 229', '167 243 208', '110 231 183', '52 211 153', '16 185 129', '5 150 105', '4 120 87', '6 95 70', '6 78 59', '2 44 34'],
  rose: ['255 241 242', '255 228 230', '254 205 211', '253 164 175', '251 113 133', '244 63 94', '225 29 72', '190 18 60', '159 18 57', '136 19 55', '76 5 25'],
  amber: ['255 251 235', '254 243 199', '253 230 138', '252 211 77', '251 191 36', '245 158 11', '217 119 6', '180 83 9', '146 64 14', '120 53 15', '69 26 3'],
  sky: ['240 249 255', '224 242 254', '186 230 253', '125 211 252', '56 189 248', '14 165 233', '2 132 199', '3 105 161', '7 89 133', '12 74 110', '8 47 73'],
  orange: ['255 247 237', '255 237 213', '254 215 170', '253 186 116', '251 146 60', '249 115 22', '234 88 12', '194 65 12', '154 52 18', '124 45 18', '67 20 7'],
  cyan: ['236 254 255', '207 250 254', '165 243 252', '103 232 249', '34 211 238', '6 182 212', '8 145 178', '14 116 144', '21 94 117', '22 78 99', '8 51 68'],
} as const satisfies Record<string, readonly string[]>

export type AccentName = keyof typeof ACCENTS
export const ACCENT_NAMES = Object.keys(ACCENTS) as AccentName[]
export const HUB_ACCENT: AccentName = 'indigo'

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

/**
 * The site uses one black-and-white look, so units no longer paint their own colour: the accent
 * comes from the grey scale in src/styles/index.css (which flips for dark mode). Set MONOCHROME to
 * false to bring the per-unit colours back.
 */
export const MONOCHROME = true

/** CSS custom properties for an accent, to spread into a `style` prop. Empty in the black-and-white look. */
export function accentVars(name: AccentName): Record<string, string> {
  if (MONOCHROME) return {}
  const palette = ACCENTS[name] ?? ACCENTS[HUB_ACCENT]
  return Object.fromEntries(SHADES.map((s, i) => [`--accent-${s}`, palette[i]]))
}
