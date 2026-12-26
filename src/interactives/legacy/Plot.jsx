import { createContext, useContext } from 'react'

/* A tiny SVG plotting kit shared by every interactive diagram. Colours come from CSS variables so diagrams follow light/dark mode. */

const PlotCtx = createContext(null)
const usePlot = () => useContext(PlotCtx)

export const C = {
  demand: 'var(--c-demand)',
  supply: 'var(--c-supply)',
  alt: 'var(--c-alt)',
  purple: 'var(--c-purple)',
  pink: 'var(--c-pink)',
  teal: 'var(--c-teal)',
  muted: 'var(--c-muted)',
  text: 'var(--chart-text)',
  axis: 'var(--chart-axis)',
  grid: 'var(--chart-grid)',
}

export function Plot({
  width = 520,
  height = 340,
  xMin = 0,
  xMax,
  yMin = 0,
  yMax,
  xLabel,
  yLabel,
  xTicks = [],
  yTicks = [],
  xFmt = (v) => v,
  yFmt = (v) => v,
  grid = true,
  children,
  title,
  onPointer,
}) {
  const m = { l: 56, r: 20, t: 18, b: 46 }
  const w = width - m.l - m.r
  const h = height - m.t - m.b
  const sx = (x) => m.l + ((x - xMin) / (xMax - xMin)) * w
  const sy = (y) => m.t + h - ((y - yMin) / (yMax - yMin)) * h
  const inv = (px, py) => [xMin + ((px - m.l) / w) * (xMax - xMin), yMin + ((m.t + h - py) / h) * (yMax - yMin)]

  const handle = (e) => {
    if (!onPointer) return
    const svg = e.currentTarget
    const pt = svg.createSVGPoint()
    const src = e.touches ? e.touches[0] : e
    pt.x = src.clientX
    pt.y = src.clientY
    const p = pt.matrixTransform(svg.getScreenCTM().inverse())
    const [x, y] = inv(p.x, p.y)
    onPointer(Math.max(xMin, Math.min(xMax, x)), Math.max(yMin, Math.min(yMax, y)), e.type)
  }

  return (
    <PlotCtx.Provider value={{ sx, sy, m, w, h, xMin, xMax, yMin, yMax }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full select-none touch-pan-y"
        role="img"
        aria-label={title}
        onMouseMove={onPointer ? handle : undefined}
        onClick={onPointer ? handle : undefined}
        onTouchMove={onPointer ? handle : undefined}
      >
        {title && <title>{title}</title>}
        {grid &&
          yTicks.map((t) => <line key={`gy${t}`} x1={m.l} x2={m.l + w} y1={sy(t)} y2={sy(t)} stroke={C.grid} strokeWidth="1" />)}
        {grid &&
          xTicks.map((t) => <line key={`gx${t}`} y1={m.t} y2={m.t + h} x1={sx(t)} x2={sx(t)} stroke={C.grid} strokeWidth="1" />)}
        <line x1={m.l} y1={m.t + h} x2={m.l + w + 6} y2={m.t + h} stroke={C.axis} strokeWidth="1.5" />
        <line x1={m.l} y1={m.t - 6} x2={m.l} y2={m.t + h} stroke={C.axis} strokeWidth="1.5" />
        {xTicks.map((t) => (
          <text key={`tx${t}`} x={sx(t)} y={m.t + h + 16} fontSize="11" textAnchor="middle" fill={C.text}>
            {xFmt(t)}
          </text>
        ))}
        {yTicks.map((t) => (
          <text key={`ty${t}`} x={m.l - 8} y={sy(t) + 4} fontSize="11" textAnchor="end" fill={C.text}>
            {yFmt(t)}
          </text>
        ))}
        {xLabel && (
          <text x={m.l + w / 2} y={height - 6} fontSize="12" fontWeight="600" textAnchor="middle" fill={C.text}>
            {xLabel}
          </text>
        )}
        {yLabel && (
          <text transform={`translate(14 ${m.t + h / 2}) rotate(-90)`} fontSize="12" fontWeight="600" textAnchor="middle" fill={C.text}>
            {yLabel}
          </text>
        )}
        {children}
      </svg>
    </PlotCtx.Provider>
  )
}

export function Line({ points, color = C.demand, width = 3, dashed, label, labelAt = 'end', labelDx = 6, labelDy = 0, opacity = 1 }) {
  const { sx, sy } = usePlot()
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ')
  const lp = labelAt === 'start' ? points[0] : points[points.length - 1]
  return (
    <g opacity={opacity}>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dashed ? '6 5' : undefined} strokeLinecap="round" strokeLinejoin="round" />
      {label && (
        <text x={sx(lp[0]) + labelDx} y={sy(lp[1]) + labelDy} fontSize="13" fontWeight="700" fill={color}>
          {label}
        </text>
      )}
    </g>
  )
}

/** Plot y = fn(x) between from and to. */
export function Curve({ fn, from, to, steps = 80, ...rest }) {
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const x = from + ((to - from) * i) / steps
    const y = fn(x)
    if (Number.isFinite(y)) pts.push([x, y])
  }
  return <Line points={pts} {...rest} />
}

export function Dot({ x, y, color = C.text, r = 5, label, dx = 8, dy = -8, onClick, ring }) {
  const { sx, sy } = usePlot()
  return (
    <g onClick={onClick} style={onClick ? { cursor: 'pointer' } : undefined}>
      {onClick && <circle cx={sx(x)} cy={sy(y)} r={16} fill="transparent" />}
      {ring && <circle cx={sx(x)} cy={sy(y)} r={r + 5} fill="none" stroke={color} strokeWidth="2" opacity="0.5" />}
      <circle cx={sx(x)} cy={sy(y)} r={r} fill={color} stroke="white" strokeWidth="1.5" />
      {label && (
        <text x={sx(x) + dx} y={sy(y) + dy} fontSize="12.5" fontWeight="700" fill={color}>
          {label}
        </text>
      )}
    </g>
  )
}

/** Dashed guide lines from a point down to the x-axis and across to the y-axis. */
export function Guide({ x, y, color = C.muted, toX = true, toY = true, xText, yText }) {
  const { sx, sy, m, h } = usePlot()
  return (
    <g>
      {toX && <line x1={sx(x)} y1={sy(y)} x2={sx(x)} y2={m.t + h} stroke={color} strokeDasharray="4 4" strokeWidth="1.5" />}
      {toY && <line x1={m.l} y1={sy(y)} x2={sx(x)} y2={sy(y)} stroke={color} strokeDasharray="4 4" strokeWidth="1.5" />}
      {xText && (
        <text x={sx(x)} y={m.t + h + 30} fontSize="11.5" fontWeight="700" textAnchor="middle" fill={color}>
          {xText}
        </text>
      )}
      {yText && (
        <text x={m.l - 8} y={sy(y) - 6} fontSize="11.5" fontWeight="700" textAnchor="end" fill={color}>
          {yText}
        </text>
      )}
    </g>
  )
}

export function Area({ x1, x2, y1, y2, color = C.alt, opacity = 0.18, label }) {
  const { sx, sy } = usePlot()
  const X = Math.min(sx(x1), sx(x2))
  const Y = Math.min(sy(y1), sy(y2))
  return (
    <g>
      <rect x={X} y={Y} width={Math.abs(sx(x2) - sx(x1))} height={Math.abs(sy(y2) - sy(y1))} fill={color} opacity={opacity} />
      {label && (
        <text x={(sx(x1) + sx(x2)) / 2} y={(sy(y1) + sy(y2)) / 2 + 4} fontSize="12" fontWeight="700" textAnchor="middle" fill={color}>
          {label}
        </text>
      )}
    </g>
  )
}

export function Text({ x, y, children, color = C.text, size = 12, anchor = 'start', weight = 600 }) {
  const { sx, sy } = usePlot()
  return (
    <text x={sx(x)} y={sy(y)} fontSize={size} fontWeight={weight} textAnchor={anchor} fill={color}>
      {children}
    </text>
  )
}

export function Arrow({ from, to, color = C.text, width = 2 }) {
  const { sx, sy } = usePlot()
  const [x1, y1, x2, y2] = [sx(from[0]), sy(from[1]), sx(to[0]), sy(to[1])]
  const a = Math.atan2(y2 - y1, x2 - x1)
  const s = 8
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width} />
      <path d={`M${x2},${y2} L${x2 - s * Math.cos(a - 0.45)},${y2 - s * Math.sin(a - 0.45)} L${x2 - s * Math.cos(a + 0.45)},${y2 - s * Math.sin(a + 0.45)} Z`} fill={color} />
    </g>
  )
}

/** Card wrapper for an interactive diagram with a caption and controls. */
export function DiagramCard({ title, caption, children, controls, source = 'Interactive diagram' }) {
  return (
    <figure className="card my-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2 text-sm font-bold">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-brand-600 text-white">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M3 3v18h18M7 15l4-4 3 3 5-6" /></svg>
          </span>
          {title}
        </div>
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{source}</span>
      </div>
      <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0">{children}</div>
        <div className="min-w-0 text-[15px] leading-7">{controls}</div>
      </div>
      {caption && <figcaption className="border-t border-slate-200 px-5 py-3 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">{caption}</figcaption>}
    </figure>
  )
}

export function Slider({ label, value, min, max, step = 1, onChange, fmt = (v) => v }) {
  return (
    <label className="block py-1.5">
      <div className="mb-1 flex justify-between text-sm font-medium">
        <span>{label}</span>
        <span className="font-mono text-brand-700 dark:text-brand-300">{fmt(value)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-brand-600" />
    </label>
  )
}

export function Seg({ options, value, onChange }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${value === v ? 'bg-white text-brand-700 shadow dark:bg-slate-700 dark:text-brand-300' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

export const fmt2 = (v) => (Math.round(v * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })
export const money = (v) => `$${fmt2(v)}`
