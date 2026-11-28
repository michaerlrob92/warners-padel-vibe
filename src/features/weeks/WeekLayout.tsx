import { clsx } from 'clsx'
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router'
import { buttonClass } from '@/components/buttonStyles'
import { Badge, Button, EmptyState, PageHeader } from '@/components/ui'
import { formatWeek } from '@/lib/dates'
import { useAppStore } from '@/store/appStore'

const tabs = [
  { to: 'availability', label: '1. Availability' },
  { to: 'groups', label: '2. Groups' },
  { to: 'results', label: '3. Results' },
]

export function WeekLayout() {
  const { weekId = '' } = useParams()
  const navigate = useNavigate()
  const week = useAppStore((s) => s.weeks.find((w) => w.id === weekId))
  const deleteWeek = useAppStore((s) => s.deleteWeek)

  if (!week) {
    return (
      <EmptyState title="Week not found">
        <Link to="/" className="font-medium text-brand-700 underline">
          Back to weeks
        </Link>
      </EmptyState>
    )
  }

  return (
    <>
      <PageHeader
        title={formatWeek(week.date)}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {week.status === 'confirmed' ? (
              <Badge tone="green">Confirmed: counts towards history</Badge>
            ) : (
              <Badge tone="amber">Planning</Badge>
            )}
            {week.slots.map((s) => s.label).join(' · ')}
          </span>
        }
        actions={
          <>
            <Link to="/" className={buttonClass('secondary')}>
              All weeks
            </Link>
            <Button
              variant="danger"
              onClick={() => {
                if (
                  window.confirm('Delete this week, its groups and results? This cannot be undone.')
                ) {
                  deleteWeek(week.id)
                  navigate('/')
                }
              }}
            >
              Delete week
            </Button>
          </>
        }
      />
      <nav className="mb-6 flex gap-1 border-b border-slate-200" aria-label="Week steps">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) =>
              clsx(
                '-mb-px border-b-2 px-4 py-2 text-sm font-medium',
                isActive
                  ? 'border-brand-700 text-brand-800'
                  : 'border-transparent text-slate-600 hover:text-slate-900',
              )
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Outlet context={{ week }} />
    </>
  )
}
