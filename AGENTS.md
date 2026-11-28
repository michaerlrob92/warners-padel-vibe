# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Copilot, Cursor, etc.) working in this
repo. People should start with [README.md](README.md).

## What this is

Warners Padel is a single-page React app. A company padel organiser uses it to record weekly
availability for about 30 members, generate groups of 4 (plus one 5–7 player americano for any left over) and record
results. It runs entirely in the browser. Data lives in `localStorage`, with JSON export/import
for backups. There is no backend.

## Commands

```sh
npm install          # Node >= 22 (see .nvmrc)
npm run dev          # dev server on http://localhost:5173
npm run check        # typecheck + lint + tests: run before saying you're done
npm test             # vitest, single run
npm run test:watch
npm run typecheck    # tsc -b (strict, noUncheckedIndexedAccess)
npm run lint         # eslint flat config incl. react-hooks/compiler rules
npm run format       # prettier --write
npm run build        # production build to dist/
```

## Layout

```
src/
  domain/      Pure TypeScript, no React. All grouping logic lives here and is unit-tested.
    types.ts       Data model (persisted). Change it → update schema.ts and DATA_VERSION.
    schema.ts      zod validation for localStorage + imports.
    sizing.ts      How many groups of 4/6 for N players.
    scoring.ts     Cost function (skill, variety, gender, balance, rivalry, fairness).
    generator.ts   Slot assignment + simulated annealing search; analyseGroups warnings.
    americano.ts   5–7 player rotation (one round per player).
    rating.ts      Elo-style effective level from results.
    history.ts     Who played with / beat whom, sit-outs (confirmed weeks only).
    context.ts     Builds the ScoringContext for a given week date.
    edit.ts        Manual swaps after generation (keeps the booker if they stay).
    booking.ts     Picks who books the court: experienced players, taking turns.
    stats.ts       Standings and match history (History page, player page).
    sets.ts        Pairs results: best-of-3 set scores, winner/draw, score text.
    substitutes.ts Ranked replacements when someone drops out.
    availabilityImport.ts  Reads pasted replies ("Sam: Mon, Thu x2") into availability.
    explain.ts     "Why this group?" reasons for the organiser.
    costs.ts       Court cost per head and money owed to bookers.
    backup.ts      When to show the backup reminder.
  store/       Zustand store (persisted) + hooks. The only place state is mutated.
  features/    Route-level UI grouped by feature: players/, weeks/, history/, settings/.
  components/  Shared presentational components (ui.tsx, buttonStyles.ts, PlayerChip.tsx).
  app/         Router (hash routing) and layout.
  lib/         Small non-domain helpers: dates, ids, clipboard/share, downloads, backups,
               calendar invites (ics.ts), and message text (week, group, change, availability request).
  test/        Vitest setup and fixtures.
docs/grouping-algorithm.md   How generation works. Keep it in sync with domain/ changes.
```

## Rules

- **Keep business logic in `src/domain/` as pure functions.** Components call store actions; store
  actions call domain functions. Don't put grouping or scoring logic in components.
- **Every domain change needs a test** next to the file (`*.test.ts`). Pass `seed` and `createId`
  to `generateGroups` in tests so results are deterministic.
- **Hard rules the generator must never break** (see `generator.test.ts`): groups are 4 or
  one americano of 5–7, at most one americano per session, never more groups in a session than
  `settings.maxCourtsPerDay`, never more games for a player than they asked for and never two in
  one session, an extra game never pushes anyone out of their first, players only placed in
  sessions they can make, no beginner (level 1) without a level 2.5+ player when one is available, and nobody sits
  out over odd numbers (only when days are full or a day has fewer than 4).
- Sessions are Mon–Fri 17:30 by default (`DEFAULT_SETTINGS.defaultSlots`). Courts per day are
  computed, never entered: see `previewWeek` and `planGroupSizes` (max 2 per day by default).
- **Persisted data shape:** if you change `types.ts`, update `schema.ts`, bump `DATA_VERSION` in
  `constants.ts` and add a migration in the store's `persist` options. Users' data lives in
  their browser and can't be fixed by hand.
- **React:** React 19 with the React Compiler (Babel preset in `vite.config.ts`). Don't add
  `useMemo`/`useCallback`/`memo` for performance; the compiler handles it. Derive values during
  render instead of syncing them with effects. Function components only.
- **Zustand selectors** must return stable values: select single fields, or use
  `useShallow`/`useAppData()`. Never return a new object or array from a plain selector, because
  it causes infinite re-renders.
- **Styling:** Tailwind CSS v4 utilities. Theme tokens are in `src/index.css` (`@theme`), and
  there's no tailwind.config. Reuse `components/ui.tsx` before creating new primitives. Use
  `buttonClass()` to style links as buttons. Never nest a `<button>` inside an `<a>`.
- **Files that export components export only components** (react-refresh lint rule). Put shared
  helpers in a `.ts` file.
- **Imports:** use the `@/` alias for anything outside the current feature folder.
- **Accessibility:** form controls need labels, and icon-only buttons need `aria-label`.
- **Privacy:** member data is personal. Don't add analytics, external calls or real names to
  fixtures. Sample data is fictional.
- Use British English in UI copy.

## Definition of done

1. `npm run check` passes with no warnings.
2. New or changed domain behaviour is covered by a test.
3. `docs/grouping-algorithm.md` is updated if generation behaviour changed.
4. `src/app/App.flow.test.tsx` covers the weekly flow end to end; keep it passing and extend it
   for new steps. For UI changes, also run `npm run dev` and click through: load sample data (Settings), create a
   week, tick availability, generate, swap, confirm, record a result.
