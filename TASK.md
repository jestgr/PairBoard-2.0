# Task: SIT pay label, real bid period dates, Rotation crash (v2.0.32)

Brief: BRIEF-pairboard-sit-periods (Office Manager, 2026-12-29). Branch `task/brief-pairboard-sit-periods`. No push, no merge.

## Goal
1. SIT, EDP, HOL, CARVE pay labels show hours:minutes (stored data unchanged).
2. One place for bid periods: printed package dates, then the table (December 2026 as printed). Res Coverage removes a finished month only 3 days after its last day.
3. Rotation: Correct an original → Clear → Read no longer crashes.

## Done when
- [x] The three are fixed, with tests; `npm run check && npm test` pass; help, version, CHANGELOG updated.

## Progress
- [x] SIT label
- [x] Rotation crash
- [x] Bid periods + Res Coverage
- [x] Version, help, docs

- [x] Section B: split duty limits no longer read as turns; old vs new import of the real December 73N package (CA and FO): 17 rows in 16 trips, only turn / blkMax / fdpMax differ

## Open questions
None. (Trips ending just after midnight and "Prefer Off": Jeff decides, not changed.)
