import { useOutletContext } from 'react-router'
import type { Week } from '@/domain/types'

/** The week loaded by `WeekLayout`, available to its tab routes. */
export function useWeek(): Week {
  return useOutletContext<{ week: Week }>().week
}
