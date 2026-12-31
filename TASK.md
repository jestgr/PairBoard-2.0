# Task: a month you could really get (v2.0.39)

Brief: BRIEF-pairboard-bid-loop (Office Manager, 2026-12-31). Branch `task/brief-pairboard-bid-loop`. No push, no merge. One commit per section, section 1 first.

## Goal
Only legal months; the category builds its month first; My Bid is a loop: what I want, my seniority, a typical month, a trip, change it, undo.

## Done when
- [x] 1 Legal: 31 h free in a row within 168 h before every FDP, 60 FDP hours in 168, 100 flight hours in 672; carry-in counts; a line under the month
- [x] 2 Engine: 40 draws of the whole category per package, read at a place; a forced trip; never blocks
- [x] 3 Numbers in one block apart from the engine; an unknown factor is skipped and reported by the tests
- [x] 4 My Bid: the loop, undo of 10 named steps that survives a reload, typical month, full trip card
- [x] 5 Dots: bid line, day, trip; one scale red to green, with words
- [x] 6 Card: "In Dec: credit" by the local date
- [x] 7 Help in Settings, in the same commit as each change (brief changed 31 Dec): how to use the loop and undo; the dots; typical, "PBS filled this in", "PBS forced this trip"; the three legal limits, no legality check for real flying; limits of the estimate. Old simulator lines out. The help test fails when an entry is missing
- [ ] 9 Checks (all but the other five packages, which are not on this machine): invented package, the packages here, Prefer Off Dec 24, 25 at places 10, 60, 90, 115, times, 360 / 390 / iPad, light / dark, help read once against the page, version, report
- Not now (v2.0.40): suggestions, reasons for a trip's dot, sort "hard to get first"; engine ready: the same 40 draws for two versions of a bid

## Progress
- [x] 1 legal: checked with the OM's far168.js on 2,000 months here: under 31 h 539 before, 0 now; all complete, same speed
- [x] 3 numbers: all 17,955 factor values of the package here equal the OM's factors.js
- [x] 2 engine: 40 draws in 30 ms here (399 trips); every month complete at every seniority; Dec 25 off when asked at rank 10 / 60 / 90 / 115 / 140 of 180: 100 / 100 / 100 / 33 / 26 %
- [x] 4 loop: undo to the start, over a reload, gives the same bid in the browser
- [x] 5 dots, 6 credit by local date, 7 help read once against the page
- [x] 9 checks on the one real package here (NYC 73N FO, December):
  - 2,000 months, 5 bids at 4 seniorities, checked with a separate legality script: 2,000 complete, 0 illegal
  - Prefer Off Dec 24, 25, 200 runs, Dec 25 off at place 10 / 60 / 90 / 115 / 140 / 160 of 180: 100 / 100 / 100 / 32.5 / 25.5 / 10 %; the day's dot says 96 / 94 / 91 / 32 / 24 / 5 %
  - browser slowed 6 times: first month 0.14 s, all with dots 0.36 s, a move of the slider 0.05 s, longest block 0.1 s
  - 360, 390 light and dark, 820 wide: nothing wider than the screen; 0 page errors
  - undo to the start, over a reload: the same bid
- Not done: the other five packages; a real phone or iPad

## Report
Help:
- added: My Bid "Tap a line", "Undo"; "Try out your bid" (4 steps); "Seniority dots" (5); "The month in My Bid" (5); "Legal months" (5)
- changed: My Bid "Lines"
- removed: "▲ ▼ ✎ ✕", "Simulate my month"

Android takes over: `PB.simNumbers`, `PB.sim` (legal check, 40 draws, forced trips, outcome, tripChance, dayChance), `PB.bidHistory`, `PB.chance`, `creditUntil`, the page and the help.

## Open questions
1. A day's chance uses the mean pressure of the 40 draws in the formula. Is that how the curve was fitted?
2. Do PBS's Duty On counts agree with PairBoard's? (open since v2.0.37)
