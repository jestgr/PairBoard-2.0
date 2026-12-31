# Task: the My Bid page (v2.0.37)

Brief: BRIEF-pairboard-my-bid (Office Manager, 2026-12-30). Branch `task/brief-pairboard-my-bid`. No push, no merge. One commit per section.

## Goal
A pilot says what they like; PairBoard writes it as good PBS lines. The bid gets its own page. Regular lines only; nothing shown of the simulator (v2.0.38).

## Done when
- [x] 1 Menu item My Bid next to Pairings: the lines in plain words, numbered, move, edit (every kind), remove, trips and departures per line, a button with the exact PBS text; export, import, report options. The Filters button on Pairings opens it. One bid for My Bid, Pairings and Calendar; saved bids and files keep working.
- [x] 2 Add a condition to a line and split it; "All in one trip" or "Any of them" with counts; a broad Award line above a narrower one says so and offers to swap; a line that catches nothing any more says so.
- [x] 3 More like this / Less like this on every trip card (Pairings, Calendar, trip window), then the question of 2; new line in the right place, highlighted, one-tap undo; star and ⊘ unchanged.
- [x] 4 Tests (same trips before and after, text → data → text, old files), 360 / 390 / iPad, light and dark, help, version, CHANGELOG, DECISIONS, report.

## Progress
- [x] 1
- [x] 2
- [x] 3
- [x] 4

## Open questions
1. An Avoid below an Award: My Bid says it comes too late (as PBS), Pairings still hides its trips, as before. Should Pairings follow the order too?
2. Duty On: PairBoard counts from report to release (landing + 30) in base time. Do PBS's counts agree?
3. Holidays are the app's own list (Juneteenth, Columbus Day, Veterans Day included). Is that the list a pilot expects?
4. The cards are 45 px taller by More / Less like this. A switch in Settings, like the strip and the dots have?

## Result
- 397 bids (every kind of filter as Avoid and Award, with a second condition, 150 mixed bids), v2.0.36 against this branch: the same trips, Award marks, departures and PBS text. **Checked on the one package here (NYC 73N, 282 trips); the other five are with the Office Manager.**
- Every kind opened with ✎ and saved unchanged gives the same trips (189 forms). The one exception, a Commutable saved as Award, is something PairBoard never makes.
- An old plain list, a v2.0.36 file, export, reload; 360, 390 and 820 wide, light and dark, no errors.
- Duty On, 941 duties: 843 on their printed day only, 98 also on the next one at base (late landings, western cities).

## For the Android app
- `pbOpenFiltersPanel` now goes to the page `bid` instead of opening a window. `pbAddIf`: the title is "Add a condition to line 3" (was "Add an If to line #3", which the bridge looks for).
- After a condition is added a window asks "Together?" (`[data-all]`); the condition is on the line already, closing it is enough.
- New: condition `duty-on` (`dates` | `dows`, `not`), forms `dutyOn` and `departDow`, Between in `length` (`fb-v2`), None in `dh`; button text Save when editing.
- To take over: `PB.bidWords` (words), `PB.pairings.bidNumbers` / `bidAdvice` / `bidCount` / `bidPlace`, `tripFacts`, and the row `.card-like` at the end of a card.
