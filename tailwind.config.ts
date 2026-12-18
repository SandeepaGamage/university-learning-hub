import type { Config } from 'tailwindcss'
import colors from 'tailwindcss/colors'

// Minimal black-and-white look. `accent` (alias `brand`) is a grey scale driven by CSS variables
// (src/styles/index.css), so solid accent fills are black in light mode and white in dark mode.
// Decorative hues are mapped to the same neutral greys. Green (correct), red (wrong), yellow and
// pink (highlights) keep their colour because they carry meaning; diagram colours are CSS variables.
const shades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const
const accent = Object.fromEntries(shades.map((s) => [s, `rgb(var(--accent-${s}) / <alpha-value>)`]))
const MONO_HUES = ['slate', 'gray', 'zinc', 'stone', 'indigo', 'violet', 'purple', 'sky', 'blue', 'teal', 'cyan', 'amber', 'orange', 'fuchsia'] as const
const mono = Object.fromEntries(MONO_HUES.map((h) => [h, colors.neutral]))

export default {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Lexend', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: { ...mono, accent, brand: accent },
      keyframes: {
        fadeUp: { '0%': { opacity: '0', transform: 'translateY(6px)' }, '100%': { opacity: '1', transform: 'none' } },
      },
      animation: { fadeUp: 'fadeUp .25s ease-out both' },
    },
  },
  plugins: [],
} satisfies Config
