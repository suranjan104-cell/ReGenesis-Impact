// The site's dot language, drawn as plain SVG: one dot is a fixed amount of
// money, and small pictures are made of the same dots.
import { Link } from 'react-router-dom'
import { fmtUsd } from '../domain/aggregate'
import type { Company } from '../domain/types'

export type PicKind = 'fund' | 'page' | 'ring' | 'quarter' | 'goals'

const PIC: Record<PicKind, { w: number; h: number; r: (x: number, y: number) => number }> = {
  // Money goes in on the left and spreads into what it changed.
  fund: { w: 34, h: 19, r: (x, y) => {
    const half = 0.4 + 9 * Math.pow(x / 33, 1.7), d = Math.abs(y - 9)
    return d <= half ? 0.24 + 0.2 * (1 - x / 33) + 0.05 * Math.cos(x * 0.9 + y) : 0.06
  } },
  page: { w: 15, h: 17, r: (x, y) => {
    if (x < 2 || x > 12) return 0
    if (x === 2 || x === 12 || y === 0 || y === 16) return 0.34
    if (y > 2 && y < 6 && x > 3 && x < 11) return 0.42
    return y > 7 && y < 15 && y % 2 === 0 && x > 3 && x < 11 - (y % 4) ? 0.26 : 0.07
  } },
  ring: { w: 17, h: 17, r: (x, y) => {
    const d = Math.hypot(x - 8, y - 8)
    return d > 5.2 && d < 8.3 ? 0.36 : d < 8.3 ? 0.08 : 0
  } },
  quarter: { w: 17, h: 17, r: (x, y) => {
    const d = Math.hypot(x - 8, y - 8)
    return d > 8.3 ? 0 : x > 8 && y < 8 ? 0.43 : 0.15
  } },
  goals: { w: 17, h: 17, r: (x, y) => {
    const d = Math.hypot(x - 8, y - 8), a = Math.atan2(y - 8, x - 8)
    return d < 3.4 || d > 8.3 ? 0 : 0.27 + 0.16 * Math.cos(a * 6)
  } },
}

export function DotPic({ kind }: { kind: PicKind }) {
  const p = PIC[kind]
  const dots = []
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const r = p.r(x, y)
    if (r > 0.02) dots.push(<circle key={`${x},${y}`} cx={x + 0.5} cy={y + 0.5} r={r.toFixed(2)} />)
  }
  return <svg viewBox={`0 0 ${p.w} ${p.h}`} style={{ display: 'block', width: '100%', fill: 'var(--ink)' }} aria-hidden>{dots}</svg>
}

const STEPS = [1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7, 5e7, 1e8, 1e9]
const GOLDEN = Math.PI * (3 - Math.sqrt(5))

/** Deployed capital as countable dots, one cluster per company. The red share is the metrics nobody has reported. */
export function PortfolioDots({ companies, coverage }: { companies: Company[]; coverage: (id: string) => number }) {
  const held = companies.filter(c => c.deployedUsd > 0).sort((a, b) => b.deployedUsd - a.deployedUsd)
  const total = held.reduce((s, c) => s + c.deployedUsd, 0)
  if (!total) return null
  const unit = STEPS.find(u => total / u <= 420) ?? total / 420
  return (
    <section className="pd" aria-label="Capital deployed by company">
      <div className="pd-row">
        {held.map(c => {
          const n = Math.max(1, Math.round(c.deployedUsd / unit))
          const red = Math.round(n * (1 - coverage(c.id)))
          const R = 5.4 * Math.sqrt(n) + 6
          return (
            <Link key={c.id} to={`/portfolio/${c.id}`}>
              <svg width={R * 2} height={R * 2} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`} aria-hidden>
                {Array.from({ length: n }, (_, i) => {
                  const d = 5.4 * Math.sqrt(i + 0.5), a = i * GOLDEN
                  return <circle key={i} cx={(d * Math.cos(a)).toFixed(1)} cy={(d * Math.sin(a)).toFixed(1)} r="4"
                    fill={i >= n - red ? 'var(--heat)' : 'var(--series)'} />
                })}
              </svg>
              <b>{c.name}</b>
              <span>{fmtUsd(c.deployedUsd)}</span>
            </Link>
          )
        })}
      </div>
      <p className="pd-key">One dot is {fmtUsd(unit)} deployed.<i />Red is the share of a company’s metrics with no data yet.</p>
    </section>
  )
}
