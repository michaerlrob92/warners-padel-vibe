import { BEGINNER_LEVEL, EXPERIENCED_LEVEL } from './constants'
import { bestDoublesSplit, rating, uncomfortableLoneWoman, type ScoringContext } from './scoring'
import type { Group } from './types'

export interface Reason {
  text: string
  /** good = a rule was met, warn = a compromise the organiser may want to look at. */
  tone: 'good' | 'warn'
}

/** Plain-English reasons for how a group came out, for the organiser's "Why this group?". */
export function explainGroup(group: Group, ctx: ScoringContext): Reason[] {
  const ids = group.playerIds
  const player = (id: string) => ctx.players.get(id)
  const first = (id: string) => (player(id)?.name ?? '?').split(' ')[0]
  const reasons: Reason[] = []
  if (ids.length < 2) return reasons

  // Levels
  const levels = ids.map((id) => rating(ctx, id))
  const spread = Math.max(...levels) - Math.min(...levels)
  if (spread <= 0.75)
    reasons.push({ text: `Levels very close (within ${spread.toFixed(1)})`, tone: 'good' })
  else if (spread <= 1.5) reasons.push({ text: `Levels within ${spread.toFixed(1)}`, tone: 'good' })
  else reasons.push({ text: `Wide level spread (${spread.toFixed(1)})`, tone: 'warn' })

  // Teams (pairs groups)
  if (group.format === 'doubles' && ids.length === 4) {
    const { diff } = bestDoublesSplit(ids, ctx)
    reasons.push(
      diff <= 0.5
        ? { text: `Teams evenly matched (${diff.toFixed(1)} apart)`, tone: 'good' }
        : { text: `Teams ${diff.toFixed(1)} apart on level`, tone: 'warn' },
    )
  }

  // Variety
  let pairs = 0
  let fresh = 0
  const recent: string[] = []
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      pairs++
      if (ctx.history.timesTogether(ids[i]!, ids[j]!) === 0) fresh++
      else if (ctx.history.together(ids[i]!, ids[j]!) >= 0.99)
        recent.push(`${first(ids[i]!)} & ${first(ids[j]!)}`)
    }
  }
  reasons.push(
    fresh * 2 >= pairs
      ? { text: `${fresh} of ${pairs} pairings are new`, tone: 'good' }
      : { text: `Only ${fresh} of ${pairs} pairings are new`, tone: 'warn' },
  )
  if (recent.length)
    reasons.push({ text: `Played together last week: ${recent.join(', ')}`, tone: 'warn' })

  // Beginners
  const beginners = ids.filter((id) => (player(id)?.skill ?? 0) <= BEGINNER_LEVEL)
  const experienced = ids.filter((id) => (player(id)?.skill ?? 0) >= EXPERIENCED_LEVEL)
  if (beginners.length) {
    reasons.push(
      experienced.length
        ? {
            text: `${beginners.map(first).join(' & ')} (beginner) with ${experienced.map(first).slice(0, 2).join(' & ')}`,
            tone: 'good',
          }
        : { text: `${beginners.map(first).join(' & ')} has nobody experienced`, tone: 'warn' },
    )
  }

  // Only-woman preference
  const women = ids.filter((id) => player(id)?.gender === 'female')
  if (women.length === 1) {
    const lone = uncomfortableLoneWoman(ids, ctx.players)
    reasons.push(
      lone
        ? { text: `${first(lone)} is the only woman and would rather not be`, tone: 'warn' }
        : { text: `${first(women[0]!)} is happy as the only woman`, tone: 'good' },
    )
  } else if (women.length > 1) {
    reasons.push({ text: `${women.length} women in the group`, tone: 'good' })
  }

  // Favours
  const isAmericano = group.format === 'americano'
  for (const id of ids) {
    const f = player(id)?.favours
    if (f === 'americano')
      reasons.push(
        isAmericano
          ? { text: `${first(id)} favours the americano`, tone: 'good' }
          : { text: `${first(id)} favours the americano but is in a 4`, tone: 'warn' },
      )
    if (f === 'doubles' && isAmericano)
      reasons.push({ text: `${first(id)} favours pairs but is in the americano`, tone: 'warn' })
  }

  // Likes / avoids
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const [a, b] = [player(ids[i]!), player(ids[j]!)]
      if (!a || !b) continue
      if (a.prefers.includes(b.id) || b.prefers.includes(a.id))
        reasons.push({
          text: `${first(a.id)} & ${first(b.id)} like playing together`,
          tone: 'good',
        })
      if (a.avoids.includes(b.id) || b.avoids.includes(a.id))
        reasons.push({
          text: `${first(a.id)} & ${first(b.id)} would rather not be together`,
          tone: 'warn',
        })
    }
  }

  // Lopsided head-to-heads
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const { wins, losses } = ctx.history.headToHead(ids[i]!, ids[j]!)
      if (wins + losses >= 3 && (wins === 0 || losses === 0)) {
        const [w, l] = wins ? [ids[i]!, ids[j]!] : [ids[j]!, ids[i]!]
        reasons.push({
          text: `${first(w)} has beaten ${first(l)} ${wins + losses} times out of ${wins + losses}`,
          tone: 'warn',
        })
      }
    }
  }

  if (group.locked) reasons.push({ text: 'Locked: kept as-is when regenerating', tone: 'good' })
  return reasons
}
