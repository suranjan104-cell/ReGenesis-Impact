import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../../data/useData'
import { EmptyState, QualityDot, Tip } from '../../components/ui'
import { useToast } from '../../components/toast'
import { downloadCsv, scoreColor } from '../../components/exporters'

import { companyScore, fmtNum } from '../../domain/aggregate'
import { metricMap } from '../../catalog/metrics'
import { formatPeriod } from '../../domain/periods'

export default function ScoringPage() {
  const { data } = useData()
  const [openId, setOpenId] = useState<string | null>(null)
  const [toast, showToast] = useToast()

  const metrics = useMemo(() => metricMap(data.customMetrics), [data.customMetrics])
  const rows = useMemo(() =>
    data.companies
      .map(c => ({ c, score: companyScore(c.id, data.assignments, data.dataPoints, metrics) }))
      .sort((a, b) => (b.score.score ?? -1) - (a.score.score ?? -1)),
  [data, metrics])

  const underperformers = rows.filter(r => r.score.score != null && r.score.score < 40)

  if (data.companies.length === 0) {
    return (
      <>
        <div className="page-head">
          <h1 className="page-title">Impact scores</h1>
          <p className="page-sub">Transparent, no-black-box scoring across your portfolio.</p>
        </div>
        <EmptyState title="No companies to score yet"
          sub="Add companies and assign metrics with targets — scores appear automatically as data comes in."
          action={<Link to="/portfolio" className="btn btn-primary">Go to Portfolio</Link>} />
      </>
    )
  }

  return (
    <>
      <div className="page-head page-head-row">
        <div>
          <h1 className="page-title">Impact scores</h1>
          <p className="page-sub">
            A score is progress towards target, marked down for weak data: measured figures count in full,
            estimates at 80%, stale ones at 60%. Click a company to see the working.
          </p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => {
          downloadCsv('impact_scores.csv', [
            ['Company', 'Score', 'Data coverage %', 'Metrics assigned'],
            ...rows.map(r => [r.c.name, r.score.score ?? '', Math.round(r.score.coverage * 100), r.score.rows.length]),
          ])
          showToast('Scores exported')
        }}>CSV</button>
      </div>

      {/* Heat map strip */}
      <div className="card">
        <div className="card-title">Every company <Tip text="Red is a score below 40. A dash means there is not enough data to score. Click a company to see the working." /></div>
        <div className="tiles">
          {rows.map(r => (
            <button key={r.c.id}
              onClick={() => setOpenId(openId === r.c.id ? null : r.c.id)}
              aria-expanded={openId === r.c.id}
              title={`${r.c.name}: ${r.score.score ?? 'no score'}`}
              className={`tile ${openId === r.c.id ? 'open' : ''}`}>
              <b style={{ color: scoreColor(r.score.score) }}>{r.score.score ?? '–'}</b>
              <span>{r.c.name}</span>
            </button>
          ))}
        </div>
        {underperformers.length > 0 && (
          <p style={{ marginTop: 20 }}>
            {underperformers.length} compan{underperformers.length === 1 ? 'y' : 'ies'} scoring below 40: {underperformers.map(r => r.c.name).join(', ')}.
          </p>
        )}
      </div>

      {/* Open calculation */}
      {openId && (() => {
        const r = rows.find(x => x.c.id === openId)
        if (!r) return null
        return (
          <div className="card">
            <div className="card-title">
              How {r.c.name}'s score of {r.score.score ?? '—'} is calculated
              <span className="spacer" />
              <Link to={`/portfolio/${r.c.id}`} className="btn btn-subtle btn-sm">Open company</Link>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Metric</th><th>Latest</th><th>Baseline to target</th>
                    <th>Progress</th><th>Quality</th><th>Weight</th><th>Counts as</th>
                  </tr>
                </thead>
                <tbody>
                  {r.score.rows.map(row => (
                    <tr key={row.assignment.id}>
                      <td style={{ fontWeight: 600, fontSize: '0.9375rem' }}>{row.metric?.name ?? '?'}</td>
                      <td className="num">{row.latest ? `${fmtNum(row.latest.value)} (${formatPeriod(row.latest.period)})` : '—'}</td>
                      <td className="num">{row.assignment.baseline != null ? fmtNum(row.assignment.baseline) : '0'} → {row.assignment.target != null ? fmtNum(row.assignment.target) : 'no target'}</td>
                      <td className="num">{row.progress == null ? '—' : `${Math.round(Math.min(row.progress, 1) * 100)}%`}</td>
                      <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><QualityDot flag={row.quality} />{row.quality}</span></td>
                      <td className="num">×{row.qualityWeight}</td>
                      <td className="num" style={{ color: 'var(--ink)' }}>
                        {row.contribution == null ? 'excluded' : `${Math.round(row.contribution * 100)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-faint)', marginTop: 10 }}>
              Score = average of the "Counts as" column across metrics that have a target and data
              {r.score.score != null && ` = ${r.score.score}`}.
              Metrics without targets or data are excluded rather than guessed.
            </p>
          </div>
        )
      })()}

      {toast}
    </>
  )
}
