# Task: layover by city, length and night, as PBS does it (v2.0.36)

Brief: BRIEF-pairboard-layover-on (Office Manager, 2026-12-30). Branch `task/brief-pairboard-layover-on`. No push, no merge. One commit per section.

## Goal
One layover filter whose details (city, length, night) all belong to the same layover, and that comes out as a line PBS has.

## Done when
- [x] 1 "Layover On" in + Add Filter; same layover; old filters open in it and find the same trips; Award marks per departure; a line that combines two layover Ifs says so.
- [x] 2 PBS text with "And", unconfirmed lines marked, read back without loss.
- [x] 3 Tests, 73N counts, help, version, CHANGELOG, DECISIONS, report.
- [x] 4 PBS's own words in every line; older words read in.
- [x] 5 A release at 00:00 is one more day.

## Progress
- [x] 2 PBS text (first: section 1 needs it)
- [x] 1 Filter
- [x] 3 Check: tests, browser at phone size, 73N
- [x] 4 PBS wording
- [x] 5 Release at 00:00

## Open questions
1. "Pairing Total Credit" or "Pairing Credit"? The brief says Total; a real bid of this month, copied from photos, has "Pairing Credit". Both read in; Total is written.
2. Does `(PairingStage Beginning)` mean the first flight is a deadhead? The filter means that.
3. Is `Carry Out > 0 days` met by a trip released at 00:00 on the day after the period? PairBoard says yes.

## Result
NYC 73N, 282 trips with 399 departures, trips / departures found (each the same as a separate count):
- Boston, night of 16 Dec: 5 / 5 (as two Ifs, any two layovers: 6 / 6)
- Boston, longer than 14:00, 10 to 20 Dec: 25 / 28
- Miami, Friday or Saturday: 25 / 28
- any city, longer than 30:00, Friday or Saturday: 8 / 8
- any city, night of 24 Dec: 20 / 22

115 older filters (every weekday, 108 date ranges): the same trips and departures as v2.0.35.

Release at 00:00: 3 of the 282 trips go from 3 to 4 days, nothing else changes.
