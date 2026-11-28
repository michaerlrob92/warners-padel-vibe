import { useShallow } from 'zustand/react/shallow'
import { buildScoringContext } from '@/domain/context'
import type { ScoringContext } from '@/domain/scoring'
import { selectData, useAppStore } from './appStore'
import type { AppData } from '@/domain/types'

/** All persisted data. Re-renders only when one of the top-level collections changes. */
export function useAppData(): AppData {
  return useAppStore(useShallow(selectData))
}

/** Ratings + history as they stood before `forDate` (or today if omitted). */
export function useScoringContext(forDate?: string): ScoringContext {
  const data = useAppData()
  return buildScoringContext(data, forDate)
}

export function usePlayerMap() {
  const players = useAppStore((s) => s.players)
  return new Map(players.map((p) => [p.id, p]))
}
