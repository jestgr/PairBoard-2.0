# Task: simulate my month (v2.0.38)

Brief: BRIEF-pairboard-simulator (Office Manager, 2026-12-30). Branch `task/brief-pairboard-simulator`. No push, no merge. One commit per section.

## Goal
A pilot sets a rough seniority, taps "Simulate my month", sees a month they could get, reacts, runs again. Regular lines only.

## Done when
- [x] 1 Engine `PB.sim`, no screen: trips gone by seniority, the lines top-down as PBS does, only when a complete line stays possible, credit inside the period, rest, Minimum Base Layover, thresholds; same seed, same month.
- [x] 2 The page: slider, month on the calendar, trip card with the line that says why, denied lines, how often in words, coverage, "An estimate, not a prediction."; 40 runs within about 2 seconds on a phone, never blocking.
- [x] 3 Holidays: the eleven federal ones, Christmas Eve and New Year's Eve, "holiday pay" for the seven that pay; "Away on Christmas".
- [x] 4 Decided: Pairings keeps hiding what an Avoid catches; the 👍 👎 row stays.
- [x] 5 Tests per rule, the one package here (the other five are with the OM), times, help, version, CHANGELOG, DECISIONS, report.

## Progress
- [x] 1 engine · [x] 2 page · [x] 3 holidays · [x] 4 decided · [x] 5 checks, help, version, docs

## Report
- Help: My Bid has "Simulate my month" (its Layover On line made room); the Pairings line on the strip names the purple holiday.
- Checked on the one package on this machine (NYC 73N, December): three bids at seniority 5, 55 and 100, 40 runs each. Every month full, credit in the window, rest kept, same seed same month. With the processor slowed 6 times: month after 0.1 s, words after 0.2 s.
- The OM ran the engine on about 18,000 real bids (December and January): no overlap, rest and credit window kept; "honored" agrees with PBS in 97 % of the lines, "denied" in 94 %.
- Holiday pay: all 73 trips that print it touch one of the seven days, and no trip touches one without printing it. No mismatches.
- The trip window names no holidays, so nothing was added there. The big calendar shows the two new eves, without "holiday pay" (no room).
- Not simulated: PBS shuffling and swapping, coverage awards, reserve, 48 h between ocean crossings.
- Android has to take over: `PB.sim`, `PB.pairings.simInput`, the page, the two eves and `holidayPays`, "Away on …".

## Section 6, after the OM check (31 Dec)
- [x] credit by local date · [x] 71 categories · [x] coverage by month · [x] Prefer Off dates after the period
- Help: nothing to change; no word of the help changed.
- Android has to take over these four too.

## Open questions
1. Should the card's strip ("In Dec: credit …") also go by the local date? It uses base time, as on Android.
2. Still open from v2.0.37: do PBS's Duty On counts agree with PairBoard's?
