// Hand-rolled SVG charts — no chart library, full control of brand styling.
// Every chart renders into a plain <svg> so downloadSvgAsPng works on all.

import { useEffect, useRef, useState } from 'react'
import { downloadSvgAsPng } from './exporters'
import { formatPeriod } from '../domain/periods'
import { fmtNum } from '../domain/aggregate'

const BODY = 'var(--font-body)'
const DIM = 'var(--ink-2)'
const GRID = 'var(--line)'

/** Charts are drawn at the width they are shown, so their text stays the same size on a phone. */
function useWidth(fallback: number) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(fallback)
  useEffect(() => {
    if (!box.current) return
    const ro = new ResizeObserver(es => setW(Math.max(260, Math.round(es[0].contentRect.width))))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])
  return [box, w] as const
}

export function ChartExportButton({ svgRef, name }: { svgRef: React.RefObject<SVGSVGElement | null>; name: string }) {
  return (
    <button
      className="btn btn-subtle btn-sm no-print"
      onClick={() => { if (svgRef.current) downloadSvgAsPng(svgRef.current, `${name}.png`) }}
      aria-label={`Download ${name} chart as image`}
    >Save image</button>
  )
}

// ── Horizontal bars ──────────────────────────────────────────────

export interface BarRow { label: string; value: number; color?: string; sub?: string }

export function HBarChart({ rows, format = fmtNum, svgRef }: {
  rows: BarRow[]
  format?: (n: number) => string
  svgRef?: React.RefObject<SVGSVGElement | null>
}) {
  const internalRef = useRef<SVGSVGElement>(null)
  const ref = svgRef ?? internalRef
  const max = Math.max(...rows.map(r => r.value), 1)
  const [box, W] = useWidth(560)
  const rowH = 36, labelW = Math.min(200, Math.round(W * 0.42)), chars = Math.floor(labelW / 7.4)
  const H = rows.length * rowH + 4

  return (
    <div ref={box}><svg ref={ref} viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}
      role="img" aria-label={`Bar chart. ${rows.map(r => `${r.label}: ${format(r.value)}`).join('; ')}`}>
      <line x1={labelW} x2={labelW} y1={2} y2={H - 2} stroke="var(--ink)" />
      {rows.map((r, i) => {
        const y = i * rowH + 4
        const w = Math.max(2, (r.value / max) * (W - labelW - 64))
        return (
          <g key={i}>
            <title>{`${r.label}: ${format(r.value)}`}</title>
            <text x={0} y={y + 19} fill="var(--ink)" fontSize="14" fontFamily={BODY}>
              {r.label.length > chars ? r.label.slice(0, chars - 1).trimEnd() + '…' : r.label}
            </text>
            <rect x={labelW} y={y + 5} width={w} height={18} fill={r.color ?? 'var(--series)'} />
            <text x={labelW + w + 8} y={y + 19} fill="var(--ink)" fontSize="14" fontWeight="600" fontFamily={BODY}>
              {format(r.value)}
            </text>
          </g>
        )
      })}
    </svg></div>
  )
}

// ── Trend line ───────────────────────────────────────────────────

export function TrendLine({ series, svgRef, height = 260 }: {
  series: { period: string; value: number }[]
  svgRef?: React.RefObject<SVGSVGElement | null>
  height?: number
}) {
  const internalRef = useRef<SVGSVGElement>(null)
  const ref = svgRef ?? internalRef
  const [box, W] = useWidth(900)
  const H = height
  const pad = { l: 52, r: 34, t: 14, b: 32 }

  if (series.length === 0) {
    return <p ref={box}>No data yet for this period range.</p>
  }

  const max = Math.max(...series.map(s => s.value), 1)
  const xs = (i: number) => series.length === 1
    ? pad.l + (W - pad.l - pad.r) / 2
    : pad.l + (i / (series.length - 1)) * (W - pad.l - pad.r)
  const ys = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b)

  const pts = series.map((s, i) => `${xs(i)},${ys(s.value)}`).join(' ')

  return (
    <div ref={box}><svg ref={ref} viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}
      role="img" aria-label={`Trend line. ${series.map(s => `${formatPeriod(s.period)}: ${fmtNum(s.value)}`).join('; ')}`}>
      {[0, 0.5, 1].map(f => (
        <g key={f}>
          <line x1={pad.l} x2={W - pad.r} y1={ys(max * f)} y2={ys(max * f)} stroke={GRID} />
          <text x={pad.l - 6} y={ys(max * f) + 5} textAnchor="end" fill={DIM} fontSize="14" fontFamily={BODY}>
            {fmtNum(max * f)}
          </text>
        </g>
      ))}
      <polyline points={pts} fill="none" stroke="var(--series)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {series.map((s, i) => (
        <g key={s.period}>
          <circle cx={xs(i)} cy={ys(s.value)} r="6" fill="var(--series)">
            <title>{`${formatPeriod(s.period)}: ${fmtNum(s.value)}`}</title>
          </circle>
          {(series.length - 1 - i) % Math.ceil(series.length / Math.max(2, Math.floor(W / 96))) === 0 && (
            <text x={xs(i)} y={H - 6} textAnchor="middle" fill={DIM} fontSize="14" fontFamily={BODY}>
              {formatPeriod(s.period)}
            </text>
          )}
        </g>
      ))}
    </svg></div>
  )
}
