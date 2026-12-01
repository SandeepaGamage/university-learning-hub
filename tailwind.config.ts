import type { Config } from 'tailwindcss'

// `accent` (alias `brand`) is driven by CSS variables so every unit can carry its own colour
// while sharing one stylesheet. See src/design/accents.ts and src/styles/index.css.
const shades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const
const accent = Object.fromEntries(shades.map((s) => [s, `rgb(var(--accent-${s}) / <alpha-value>)`]))

export default {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: { accent, brand: accent },
      keyframes: {
        fadeUp: { '0%': { opacity: '0', transform: 'translateY(6px)' }, '100%': { opacity: '1', transform: 'none' } },
      },
      animation: { fadeUp: 'fadeUp .25s ease-out both' },
    },
  },
  plugins: [],
} satisfies Config
