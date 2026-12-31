# Task: layover by city, length and night, as PBS does it (v2.0.36)

Brief: BRIEF-pairboard-layover-on (Office Manager, 2026-12-30). Branch `task/brief-pairboard-layover-on`. No push, no merge. One commit per section.

## Goal
One layover filter whose details (city, length, night) all belong to the same layover, and that comes out as a line PBS has.

## Done when
- [x] 1 "Layover On" in + Add Filter; same layover; old filters open in it and find the same trips; Award marks per departure; a line that combines two layover Ifs says so.
- [x] 2 PBS text with "And", unconfirmed lines marked, read back without loss.
- [x] 3 Tests, 73N counts, help, version, CHANGELOG, DECISIONS, report.
- [x] 4 PBS's own words in every line; older words read in.
- [x] 5 A release at 00:00 is one more day (corrected by 6: only on the calendar and for Prefer Off).
- [x] 6 Five corrections from PBS's own counts: 00:00 release, layover nights from the release, averages in whole minutes, ground legs, deadhead red-eyes over 8:00.

## Progress
- [x] 2 PBS text (first: section 1 needs it)
- [x] 1 Filter
- [x] 3 Check: tests, browser at phone size, 73N
- [x] 4 PBS wording
- [x] 5 Release at 00:00
- [x] 6 Corrections from PBS's counts

## Open questions
1. The release after a layover is landing + 30 minutes here; the Office Manager's check used 15. They differ for a landing from 23:31 to 23:45: 7 of the 659 layovers in the 73N package. Does PBS's count agree there too?

Answered: `Pairing Total Credit` is right; `(PairingStage Beginning)` = the first leg is a deadhead; a release at 00:00 on the day after the period is not a carry-out.

## Result
NYC 73N, 282 trips with 399 departures, trips / departures found (each the same as a separate count):
- Boston, night of 16 Dec: 5 / 5 (as two Ifs, any two layovers: 6 / 6)
- Boston, longer than 14:00, 10 to 20 Dec: 25 / 28
- Miami, Friday or Saturday: 24 / 27 (25 / 28 before section 6)
- any city, longer than 30:00, Friday or Saturday: 8 / 8
- any city, night of 24 Dec: 20 / 22

115 older filters (every weekday, 108 date ranges), before section 6: the same trips and departures as v2.0.35.

Release at 00:00: 3 of the 282 trips, 4 days on the calendar and 3 in the bid conditions.

Nights from the release: 34 of the 659 layovers start one night later, all with a landing from 23:31 to 23:59. No ground legs and no deadheads over 8:00 in this package.
