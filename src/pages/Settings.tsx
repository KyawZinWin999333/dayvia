import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Workspace } from '@/hooks/useWorkspace'

export function Settings({ workspace }: { workspace: Workspace }) {
  return (
    <>
      <div className="page-heading">
        <h1>Settings</h1>
      </div>
      <section className="panel settings">
        <h2>Appearance</h2>
        <p>Choose how Dayvia looks on this device.</p>
        <div className="choices">
          {(['light', 'dark'] as const).map((theme) => (
            <Button
              key={theme}
              variant="outline"
              aria-pressed={workspace.theme === theme}
              onClick={() => workspace.changeTheme(theme)}
            >
              {theme === 'light' ? <Sun size={17} /> : <Moon size={17} />}{' '}
              {theme === 'light' ? 'Light' : 'Dark'}
            </Button>
          ))}
        </div>
        <hr />
        <h2>Workspace storage</h2>
        <p>
          Focus entries and appearance are saved in this browser. Clearing site data removes them.
        </p>
      </section>
    </>
  )
}
