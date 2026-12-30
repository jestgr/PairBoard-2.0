# Task: red-eye by the PBS meaning, and small finds from four Atlanta packages (v2.0.35)

Brief: BRIEF-pairboard-red-eye (Office Manager, 2026-12-30). Branch `task/brief-pairboard-red-eye`. No push, no merge. One commit per section.

## Goal
A red-eye is what PBS calls one; every layover, duty, airport and ground leg of the Atlanta packages is read right; the reserve numbers don't depend on the file name.

## Done when
- [x] Sections 1-6 done, one commit each, with tests; `npm run check && npm test` pass; help, version, CHANGELOG, DECISIONS updated.
- [x] NYC 73N old against new: only what the brief allows changes.
- [x] Report: final numbers, open questions, what Android must take over.

## Progress
- [x] 4 Four airports (first: section 1 needs them)
- [x] 1 Red-eye
- [x] 2 Working day without a letter
- [x] 3 Duty past midnight
- [x] 5 Ground legs
- [x] 6 Reserve numbers with any file name
- [x] v2.0.35, help, docs

## Open questions
1. The four ATL packages and NYC 320 are not on this machine: only 73N can be checked here. The Office Manager must run the other five.
2. How is the `AT PILOT REQUEST` line printed? Built for three forms, checked only with made-up trips.
3. Layover weekday / date filters are a day early after a layover of more than a day (older fault, 20 of 282 trips in 73N). Fix it?

## Result
NYC 73N, 282 trips, v2.0.34 against v2.0.35: red-eye 11 and 11, none unknown, nothing else changed. A package saved by v2.0.34 shows the corrections without a new import (browser, made-up trips).
