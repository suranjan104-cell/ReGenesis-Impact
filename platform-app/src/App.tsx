import { useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useData } from './data/useData'
import { LoadingPane } from './components/ui'
import Onboarding from './features/onboarding/Onboarding'
import FundDashboard from './features/dashboards/FundDashboard'
import PortfolioList from './features/portfolio/PortfolioList'
import CompanyDetail from './features/portfolio/CompanyDetail'
import MetricsPage from './features/metrics/MetricsPage'
import DataCollection from './features/collection/DataCollection'
import ScoringPage from './features/scoring/ScoringPage'
import ReportsPage from './features/reports/ReportsPage'
import ReportView from './features/reports/ReportView'
import SettingsPage from './features/settings/SettingsPage'
import { BrandMark } from './components/BrandMark'

const NAV = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/portfolio', label: 'Portfolio' },
  { to: '/metrics', label: 'Metrics' },
  { to: '/data', label: 'Data collection' },
  { to: '/scoring', label: 'Impact scores' },
  { to: '/reports', label: 'Reports' },
]

export default function App() {
  const { data, loading, saveError } = useData()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const closeMenu = () => setMenuOpen(false)

  if (loading) return <LoadingPane label="Opening your fund" />

  const onboarded = data.fund?.onboarded ?? false
  const isReportView = location.pathname.startsWith('/reports/view')

  // Report web view renders chrome-free (shareable / printable)
  if (isReportView) {
    return (
      <Routes>
        <Route path="/reports/view/:kind" element={<ReportView />} />
        <Route path="*" element={<Navigate to="/reports" replace />} />
      </Routes>
    )
  }

  if (!onboarded && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />
  }

  if (location.pathname === '/onboarding') {
    return (
      <Routes>
        <Route path="/onboarding" element={<Onboarding />} />
      </Routes>
    )
  }

  return (
    <div className="app-shell">
      {menuOpen && <div className="sidebar-scrim" onClick={() => setMenuOpen(false)} />}
      <aside className={`app-sidebar ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="app-logo">
          <div className="app-logo-mark" aria-hidden><BrandMark size={22} /></div>
          <div className="app-logo-name">ReGenesis IMM</div>
        </div>

        {NAV.map(n => (
          <NavLink key={n.to} to={n.to} onClick={closeMenu}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            {n.label}
          </NavLink>
        ))}

        <div className="nav-rule" />
        <NavLink to="/settings" onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          Settings
        </NavLink>
        <a className="nav-link" href="../">
          Back to ReGenesis Impact
        </a>

        <div className="app-fund">{data.fund?.name ?? ''}</div>
      </aside>

      <div className="app-body">
        <div className="mobile-topbar">
          <span className="app-logo-name">ReGenesis IMM</span>
          <button className="burger" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen}>Menu</button>
        </div>
        <main className="app-main">
          {saveError && (
            <div role="alert" className="save-error">
              Your latest changes could not be saved. Browser storage is full or unavailable.
              Download a backup from Settings before closing this tab.
            </div>
          )}
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<FundDashboard />} />
            <Route path="/portfolio" element={<PortfolioList />} />
            <Route path="/portfolio/:id" element={<CompanyDetail />} />
            <Route path="/metrics" element={<MetricsPage />} />
            <Route path="/data" element={<DataCollection />} />
            <Route path="/scoring" element={<ScoringPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}
