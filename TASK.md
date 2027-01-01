# Task: glance first, Standing and Current bid (v2.0.40)

Brief: BRIEF-pairboard-bid-look (Office Manager, 2027-01-01). Branch `task/brief-pairboard-bid-loop`, on top of v2.0.39 (its task is in the git history of this file). No push, no merge. Help in the same commit as each change.

## Goal
Every fact stays, but behind a tap: My Bid and Pairings read at a glance. A Standing bid kept from month to month, a Current one to play with. "Another" shows all 40 months fairly.

## Done when
- [x] 9 Import: "imported" only when it is; a failed import leaves the old package
- [x] 4 Standing and Current bid: data, switch, copy, new bid period, undo, backup
- [x] 1, 2, 3 Top bar, My Bid at a glance, Another in random order, day sheet with two figures
- [x] 5 Day picker: a month calendar
- [x] 6 Trip card: ring, ranking dots behind it
- [x] 7 Pairings: count with reasons, headings, sorts by seniority
- [x] 8 Tablet: two columns, two or three cards a row
- [x] 12 Checks, version 2.0.40, report with `Help:`, tap count, questions, what Android takes over
- Not now (v2.0.41): tested suggestions, reasons for a trip's ring

## Progress
- 2027-01-01: all sections built and checked. Same months as v2.0.39 for 60 random bids (180 months); count sheet = list for the same 60; update from v2.0.38 and v2.0.39 keeps filters, stars, notes, Pre-Awards and trips; 360, 390, 844x390, 820x1180, 1180x800, light and dark, large text.

## Open questions
1. A day's chance uses the mean pressure of the 40 draws in the formula. Is that how the curve was fitted? (v2.0.39)
2. Do PBS's Duty On counts agree with PairBoard's? (v2.0.37)
3. Trip numbers are kept out of Standing like dates. Right?
4. The day dot is off against the simulation (easy days too low, Dec 24 too high, 73N CA). Fit the curve again?
