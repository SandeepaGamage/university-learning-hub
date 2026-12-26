import type { Config } from 'tailwindcss'
import colors from 'tailwindcss/colors'

// Black-and-white glass look. `accent` (alias `brand`) is a grey scale driven by CSS variables
// (src/styles/index.css), so solid accent fills are black in light mode and white in dark mode.
// Decorative hues are mapped to the same neutral greys. Green (correct), red (wrong), yellow and
// pink (highlights) keep their colour because they carry meaning; diagram colours are CSS variables.
const shades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const
const accent = Object.fromEntries(shades.map((s) => [s, `rgb(var(--accent-${s}) / <alpha-value>)`]))
const MONO_HUES = ['slate', 'gray', 'zinc', 'stone', 'indigo', 'violet', 'purple', 'sky', 'blue', 'teal', 'cyan', 'amber', 'orange', 'fuchsia'] as const
const mono = Object.fromEntries(MONO_HUES.map((h) => [h, colors.neutral]))

// Glass fills: grey background tints are see-through, so panels inside a glass card let the page
// colour come through. 50-200 are the light-mode tints, 700-900 the dark-mode ones.
const tint = (rgb: string, strength: number) => `rgb(${rgb} / calc(<alpha-value> * ${strength}))`
const glassTints = {
  50: tint('15 23 42', 0.035),
  100: tint('15 23 42', 0.06),
  200: tint('15 23 42', 0.12),
  700: tint('255 255 255', 0.18),
  800: tint('255 255 255', 0.1),
  900: tint('255 255 255', 0.06),
}

export default {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  darkMode: 'class',
  // Touch screens have no hover, so hover styles would otherwise stick after a tap.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      fontFamily: {
        sans: ['Lexend', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: { ...mono, accent, brand: accent },
      backgroundColor: { slate: { ...colors.neutral, ...glassTints } },
      // Lines are see-through too, so they show on both light and dark glass.
      borderColor: { slate: { ...colors.neutral, 200: tint('15 23 42', 0.16), 700: tint('255 255 255', 0.22), 800: tint('255 255 255', 0.15) } },
      // Secondary text is set per theme so that it stays readable on glass.
      textColor: { slate: { ...colors.neutral, 400: 'rgb(var(--text-faint) / <alpha-value>)', 500: 'rgb(var(--text-quiet) / <alpha-value>)' } },
      keyframes: {
        fadeUp: { '0%': { opacity: '0', transform: 'translateY(6px)' }, '100%': { opacity: '1', transform: 'none' } },
      },
      animation: { fadeUp: 'fadeUp .25s ease-out both' },
    },
  },
  plugins: [],
} satisfies Config
