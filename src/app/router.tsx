import { createHashRouter, Navigate } from 'react-router'
import { HistoryPage } from '@/features/history/HistoryPage'
import { PlayerPage } from '@/features/players/PlayerPage'
import { PlayersPage } from '@/features/players/PlayersPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { AvailabilityTab } from '@/features/weeks/AvailabilityTab'
import { GroupsTab } from '@/features/weeks/GroupsTab'
import { ResultsTab } from '@/features/weeks/ResultsTab'
import { WeekLayout } from '@/features/weeks/WeekLayout'
import { WeeksPage } from '@/features/weeks/WeeksPage'
import { Layout } from './Layout'
import { NotFound } from './NotFound'

/**
 * Hash routing keeps the app deployable as static files anywhere
 * (GitHub Pages, SharePoint, a file share) without server rewrites.
 */
export const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <WeeksPage /> },
      {
        path: 'weeks/:weekId',
        element: <WeekLayout />,
        children: [
          { index: true, element: <Navigate to="availability" replace /> },
          { path: 'availability', element: <AvailabilityTab /> },
          { path: 'groups', element: <GroupsTab /> },
          { path: 'results', element: <ResultsTab /> },
        ],
      },
      { path: 'players', element: <PlayersPage /> },
      { path: 'players/:playerId', element: <PlayerPage /> },
      { path: 'history', element: <HistoryPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])
