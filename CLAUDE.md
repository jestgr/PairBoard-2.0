# PairBoard: rules for working on this app

1. **Every change a pilot can see updates the help in the same commit: added, changed, moved, renamed or removed. As few words as
   possible. The report has a line `Help:` with what changed, or `Help: nothing a pilot can see`.**
   The help is `PB.help` in `index.html` (between `PB.help: start` and `PB.help: end`), one entry per screen id. At most 12 words a
   line, 5 lines a screen. Check every line in the app before writing it. `tests/help/help.test.js` fails when the help goes stale;
   a new Settings switch or FAR 117 / Rotation / ⋯ action needs a decision there: help line or not needed.
2. Run `npm run check && npm test`; both must pass.
3. A change that ships gets a new version: `PB.version` in `index.html` and `CACHE_VERSION` in `sw.js`, the same number.
4. `main` is what pilots run. Work on a branch; keep every commit usable.
5. This repo is public: nothing personal, no server names, no paths outside the repo.
