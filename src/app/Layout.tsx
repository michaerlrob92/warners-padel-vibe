import { clsx } from 'clsx'
import { NavLink, Outlet } from 'react-router'
import { BackupReminder } from '@/features/settings/BackupReminder'

const nav = [
  { to: '/', label: 'Weeks', end: true },
  { to: '/players', label: 'Players' },
  { to: '/history', label: 'History' },
  { to: '/settings', label: 'Settings' },
]

export function Layout() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-brand-800 bg-brand-700 text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:gap-6">
          <NavLink
            to="/"
            className="flex items-center gap-2 font-bold tracking-tight whitespace-nowrap"
          >
            <span className="grid size-7 place-items-center rounded-full bg-ball text-brand-800">
              ●
            </span>
            Warners Padel
          </NavLink>
          <nav className="flex gap-1" aria-label="Main">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive ? 'bg-white/15 text-white' : 'text-brand-100 hover:bg-white/10',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <BackupReminder />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
