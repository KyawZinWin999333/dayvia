import { useEffect } from 'react'
import type { ReactNode } from 'react'
import {
  CalendarDays,
  ChevronRight,
  Compass,
  LayoutDashboard,
  Laptop,
  Moon,
  PanelsTopLeft,
  Settings2,
  Sun,
  Sunrise,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import type { Workspace } from '@/hooks/useWorkspace'

const pages = [
  { path: '/', name: 'Overview', icon: LayoutDashboard },
  { path: '/calendar', name: 'Calendar', icon: CalendarDays },
  { path: '/settings', name: 'Settings', icon: Settings2 },
]
function Navigation({ label }: { label: string }) {
  return (
    <nav aria-label={label}>
      {pages.map(({ path, name, icon: Icon }) => (
        <NavLink
          end
          to={path}
          key={path}
          className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}
        >
          <Icon size={19} aria-hidden="true" />
          <span>{name}</span>
        </NavLink>
      ))}
    </nav>
  )
}
export function Shell({ workspace, children }: { workspace: Workspace; children: ReactNode }) {
  const { pathname } = useLocation()
  const title = pages.find((page) => page.path === pathname)?.name ?? 'Overview'
  const isDark = workspace.theme === 'dark'
  useEffect(() => {
    document.title = 'Dayvia · ' + title
  }, [title])
  return (
    <div className="app-shell">
      <a
        className="skip"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">
            <Sunrise />
          </span>
          Dayvia
        </div>
        <div className="workspace-id">
          <div className="workspace-symbol">
            <Compass size={19} />
          </div>
          <div>
            <strong>Personal workspace</strong>
            <small>Local preview</small>
          </div>
        </div>
        <Navigation label="Main navigation" />
        <div className="side-foot">
          <Laptop size={17} /> On this device
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="crumb">
            <PanelsTopLeft size={17} />
            <span className="desktop-crumb">Workspace</span>
            <span className="mobile-brand">Dayvia</span>
            <ChevronRight size={14} />
            <strong>{title}</strong>
          </div>
          <Button
            variant="icon"
            aria-label={'Switch to ' + (isDark ? 'light' : 'dark') + ' mode'}
            onClick={() => workspace.changeTheme(isDark ? 'light' : 'dark')}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </Button>
        </header>
        <main id="main-content" tabIndex={-1}>
          {children}
          {workspace.message && <p role="status">{workspace.message}</p>}
        </main>
      </div>
      <div className="mobile-nav">
        <Navigation label="Mobile navigation" />
      </div>
    </div>
  )
}
