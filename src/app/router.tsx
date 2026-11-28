import { createHashRouter, Navigate } from 'react-router'
import { WeeksPage } from '@/features/weeks/WeeksPage'
import { Layout } from './Layout'
import { NotFound } from './NotFound'

/**
 * Hash routing keeps the app deployable as static files anywhere
 * (GitHub Pages, SharePoint, a file share) without server rewrites.
 * The home page loads with the app; every other page is its own chunk,
 * loaded the first time it's opened.
 */
export const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <WeeksPage /> },
      {
        path: 'weeks/:weekId',
        lazy: () =>
          import('@/features/weeks/WeekLayout').then((m) => ({ Component: m.WeekLayout })),
        children: [
          { index: true, element: <Navigate to="availability" replace /> },
          {
            path: 'availability',
            lazy: () =>
              import('@/features/weeks/AvailabilityTab').then((m) => ({
                Component: m.AvailabilityTab,
              })),
          },
          {
            path: 'groups',
            lazy: () =>
              import('@/features/weeks/GroupsTab').then((m) => ({ Component: m.GroupsTab })),
          },
          {
            path: 'results',
            lazy: () =>
              import('@/features/weeks/ResultsTab').then((m) => ({ Component: m.ResultsTab })),
          },
        ],
      },
      {
        path: 'players',
        lazy: () =>
          import('@/features/players/PlayersPage').then((m) => ({ Component: m.PlayersPage })),
      },
      {
        path: 'players/:playerId',
        lazy: () =>
          import('@/features/players/PlayerPage').then((m) => ({ Component: m.PlayerPage })),
      },
      {
        path: 'history',
        lazy: () =>
          import('@/features/history/HistoryPage').then((m) => ({ Component: m.HistoryPage })),
      },
      {
        path: 'settings',
        lazy: () =>
          import('@/features/settings/SettingsPage').then((m) => ({ Component: m.SettingsPage })),
      },
      { path: '*', element: <NotFound /> },
    ],
  },
])
