import type { ReactNode } from 'react'

/** Types for the plotting kit in Plot.jsx, so typed diagrams can use it. */
export type Point = number[]
export const C: Record<'demand' | 'supply' | 'alt' | 'purple' | 'pink' | 'teal' | 'muted' | 'text' | 'axis' | 'grid', string>
export function Plot(p: {
  width?: number
  height?: number
  xMin?: number
  xMax: number
  yMin?: number
  yMax: number
  xLabel?: string
  yLabel?: string
  xTicks?: number[]
  yTicks?: number[]
  xFmt?: (v: number) => ReactNode
  yFmt?: (v: number) => ReactNode
  grid?: boolean
  children?: ReactNode
  title?: string
  onPointer?: (x: number, y: number, type: string) => void
}): ReactNode
export interface LineStyle {
  color?: string
  width?: number
  dashed?: boolean
  label?: string
  labelAt?: 'start' | 'end'
  labelDx?: number
  labelDy?: number
  opacity?: number
}
export function Line(p: LineStyle & { points: Point[] }): ReactNode
export function Curve(p: LineStyle & { fn: (x: number) => number; from: number; to: number; steps?: number }): ReactNode
export function Dot(p: { x: number; y: number; color?: string; r?: number; label?: string; dx?: number; dy?: number; onClick?: () => void; ring?: boolean }): ReactNode
export function Guide(p: { x: number; y: number; color?: string; toX?: boolean; toY?: boolean; xText?: string; yText?: string }): ReactNode
export function Area(p: { x1: number; x2: number; y1: number; y2: number; color?: string; opacity?: number; label?: string }): ReactNode
export function Text(p: { x: number; y: number; children?: ReactNode; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end'; weight?: number }): ReactNode
export function Arrow(p: { from: Point; to: Point; color?: string; width?: number }): ReactNode
export function DiagramCard(p: { title: ReactNode; caption?: ReactNode; children?: ReactNode; controls?: ReactNode; source?: string }): ReactNode
export function Slider(p: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => ReactNode }): ReactNode
export function Seg<T extends string>(p: { options: (readonly [T, string])[]; value: T; onChange: (v: T) => void }): ReactNode
export const fmt2: (v: number) => string
export const money: (v: number) => string
