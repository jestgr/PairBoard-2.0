# Task: layover by city, length and night, as PBS does it (v2.0.36)

Brief: BRIEF-pairboard-layover-on (Office Manager, 2026-12-30). Branch `task/brief-pairboard-layover-on`. No push, no merge. One commit per section.

## Goal
One layover filter whose details (city, length, night) all belong to the same layover, and that comes out as a line PBS has.

## Done when
- [x] 1 "Layover On" in + Add Filter; same layover; old filters open in it and find the same trips; Award marks per departure; a line that combines two layover Ifs says so.
- [x] 2 PBS text with "And", unconfirmed lines marked, read back without loss.
- [x] 3 Tests, 73N counts, help, version, CHANGELOG, DECISIONS, report.

## Progress
- [x] 2 PBS text (first: section 1 needs it)
- [x] 1 Filter
- [x] 3 Check: tests, browser at phone size, 73N

## Open questions
1. A length between two times after a city (`And Of Duration Between 010:00 And 020:00`): does the handbook or PBS write it so? The brief has no example.
2. Several single dates on one line (`And On Dec 16, 2026, Dec 18, 2026`): written like Prefer Off; not seen for a layover.

## Result
NYC 73N, 282 trips with 399 departures, trips / departures found (each the same as a separate count):
- Boston, night of 16 Dec: 5 / 5 (as two Ifs, any two layovers: 6 / 6)
- Boston, longer than 14:00, 10 to 20 Dec: 25 / 28
- Miami, Friday or Saturday: 25 / 28
- any city, longer than 30:00, Friday or Saturday: 8 / 8
- any city, night of 24 Dec: 20 / 22

115 older filters (every weekday, 108 date ranges): the same trips and departures as v2.0.35.
