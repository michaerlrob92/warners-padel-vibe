# How groups are generated

Code: `src/domain/generator.ts` (search), `src/domain/scoring.ts` (cost), `src/domain/sizing.ts`
(group sizes), `src/domain/americano.ts` (6-player rotation).

## Hard rules

- **No singles.** A group is 4 players (doubles) or one americano of 5–7 players on one court.
- **As many groups of 4 as possible.** If numbers leave 1, 2 or 3 over, they join one group to
  make an americano of 5, 6 or 7 (`planGroupSizes`). **Nobody sits out over odd numbers.** This
  is a social game, so an americano is better than leaving someone out. Turn americanos off in
  Settings for fours only, with the rest sitting out.
- **Games per week:** players play once a week unless their "Games per week" (or that week's
  override on the Availability tab) says more, up to 3. Each game wanted is an _entry_ (`id`,
  `id~2`, `id~3`). One player's entries always go in different sessions, so nobody plays twice
  in a session. Extra games only fill spare room: leaving out an extra game costs
  `EXTRA_GAME_BENCH_COST` (300), and leaving out someone's only game costs the full bench penalty
  (1000+). So a second game never pushes anyone out of their first.
- **Courts are worked out automatically.** Sessions are Mon–Fri 17:30. The organiser doesn't
  enter courts. The generator decides how many each day needs (0 up to "Max courts per day",
  default 2), and the Availability tab previews it so the organiser knows what to book. One group
  uses one court, and an americano also uses one court, so a day holds at most `max × 4 + 3`
  players. Players only sit out when their days are full, or when too few others can make the
  same day (fewer than 4). The fairness term picks who.

| Available | Groups              | Sitting out |
| --------- | ------------------- | ----------- |
| 3         | none                | 3           |
| 4         | 4                   | 0           |
| 5         | americano 5         | 0           |
| 6         | americano 6         | 0           |
| 7         | americano 7         | 0           |
| 9         | 4 + americano 5     | 0           |
| 29        | 6 × 4 + americano 5 | 0           |

**Americano rotation** (`americano.ts`): one court, 4 play each round and the rest sit a round
out. There is one round per player (5, 6 or 7 rounds), so everyone sits out exactly n − 4 rounds and plays 4. The schedule avoids repeat partners, sitting out two rounds in a row, and lopsided teams.

## Search

1. **Slot assignment:** the least flexible players are placed first, each into the session they
   can make with the most room left. A local search then moves flexible players between sessions
   to reduce how many sit out. It also accepts sideways moves, so it can find chains like "A
   moves Mon→Tue, B moves Tue→Wed".
2. **Simulated annealing:** groups start roughly sorted by level. Random swaps between two
   groups are tried (or a group and the bench, or across sessions when both players can make the
   other one). A swap is kept if it lowers the total cost, or with a probability that falls as
   the run "cools".
3. Several seeded restarts run, and the lowest total cost wins. Teams (doubles) and the 6-round
   rotation (americano) are then worked out for each group.

Generation is deterministic for a given seed. The UI uses a random seed, so "Regenerate" gives
a fresh suggestion.

## Cost terms (lower is better)

Each term is multiplied by a 0–10 weight the organiser sets in Settings.

| Term       | What it measures                                                                                                                                                                          |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `skill`    | (max − min effective level in the group)²                                                                                                                                                 |
| `variety`  | Recency-weighted count of pairs who shared a group before (normalised to 6 pairs)                                                                                                         |
| `gender`   | 50 if a woman who isn't comfortable being the only woman is the only woman                                                                                                                |
| `balance`  | 4 × (difference between the best 2v2 split's team averages)², plus repeat partners                                                                                                        |
| `rivalry`  | Penalises pairs with a lopsided head-to-head record (2+ meetings)                                                                                                                         |
| `fairness` | Bench only: 10 × recency-weighted times this player already sat out                                                                                                                       |
| `mentor`   | 50 if a group has a beginner (assessed level ≤ 1) but nobody at level 2.5+ (`BEGINNER_LEVEL` / `EXPERIENCED_LEVEL`)                                                                       |
| `format`   | 3 per player in the format they don't favour (pairs fan in an americano, or americano fan in a 4)                                                                                         |
| `social`   | +3 per "would rather avoid" and −1.5 per "likes playing with" in the same group (both directions). Half that again for teammates in the suggested 2v2. Default weight 2, deliberately low |

Benching anyone costs a flat 1000, so the search never benches someone when it doesn't have to.

## Effective level

`rating.ts`: assessed skill (1–7) plus an Elo-style adjustment from recorded results. A team's
rating is the mean of the pair. With a logistic scale of 2.1, a 1-level gap means about a 75%
expected win rate. Each match moves both players by `resultsInfluence × (actual − expected)`, where actual is 1 for a win, 0.5 for a draw and 0 for a loss. A pairs match is one result, decided on sets: best of 3, and if it ends 1–1 without a third set, on games (`sets.ts`). Draws don't count in head-to-head records.
Results can move a player at most ±1.5 from their assessed level.

## History

`history.ts`: only **confirmed** weeks dated before the week being generated count. Recency is
counted in confirmed weeks: the most recent has weight 1, then `historyDecay`, `historyDecay²`,
and so on.
