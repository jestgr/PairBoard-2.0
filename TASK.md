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
- [x] 7 Layover date and weekday filters: every night of the layover (added after the Office Manager's check)

## Open questions
1. No screen can add a layover weekday or date filter: they only come from an older saved bid or a bid file. Add them to + Add Filter?
2. The PBS text of the date range says PBS has no such line. The handbook has a layover date, as a part of a layover station. Reword?

Answered by the Office Manager: the other five packages are checked (sections 1-6); `AT PILOT REQUEST` is read right; the layover filters are section 7.

## Result
NYC 73N, 282 trips, v2.0.34 against v2.0.35: red-eye 11 and 11, none unknown, nothing else changed. A package saved by v2.0.34 shows the corrections without a new import (browser, made-up trips).

Layover filters, 73N: 41 trips had a layover on a wrong day, 7 the right day but not all nights: the same as the Office Manager's count. All 659 layovers equal a separate count from the printed day letters.
