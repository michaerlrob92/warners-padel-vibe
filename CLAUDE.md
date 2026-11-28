@AGENTS.md

## Claude Code specifics

- AGENTS.md (imported above) holds the shared project instructions for every agent. Edit that
  file, not this one, unless the instruction only applies to Claude Code.
- A dev server config is in `.claude/launch.json` (`dev`, port 5173). Use it to preview UI
  changes in the browser.
- Project permissions are in `.claude/settings.json`. Personal overrides go in
  `.claude/settings.local.json` (gitignored).
- For non-trivial generator changes, plan first: read `docs/grouping-algorithm.md` and the
  existing tests in `src/domain/generator.test.ts` before editing.
