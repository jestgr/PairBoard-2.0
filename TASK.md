# Task: FAR 117 warnings and the reserve simulator (v2.0.34)

Brief: BRIEF-pairboard-audit-2 (Office Manager, 2026-12-30). Branch `task/brief-pairboard-audit-2`. No push, no merge.
Checked at the start: v2.0.33 is live, 463 tests pass.

## Goal
No usable FAR 117 limit when another limit is broken; reserve simulator by the A-B-C rule and the PBS handbook; a trip's days run to its release.

## Done when
- [x] Sections 1-5 done, one commit each, tests first; `npm run check && npm test` pass; help, version, CHANGELOG, DECISIONS updated.
- [x] Report: every 73N trip old against new; what Android must take over.

## Progress
- [x] 1 FAR 117
- [x] 2 Reserve: numbers that can't be
- [x] 3 Reserve simulator
- [x] 4 PBS text
- [x] 5 Trips that end after midnight
- [x] Version v2.0.34, help, docs

## Open questions
1. PVPP: does it fill one calendar day or two (48 hours)? Now one day, one X-day.
2. On-call days between an X-day and vacation, fewer than the minimum: allowed (as now) or not?
