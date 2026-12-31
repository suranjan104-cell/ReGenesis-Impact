import { Link } from 'react-router-dom'
import { useData } from '../../data/useData'
import { EmptyState } from '../../components/ui'
import { DotPic } from '../../components/dots'
import type { PicKind } from '../../components/dots'
import type { ReportKind } from '../../domain/types'

const REPORTS: { kind: ReportKind; pic: PicKind; name: string; desc: string; audience: string }[] = [
  {
    kind: 'annual', pic: 'page', name: 'Annual impact report',
    desc: 'The full story: portfolio overview, aggregate KPIs, SDG alignment, company scorecards and your Theory of Change.',
    audience: 'LPs, your board and the public',
  },
  {
    kind: 'lp_quarterly', pic: 'quarter', name: 'LP quarterly summary',
    desc: 'A tight 2-page update: capital deployed, top metric movements this quarter, scores and flags.',
    audience: 'limited partners',
  },
  {
    kind: 'sdg_alignment', pic: 'goals', name: 'SDG alignment summary',
    desc: 'Capital and outcomes mapped to the Sustainable Development Goals, with per-goal detail.',
    audience: 'LPs and ESG teams',
  },
]

export default function ReportsPage() {
  const { data } = useData()

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Reports</h1>
        <p className="page-sub">
          One click builds a report from your live data. Edit the narrative sections right in the report,
          then print to PDF to share it — your data stays in this browser, so the report URL only works here.
        </p>
      </div>

      {data.companies.length === 0 ? (
        <EmptyState title="Nothing to report yet"
          sub="Reports populate themselves from your portfolio and data — add companies and metrics first."
          action={<Link to="/portfolio" className="btn btn-primary">Go to Portfolio</Link>} />
      ) : (
        <div className="rep-list">
          {REPORTS.map(r => (
            <section key={r.kind} className="rep">
              <div className="rep-pic"><DotPic kind={r.pic} /></div>
              <h2>{r.name}</h2>
              <p>{r.desc}</p>
              <span className="tag">For {r.audience}</span>
              <Link to={`/reports/view/${r.kind}`} className="btn btn-primary">Build it</Link>
            </section>
          ))}
        </div>
      )}

      <div className="card" style={{ marginTop: 64 }}>
        <div className="card-title">Saving as a PDF</div>
        <p style={{ fontSize: '0.9375rem', color: 'var(--text-dim)', lineHeight: 1.6 }}>
          Open a report, click <strong>Print / Save PDF</strong> and choose "Save as PDF" in the print dialog.
          The report is styled for clean A4 output — charts, tables and your edited narratives included.
        </p>
      </div>
    </>
  )
}
