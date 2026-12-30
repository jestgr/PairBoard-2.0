# TASK: Res Coverage shows the right months (task/brief-pairboard-coverage-months) — CURRENT

Brief (Office Manager, 29 Dec 2026): BRIEF-pairboard-coverage-months.md. From `main` v2.0.30. New version v2.0.31. No push, no merge.

## Goal
Current and next month follow the bid periods and today's date; numbers never stand under a wrong month.

## Done when
- [x] Current / next from the app's bid period table and today (31 Dec is JAN)
- [x] An import goes to its month; another month or an unread one asks, nothing is overwritten silently
- [x] Time moves on: next becomes current with days and marks; a past month goes with a line saying so
- [x] Old saved `SEP` / `OCT` defaults get the right months; saved days keep their own month
- [x] Reset clears the month's trade marks; Manual Seed fills the right month and days
- [x] Trade verdict unchanged; `PBX.coverage` names and ids unchanged; TASK.md has no server names or outside paths
- [x] Tests, help, v2.0.31, CHANGELOG, DECISIONS

## Progress
- [x] 29 Dec: reproduced on v2.0.30 (SEP / OCT when empty, JAN before DEC, marks kept by Reset)
- [x] Fix, `tests/coverage/months.test.js`, help line, v2.0.31; 359 tests, npm run check 39
- [x] 360 px, light and dark: empty, question window, finished-month line
- [x] Android `contract_check.js`: coverage passes; one Rotation pattern fails, the same on `main`

## Open questions
None.

# TASK: "How to use PairBoard" in Settings, kept true by a test (task/brief-pairboard-help)

Brief (Office Manager, 29 Dec 2026): BRIEF-pairboard-help.md. From `main` v2.0.29. New version v2.0.30.
No push, no merge.

## Goal
A pilot new to the app finds, in Settings, what each function does, in as few words as possible; it can't silently go stale.

## Done when
- [x] Help is the first card in Settings (closed = one line); "New here? How it works" on the empty Dashboard
- [x] Start here / one folding block per screen (menu order, icon, name, tap goes there) / Good to know
- [x] Every line checked in the app; texts in one list `PB.help`; 12 words a line, 5 lines a screen
- [x] 360 px, light, dark, screen reader, offline
- [x] Repo `CLAUDE.md` with the rule; test fails on stale help (proved in a copy)
- [x] Saved data, settings and Android's contract_check ids unchanged; v2.0.30, CHANGELOG, DECISIONS

## Progress
- [x] 29 Dec: every draft line tried in a browser with the DEC package; test, `PB.help`, card, Dashboard link, `CLAUDE.md`, v2.0.30
- [x] 341 tests, npm run check 39; test proved on a copy (renamed Clear, added screen); 360 / 430 / 820, light and dark; offline
- [x] Android `contract_check.js` fails on one Rotation pattern, the same on `main` without this change

## Open questions
None.

# TASK: The web app gets what only the Android app has (task/brief-pairboard-web-extras) — done, in `main` (v2.0.29)

Brief (Office Manager, 28 Dec 2026): BRIEF-pairboard-web-extras.md. From `main` 78dfba6 (v2.0.28).
Rules are ported from pairboard-android (task/brief-pairboard-android-obtainium, 4ee53e1), not redesigned. No push, no merge. Port 5103 is left alone.

## Goal
Crew on iPhone and iPad get the trip strip, ranking dots, similar / compare, notes and the rest that Android has. One commit per item, in the
brief's order, each one shippable and revertible alone.

## Done when
- [x] 1 Screenshot reading survives an update (own cache, moved over, each file once)
- [x] 2 Trip strip on the card
- [x] 3 Ranking dots at the numbers
- [x] 4 Find similar, Compare
- [x] 5 FAR 117 "What it read"
- [x] 6 Notes per trip and package
- [x] 7 Short-rest limit, three extra sorts
- [x] 8 Bid package PDF stays after a reload
- [x] 9 "⋯" button with the card's actions
- [x] 10 Deadlines: "Add to calendar"
- [x] Look: real version in the badge, dark main button 4.5:1
- [x] Checks: DEC package, speed before / after, update from the live version, contract_check, secrets and names, pictures
- [x] CHANGELOG with rollback, DECISIONS, version

## Progress
- [x] 29 Dec: v2.0.28 is in `main`; Android rules and web code read
- [x] 0789c80 (not by this run) took the rotation view off this branch; put back after asking Jeff (c24ddfd): same files as `main`
- [x] Items 1–10 and the look, one commit each; 320 tests, npm run check 38
- [x] DEC package CA and FO, 360 and 430: 282 strips and 1,410 dots each, no error; list opens and sorts in about half the time of v2.0.28
- [x] Update from v2.0.28 with stars, avoid, left-out date, filter, pre-award, settings, FAR 117 input: all the same, no store changed, no reader file downloaded again
- [x] PDF: import, reload offline, view, find, replace, reset, delete, storage refused and full
- [x] Section B: deadlines in the right month, theme stays, letter O in dates (84bbfab, 1c803d3, 5e7f53b); 328 tests
- [x] Section C: FAR 117 Clear puts everything back, 30/168 Reset too, own window when the question is blocked; 334 tests

## Open questions
None.

# TASK: Rotation view + screenshot reading that is ready (task/brief-pairboard-rotation-view) — done, live in v2.0.28

Brief (Office Manager, 28 Dec 2026): BRIEF-pairboard-rotation-view.md. From `main` b6c56c5 (v2.0.27).
Drawings: rotation-look/ (look and behavior, not code). No push, no merge. Port 5103 is left alone.

## Goal
The trip that was read is shown as day bars under a map; a tap opens a day and lights up its legs. Nothing the page shows now gets lost,
warnings come first. At every screenshot button the app says if screenshot reading is really on this phone.

## Plan
1. Reader keeps the scheduled and the absolute max of the duty line; tests first
2. Map data: Natural Earth + OurAirports, simplified, checked against a second source, at most 150 KB
3. View: pure model (numbers, words) + drawing; one trip and planned vs flown; odd cases
4. Rotation page: warnings, view, table at the end, copy
5. Screenshot reading: start question, line at the three buttons, real check, download with progress
6. Browser 360 / 390 / 430, light and dark; DEC package; old state and kept package; version, CHANGELOG, DECISIONS

## Done when
- [x] Tests for A-D and F (first failing), all existing tests, npm run check
- [x] The DEC package's departures read as before
- [x] Browser: three widths, light and dark, day 5 of a long trip opened with the map in view
- [x] An old saved state and a kept package survive the update
- [x] CHANGELOG with rollback, DECISIONS, version and CACHE_VERSION

## Progress
- [x] `main` holds v2.0.27; brief, drawings, reader, page and offline code read
- [x] Reader, map data, view, page, screenshot reading; 44 new tests (7 of the first 8 failed first), 257 pass, npm run check 38
- [x] DEC package: 399 departures read completely, found, same legs, drawn (the earlier check counted 337; this one uses the parsed package file)
- [x] Browser: 360 / 390 / 430 light and dark, day 5 with the map in view, keyboard, contrast, Pacific, 6 legs, 7 days
- [x] Browser: v2.0.27 → v2.0.28 with a kept package and a saved duty: all stored data identical; failed and good download; offline OCR
- [x] Section H (after Jeff's first test): block-in limit as a clock time, `L`, credit parts; 13 tests failed first, now 264 pass, npm run check 38
- [x] DEC package again: 399 of 399 read, found, drawn; the limit of all 1198 duty days equals one worked out separately
- [x] Browser: 360 / 390 / 430 light and dark, and 360 with 130 % text: nothing overlaps or runs off
- [ ] Jeff tests, merges, pushes

## Open questions
None that block.

# TASK: Rotation check, as planned vs as flown, part 1 (task/brief-pairboard-rotation-check) — done, live in v2.0.27

Brief (Office Manager, 28 Dec 2026): BRIEF-pairboard-rotation-check.md. From `main` 05996d1.
No push, no merge until Jeff has tested. Jeff is flying: careful option, write it down, go on.

## Goal
Rotation page: paste text or give a screenshot of a flown trip; PairBoard finds the original (rotation number + start date) in the
bid packages on the device and shows what changed. Facts only: no pay, no contract terms, nothing leaves the device.

## Plan
1. Reader: a new flown-rotation reader (header anywhere, spaces, dates, OCR repair, self-check), tests first
2. Kept packages: separate database, copy at start and before an import, 3 earlier periods, Reset tick box
3. Find + compare (pure functions), tests
4. The page: paste first, check step, choose, result, copy; 390 px, light and dark
5. Browser: real import, real OCR on a made-up screenshot, old data, failing storage; CACHE_VERSION, CHANGELOG, DECISIONS

## Done when
- [x] Every pasted version in the brief's table gives the clean result (one line: refused)
- [x] Kept packages: kept, max 3, same period again, two categories, storage failing, old data without the archive
- [x] DEC–JAN and month-end trips, wrong date, no match, two matches
- [x] Added / removed / changed / deadhead legs, a day more or less, missing values
- [x] OCR text with typical errors (DECO1, B0S), block check failing on a wrong digit, cropped and uncropped
- [x] npm run check + npm test; browser at 390 px, light + dark, screenshots
- [x] CACHE_VERSION, CHANGELOG with rollback, DECISIONS

## Progress
- [x] Brief, page, import, dates code read
- [x] On 05996d1: "JAN01" read in December = 2026; "DEC 31, 1" = 31 Dec, then 1 Dec; DECO1 = current month; one line = "ER9001", 1 leg
- [x] Reader, kept packages, find, compare, page; 51 new tests: npm run check 38, npm test 169 pass
- [x] Real DEC package (282 trips), 337 departures written out as "flown as planned" and read back: 337 complete, 337 found, 337 "No changes"
- [x] Browser: package loaded by v2.0.23 is kept at the first start without an import, the rest of the app's data identical; import over NOV
      keeps NOV; storage refused and storage full: import works; Reset; OCR of 3 made-up screenshots; 390 px light + dark
- [x] Android scratch copy: contract check names 4 facts to update at the next sync (Rotation page ids, computeOccurrences(p, inPeriod))
- [x] Section E of the brief: fixtures of the whole page first (all 10 forms failed), then the fix; npm run check 38, npm test 181 pass;
      browser: both fixtures pasted and by real OCR "Read completely", EDP and SIT there, revised hint on top; DEC package again 337 of 337
- [x] Section G: `main` 7b705b2 (v2.0.26) merged in (8203f10), `SAME_ZONE` gone, v2.0.27; all 212 tests of both pass
- [x] Section F (a734504): "TIME FOR ROTS COMPLETED" after both crew lines in the POS-AB fixture and after the one-seat crew line; 11 tests failed
      first, then npm run check 38, npm test 213 pass
- [x] Browser, coming from v2.0.26: DEC package kept without an import, pairings data the same, 337 of 337 departures complete, found and
      "No changes"; both fixtures pasted and by real OCR at 390 px (light / dark) "Read completely", the line not in the text
- [ ] Jeff tests, merges, pushes

## Open questions
None that block. Unproven, not built on: TAFB EX = report to last block-in + 30 min; TAFB CR counts to the scheduled arrival (on one
real trip CR was exactly the package's TAFB);
"*" before an airport; which of REGULAR / RESERVE applies to a pilot.

# TASK: right airport time zones in FAR 117 (task/brief-pairboard-far117-timezones) — done, live in v2.0.26

Brief (Office Manager, 28 Dec): BRIEF-pairboard-far117-timezones.md. From `main` 05996d1, goes live before
the rotation check. No push, no merge until Jeff has tested.

## Goal
Every airport has its real time in FAR 117, from one list, on the right date. An airport nobody knows is said, never guessed.

## Every place that asks for an offset (index.html)
| Where | Before | Now |
|---|---|---|
| Report time → Zulu; Table A/B/C row (acclimated), block limit | duty date, noon | the moment of the report |
| RAP start and limit | own day | own moment |
| WOCL band | duty date's offset | own day |
| Limit (LLBI), LATT, pushback, "Now" in local time | duty date's offset | own moment |
| Legs from a screenshot / pasted text | duty date; all on one day | own moment, own day; worked out again from saved states |
| Timeline marks, trailing deadhead end | leg after midnight was 24 h too early and not drawn | drawn |
| Unknown airport | another offset, not said | named, "not certain", button to set it |
| 30 in 168 | no airport in it: the phone's own clock | same, not touched |
| Dashboard, pairings, Commutable | no airport offsets (package times are local); "Atlanta time" from the browser | same, not touched |

## Done when
- [x] Tests for all points: 31 new in tests/far117/zones.test.js; on 05996d1 24 fail, the 7 that pass are the controls
- [x] All 149 tests and npm run check pass
- [x] Every airport compared with IANA tzdata 2026f and Node's Intl, nine dates and both sides of each clock change
- [x] Before / after for made-up duties (below)
- [x] Browser at 390 px, light and dark: paste, unknown, skip, set, reload
- [x] CHANGELOG with rollback, DECISIONS, CACHE_VERSION v2.0.26

## Before / after, 28 Dec 2026, base ATL, 2 pilots, 1 leg
Into: report ATL 06:00; the limit is 00:00Z both times, shown at the airport as. Out of: report there 05:30, landing ATL; the limit in ATL time.
| Airport | Into: before → now | Out of: before → now |
|---|---|---|
| MEM, PNS, VPS, RST | 19:00 → 18:00 | 17:30 → 19:30 (max 12 → 13 h) |
| YHZ | 19:00 → 20:00 | 17:30 → 14:30 (max 12 → 10 h; was too LONG) |
| BDA | 21:00 → 20:00 | 12:30 → 14:30 (max 9 → 10 h) |
| YVR | 16:00 → 17:00 | 22:30 → 21:30 (was too long) |
| YYC | 17:00 → 18:00 | 21:30 → 19:30 (was too long) |
| YWG | 18:00 → 19:00 | 19:30 → 17:30 (was too long) |
| LAS (was missing) | not shown → 16:00 | after Skip 17:30 → 22:30 |
| ATL→MEM→ATL | same (ends in ATL) | |
| JFK, DEN, PHX, LAX, LHR | same | same |
All airports: 451 the same, 36 changed, 532 newly known.

## Progress
- [x] de47aa0: one list, own moment per time, unknown airports, tests
- [ ] Jeff tests, merges, pushes

## Taking this over in the rotation check (tried in a scratch copy: its 63 tests and these pass)
1. Merge `main` into it. Only sw.js (and the docs) conflict: give it v2.0.27.
2. index.html: remove `SAME_ZONE`; `offset(code, key)` = `window.APTTZ.get(code, key)`, `knownAirport(code)` = `window.APTTZ.known(code)`.
3. tests/rotation/rotation_page.js: `zones` = the `PB.legacy.far117` block + the APTTZ block, `PB: { legacy: {}, … }`, and run `zones` whole.

## Open questions
None that block.

# TASK: Check-Out Time filter = clock time (task/brief-pairboard-checkout-filter) — done, live in v2.0.23

Brief (Jeff agreed 25 Dec): BRIEF-pairboard-checkout-filter.md. From `main` 8575e72.
No push, no merge until Jeff has tested.

## Goal
Check-out is a clock time (00:00–23:59) in the Check-Out Time filter, as in PBS: a landing at 23:45 is a release at 00:15.
Commutable keeps its own rule (`lateNightMins`) and its answers.

## Who uses the release time (index.html at 8575e72)
| Where | Right there | At 8575e72 |
|---|---|---|
| Check-Out Time filter, Avoid and Award, alone or as a stacked If (`pairingFilterMatch`) | clock time | 24:15 — the bug |
| Commutable filter (`pairingFilterMatch`) | night after the day, by `lateNightMins` | right (it took the clock time itself) |
| Dashboard commute counts (`commute`, own copy `coMins`) | same as Commutable | right |
| Dashboard check-out chart (`renderTimeSpread`, `coMins`) | clock time | right (own wrap) |
| Trip card "CO 00:15" (`buildPairingCard`, own sum) | clock time | right, not touched |
| Trip window "CO +1d 00:15" (`renderPairingCalendar`: check-in + TAFB) | day + clock time | right, not touched |
| PBS bid text (`PB.bid`) | clock time | right: it only writes the limit |
No sort and no average uses the release time.

## Done when
- [x] Tests that fail on 8575e72; npm run check + npm test pass
- [x] Commutable unchanged for every minute of the day
- [x] DEC package: only trips released 00:00–00:29 change place: 4 of 282
- [x] CACHE_VERSION, CHANGELOG with rollback, DECISIONS

## Progress
- [x] 09aac95: `pairingCheckOutMins` gives the clock time, the dashboard calls it. Check 38, tests 118 pass;
      on 8575e72 3 of the 5 new tests fail (the Commutable and chart tests pass there: unchanged)
- [x] DEC package (282 trips) imported in the browser by 8575e72 and by this version, CA and FO, 74 filter sets each: only the 4 trips
      released 00:00 (3) and 00:26 (1) change place; all 20 Commutable sets and the dashboard's text are the same
- [ ] Jeff tests, merges, pushes

## Open questions
None that block. Seen, not changed: see the summary.

# TASK: Trip dates, three follow-ups (task/brief-pairboard-trip-dates-2) — done, live in v2.0.22

Brief (Jeff's answers, 25 Dec): BRIEF-pairboard-trip-dates-2.md. On top of
task/trip-dates (c1e5791, not merged); both go to `main` together after Jeff tested. No push, no merge.

## Goal
1. FEB without dates in the package = 31 Jan – 1 March, leap years too, both tables.
2. "EXCPT MO TU FR" = every day except those: dates and every text that shows the days; packages already imported too.
3. Commutable: the pilot picks from what time a release after midnight is an early-morning release (default 02:00), in
   the filter and in Settings; same answer in filter, dashboard, description and bid text; old saves use 02:00.

## Done when
- [x] Tests per item that fail on c1e5791; npm run check + npm test pass
- [x] The brief's release times (limit 20:00): 01:15 out, 01:59 out, 02:00 in, 03:30 in, 19:59 in, 20:30 out; 03:30 out at
      05:00; 01:15 in at 00:00 — in filter, dashboard and bid text
- [x] Filter file read back = same filter; bid text read back = same lines (the app has no bid text → filter reader)
- [x] DEC package: only the EXCPT trips and commutable releases before 05:00 differ from c1e5791
- [x] Browser, phone + iPad width, light + dark, no console errors
- [x] CACHE_VERSION, CHANGELOG with rollback, DECISIONS
- [x] Android contract check on a scratch copy

## Progress
- [x] c1e5791 is in this branch's history
- [x] Code + tests 65e6665, 705c5cf: check 38, tests 113 pass; on c1e5791 11 of the 38 date / commutable tests fail (12 with the sharper one)
- [x] No other gap in the bid months (2027–2029, both tables)
- [x] DEC package (282 trips) imported by c1e5791, then opened with this version, 13 filter sets: only the 6 EXCPT trips differ;
      their days fit the printed days, first/last date and EXCEPT dates. No release between 02:00 and 05:00 in it
- [x] Browser 390 and 820 wide, light + dark: fits, 0 console errors; filter kept after reload
- [x] Android scratch copy: contract OK (111 facts), smoke test 110 OK. It needs: `occ` as dates (known), PairingsScreen.kt
      280 / 342 show the bare printed days (EXCPT missing), a third time in SettingsScreen.kt; the filter form shows it by itself
- [ ] Jeff tests, then merge together with task/trip-dates

## Open questions
1. A check-out limit after midnight ("released by 01:00") is refused now. Should it mean "until 01:00 at night"?
2. Check-Out Time filter: a landing 23:30–23:59 counts as 24:00–24:29, so "before 02:00" misses it while PBS takes it. Fix next?

# TASK: Trip dates in bid periods that don't start on the 1st (task/trip-dates) — done, Jeff tested ("Trip dates ok")

Brief (Jeff OK 24 Dec): /var/lib/staff/inbox/pairboard/handover/trip-dates.md

## Goal
Every trip departure keeps its real date, in every bid period, everywhere in the app. `main` is live: no merge or push
before Jeff tested.

## Where a departure day is stored, compared or shown (index.html at aac301f)
Made: `computeOccurrences` (day number 1–31; "except" dates by day number only) · `renderPairingCalendar` (own copy of the
same code, with a different month and year rule).
Read as "day N of the period's first month": `checkPairingPreAwardConflict`, `buildFavSlotMap` (these two also add the
start day: one off in MAR), day inspector `openDayInspectorDrawer`, `renderCalendar` (peak weekday, heat map, 1d–5d
badges), `favConflictsOnDate`, `pbPreAwardsConflicts`, `renderDayPairingsPanel`, crossed-out dates in `applyFilters`.
Read as "day N of the trip's first effective month": `occurrenceFilterContext`, `applyOneOccurrenceFilter` (days off,
weekdays, ranges, layovers, carry-out), `occurrenceDayLabel`, `pbShowGreyReason`.
Compared as bare numbers in sets: `survivingMap`, `priorSurvivingMap`, `applyOccurrenceFilters`, `occurrencesMatchingAll`,
`occurrenceRemovalReasons`, award marking, "N Excluded" badge, trip calendar (alive / grey).
Already real dates: pre-awards, crossed-out dates, filter dates (saves); PBS bid text (`isoFromKey`); Reserve day list.
Not dates, same brief: `pairingCheckOutMins` / dashboard `coMins` (P9), `calcReserveStructure` (P10), the two bid-month
tables (P11).

## Done when
- [x] P6–P11 right for OCT, DEC, JAN, MAR, AUG (tests that fail on aac301f); npm run check + npm test pass
- [x] A period starting on the 1st: same results as before on a sample package
- [x] Old saves (stars, crossed-out dates, filters) read correctly, with a test
- [x] Android contract check run on a scratch copy; what it needs is reported
- [x] CACHE_VERSION, CHANGELOG with rollback, DECISIONS

## Progress
- [x] List of places above; the three scripts and the code read
- [x] P6–P11 + tests 275bcb0: npm run check 38, npm test 103 pass (29 new). On aac301f 27 of the 28 trip-date tests fail; many of
      those (OCT too) only because the form changed from day number to date. The bugs themselves: the brief's scripts.
- [x] Same as before for a period from the 1st: real DEC package (282 trips, its own period is 1–31 Dec) and the same package
      moved to 1 Oct, 11 filter sets each: list, surviving dates, favourites, conflicts, first 60 trip calendars all identical
- [x] Browser (Chromium, 390x844 and 820x1180): stars, crossed-out date, vacation, filter saved by v2.0.20 are the same in v2.0.21;
      period set to 30 Nov – 30 Dec by hand: a DEC 7 trip was drawn on the 6th, now on the 7th; 0 console errors
- [x] Android, scratch copy: contract check OK (111 facts), smoke test 110 OK — but neither sees that `computeOccurrences` now
      gives dates; the native card reads whole numbers and would lose its start dates (see Open questions)
- [x] Jeff tested (25 Dec); merge together with task/brief-pairboard-trip-dates-2

## Open questions
1. "EXCPT MO TU FR" trips (every day except these) are shown as flying ONLY on those days: 6 of 282 trips in the DEC package.
   Found on the way, not in the brief, not changed. Fix next?
2. Commutable in the bid text is still "Avoid … Check-Out Time > 20:00", which in PBS lets a 01:15 release through. Add a line
   "Check-Out Time < 05:00"?
3. FEB without dates in the package: end 28/29 Feb (now) or 1 March? The app's MAR starts on 2 March.
4. Before this web version goes into the Android app: bridge.js + Card.kt (`occ` as dates), TripFace.startDates, a contract fact.

# TASK: FAR 117 limits (task/far117-limits) — done, waiting for Jeff's test

Brief (Jeff OK 24 Dec): /var/lib/staff/inbox/pairboard/handover/far117-limits.md

## Goal
The FAR 117 page shows the regulation's limits (14 CFR 117 Tables B and C, §117.21(c)) for every report time, crew and
rest class, with and without a RAP. Some limits today are too long. `main` is live: no merge or push before Jeff tested.

## Causes (one sentence each; each gets a failing test first, one commit per bug)
1. Table C: I think the typed-in `TABLE_C` is wrong and has no pilot count, because the app differs from the regulation
   in 115 of 144 cases and 3 and 4 pilots always get the same limit.
2. Table B: I think rows 1200, 1300, 1700 and 2200 of `TABLE_B` were typed wrong, because only those hours differ (32 of 168).
3. Latest takeoff: I think `doLATT` ignores the RAP because it adds max FDP to the report itself and never reads the limit
   `doCalc` worked out.
4. RAP before midnight: I think the RAP start is always put on the report's date, because it is a bare clock time.
5. 16-hour cap: I think it is applied to every crew, because the code does not look at the crew type there.

## Done when
- [x] Every row of the brief's "Expected results" and both full tables pass; npm run check + npm test pass
- [x] RAP limit before the report / no takeoff possible: plain words, no normal-looking time
- [x] An old saved state still opens
- [x] Browser, phone + iPad size: 2, 3, 4 pilots, with and without RAP, highlighted table cell, no console errors
- [x] CACHE_VERSION v2.0.20, CHANGELOG with rollback, DECISIONS
- [x] Preview on 5103 with a short test list for Jeff

## Progress
- [x] TASK.md from the brief; proof script run on 263b9b5: Table B 32 wrong, Table C 115 wrong (8 too long); 58 tests pass
- [x] Bug 1 Table C 7d366c4 (one new test of mine failed in that commit: the test helper read past the last cell; 725b0a7)
- [x] Bug 2 Table B 1842f31 · bug 4 RAP before midnight 3c9c644 · bug 5 16-hour cap ebeba8d · bug 3 latest takeoff aa174b2
- [x] Found on the way, same cause as bug 4: clock-change night 611dbbd
- [x] Table window on a phone: used cell scrolled into view; CACHE v2.0.20 48e4d28
- [x] Browser (Chromium, 390x844 and 820x1180): 10 cases each, 0 console errors; npm run check 38, npm test 74 pass
- [ ] Jeff tests the preview, then merges and pushes

## Open questions
(none yet)

# TASK: FAR 117 screenshot — header without the dash (task/far117-ocr-dash) — done

## Goal
Jeff (11 Nov, from the Android app): a crew-app duty screenshot imported report time and date but no flights.
Phone OCR reads the header "DL2723 : TPA-LGA" as "DL2723: TPALGA"; the FAR 117 reader needed a separator between
the airports. Make it accept the header without the dash, nothing else changed.

## Done when
- [x] parseEzioText reads "DL1234: AAABBB" as AAA→BBB; the other header forms still work; other lines of the
      screen are not taken for flights (tests/far117/ezio_reader.test.js, made-up flights)
- [x] Jeff's real screenshot through the real OCR (headless, served from this branch): 2 legs with local + zulu
      times, block times (not in git)
- [x] npm run check (38) + npm test (58) pass; CACHE_VERSION v2.0.19
- [x] Jeff tried it in the preview and OK'd (11 Nov); merged into main (fast-forward) — Jeff pushes
- [x] Android app: synced (Jeff, 11 Nov)

# TASK: Discuss the current plan (task/discuss-current-plan) — done

## Goal
Brief (11 Nov): "discuss current plan". A talk, not code: lay out where PairBoard stands and what's next, and
agree with Jeff on the next task(s).

## Where things stand (11 Nov)
- main = origin/main = 5c5c0bc (live, CACHE v2.0.15). Nothing waiting to merge.
- Done lately: PBS bid lines + saved bid (v2.0.12), web bugs 1–8 (v2.0.13), sidebar base (v2.0.14),
  FAR 117 fixes (v2.0.15).
- Still open:
  a. Jeff: quick look on the live site at FAR 117 → Paste Text and the new 30 / 168 Rest page wording.
  b. Android app work (sync web copy, golden.py, "+ If" / report options / Prefer Off on the native Filters
     screen, debug build) — that's in the pairboard-android app, not here.
  c. Saved bids: one saved bid per device for now; named bids / PBS-style Current/Default "later".

## Next step (Jeff, 11 Nov): Calendar day view — "starts" vs "touches"
A user asked to see only the trips that START on a day (for Award requests); today's day view shows every trip
that TOUCHES the day (good for days off). Jeff's design: a switch "Starts this day" / "Touches this day",
default Touches; in Touches the starting trips come first, then a light "Touches this day" divider, then the rest,
each tagged "Day X of Y".

## Done when
- [x] Switch + grouped list + tags built; checks green; browser-checked on the real NYC DEC package
- [x] Jeff tried it in the preview and OK'd (11 Nov) → merged to main 4a6b81d (fast-forward) → Jeff pushes

## Progress
- [x] TASK.md written from the brief and the recent history
- [x] Day view switch (561803b), CACHE v2.0.16. Check: (private) tools/ui_dayview.py —
      Dec 10: Starts 10 / Touches 38, 10 first then divider then 28 tagged; length pills follow the switch;
      choice kept after reload; phone width OK; no page errors. (First run found the switch squeezed to 0 height
      by a long list: fixed with flex-shrink:0.)

## Step 2 (Jeff, 11 Nov): "faded option with a Filtered tag; go ahead with 2 and 3 together"
- [x] A. Day view follows Favs / All Trips / Filtered; filtered trips faded + tagged (3d52dd9)
- [x] B. Trip window filter box: only this trip's filters, one line each, tap for full text, out of the raw text
- [x] C. Tap a greyed day → "Dec 6: removed by …"
- Checks: npm run check (38) + npm test (55, new test for occurrenceRemovalReasons). Browser, real NYC DEC package,
  filters "Avoid departing Sunday" + "Avoid length 5", old (main) vs new, phone width
  (script: /tmp/claude-1000/-home-dev-apps-pairboard/711c1e77-cdd1-4e3a-b963-7d8823c8c3d7/scratchpad/ui_dayfilters.py):
  Dec 6 All: old 26 trips (Sunday starts silently gone) → new 39, 23 faded "Filtered"; Filtered 16 of 39;
  #3375 box: old listed every filter, text past the box → new "Dec 6 — Avoid … Sunday", fits; tap Dec 6 →
  "Dec 6: removed by Avoid Pairings If Departing On Sunday", nothing crossed out; 5-day trip: "All departures —
  Avoid … Length = 5 Days", its days grey (old: shown active). No page errors.
- [x] Jeff tried it (11 Nov): "functionally this is correct"; grey bars hard to tap → every box showing a grey
      bar now explains it on tap (b2f7213, CACHE v2.0.18). Check: #3605 + Avoid Sunday: tap 13 and 14 → "Departure
      Dec 13: removed by …"; tap 2 still crosses out; no errors.
- [x] Jeff: "change the tappable region, then let's push" → merged to main (11 Nov); push was blocked for Claude, Jeff pushes

## Next (Jeff, 11 Nov)
- The day view is getting crowded / unattractive: find a better layout (later).
- Then: work on the Android app and how its UI works (pairboard-android, a separate applab task).

## Open questions
None.

---

# PREVIOUS TASK (merged 5c5c0bc): FAR 117 fixes (task/far117-fixes)

## Goal
Found while building the Android Tools tab (10 Nov); Jeff (11 Nov): "do the three small fixes, instruct me to push".
1. FAR 117 "📝 Paste Text" did nothing (pbOpenFar117PasteModal called ensureModal, which only exists inside the
   filter builder). Now FAR 117's own window #pb-f117-modal, emptied when closed (no stale paste box on the page).
2. Pasted text gave legs without times ("? → ?": no leg markers on the timeline, wrong trailing-DH local time).
   Now the same as a screenshot: duty date + legs' local/Z times + unknown-airport question (shared helpers
   dutyDateFrom / legsFrom / unknownAirports; the screenshot path uses them too, same results).
3. The 30/168 rest check (window.pb168Module) was built "for the combined FAR 117 module" but never shown. Now a
   second FAR 117 page: switch "FDP / LATT | 30 / 168 Rest" at the top, remembered in far117.tab (already in the
   app's reset list); its 30 s clock stops when not shown (FAR 117 module destroy).
Fix 14369ca, CACHE v2.0.15.

## Checks
- npm run check (38) + npm test (54 pass)
- (private) tools/ui_far117.py (old vs new): old = no window + "ensureModal is not defined";
  new = window opens/closes, legs "06:15 L 11:15Z → 08:00 L 13:00Z", date 2026-12-06, unknown QQX asked, leg
  markers on the timeline, 30/168 calculates, page remembered, FDP values kept, no page errors
- Android golden smoke run against this web app: all OK (the phone's bridge still works with it)

## Progress
- [x] fixes + checks
- [x] merged to main on Jeff's word (11 Nov) — Jeff pushes
- [ ] Jeff: quick look on the live site (FAR 117 → Paste Text, and the 30 / 168 Rest page wording; it was never
      shown before, so its texts have not been read by a pilot)

---

# PREVIOUS TASK (merged bd2f3f1): sidebar base / equipment (task/sidebar-base)

## Goal
Jeff (10 Nov, phone): NYC package loaded and NYC in Settings, sidebar still said "Base: ATL".
Cause: `updateSidebarDatablock` read `appState.base` (never set) with fallback 'ATL', and equipment the same way
with '73N'. Fix (328094a): package `baseCityCode` / `aircraftCode` first, then Settings, else '—'; `aircraftCode` now
loaded in `loadAllData`; sidebar redrawn after load and when Settings base/equipment change. CACHE v2.0.14.
Check: `(private) tools/ui_sidebar.py` (new: Base NYC after import and after reload).

## Done when
Jeff OKs the preview → merge to main → Jeff pushes. A package imported before the bug-4 fix may have ATL
saved as its base: re-import it once.

## Progress
- [x] fix + browser check
- [ ] Jeff's OK, merge

---

# PREVIOUS TASK (merged 1e8a368): web bug fixes 1, 2, 4, 5, 6, 7 (task/web-bugs)

## Goal
Fix the small web bugs on Jeff's list (10 Nov 2026), one commit each, then preview → Jeff's OK → merge.
(Bug 3 was fixed by task/pbs-bid-lines, bug 8 too.) Branch from main 59b72ec.

## Done when
Each bug fixed and checked old-vs-new on the real package; `npm run check && npm test` green; CACHE_VERSION
bumped; Jeff OKs the preview; merged to main (Jeff pushes).

## Progress
- [x] 1 Trip calendar day tap saved (c558b97): `pbToggleOccurrence` now calls `pbExcludeOccurrence` /
      `pbRestoreOccurrence` (they save meta 'excludedOccurrences'; cleared with a new package as before).
- [x] 2 Reserve pay table (a2b6fa3): `renderPayTab` built the 3-column grid with several `innerHTML +=`; the browser
      closed the grid after the first write. Now one string, one write.
- [x] 4 Empty base box (e2ddd57): `reverseCityLookup('')` matched every name → ATL. Returns null for < 2 letters, so
      the PDF header's base fills it (processPDF, "PDF header metadata").
- [x] 5 x.60 (4c65d0e): `decToHHMM` (global, 'H.MM'), `dHHMM`, Reserve `decToHHMM` and `decimalToDisplay` ('H:MM')
      round to whole minutes first.
- [x] 6 Calendar Avg Credit (37fc2ab): sums `p.creditHours` (totalPayMins never existed).
- [x] 7 Calendar heat map (fc9d680): `Array.from(dayCountMap.values())` (was `[].slice.call` on an iterator = []).
- [x] Tests `tests/format/time_and_base.test.js` (54 green); CACHE_VERSION v2.0.13.
- Browser check old (main) vs new, real package, private: 
  `python (private) tools/ui_webbugs.py`
  Results: base ATL→NYC; Avg Credit 0.0h→19.5h; heat shades all-darkest→3 shades; pay grid 6→18 cells with
  Total inside; tap kept after reload False→True. No page errors.
- [x] Preview OK'd by Jeff, merged to main 1e8a368.
- Then (Jeff's plan for this run): Android — sync web copy, update tools/golden.py, "+ If" / report options /
  Prefer Off order on the native Filters screen, debug build. See the homelab PASSDOWN.

## Open questions
None.

---

# PREVIOUS TASK (merged to main 59b72ec): PBS-correct filters and bid report (task/pbs-bid-lines)

## Goal
Filters build the pool of trips Jeff wants (several "If" conditions on one filter, like PBS). The PBS report turns
those filters plus his strategy choices into bid lines in exact PBS syntax and order, ready to type into NAVBLUE.
Bid lines are kept as structured data so a later on-board LLM can read filters + intent and write the lines.
Nothing is merged or pushed without Jeff testing the preview and saying OK.

## Sources (read, not in git)
the private reference folder: : PBS-Reference-Handbook (v4 Feb 2025), navblue-pbs-bidder-guide (21-3),
pbs-basics, pbs-quick-start, pbs-notepad-19-04/05. Test bid (personal, never in git):
(private) test-bids/jeff-dec-2026.txt.

## PBS rules this must follow (from the sources)
- A bid = bid groups (Pairing, Reserve, …) of numbered lines; numbering runs across groups (group header is a
  line). Max 200 lines. System lines ("Award Pairings" at the end of a Pairing group, fallback groups) are not
  numbered and are not typed in.
- Lines are processed top-down. Prefer Off / Avoid remove trips; Award adds; Set Condition shapes the line.
  Recommended order: Prefer Offs, Avoids, Awards — but the user's order is the bid: never reorder lines.
- One line can have several "If" conditions: ALL must match (AND). A comma list inside one condition is OR.
  Award/Avoid properties may take Any/Every.
- Prefer Off dates/days are taken left to right = priority order (keep tap order; never sort).
- Reserve Bid Group allows only: Prefer Off, Set Condition Pattern, Consecutive Days Off, Slide Vacation, Max Above.
- Clear Schedule and Start Next Bid Group (CSSN): optional, only at the end of a Pairing group, disables denial and
  the system Award Pairings; never in the last bid group. Else Start Next (ESN): only on Prefer Off/Avoid/Set
  Condition; ESN lines belong above non-ESN restrictions.
- Set Condition Minimum/Maximum/Mid Credit Window take no value; Minimum Base Layover takes HHH:MM; Set
  Conditions sit above Award lines.
- "Minimum credit off the bid" strategy (Jeff): after each Award line put "Avoid Pairings If Pairing Credit >
  000:01" (a stopper: once in the LCW PBS stops adding trips; if not, denial drops the stopper). Report option, not
  a browsing filter (as a filter it removes everything — allowed, just useless).
- Times/credit print as HHH:MM (000:01, 020:00), clock times HH:MM, "Days" for length.

## Plan — hardest first (each step: tests, CHANGELOG line, own commit; `npm run check && npm test`)
1. [x] Bid document + PBS line renderer: JSON schema {groups:[{type, lines:[{kind, conditions:[{prop, op,
       values, anyEvery}], options:{esn, allOrNothing, limit, …}}]}]} → exact PBS text with numbering; property
       catalog (PBS name, operators, value format, browse-matchable or report-only, e.g. Time Off Before = report
       only); validation warnings from the rules above. Test: Jeff's bid rebuilt as data renders his 26 lines
       character for character.
2. [x] Stacked filters: one filter = kind (Avoid / Award / Prefer Off) + list of If conditions (AND). Builder gets
       "+ If" to add conditions. Matching: Avoid removes trips matching ALL conditions; Award marks trips by the
       first Award filter (in list order) they match (replaces the match-count score). Old single-condition filters
       load unchanged and match exactly as before (tests on the old cases).
3. [x] Filters → report: build the bid document from the filters + strategy options: bid type (Reserve group
       first / Pairing group first / both, Prefer Off copied into each), minimum-credit stoppers, CSSN on/off,
       Set Conditions chosen by the user (Min/Max/Mid Credit Window, Min Base Layover HHH:MM, CDO, Pattern), and
       keeps filter order. Removes the invented lines (Min Credit 75:00 − 2:45/vac day, Max Consecutive Duty Days 4,
       always-CSSN, numbered "Award Pairings"). Fixes the 'preferOff' vs 'prefer-off' mix-up.
4. [x] Prefer Off: keep tap order (dates and days), day names not numbers, no Avoid/Prefer toggle, PBS date text
       ("Dec 25, 2026"), Date Range with Reverse Range Priority.
5. [x] Save + share: filters and report options saved (IndexedDB meta; today they are lost on reload); export /
       import as a versioned file {version, filters, options}; old plain-array files still import. Round-trip
       tests. (Android: the app keeps its own copy until the web saves it.)
6. [x] Smaller PBS fixes: commutable = two Check-In/Check-Out lines (wording was backwards); Duty Legs EVERY with
       = / > checks every duty day; decimal hours print HHH:MM; Landings In ignores DH legs unless "Counting
       Deadhead Legs"; "Prefer …" wording → "Award Pairings If …".
7. [ ] CACHE_VERSION bump, preview for Jeff, his OK → merge; then Android: sync-web, bridge/forms for "+ If",
       report screen copy.
Later (not this task): on-board LLM reads filters + intent → writes the bid document (step 1's schema).

## Progress / handoff (read this first when picking the task up)
- Branch `task/pbs-bid-lines` (local only until Jeff pushes). Never merge/push/deploy; Jeff does, after a preview.
- Check before every commit: `npm run check && npm test` (29 tests green after step 1).
- Each step = one code commit, then one commit for CHANGELOG (with the code commit's hash) + TASK.md + DECISIONS.md.
- **Step 1 done (67bf409)**: `PB.bid` in index.html, the block under the banner `// PBS BID DOCUMENT — bid lines as
  data`, just above `// FILTER BUILDER`. API: `render(bid)` → {rows, count, text, typed, problems}, `validate`,
  `lineText`, `conditionText`, `parse(text)`, `parseLine`, `catalog()`, `isStopper`, `stopper()`, and the
  `PROPS` / `SET_CONDITIONS` tables (each entry: PBS wording, value kind, operators, `browse`, `seen`).
  The schema is written at the top of that block. Tests: `tests/bid/bid_document.test.js` (loads the block with
  `vm`, no browser). Jeff's real 26-line bid parses and prints back exactly, with no problems reported.
- **Step 2 in progress** (stacked filters). Done so far, in index.html:
  - Block `// FILTER MATCHING` (pairings module, just above `applyOccurrenceFilters`): `pairingFilterMatch(p, c)`
    (plain test of one condition: true/false, null = no data, undefined = not a pairing-level type),
    `filterRemovesMatches(f)` (each type's old "where is avoid written" quirk, kept exactly),
    `pairingFilterKeeps(p, f)` (what `applyFilters` now calls), `filterConditions(f)`, `isStackedFilter(f)`,
    `pairingConditionsMatch`, `pairingMatchesAwardFilter(p, f, alive)`, `awardRanks(pairings, filters, survivingMap)`.
  - A stacked filter = a normal filter + `and: [ {type, subtype, params}, … ]`. ALL Ifs must hold. Stacked Avoid
    removes trips matching every If; with a day/date If (pairing-dow, layover-dow, layover-range, carry-out) it
    removes only the departures every If applies to (`occurrencesMatchingAll`, `applyOneOccurrenceFilter`,
    `occurrenceFilterContext`). Prefer Off cannot be stacked. Award never removes.
  - Award marking is now first-match, top-down: `p._awardLine` (1-based place in the list, 0 = none) and
    `p._awardScore` = (number of Award filters − index of the first one matched), 0 = none. Sorting and the
    Android bridge (`out.score`) keep working. ON PURPOSE different from main: Award filters on check-in/out time,
    TAFB and deadhead position now mark trips (the old matcher did not know those types).
  - `PB.bid.linesFromFilter(f)` → {lines, notes} and `PB.bid.conditionsFromFilter(c)`: filter → bid lines.
    ≥/≤ become >/< one minute (or one unit) further out; commutable alone = two Avoid lines; has-dh-position
    has no PBS line (note).
  - Old-vs-new check on the real package (private, outside git):
    `python (private) tools/diff_filters.py`
    117 cases; the only differences are the 10 Award cases named above (marked 0 → marked N), as intended.
  - Builder (FILTER BUILDER block): "+ If" on every ladder row except Prefer Off → `pbAddIf(idx)` sets the
    module-level `stackTarget`; the type picker then hides Prefer Off, forms hide the Mode toggle
    (`modeToggle` returns '' and `modeVal('fb-mode')` returns 'award' while stacking), and `commit(f)` pushes
    {type, subtype, params} into that line's `and`. `pbRemoveIf(idx, j)` removes one If. `filterDescription`
    and `ifDescription` (also `window.pbIfDescription`) show every If. `pbOpenFiltersPanel` clears `stackTarget`.
  - Tests: `tests/filters/filter_matching.test.js`, `tests/bid/from_filter.test.js` (41 tests green).
    Browser walk-through (private, outside git): `python (private) tools/ui_stack.py`
  - **Step 2 done (5f73332, engine e35862d).** Not done on purpose, belongs to step 3: `pbGeneratePBSReport` does not
    know about `and` yet, so today's report prints a stacked filter as its first If only. Step 3 replaces the
    report with `PB.bid.linesFromFilter` + `PB.bid.render`. Android: the native filter list shows the stacked
    description (it reads `filterDescription`), but has no "+ If" button until step 7.
- **Step 3 done (a5cc5fe, engine 2e4de75).** `PB.bid.fromFilters(filters, options)` → {bid, notes, options} and
  `PB.bid.defaultOptions()` (options are described in the comment above `defaultOptions`: groups, creditWindow,
  minBaseLayover, stoppers, cssn, consecutiveDaysOff, pattern). Filter order is kept; Set Conditions go under
  the Prefer Off lines the list starts with; a stopper follows every Award line when `stoppers` is on; a Reserve
  group gets only the Prefer Off lines. The report (`pbGeneratePBSReport`, FILTER BUILDER block) draws
  `window.pbBuildBid()`; options live in `_appStateRef.bidOptions` (memory only until step 5) and change through
  `window.pbReportOpt(key, value)`. The old invented lines are gone. The modal keeps the ids the Android bridge
  reads (`#pb-panel-interactive` = one box per bid group + summary last, `#pb-raw-script-area`); checked with
  `(private) tools/ui_report.py`. Android's golden check still expects the old script text
  ("Line 1: Prefer layovers in XXA") → update tools/golden.py at step 7. 47 tests green.
- **Step 4 done (69bfc14).** Prefer Off form has no Mode toggle (always mode 'avoid'); dates are stored ISO
  ('YYYY-MM-DD') in tap order, days as numbers 0-6 in tap order (never sorted: order = PBS priority); range has
  `params.reverse`. Old filters with 'DEC25' dates still match while browsing and print via
  `PB.bid.isoFromKey(key, periodStart)`; `linesFromFilter(f, ctx)` / `fromFilters(filters, options, ctx)` take
  `ctx = {periodStart}`. Ladder shows an "OFF" badge and the PBS line. Walk-through:
  `(private) tools/ui_preferoff.py`. 49 tests green.
  Known: an OLD Prefer Off filter saved with mode 'award' still does nothing while browsing (as on main) but
  prints a Prefer Off line; step 5's import can turn such filters into mode 'avoid'.
- **Step 5 done (6482fc4).** `PB.bid.savedForm(filters, options)` → {app:'pairboard-bid', version:1, filters,
  options}; `PB.bid.readSaved(textOrObject)` → {ok, filters, options, notes, hadOptions} or {ok:false, error}
  (accepts old plain arrays; cleans filters: type required, Prefer Off forced to 'avoid', no Prefer Off as an If;
  options: known keys only). Saved in IndexedDB meta key 'bidFilters' by `saveBidFilters()` (pairings module,
  above `loadAllData`), called at the end of every `applyFilters` and from `pbReportOpt`; writes only when changed
  and only after the saved copy was read. Read back in `loadAllData` (results[16]). Not in PAIRING_META_KEYS on
  purpose: loading a new month keeps the bid. Export file: pairboard-bid.json. Browser check:
  `(private) tools/ui_saved.py` (12 checks). 52 tests green.
- **Step 6 done (005502a), except bug #8 (waits for Jeff's OK).** `filterDescription` now returns the PBS line(s)
  from `PB.bid.linesFromFilter` (same text as the report; commutable shows its two Avoid lines; ≥/≤ shown as PBS
  writes them; HHH:MM; Duty Legs Any/Every as the filter really tests; Departing On / Layover On with day
  names). The old text lives on as `plainDescription` for filters PBS has no line for (deadhead position,
  layover date range: marked "PairBoard only"). Badge and Mode toggle say "Award", not "Prefer" (data-v unchanged,
  so Android's form driving still works). Landings In already counts deadhead legs and now says so. No matching
  changed. Old-vs-new wording list: `(private) tools/descriptions.py`.
- **Bug #8 fixed (221c90e, Jeff OK'd 2026-11-10):** `pbCommitDH` Position=Any always saves value:true. Filters saved
  before keep what they say. Check: `(private) tools/ui_dh.py`.
- **Step 7 in progress:** CACHE_VERSION v2.0.12 committed (289f1fb), all browser checks green, preview
  started 2026-11-10 on port 5103 — waiting for Jeff's OK to merge. Then: bump CACHE_VERSION in sw.js (done); run all browser checks in (private) tools
  (diff_filters, ui_stack, ui_report, ui_preferoff, ui_saved); preview for Jeff
  (`python3 -m http.server 5103 ` from the repo root, stop it after);
  Jeff's OK → merge to main (Jeff pushes). Then Android: sync web copy, update tools/golden.py report/description
  expectations, "+ If" + report options in the native Filters screen.
  - Known web bug to keep as is until step 6 (#8 on Jeff's reminder list): Deadhead builder, Mode=Avoid +
    Position=Any saves {has-dh, avoid, value:false} = keeps only trips WITH a deadhead.
- Wordings marked `seen: 'assumed'` in PROPS are guesses by analogy — ask Jeff to check them in NAVBLUE when he
  next has it open (Check-Out Station, TAFB, Layover Duration, Layover On, Deadhead Legs, Total Legs In Pairing,
  Mid Credit Window, Consecutive Days Off, Reverse Range Priority text, "Between A And B").

## Open questions
1. Saved bids: one saved set + export/import for now; PBS-style Current/Default can come later. (Assumed.)
