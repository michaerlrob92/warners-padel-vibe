# Warners Padel

A small web app for running a weekly company padel session. Tick who's available, press
**Generate**, and get balanced groups of 4 to paste into your team chat.

## What it does

- **Players:** name, level (1–7), gender, and whether a woman is happy to be the only woman in a
  group of 4.
- **Weekly availability:** one or more sessions per week (by default Mon–Fri at 17:30). Tick who
  can make which. "Copy last week" gives you a head start.
- **Group generation.** It weighs up:
  - similar levels (adjusted by recorded results)
  - who has played together recently (mixes things up)
  - head-to-head records (avoids repeating one-sided match-ups)
  - the "only woman" preference (treated as a hard rule by default)
  - beginners (level 1) always get someone experienced (level 2.5+) in their group
  - who favours pairs vs the americano
  - who people like playing with or would rather avoid (a gentle nudge)
- **Playing more than once a week:** set a player's usual "Games per week" (up to 3), or change it
  for one week in the Games column on the Availability tab. Extra games only fill spare room, and
  never in the same session twice.
  - fair sitting out, if a day is ever full
- **Never singles, nobody left out.** As many groups of 4 as possible. Any 1–3 left over join a
  group to make a **5–7 player americano** with a rotation, so odd numbers still play.
- **Manual tweaks:** click two players to swap them. Teams and rotations update automatically.
- **Who books the court:** each group gets a booker, picked from its experienced players (level 2.5+)
  in turn so it isn't always the same person. Change it on the group card.
- **Messages:** "Copy group message" on each group gives the day, date, time, players, booker and
  starting teams (or americano rotation), ready to paste into a chat with just those players. On
  phones, **Share** opens the share sheet. "Copy week summary" gives the whole week for the main
  channel.
- **Results:** pairs groups keep the same teams all session and play best of 3 sets, so you enter
  each set's games (the third only if it's one set all). If it ends 1–1 without a third set, most
  games wins, and level games is a draw. Americanos are recorded round by round. Results feed each
  player's effective level and head-to-head history, and are all on the **History** page.
- **Settings:** sliders for what matters most, plus backup export/import.

- **Organiser tools:**
  - **Collect availability:** copy a "which days can you play?" message, then paste the replies
    (chat, poll results or a Forms export) to tick the boxes.
  - **Dropouts:** "Someone can't make it?" suggests the best substitutes and writes the change
    message.
  - **Lock a group** to keep it when regenerating. **"Why this group?"** explains each group.
  - **Calendar invites** (.ics) per group or for the whole week.
  - **Court costs:** set a price per court and each group splits it. Tick off who's paid the
    booker, and see "Money owed" on the History page.
  - **Player stats:** a level-over-time chart and results with each partner.
  - **Backup reminder** every two weeks.

How the algorithm works: [docs/grouping-algorithm.md](docs/grouping-algorithm.md).

## Running it

Requires Node 22+.

```sh
npm install
npm run dev
```

Open http://localhost:5173. To try it with fictional members, go to **Settings → Load sample
data**.

## Where is my data?

Everything is stored in your browser (`localStorage`) on the computer you use. Nothing is sent
anywhere. Use **Settings → Export backup** regularly, and **Import backup** to move to another
machine.

## Deploying

`npm run build` produces static files in `dist/`. The app uses hash URLs (`/#/players`) and
relative paths, so it works on any static host (GitHub Pages, Netlify, Vercel, Azure Static Web
Apps, an intranet file share) without server configuration.

**GitHub Pages** (set up in `.github/workflows/deploy.yml`):

1. Create an empty repository on GitHub (it can be private if your plan includes Pages for private repos).
2. `git remote add origin https://github.com/<you>/<repo>.git` then `git push -u origin master`.
3. In the repo: **Settings → Pages → Source: GitHub Actions**.
4. Every push to `master`/`main` runs the checks and publishes to
   `https://<you>.github.io/<repo>/`.

Each person's data still lives in their own browser: hosting doesn't share or upload it.

**On your phone:** open the site and choose "Add to Home Screen" to install it as an app. It works
offline once it's loaded.

## Tech

React 19 + React Compiler, TypeScript (strict), Vite, Tailwind CSS v4, React Router 7, Zustand,
zod, Vitest + Testing Library, ESLint + Prettier.

## Working with AI coding agents

[AGENTS.md](AGENTS.md) holds project instructions for Codex, Copilot, Cursor and other agents.
[CLAUDE.md](CLAUDE.md) imports it for Claude Code.
