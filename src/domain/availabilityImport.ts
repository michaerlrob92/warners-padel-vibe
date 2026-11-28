import type { Player, Slot } from './types'

export interface ParsedReply {
  /** The original line. */
  line: string
  playerId?: string
  slotIds: string[]
  /** Games wanted, if the reply said e.g. "x2" or "twice". */
  games?: number
  /** Why this line can't be used as-is. */
  issue?: string
}

const DAY_WORDS: Record<string, number> = {
  mon: 0,
  monday: 0,
  tue: 1,
  tues: 1,
  tuesday: 1,
  wed: 2,
  weds: 2,
  wednesday: 2,
  thu: 3,
  thur: 3,
  thurs: 3,
  thursday: 3,
  fri: 4,
  friday: 4,
  sat: 5,
  saturday: 5,
  sun: 6,
  sunday: 6,
}
const WEEKDAY_PREFIXES = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const ALL_WORDS = new Set(['any', 'all', 'anyday', 'everyday', 'every', 'whenever', 'flexible'])
const NONE_WORDS = new Set(['none', 'no', 'cant', 'cannot', 'busy', 'out', 'away', 'nope', 'not'])
const EXCEPT_WORDS = new Set(['except', 'but', 'apart', 'excluding'])

/** Lowercase, drop accents and punctuation, collapse spaces. */
function normalise(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Turn pasted replies into availability. One reply per line, name then days, in
 * almost any format: "Sam Smith: Mon, Thu", "sam - monday & weds x2", "Priya any day
 * except Fri", "Ben: can't make it", or a Forms/Excel export ("Sam Smith,Monday;Thursday").
 * Names match on full name, or first name when it's unique.
 */
export function parseAvailabilityReplies(
  text: string,
  players: readonly Player[],
  slots: readonly Slot[],
): ParsedReply[] {
  const active = players.filter((p) => p.active)
  const firstNameCount = new Map<string, number>()
  for (const p of active) {
    const first = normalise(p.name).split(' ')[0]!
    firstNameCount.set(first, (firstNameCount.get(first) ?? 0) + 1)
  }
  // Slot index by weekday (0 = Mon), from labels like "Mon 17:30".
  const slotByDay = new Map<number, string>()
  for (const s of slots) {
    const day = WEEKDAY_PREFIXES.indexOf(normalise(s.label).slice(0, 3))
    if (day >= 0) slotByDay.set(day, s.id)
  }

  const out: ParsedReply[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const norm = ` ${normalise(line)} `

    // Find the player: longest full-name match anywhere, else a unique first name at the start.
    let match: { player: Player; text: string } | null = null
    for (const p of active) {
      const full = normalise(p.name)
      if (norm.includes(` ${full} `) && (!match || full.length > match.text.length)) {
        match = { player: p, text: full }
      }
    }
    if (!match) {
      const firstWord = norm.trim().split(' ')[0] ?? ''
      const p = active.find((x) => normalise(x.name).split(' ')[0] === firstWord)
      if (p && firstNameCount.get(firstWord) === 1) match = { player: p, text: firstWord }
    }
    if (!match) {
      const looksLikeHeader = /\b(name|email|timestamp|days?|availability)\b/i.test(line)
      if (!looksLikeHeader) out.push({ line, slotIds: [], issue: 'No matching player' })
      continue
    }

    const rest = norm.replace(` ${match.text} `, ' ').trim().split(' ').filter(Boolean)
    const days = new Set<number>()
    const excluded = new Set<number>()
    let all = false
    let none = false
    let excepting = false
    let games: number | undefined
    for (const [i, w] of rest.entries()) {
      if (w in DAY_WORDS) {
        ;(excepting ? excluded : days).add(DAY_WORDS[w]!)
      } else if (ALL_WORDS.has(w)) {
        all = true
      } else if (EXCEPT_WORDS.has(w)) {
        excepting = true
      } else if (NONE_WORDS.has(w)) {
        // "not Fri" after "any day" means except; on its own it means not available.
        if (all || days.size) excepting = true
        else none = true
      } else if (/^x?([1-3])x?$/.test(w) && (w.includes('x') || rest[i + 1] === 'times')) {
        games = Number(w.replace(/x/g, ''))
      } else if (w === 'twice') {
        games = 2
      }
    }
    const chosen = all ? new Set(slotByDay.keys()) : days
    for (const d of excluded) chosen.delete(d)
    const slotIds = [...chosen].map((d) => slotByDay.get(d)).filter((s): s is string => !!s)
    const issue =
      slotIds.length || none
        ? undefined
        : chosen.size
          ? 'Those days aren’t sessions this week'
          : 'No days found'
    out.push({ line, playerId: match.player.id, slotIds: none ? [] : slotIds, games, issue })
  }

  // If someone replied twice, the later reply wins.
  const lastIndex = new Map<string, number>()
  out.forEach((r, i) => r.playerId && lastIndex.set(r.playerId, i))
  return out.map((r, i) =>
    r.playerId && lastIndex.get(r.playerId) !== i
      ? { ...r, issue: 'Replaced by a later reply' }
      : r,
  )
}
