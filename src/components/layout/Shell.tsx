import { useEffect, useState, type ReactNode } from 'react'
import {
  Bell,
  CalendarDays,
  CalendarRange,
  CheckSquare2,
  ChevronRight,
  Compass,
  FolderKanban,
  FolderLock,
  LayoutDashboard,
  Menu,
  Moon,
  NotebookPen,
  Plus,
  Settings2,
  Sun,
  Sunrise,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { blobOperation } from '@/features/Files'
import { Modal } from '@/components/common'
import { useSession } from '@/services/session'
import { alerts } from '@/features/Notifications'
import type { Workspace } from '@/hooks/useWorkspace'
const pages = [
  { path: '/', name: 'Overview', icon: LayoutDashboard },
  { path: '/tasks', name: 'My Tasks', icon: CheckSquare2 },
  { path: '/planner', name: 'Smart Planner', icon: CalendarRange },
  { path: '/calendar', name: 'Calendar', icon: CalendarDays },
  { path: '/projects', name: 'My Projects', icon: FolderKanban },
  { path: '/notes', name: 'Notes', icon: NotebookPen },
  { path: '/vault', name: 'Vault', icon: FolderLock },
  { path: '/notifications', name: 'Notifications', icon: Bell },
  { path: '/settings', name: 'Settings', icon: Settings2 },
]
export function Shell({
  workspace,
  add,
  children,
}: {
  workspace: Workspace
  add: () => void
  children: ReactNode
}) {
  const { pathname } = useLocation(),
    { data, prefs, identity, mode, now, invites, sampleBlobs, switchSample } = useSession(),
    [more, setMore] = useState(false)
  const [avatar, setAvatar] = useState('')
  useEffect(() => {
    let alive = true,
      url = ''
    setAvatar('')
    if (prefs.avatar)
      void blobOperation(identity?.uid, 'get', prefs.avatar, undefined, sampleBlobs)
        .then((blob) => {
          if (blob && alive) {
            url = URL.createObjectURL(blob)
            setAvatar(url)
          }
        })
        .catch(() => {})
    return () => {
      alive = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [prefs.avatar, identity?.uid, sampleBlobs])
  const title = pages.find((p) => p.path === pathname)?.name || 'Overview',
    isDark = workspace.theme === 'dark'
  const read = new Set(data.receipts.map((r) => r.id)),
    unread = prefs.alerts
      ? alerts(data, now).filter((a) => !read.has(a.id)).length +
        invites.filter((i) => !read.has(i.id + '-' + i.sent?.seconds)).length
      : 0
  useEffect(() => {
    document.title = 'Dayvia · ' + title
  }, [title])
  function nav(p: (typeof pages)[number]) {
    const Icon = p.icon
    return (
      <NavLink
        end
        to={p.path}
        key={p.path}
        onClick={() => setMore(false)}
        className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}
      >
        <Icon size={18} />
        <span>{p.name}</span>
        {p.path === '/notifications' && unread > 0 && <small className="nav-count">{unread}</small>}
      </NavLink>
    )
  }
  return (
    <div className="app-shell">
      <a
        className="skip"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault()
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
          <span className="workspace-symbol">
            <Compass size={19} />
          </span>
          <div>
            <strong>
              {prefs.name || (mode === 'Sample' ? 'Sample workspace' : 'Personal workspace')}
            </strong>
            <small>
              {mode === 'Sample'
                ? 'Practice data'
                : mode === 'Device'
                  ? 'On this device'
                  : mode + ' workspace'}
            </small>
          </div>
        </div>
        <nav aria-label="Main navigation">{pages.map(nav)}</nav>
        <div className="side-foot">
          <span className="avatar">
            {avatar ? (
              <img src={avatar} alt="" />
            ) : (
              (prefs.name || identity?.email || 'D').slice(0, 1).toUpperCase()
            )}
          </span>
          <div>
            <strong>
              {prefs.name || (mode === 'Sample' ? 'Sample workspace' : 'Personal workspace')}
            </strong>
            <small>
              {identity?.email || (mode === 'Sample' ? 'Practice data' : 'Local storage')}
            </small>
          </div>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="crumb">
            <Compass size={17} />
            <span className="desktop-crumb">Workspace</span>
            <span className="mobile-brand">Dayvia</span>
            <ChevronRight size={14} />
            <strong>{title}</strong>
          </div>
          <div className="actions">
            <Button
              variant="icon"
              aria-label={'Switch to ' + (isDark ? 'light' : 'dark') + ' mode'}
              onClick={() => workspace.changeTheme(isDark ? 'light' : 'dark')}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </Button>
            <Button onClick={add}>
              <Plus size={16} />
              Quick Add
            </Button>
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>
          {mode === 'Sample' && (
            <aside className="sample-banner" aria-label="Sample workspace">
              <span>
                <strong>Sample workspace</strong>
                <small>Try changes here. Leaving or refreshing resets the examples.</small>
              </span>
              <Button variant="outline" onClick={switchSample}>
                Back to my workspace
              </Button>
            </aside>
          )}
          {children}
          {workspace.message && <p role="status">{workspace.message}</p>}
        </main>
      </div>
      <div className="mobile-nav">
        <nav aria-label="Mobile navigation">
          {pages.slice(0, 3).map(nav)}
          <button
            className={
              'nav-item ' + (pages.slice(3).some((p) => p.path === pathname) ? 'active' : '')
            }
            onClick={() => setMore(true)}
          >
            <Menu size={18} />
            More
          </button>
        </nav>
      </div>
      {more && (
        <Modal title="Workspace navigation" close={() => setMore(false)}>
          <nav>{pages.map(nav)}</nav>
        </Modal>
      )}
    </div>
  )
}
