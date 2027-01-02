# Decisions

## 2026-10-23 — check script design (task/check-script)
- **Parse with `vm.Script` (compile, never run)** with `lineOffset`, so errors report the real index.html line. Alt: `node --check` on extracted temp files — needs temp files and line remapping.
- **Find referenced files by scanning for quoted `./…` strings** in index.html and sw.js, plus relative `src`/`href` attributes and manifest icon `src`. Catches vendor/icons paths used in JS. HTML comments and CSS comments in `<style>` are ignored (the commented-out `./fonts/*` @font-face hook would otherwise fail). Alt: a hand-kept list of expected files — goes stale.
- **`type="module"` inline scripts fail the check** (none exist today) rather than silently skipping, so a new one gets noticed. JSON script types are checked with `JSON.parse`.
- **Script exports `runChecks(dir)` and takes an optional app dir argument**, so tests can run it on temp fixture folders.
- **Tests live in `tests/check/`, not directly in `tests/`.** `npm test` runs `node --test tests/**/*.test.js` through `sh`, where `**` acts like `*`, so only files one folder deep match. On Node 20 a top-level `tests/x.test.js` would never run. I left package.json unchanged. Alt: change the script to `node --test tests/`.
- **Test fixtures are temp folders** (`os.tmpdir()`), removed after the run. Tests run the real CLI as well as `runChecks()`, so exit codes and output get tested too.

## 2026-10-23 — manifest link (task/manifest-link)
- **`href="manifest.json"` (relative), placed right after `<title>`.** GitHub Pages serves the app from `/PairBoard-2.0/`, so `/manifest.json` would 404. The existing CSP `default-src 'self'` already allows it (no `manifest-src` needed). Alt: `./manifest.json` — same effect.
- **Check accepts only `manifest.json` or `./manifest.json`, inside `<head>`, not in an HTML comment**; attribute order and quote style don't matter. Absolute or other paths fail. Alt: only check the link exists — would miss the `/manifest.json` mistake.
- **CACHE_VERSION v2.0.9 → v2.0.10** (patch bump, same scheme as before).
- **Did not add the maskable icon to the "App Shell & Icons" offline-pack list in index.html (~line 3105)**, which mirrors sw.js `SHELL_FILES`. The brief limits changes to the manifest link; asked Jeff instead.

## 2026-11-09 — PB.reserve (task/reserve-api)
- **Name what is there; don't restructure.** The Pay and RAW calculations read their inputs from the page and write the results back into it (`calcPayTab(body)`, `calcRawTab(body, s)`). Alt: split each into "calculate" and "draw" so a caller gets plain numbers — cleaner, but it rewrites calculation code that was tuned over many sessions, for no gain to web users. Instead `PB.reserve` lists the existing functions and state, like `PB.pairings` and `PB.resCoverage` already do. A caller builds a tab into an element that is not on the page (`renderPayTab(div)`), fills the inputs, calls `calcPayTab(div)` and reads the result — the same code path as the screen, so the same numbers.
- **One added block, at the end of the Reserve module.** No existing line edited. Checked by comparing the Reserve screen's HTML (4 tabs, with inputs) on `main` and on this branch: identical.
- **`state` is the module's live state** (days placed, absence-day counts, last calc), not a copy: a caller that sets a vacation count sees the same thing the Structure tab would, and the other way round. Alt: getters returning copies — then the two could disagree.
- **`renderStructureBody` still looks up `#res-structure-body` on the page** (unchanged). A caller that wants the Structure rows without the screen uses `calcReserveStructure(s)`, which returns the numbers directly.
- **Tests run the real module out of index.html** in a Node sandbox with a stand-in `PB` (no browser, no new dependency). Expected X-day / on-call / short-call numbers were read by hand from the proration tables, not copied from the code's output.
- **CACHE_VERSION v2.0.10 → v2.0.11** (index.html changed, so installed copies need to refresh).

## 2026-11-10 — PBS bid lines (task/pbs-bid-lines)
- **The bid is data first (`PB.bid`), text second.** One schema (groups → lines → If conditions) is printed by one renderer. The filter list, the report and (later) the on-board model all produce this data; none of them writes PBS text itself. Alt: fix the wording inside `filterDescription` — keeps one condition per line and three places that each print PBS text.
- **Nothing is sorted or reordered**: group order, line order and the order of Prefer Off dates are the bid (PBS reads top-down, left to right).
- **Wording is taken from a real submitted bid where there is one, else from handbook examples, else by analogy** — each property says which (`seen: bid | handbook | assumed`). "Pairing Credit" (real bid) wins over the handbook's "Pairing Total Credit"; "N Days" is printed even for 1 ("1 Days"), as PBS does.
- **Only `<`, `>`, `=`, Between** — PBS has no ≤ / ≥. Times are minutes inside (or 'H:MM' text in), printed HH:MM (clock) or HHH:MM (duration).
- **A reader (`PB.bid.parse`) as well as a printer.** A line is accepted as data only if it prints back exactly as typed; otherwise it is kept word for word as a `raw` line with a warning. This is what lets a real bid be the test without putting it in git, and lets a bid be pasted in later.
- **System lines are shown, never numbered**: "Award Pairings" closes a Pairing group unless the group ends with Clear Schedule and Start Next Bid Group.
- **A stopper ("Avoid Pairings If Pairing Credit > 000:01") is a known shape** (`isStopper`): below an Award line it is the point, so it gets no "Avoid below Award" warning.
- **Personal bids stay out of git.** Tests use made-up bids; the real-bid test reads `PB_TEST_BID` (or the private path) and skips when the file is absent.

## 2026-11-10 — Stacked filters (task/pbs-bid-lines, step 2)
- A stacked filter is the old filter plus `and: [conditions]`. Old saved/exported filters have no `and` and behave
  exactly as before (checked old-vs-new on a real package: 117 cases).
- Extra Ifs have no mode: the line's Avoid/Award rules, each If is a plain "the trip has this" test.
- A stacked Avoid with a day/date If removes only the matching departures, like PBS, not the whole trip.
- Award marking changed from "how many Award filters match" to "the first Award filter that matches", because PBS
  reads lines top-down. Side effect accepted: Award filters on check-in/out time, TAFB and deadhead position now
  mark trips; before they silently did nothing.
- PBS has no ≥ / ≤: a filter "credit ≥ 20" is written "Pairing Credit > 019:59".

## 2026-11-10 — PBS report from filters (task/pbs-bid-lines, step 3)
- The report prints only what the user asked for: the filters in their order plus the options they switched on.
  Removed: "Set Condition Minimum Credit 75:00 minus vacation", "Max Consecutive Duty Days 4", the always-on
  Clear Schedule, the numbered "Award Pairings", and the re-sorting of Avoid lines above Award lines.
- Stoppers are a report option ("Stop at minimum credit"), not a filter: one after every Award line. Switching it
  on also selects Minimum Credit Window if no credit line was chosen.
- Prefer Off is copied into every bid group; a Reserve group gets nothing else from the filters.
- A filter PBS has no line for is left out of the bid and listed under "Check before you bid".
- The modal kept its element ids so the Android bridge keeps reading it.

## 2026-11-10 — Prefer Off (task/pbs-bid-lines, step 4)
- Tap order is the priority (PBS reads Prefer Off dates left to right), so dates and days are never sorted.
- New filters store dates as 'YYYY-MM-DD' (the old 'DEC25' key had no year and printed wrong across a year end);
  old filters keep working, the year is taken from the bid period.
- No Avoid/Prefer toggle: a Prefer Off "Prefer" filter never did anything.

## 2026-11-10 — Saving the bid (task/pbs-bid-lines, step 5)
- One saved bid (filters + report options) per device, in IndexedDB meta 'bidFilters'. Several named bids /
  PBS-style Current/Default can come later (open question 1).
- Loading a new bid package keeps the saved bid (a default bid is meant to be reused); "Clear all" empties it.
- Export writes {app:'pairboard-bid', version:1, filters, options}. Import refuses files from a newer version
  and tells what it left out of a damaged file.

## 2026-11-10 — One wording (task/pbs-bid-lines, step 6)
- The filter list shows each filter as the PBS line it becomes, so what you see is what you type in PBS.
- Filters PBS cannot express (deadhead position, layover date range) keep a plain description marked
  "PairBoard only".
- Bug #8 (Deadhead Avoid + Any) is not changed without Jeff's OK because it changes which trips are listed.

## 2026-11-10 — Web bug fixes (task/web-bugs)
- Calendar Avg Credit uses each trip's credit hours (`creditHours`), the same number the trip cards show.
- An empty base box means "not given": the base then comes from the PDF header, never from a guess.
- Crossed-out departures stay tied to the bid package: loading a new package clears them (as before).

## 2026-11-11 — FAR 117 fixes (task/far117-fixes)
- FAR 117's Paste window has its own id (#pb-f117-modal), not the filter builder's #pb-fb-modal: two modules
  making the same id would make getElementById find the wrong one.
- Pasted duty text is handled exactly like a screenshot's text (same date, time and time-zone steps), so both
  give the same legs.
- 30/168 Rest is a page inside FAR 117 (as its code comment intended), not a new sidebar item.


## 2026-11-11 — Calendar day view switch (task/discuss-current-plan)
- Jeff's design (user request): switch "Starts this day" / "Touches this day", default Touches. Touches lists the
  trips starting that day first, then a light "Touches this day" divider, then the rest. There was no deliberate
  sort before (package order), so package order is kept inside each group.
- A trip that starts this day AND is still flying from an earlier start counts as starting here (it can be
  awarded on this day). Others get a "Day X of Y" tag (the earliest matching day).
- The trip-length pills count the trips the switch shows. The pre-award / Avoid warning still looks at every trip
  flying that day (a day off removes all of them).
- The choice is kept in localStorage 'pb.calendar.dayView' (a view preference, not in the reset list).
- Existing drawer class names are unchanged (the Android bridge may read them).
- Alternative considered: a sort only, or two sections with no switch; Jeff chose the combination.

## 2026-11-11 — Day view follows the calendar buttons; "why is this day grey" (task/discuss-current-plan)
- Jeff: no extra All/Favs/Filtered control in the day view — it uses the calendar's buttons, and one line under
  the date says which ("All trips · 39 (23 filtered, faded)", "Filtered trips · 16 of 39", "Favorites · 3").
- All Trips / Favs show every trip on the day; a trip whose departures covering the day were all removed is
  faded with a "Filtered" tag ("Crossed out" if only your own cross-out removed it), last in its group.
  Before, All Trips was half-filtered (filtered-out departures of kept trips vanished, trips removed whole stayed).
- One helper, occurrenceRemovalReasons(p), runs the filters one at a time top-down (same steps as applyFilters)
  and puts each removed departure on the FIRST filter that removes it. A trip-level filter (e.g. length) puts all
  departures on itself. The trip window box and the tap-a-grey-day line both use it, so they always agree.
- The box shows only filters that touch this trip; each line is cut with "…" and opens on tap, so a long filter
  never pushes the rotation text far down and never scrolls sideways.
- Tapping a filter-greyed day explains it instead of crossing it out (crossing out an already removed day did
  nothing useful). Normal days still cross out / restore on tap.
- Trips removed whole by a filter used to show all departures as active in their calendar; now grey.
- Not changed: favorites / search / pre-award toggles that hide trips are not named in the box.

## 2026-11-11 — FAR 117 screenshot header without the dash (task/far117-ocr-dash)
- The header pattern's separator between the airports is now optional (`[-–\s:]*`), with a word boundary after
  the second airport so 3+3 letters can't be cut out of a longer word. The existing reserved-word check still
  drops RPT/DEP/… pairs. Alternative (insert the dash before parsing) would also touch text shown as raw OCR.

## 2026-12-24 — FAR 117 limits (task/far117-limits) (opus)
- **`TABLE_C` limits are `{class: [3 pilots, 4 pilots]}`**, five time bands as the regulation prints them. Alt: a second
  table for 4 pilots; then the bands could drift apart.
- **The tests' tables are typed in from the regulation, never read from the app**, and drive the real page (saved state,
  button presses, shown text) with a stand-in page: `tests/far117/far117_page.js`.
- **RAP start = the last one at or before the report, in Zulu.** It is typed as a clock time only. A RAP typed a little
  later than the report therefore means 23 hours earlier: the page then says the duty time is over and asks to check both
  times. Alt: treat it as the same day; that showed a normal limit for an impossible entry (the old bug).
- **The RAP day has its own clock-change offset.** With the report day's offset the limit was 1 hour too long on the
  night the clocks go back.
- **The latest takeoff starts from `llbiZ`, the limit the Limits card uses**, so the two can't differ. `doLATT` always
  recalculates first and Calculate renews an open LATT card: otherwise a takeoff from before a RAP was typed stayed there.
- **"No legal takeoff" when the latest takeoff (pushback, if taxi-out is given) is at or before the report**, with or
  without a RAP. No time, countdown or timeline mark is kept then.
- **One header row in the Table C window** ("Class 1 / 3 pilots"), not two: the header sticks to the top on scroll and
  a second row would slide under the first.

## 2026-12-25 — Trip dates (task/trip-dates) (opus)
- **A departure is a 'YYYY-MM-DD' text, everywhere** (`computeOccurrences`, surviving departures, filters, calendars). Crossed-out
  dates, pre-awards and filter dates were already saved that way, so they compare directly; texts work in a Set and sort by date.
  Alt: day number + month (two fields to keep together), Date objects (don't compare in a Set), days since the period start
  (changes meaning when the period is edited).
- **A date printed without a year ("DEC 10") gets the year nearest the middle of the bid period.** One place does it
  (`packageDate`). Alt: rules per month (Dec/Jan special case) — was there, twice, and different.
- **The trip window's calendar uses the same engine** instead of its own copy, so it can't disagree with the list.
- **No conversion of old saves: they already hold real dates.** Only the pre-award conflict pop-up saved wrong ones, in periods
  starting in the month before: a vacation on 1–4 Dec crossed out departures of 27–30 Dec, saved as "27–30 Nov". Those never were real
  conflicts, so such a date now simply does nothing; the save is left as it is (a rollback still finds it).
- **P9: a release before 05:00 belongs to the evening before.** A red-eye that lands in the morning stays commutable. Only for
  "Commutable" and the dashboard's commute counts; "Check-out time before/after" stays a clock time, as in PBS.
  Alt: "lands earlier than it left" — wrong for short flights into another time zone, and refuses morning red-eyes.
- **P10: CQ is taken off once.** The Structure tab says to enter "days where you are not available" and names only ALP as
  counting for X-days, and the X-Day Sim counts each placed day once. X-day numbers did not change, only the on-call target.
- **P11: FEB ends on the last day of February** ("day 0 of March"), in both copies of the table. The table still has a hole on
  1 March (MAR starts on the 2nd): not guessed, asked.
- **Tests run the functions out of index.html by name** (`tests/dates/dates_page.js`; `PB_HTML=<file>` runs them on another version).

## 2026-12-25 — Trip dates, three follow-ups (task/brief-pairboard-trip-dates-2) (opus)
- **Jeff: "February bid period runs 31jan-01mar."** Both copies of the table; the twelve periods now join up all year.
- **Jeff (EXCPT trips): fix it.** "EXCPT" = every day except those printed.
- **Jeff: "Release before 0500, but after 0200, could be considered commutable. It should be allowed depending on what hours
  are selected by user."** The 05:00 of P9 is replaced by the pilot's own time, default 02:00.
- **One rule for the days, `tripDayRule`; nothing else reads `p.operatingDays`.** It works from what is already saved
  (`exceptDays` + the header line), so no new import. Alt: turn the days around in the parser — old imports stay wrong.
- **The days are shown as the package prints them** ("EXCPT MO TU FR"), so card and package can be compared. Alt: "WE TH SA SU".
- **"EXCPT DEC 10" (dates) leaves out those dates.** Not in the DEC package; made-up tests only.
- **Both ends include their minute**: released at exactly 02:00 or exactly 20:00 is commutable, 01:59 and 20:01 are not. Same in
  PBS text ("> 20:00", "< 02:00"). With 00:00 there is no "<" line.
- **Saved as `checkOutEarliest` (minutes) in the filter.** Missing or damaged = 02:00 when read; the saved filter is not rewritten.
- **A landing at 23:45 is a release at 00:15**, so it is allowed with 00:00. (The separate Check-Out Time filter still counts it as
  24:15; not changed here.)
- **The filter form starts with the time from Settings**, so filter and dashboard agree unless the pilot changes one.
- **A check-out limit earlier than the early-morning time is refused in the form**: no trip could match. Alt: read 01:00 as
  "until 01:00 at night" — a new meaning, asked.

## 2026-12-25 — Check-Out Time filter (task/brief-pairboard-checkout-filter) (opus)
- **The release time is a clock time at the source** (`pairingCheckOutMins`, 0–1439); only Commutable moves the night after the day
  (`lateNightMins`). Alt: wrap it in the filter only — the next user of the function gets 24:15 again.
- **The dashboard calls the same function** instead of its own copy. The trip card keeps its own sum: it was right already.
- **"After 20:00" no longer takes a release at 00:15**, as in PBS. "Late, night included" is what Commutable is for.
- **Jeff (25 Dec): a commutable check-out limit after midnight ("released by 01:00") stays refused in the form, until a pilot asks.**

## 2026-12-28 — Rotation check, part 1 (task/brief-pairboard-rotation-check) (opus)
- **Kept packages live in their own database, `pairboard_kept`.** A higher version of `pairboard_db` would lock out an old open tab.
  Every call has a time limit and answers ok / not ok, so an import never waits for it or fails with it.
- **The loaded package plus 3 EARLIER periods are kept** (4 in all): with 3 in all, the third month back would be gone while checking.
  Newest periods win, not the latest import. Key: the period's own month + base + aircraft + seat.
- **Kept at every start and again just before an import**, from the values saved in `pairboard_db`. A package without printed dates gets
  the bid month's usual period in the year nearest to today; once kept, that never changes.
- **Clearing only "Pairings" leaves the kept trips**; the Reset window says so. The box isn't offered in the prompt after an import: a pilot
  who ticks everything there every month would lose the originals.
- **Storage full during an import: kept trips are deleted and the import tries once more.** The new package matters more.
- **`read` replaces `parseText`**: one reader for paste and screenshot, everything in whole minutes. O/0 repairs only for screenshots.
- **Missing line ends are refused**, not guessed: days and M/U could not be told apart.
- **M/U or TURN alone: TURN is the one that equals the gap to the next leg.** Works without columns.
- **Extra self-checks: out to in = block, turn = gap.** Tested on the DEC package: right on every leg whose time zone is known.
- **Flight numbers, layover rest, credit and extras can't be proven by sums.** Real OCR read 1903 as 1963 with all sums right. So a
  flight number or airport one character apart, from a screenshot nobody corrected, is "to check", never "changed", and rules out
  "No changes". Alt: call it changed — a pilot could report a reroute that never was.
- **"No changes" needs a complete reading and every value on both sides.** Otherwise "No changes in what could be compared".
- **Release = last landing + 0:30 on both sides**, the app's own rule. TAFB, block and deadhead block are shown without a difference:
  how the text ends TAFB isn't proven, and flown block moves with every leg.
- **Planned report of later days = release + rest** (the package prints none). Fits the printed duty times of the DEC package.
- **Credit: the text's REGULAR TL next to the package's TOTAL CREDIT TL**, not TOTAL PAY (that one includes EDP, SIT, HOL).
- **Another base or aircraft than the text says is never taken by itself**, also when it is the only match. CA and FO copies of one trip count once.
- **Time zones: a few airports are added or corrected inside the Rotation check only** (`SAME_ZONE`; replaced in v2.0.27, see follow-up F and G). FAR 117 reads the same table and
  isn't in this brief; its table has Pensacola, Valparaiso, Halifax and Bermuda in a wrong zone and lacks others. Reported.
- **The flown rotation is not saved.** Not asked for in part 1.

## 2026-12-28 — Rotation check, follow-up E (task/brief-pairboard-rotation-check) (opus)
- **Only a PILOT … ROTATION line, or a number in front of the line's only POS, starts a rotation.** The number line alone still counts,
  for a screenshot with its first line cut off.
- **TBMU = minutes under of the legs WITHOUT deadheads, TDMU = the deadheads'** (Office Manager, both real trips). Replaces the brief's first text.
- **ROT GUAR and NR are accepted without a meaning**, not shown as a fact.
- **From MISCELLANEOUS on, everything is left out and only counted** (hotels, phone numbers); a legs or totals line would switch reading on again.
  Its inner layout in the test fixture is made up: the brief only names its parts.
- **BLK + M/U = scheduled block is proven** (4 of 4 legs against the package). The page now says so, and that a leg without M/U wasn't under schedule.

## 2026-12-28 — FAR 117 airport time zones (task/brief-pairboard-far117-timezones) (opus)
- **One list: airport → IANA name (`AIRPORT_TZ`); offsets always come from the browser (`Intl`).** `APTTZ` is only a way to ask. The old
  table of offsets is gone.
- **The list was checked too, against two public airport lists: 19 airports were in a wrong zone, 3 more were in it twice** (Evansville, Lewiston, Hot Springs, Iron Mountain,
  Dickinson …; Moncton had a zone name that doesn't exist, so it got the phone's time). 14 small fields and DJT (from the rotation
  check branch) are in neither public list: not checked that way.
  Codes that mean a US field to the FAA and another place to IATA (SDL, IWA, AIT, GIC) stay the US field.
- **`RECENT_RULES`: zones that stopped changing clocks in 2025–2026.** Browsers get such news months late: Chromium's own data still has
  Winnipeg and Havana wrong today. If the browser has the old rule, a zone name with the same time is used from that moment; if it
  knows better, it is left alone. No offsets in it. Alt: only `Intl`, as the brief says — an hour wrong at YWG, and YVR / YYC on older phones.
  Look at it again when a country changes its rule (next known: Cuba, Nov 2027, already in).
- **Every time gets the offset of its own moment**, not the duty date's. Alt: per leg date — still wrong on the night of the change.
- **The hour that comes twice (1:00–1:59 in November): the first one**, for a report or a RAP. It gives the earlier limit.
- **Legs have only clock times: each is the first one that fits after the one before; a landing is the one nearest to takeoff + block.**
- **Zulu times in a saved state are worked out again from the local times**, so old saves lose their wrong offsets.
- **Unknown airport: the page still calculates, but names the airport, says which time it used, and marks the limit "not certain".**
  Alt: show no limit — then the pilot has nothing to compare, and the rest of the page (table, block) is still right.
- **The pilot can answer with an airport that has the same time (counts on every date) or an offset (counts on that duty date only)**;
  an offset is wrong again after the next clock change. The answer is saved. The app's list goes before an answer.
- **An empty base city is said too** (the phone's time is used, as before).
- **30 in 168 has no airport: it uses the phone's clock.** Not changed.
- **CACHE_VERSION v2.0.26**: 24 and 25 are used on the rotation check branch and in its preview.

## 2026-12-28 — Rotation check, follow-up F and G (task/brief-pairboard-rotation-check) (opus)
- **"TIME FOR ROTS COMPLETED: …" is taken out before anything is read**, wherever it stands, also wrapped over two lines or with typical
  screenshot mistakes. It tells a colleague's experience, so it isn't counted or shown as "not understood" either. Alt: accept it like
  ROT GUAR — then it would be in the text that is shown and copied.
- **One airport list for the whole app** (`AIRPORT_TZ`, from v2.0.26); `SAME_ZONE` is gone.
- **The Rotation check still takes each day's offset at noon.** Only a leg flown in the night the clocks change, before the change, can be
  an hour off; its block check then fails and the page doesn't say "Read completely" (never a wrong "No changes"). Not in this brief.
- **Seen on one real trip, not built on** (Office Manager): TAFB CR = the package's TAFB, TAFB EX follows the flown times.

## 2026-12-28 — Rotation view and screenshot reading (task/brief-pairboard-rotation-view) (opus)
- **`PB.rotationView`: `model()` gives numbers and words, `html()` draws.** Everything comes from the reader and `compare`; a missing value is left out.
- **The package's `FDP/MAX` is not used**: it stands there twice with different values and nothing in the repo proves which is the scheduled max. No limit on the planned side.
- **POS-AB with other limits per seat: no line on the bar, both are said in the open day.** Drawing one could be the other pilot's.
- **Limits from a screenshot over 24 h, or absolute below scheduled, make the reading incomplete.** No sum can prove them; the page says so.
- **Credit bar: TBL + TBMU + TDHD + TDMU of the REGULAR line, plus the line above it (MCD, TRP, DPA, ADG)** (Office Manager, right to the minute on both real trips; replaces my
  first version). The line under REGULAR has the same codes for totals of other ways to work out the pay: left out of the box, no guess at their meaning (they are in the text itself). HOL / CARVE / SIT / EDP: "Also
  in the text", never a part. If it doesn't add up: no bar and "The parts don't add up to the credit". In the DEC package 37 of 282 trips keep a gap no code there explains.
- **The limit is a clock time: report + scheduled max, added up in UTC, shown at the airport where the duty ends** ("8:02 to limit" was read as a time of day). If the text's FDP leaves out a deadhead at the
  end, that is where the last flown leg ended, and the airport is named. Zone or report unknown: only the time left.
- **`L` on report and release, also at 360 px.** There most days already had the times on a second line without it, and at 130 % text they still fit. Alt: "local" once per card, which is longer.
- **"rerouted" = other airports, legs added or removed, another layover.** Only a flight number or deadhead: "changed". Moved times: no tag.
- **Planned bars are measured from their own report**, like the drawing. The line at the top uses compare's own words; flown block still gets no difference.
- **Each time in the reader now has the offset of its own moment** (was: noon of the day). Fixes the block check in the night the clocks change.
- **Map: equirectangular, cut at the widest empty stretch of longitude**, so the Pacific is in the middle when needed. Outlines are inline in index.html
  (offline and Android need no extra file). Made by `scripts/build_map.js`. NOT OpenFlights (licence).
- **Positions checked against Wikidata, all 1013, not only 30**: 995 of 1011 within 5 km. 8 aren't in it by that code, 7 are US fields whose code means another place to IATA,
  GWO is 17 km off there. PBI and KIV (old codes) use DJT and RMO. No position: ISN NYC PFN REP SXF TXL → named, not drawn.
- **Trips from the bid package: the view can draw them (tested), but no button in Pairings.** That page has its own detail window; not little work.
- **Screenshot reading counts as "ready" only when all 4 files are in the cache under the app's own address.** Flags and CDN copies don't count: the reader asks for no others.
- **PB.version was 2.0.9 while the cache was v2.0.27**, so downloads went into a cache that the next update, or the first start itself, threw away. Now the same number; a test keeps it so.
- **An app update still removes the 15 MB** (sw.js deletes older caches). The line says so honestly; keeping them is proposed, not built.
- **Without https (the preview at 192.168…) a browser has no cache**: there the line says "only with a connection".

## 2026-12-29 — What Android had and the web didn't (task/brief-pairboard-web-extras) (opus)
- **The card's first two rows keep their exact shape; new things come after them or inside them without text.** The Android app reads the card by position (3 parts in the pay box, 3 in the totals). Dots are text-less elements inside the numbers, the strip and note are later children, "⋯" sits in the star's group. Alt: a new card layout — breaks the Android app.
- **Strip, dots and "⋯" each have a switch, on for everyone.** All off = the card's HTML and every computed style equal v2.0.28 (282 cards compared).
- **Cards with a strip are drawn when they come near the screen (`content-visibility`)**, the strip when it gets a width. Without it the list opened about 60% slower than before; with it, faster. Browsers without it (iOS before 18) draw everything.
- **Ranks are worked out from one sorted list per length and number, kept until the package changes.** Alt: count per card — 282 × 282 comparisons, five times.
- **Pay and ratio are in the normal text colour when the dots are on**, so green only means "best".
- **Find similar and Compare are a view, not a filter**: nothing is saved, the bid's filters are untouched, one tap goes back.
- **Compare gives no mark when a number is missing in one of the trips** (0 = the package doesn't say).
- **"What it read" isn't saved** and uses the reader as it is. A corrected paste gives the same page as the right text pasted at once.
- **Notes live under base, aircraft, month WITH year, seat** (Android: without the year): number 1234 in December next year starts empty. Reset doesn't delete them: they belong to a package and come back with it; the pilot deletes a note in the note itself.
- **Short rest is kept in minutes and only colours the strip.** No FAR 117 or filter result uses it.
- **The PDF has its own database and is saved last**, after the trips; the old one is deleted before the trips are saved. So it can never take their room, and a PDF of another package is never shown (its name must match). Alt: a store in `pairboard_db` — needs a new version, which locks out an open older tab.
- **Find in the PDF marks the places over the picture** (no text layer). Needed for "Show in bid package".
- **Deadlines are all-day events without a time zone**: the two reminders follow the clock where the pilot is, like the Android app's. The exact time ("1800E") is in the text. Alt: an event at 18:00 Eastern — reminders at odd hours in other zones. On the day the clocks change the 08:00 reminder can be an hour off.
- **The .ics has exactly the dates the Deadlines window shows** (one function for both; see the next section for the month).
- **Taking one item back**: later items build on earlier ones in the same places, so git can only revert 1 and 8 by itself. 2, 3 and 9 have their switch; for 4–7 and 10 there is a tested commit each on a local branch `takeback/…`.

## 2026-12-29 — Fixes before going live (task/brief-pairboard-web-extras, section B) (opus)
- **Deadlines on the 1st–20th = the calendar month before the bid month's name** (Office Manager's rule), not the month the period starts in. Real packages also start on the 1st (December 2026: 1–31 Dec), so it was wrong for more than MAR, APR, MAY and OCT. The year is the one that puts the bid month nearest the middle of the period. No bid month or no period: no dates, also not the bank deadline, and no button.
- **Theme: the first script of the page reads the value as PB.storage writes it** (`"dark"` with quotes). Only dark and light count, anything else is "system". Alt: write it without quotes — every phone's saved choice would be lost once.
- **Letter O as a zero only where a date's digit must be**: in front of a month's name in the FAR 117 report line; in Rotation's start date, green bar, "/02" of a report time, and a day number in front of a leg when it is the day it is or can come next. This replaces "pasted characters are exact" for these places only. The checks between bar, start date and first leg stay, and Rotation shows what it put right.

## 2026-12-29 — FAR 117 "Clear" (task/brief-pairboard-web-extras, section C) (opus)
- **All first values are in one `freshInputs()` per page** (FDP / LATT and 30 / 168). Opening, Clear / Reset and saving all use it, so a new input that is in there is cleared and saved by itself. `tests/far117/clear.test.js` fails for an input that isn't.
- **The pilot's time zone answers for airports stay**: facts, not inputs. The base city becomes empty, because the page opens with it empty (it doesn't take the base from Settings).
- **30 / 168 is saved without a date after Reset**, so a reload the next day opens on that day.
- **The question first uses the browser's window**, because Android answers it there and reads the page straight after. A "no" within 0.2 s, or an error, means the window was blocked: then the app's own window. Alt: always the own window — breaks Android's reset.

## 2026-12-29 — "How to use PairBoard" (task/brief-pairboard-help) (sonnet)
- **The screen's name goes there; the arrow beside it folds the block.** One control can't do both, and a button inside a fold header is bad for screen readers. Alt: the whole row folds, with a separate "Go" link: more words.
- **A help line names labels as `[label, anchor]`**: the anchor (an id or a bit of code) is on one line of `index.html`, the label must stand on that line. So a rename fails the test even when the same word is used elsewhere. Moving a label to another line fails too; then the anchor is updated. Alt: render every screen in the test — needs a browser.
- **New controls are only caught in Settings, FAR 117 (with 30/168), Rotation and "⋯"**, as the brief asks. Elsewhere rule 1 in `CLAUDE.md` has to do it.
- **The open card and blocks are not saved**: no new saved data; it always opens with only "Start here".
- **`PB.menu()`** holds the menu's order, used by the menu and the help.
- **Draft corrected:** Calendar numbers are trips *starting* that day (not touching); Install is one line without "Android / iPhone"; Start step 3 gives the real path to the copy button.

## 2026-12-29 — Res Coverage months (task/brief-pairboard-coverage-months) (sonnet)
- **A month is stored as year × 12 + month** (`idx` on each month, `period` for the screen), so a year-old JAN can't pass for this one. Data from v2.0.30 has neither: its month comes from its days, taken as the one from 6 months back to 5 ahead.
- **A screenshot's month is the bid month most of its days fall in** (31DEC counts for JAN, 1 Mar for FEB). Alt: the calendar month on the rows — a short JAN screenshot starting at 31DEC would be called DEC.
- **The month that was read beats the month chosen in the window.** The choice is used only when no month is read; without a choice the app asks. Today's reader takes only rows with a month, so that question can't come up yet.
- **A month that is neither: the pilot picks the slot**, and the numbers stay under their own name there. They move or go when the bid month next changes.
- **Manual Seed fills the bid period's days** (JAN = 31DEC–30JAN), never more than the period has. Alt: calendar days — 31DEC would be missing.
- **Marks without a day are dropped** (after Reset, a replaced or finished month): they were invisible on the calendar but still counted in the verdict.
- **The finished-month line stays until OK** or the next change of month. Alt: a message that vanishes — easy to miss when numbers were removed.

## 2026-12-29 — Pay labels and bid periods (task/brief-pairboard-sit-periods) (sonnet)
- **The pay extras stay stored as printed (0.42 = 0:42)** and are turned into h:mm only in the label (`payHM`). Android and saved data read the fields.
- **`BidPeriods` is the one place for bid periods**: printed dates of loaded and kept packages, then the table; a month starts the day after the one before. A printed start also ends the month before (so NOV 2026 ends 30 Nov). Its own copy of the table in the importer is gone.
- **December 2026 is a one-year exception**, not a change to the table: other Decembers are not known. Official dates from Jeff go there or in the table.
- **Saved dates 30 Nov–30 Dec 2026 and 31 Dec–30 Jan 2027 are not believed**: only v2.0.31's table could have written them, where page 1 had no dates. Not covered: a later change of the table against dates saved from it (would need a "printed" flag on each package).
- **A finished month stays through the 3rd day after its last day**, as a third "Last Month" slot shown only while it has numbers. It can be imported, edited and reset there.
- **Deadlines needed no change of its own**: it reads the loaded package's dates, which are corrected on loading.
- **Split duty limits are joined only among a leg's trailing fields**, so the last-day "BLK/  MINREST" line and the hotel line are untouched. A duty's last leg has no turn: the parser clears it, and `legTurn` ignores it in saved packages.
- **Saved packages keep their missing PWA maximum** until imported again: only the false turn is ignored. Alt: rebuild limits from saved lines (not asked).

## 2026-12-30 — no wrong answer without a warning (task/brief-pairboard-safe-limits) (opus)
- **A field that can't be read gives no result**, is marked, and is named. Alt: keep the last good value or a default: that is how a wrong limit looked right.
- **A changed input clears the FAR 117 result** until Calculate. Alt: calculate on every key: half-typed times would flash limits. Exception: legs and segments, see below.
- **One time reader, `PB.readTime(text, kind)`** (clock, hours, minutes). Alt: fix the old readers one by one.
- **A day without coverage numbers has null, not 0**, and a trade with one gets no verdict. Days seeded as 0/0 by v2.0.32 in a month never imported become null.
- **`dropSum` / `pickSum` add only the days below 0**: positive days neither cost nor help.
- **Bid dates carry a mark `bidPeriodPrinted`** when read from a package or typed. Unmarked dates that match the old wrong table are ignored. Not covered: a saved period with one printed end and one from the old table.
- **Segments: all legs up to the last operating one.** Only deadheads: all count. A typed number stays (`segmentsTyped`); saved by v2.0.32, a number other than the legs is taken as typed.
- **Not acclimated takes 30 minutes off Tables B and C**, not off flight time; the 72 h / 36 h rule is said, not worked out. Alt: work it out: the app doesn't know the pilot's last days.
- **LATT = block-in limit − flight time − taxi in** (Jeff, 30 Dec): after the takeoff only the flight and the taxi in are left. Taxi out only gives the pushback, LATT − taxi out. Alt, tried on this branch: pushback + taxi out: a longer taxi out made the takeoff later, the unsafe direction.
- **Taxi in is never counted as 0 unseen**: a flight time without it gives no result; a typed 0 is fine.
- **From the block alone: only the pushback** (limit − block) and a line saying what the takeoff needs (Jeff, 30 Dec). A takeoff is shown only with flight time and taxi in. The block holds both taxis, so neither taxi time is used with it. With flight time and block both there, flight time decides. `computeLATT` got the flight time as its last argument.
- **LATT is for the chosen leg alone** (Jeff, 30 Dec): only that leg's own flight or block counts. Later legs and ground times don't count: a leg that no longer fits is taken off the pilot. Alt: the sum of all blocks (up to v2.0.32), or the planned times up to the last landing (tried on this branch): both too early for most legs.
- **First shown: the next operating leg not yet at its planned departure**; all past: the last; duty on another day: the first. Worked out when the page is drawn and at each calculation, so the boxes always show the leg that counts. A typed time fixes its leg.
- **The limit follows the legs on the screen**: a leg taken out (✕), a deadhead marked, another number of segments or a new duty read works out limit and LATT at once. Never guessed that legs drop off. A typed number of segments stays when a leg is taken out. "Read again" brings legs back.
- **A flight line without times is a leg** and counts as a segment: one too few made the limit too long. It is said by the result and on the leg, which gets two boxes for its times; ✕ takes it out. Alt: only a warning: the limit would still be wrong.
- **What counts as such a line**: capitals with a colon or a dash, or two airports the app knows; not the same flight a second time (a list above the details). Lines with times are read as before.
- **A pasted duty gets the year that brings its date nearest to today**: the countdown now needs the right year (a January duty read in December would be "PAST" by a year).
- **Typed times (flight, block, taxis) belong to the chosen leg** and go when another leg is chosen, taken out or marked deadhead. The read block is not saved: it comes from the leg each time.
- **Saved by v2.0.32 with several legs: its block is dropped**, summed or typed, as nobody knows which leg it was for. With one leg a typed one stays. Not covered: legs cleared there first; the block left in the box then counts as typed.
- **Printed block and times that don't fit together: the times count, and it is said** for the chosen leg. Without times the printed block counts; without both, no result.
- **Local times in the LATT card**: pushback and takeoff at the airport the leg leaves, the limit where it lands, each with its code.
- **Countdown and the timeline's "now" compare full moments** (minutes from 00:00Z of the duty date the result was worked out for). Alt: the nearest clock time: wrong beyond 12 hours. Without a duty date it is today's duty; if one begun yesterday could still be running, the countdown asks for the date.
- **A flight line with an airport that can't be read is a leg**, kept as read, with a box to correct it; nothing is guessed, and its time zone isn't asked. Such a line: flight number, then two codes with a dash, or a colon, or one airport the app knows; at least one code has a character that isn't a letter, or not three.

## 2026-12-30 — FAR 117 warnings, reserve simulator, trip length (task/brief-pairboard-audit-2) (opus)
- **3 or 4 pilots with more than 3 flight segments: no limit at all**, counted without deadheads. A number the pilot typed counts as it is. Alt: a limit with a warning: it would still look usable.
- **Flight time for LATT** = blocks of the operating legs before the chosen one + its own: flight + taxi in + taxi out as typed; without a taxi out at least its block, as the taxi out is missing. Over the maximum: no takeoff and no pushback. Exactly the maximum is allowed.
- **A RAP start over 14 hours back keeps its limit, marked "not certain"**, with the warning at the limit and at the takeoff. Alt: no limit: the brief asks for a warning, and the limit is on the safe side.
- **Contract and federal figure**: maximum duty and segments, each only when it differs. Everything else (limit, LATT) follows the contract figure, never the longer one. With a typed number of segments only that number: nobody knows how many of them are deadheads.
- **"+1", "+2", "prev" come from one function**, `dayMark`. The result card's own times still have no day mark, as before.
- **30 / 168: a date or time that doesn't exist is found by reading the result back** (30 Feb, 25:00, the hour the clock change skips).
- **A guarantee outside 72:00–80:00 gives no result**, also a typed one. A saved one over 80:00 that is its ALV − 2:00 is corrected when Reserve opens.
- **Absent days may fill the whole period, not more.** Refused in Structure, simulator, Pay and RAW. PTP / PVPP are not added: they are X-days.
- **Simulator, the rule in our own words**: a run is all days on in a row (on call, CQ, qualification or other training, carry-in). At least A, at most B; blocks of X-days at most C. A run without on-call days may be short, so may one at the period's end. X-days and the absences they touch are one block.
- **No short on-call run beside any absence** (Office Manager's answer): the minimum counts between X-days and absences alike. Free are only a run that reaches the period's end and work alone. Checked with all 2,187 weeks of R / X / V against a reference written apart in the test.
- **Work days before the period: empty = unknown.** Then the first run gets a note instead of a verdict when the answer matters, and "All rules satisfied" isn't shown. Not saved, like the other simulator inputs.
- **PTP / PVPP is one number: the X-days used up**, 1 for each PTP day, 2 for a PVPP (48 hours; Office Manager's answer), only days inside the period. On the calendar they count as X-days, so with the vacation beside them they are one block, also without another X-day. The app doesn't check that a PVPP stands right before a vacation: the one number doesn't say which days are PVPP.
- **Carry-in days don't change the short calls**: not in the brief.
- **PBS text: `differs`** next to `notes`: a line that is written but means something else. Only carry-out does. It is shown at the filter, when adding it, and in the report; the bid text is unchanged.
- **A trip's length is `tripLength`: check-in + TAFB in calendar days**, written to `days` on import and on every load, so saved packages are right at once and every screen has it. 00:00 exactly is not a new day. Without a check-in or TAFB the old count (day letters, red-eye) stays. Alt: work it out in each filter and calendar: ten places to forget one. Credit per day and the ranking dots use the length too; printed pay and credit don't change.
- **Not covered**: a trip over a clock change, where check-in + TAFB on the clock is an hour off. It matters only for a release within an hour of midnight.
- **Res Coverage import: a date that doesn't exist is left out and named** (29 Feb by the year the month belongs to). A date read twice with different numbers stays in the list without numbers, so there is no verdict until they are typed in. Alt: leave the day out: then nobody sees that it needs a look.

## 2026-12-30 — Red-eye by the PBS meaning, duties and layovers of the Atlanta packages (task/brief-pairboard-red-eye) (opus)
- **`legIsRedeye` is the only place that decides**: east, crew, night. Answers: yes, no, or not known (airport or crew figure missing and the rest doesn't rule it out). Not known is not marked; the import log counts those trips.
- **"Local time of the place it is flying over" = straight from the printed departure to the printed arrival time.** Zones that change evenly along the leg give exactly that, so no time zone table is needed for this part and a clock change can't disturb it. East the clock gains, also over the date line.
- **02:00 on the minute counts, 04:00 doesn't**: the contract's window is 0200–0359, and 0200–0559 in base time. A leg landing at 02:00 sharp is therefore a red-eye.
- **Acclimated time = base time = the zone of the airport where the trip starts.** The package doesn't print acclimation. After a long trip abroad a pilot may be acclimated elsewhere: the app can't know. Alt: the base from the file name or header: missing for kept packages.
- **Zones for the base-time part on the trip's first effective day.** Not covered: a trip that runs before and after a clock change, on a leg between places that change on different days.
- **A saved trip is read again from its own printed text on every load** (`rereadTrip`), also packages kept for the Rotation check when searched. So every correction to the parser reaches packages imported before it. Alt: a separate correction for each fault: four of them already. 282 trips take about 40 ms on the server.
- **`tripDays` = duties.** One without a printed letter has `letter: null`; `offset` is its calendar day (from the rest before it) and `name` what the app calls it. A duty past midnight is one entry under its first letter; its legs keep theirs. Checked: the day worked out from the rest equals the printed letter for all 659 later days of a real package.
- **A new letter goes on with the same duty only when nothing ended it**: no hotel, no totals line, no limit on its last leg.
- **The Rotation check still gets calendar days**: a flown rotation is printed that way.
- **"AT PILOT REQUEST" is read in three places** (own line with or without the city, or on the leg's line), as the brief doesn't show the line. The time becomes the turn of the leg before it.
- **A ground leg (`isGround`) counts nowhere as a flight**: not in legs per duty, landings, deadhead filters or red-eye. Its time counts on the strip. Left out of the Rotation check, as before.
- **Base and aircraft: file name first, then the PDF's first page**, also when the file name gives something that isn't in the category chart. An import without a match clears the reserve numbers: before, those of the last package could stay.
- **A layover's nights: the date of landing up to the day before the next departure**, local time there; `day.nights` = [first, last] as days of the trip, written by `settleTrip`, asked only by `layoverOn`. The landing comes from the duty's day and its legs, the departure from the rest time (without one: from the next duty's day).
- **Our own choice: a landing just after midnight counts on the date it lands**, not the evening before. **A layover without a midnight counts on its one date.** PBS doesn't say how it treats either.
- **Not covered**: a first duty with check-in before and departure after midnight: its departure is taken to be on the trip's first day. None in the package here.
- **The PBS text of these filters is unchanged.** "PBS has no such line" at the date range is doubtful: the handbook has a layover date as a part of a layover station. Reported.

## 2026-12-30 — Layover On: city, length and night of one layover (task/brief-pairboard-layover-on) (opus)
- **One new filter type, `layover-on`**: a night (`dates`, `start` + `end`, or `dows`), `cities`, `length`. `layoverAsks` turns it into two tests, `layoverOn` asks both of the same layover. At least a night, or a city and a length.
- **`layover-dow` and `layover-range` stay as they are saved** and go through the same code; editing one saves it as `layover-on`. Alt: convert on reading: a bid file saved again would then no longer open in an older app or the Android app.
- **Only layover filters have ✎.** The other filters can still only be removed and added again.
- **Award with a date marks trips, by departure**: `p._awardDays`, a green "✓ Dec 5" on the card and a box in the trip's window. This also holds for the other filters by date in older bids (departure weekday, carry-out), which marked nothing either. Awards without a date still only move the trip to the top.
- **Longer and shorter don't include the length itself**, Between does: as PBS writes it (`> 030:00`) and as the Layover Duration filter works.
- **PBS text: `details` on a condition**, printed with "And" in the order length, night. Dates keep the app's style with the year; a range is `On Date Between … And …`, with a city too.
- **A range of one night is written as that date.**
- **`cautions`**: said of two layover Ifs on one line, unless the city If is "Every".
- **The date picker goes on after the period's end** by the longest trip in the package: a trip can still be away then.
- **The words of the bid text are the ones PBS writes in real bids** (Office Manager, 30 Dec); those properties are `seen: 'bid'`. Not in that list, so unchanged: Departing On, Average Daily Credit / Block, Total Block Time, Work Start / End Station, Check-Out Station and Time.
- **Older PairBoard words are replaced before a line is read** (`OLD_WORDING`), so there is one grammar. Red-eye and legs in those lines counted deadheads without saying so: they get "(Counting Deadhead Legs)".
- **Lines and brackets PairBoard has no condition for stay word for word** (`raw`): Starting At, Duty On Time, (Ordered), Pairing Number … Departing On, Deadhead Day, Weekends, days for Time Off Before.
- **Carry-out is written as `Carry Out > 0 days`**, not as credit: the filter goes by dates. Its warning that PBS goes by credit is gone, and so is `differs`, which only it used.
- **Deadhead as first / last flight is a line now**: `(PairingStage Beginning)` / `(PairingStage End)`. "First or last" takes two lines; with another If on the line it can't be written.
- **`deadheads: false` on a red-eye filter** = PBS's line without the bracket: only the ones flown. No screen sets it: the app has no place yet to paste a typed bid.
- **A release at 00:00 sharp is one more day** on the calendar, for clashes and Prefer Off (not in the bid conditions, see below). Replaces "00:00 exactly is not a new day" of v2.0.34. The trip's small calendar gives that day a sliver, so it can be seen.
- **Two lengths, from PBS's own counts (Office Manager)**: `p.days` for the calendar, clashes and Prefer Off; `bidDays(p)` for Pairing Length, Average Daily Credit / Block and Carry Out. They differ only for a release at 00:00 sharp, which the bid conditions count as 24:00 of the day before. So a card can say 4-day while "Pairing Length = 3" finds the trip. Sorting by credit per day goes with the filter.
- **Prefer Off keeps the new date occupied**: there is no proof either way, and this way a pilot doesn't count on a day off that may not be one.
- **Check-out at 00:00 sharp is 24:00 in the Check-Out Time and Commutable filters and in the dashboard's commutable count**, also with "early-morning release OK from 00:00": PBS removes that trip with `Check-Out Time > 20:00`. The dashboard's check-out chart keeps the clock time.
- **A layover's nights count from the release**, landing + 30 minutes as everywhere in the app; at 00:00 sharp still the evening before, like the trip's own release. Replaces "from the date of landing". Alt: + 15 minutes, which also fits PBS's counts: a second release time in one app.
- **Daily averages are cut down to whole minutes** before they are compared, so filter and PBS line agree on the minute.
- **A ground leg counts in Duty Legs and Total Legs only**; landings, first / last deadhead, red-eye and the card's dots leave it out, as before.
- **A deadhead with block over 8:00 is no red-eye**: that flight carries three or more pilots. 8:00 sharp still is one.

## 2026-12-30 — My Bid: a page for the bid, combined conditions, More / Less like this (task/brief-pairboard-my-bid) (opus)
- **The bid's data didn't change**: the same list `occurrenceFilters`, the same saved form. The page draws it, so old bids and files open as they are. Filters on Pairings opens the page; the window is gone. `pbOpenFiltersPanel` keeps its name because the Android app calls it.
- **Numbers of a line are top-down, as PBS reads** (`bidNumbers`): a departure counts at the first line that catches it. Dates crossed out by the pilot count too, as PBS doesn't know them.
- **Pairings is unchanged: an Avoid below an Award still hides its trips there**, while My Bid says it comes too late, as PBS does. Alt: let Pairings follow the order too: then the same bid would show other trips than before.
- **The words** (`PB.bidWords`) are apart from the PBS text (`PB.bid`). The trip's length is said first; the PBS line keeps the order the conditions were added in. Cities by name, with the code when a city has more than one airport.
- **Edit opens the form the line was made with.** What a form has no button for ("fewer than 3") is shown as the same thing in its words ("at most 2"). Length got Between, Deadhead got None. Carry-out has nothing to edit.
- **Commutable can't be split off or left alone on a line**: alone it means "keep only", the opposite of the condition. No "+ Add a condition" on it for the same reason.
- **A condition added to a line is on it at once; the question comes after.** So nothing is lost when the question is closed. "Any of them" gives it its own line below.
- **Swap = the narrower line moves to just above the broad one**, also with lines in between. Offered only when both then catch something.
- **Facts use round numbers near the trip's own** (report 06:30 = before 07:00, layover 26:30 = longer than 24:00): the trip's exact time would fit hardly any other trip. The number can be changed with ✎.
- **City + length of the same layover become one Layover On**; two different cities on a line no longer get the "two layovers" warning.
- **New condition `duty-on`** (`dates` or `dows`, `not`): PBS's Any Duty On, for weekends and holidays. From the handbook: base time, and a day-long layover is no duty. Report to release (landing + 30), 00:00 sharp still the day before. It is in + Add Filter, as every line must be editable. Holidays are the app's own list.
- **Places**: a new Avoid above the first Award, a new Award above the first one that asks for all its trips and more, else at the end. Only for More / Less like this; + Add Filter and ⋯ still add at the end, where stopper lines belong.
- **After adding, the pilot stays where they are**: a bar with Undo and Show, 12 seconds; on My Bid the line is marked and Undo stays until the next change.

## 2026-12-30 — simulate my month (task/brief-pairboard-simulator, v2.0.38) (opus)
- **Engine apart from the page** (`PB.sim`: input in, month out, no app state), so it can be checked against real awards. Same input and seed, same month.
- **Limit counts only for its own line**, as the handbook says. The reference engine also takes the line's other matches out for later lines.
- **Credit inside the period = duties whose first flight leaves in the period**, not a share of the trip's total: that is the handbook's example and what the card's strip shows.
- **Share of trips gone is held at the last tenth's number**, not extrapolated: extrapolated, junior seniorities had no trips left. When what is left holds no complete line, what is gone is drawn again (up to 20 times): someone with a regular line had one.
- **A trip's features** (weekend day, back before 12, extra pay …) are defined here from their names; the source's own definitions weren't in the brief.
- **Training days count as plain days off work**, no rest around them: the report time isn't known. Vacation and CQ credit from `PB.dayRates`, shared with the Pay tab.
- **★ = the first Award lines, ⊘ and crossed-out dates = an Avoid above them.** They are no lines in PBS, so the page says they need one. Alt: ignore them; then a starred trip would never show up, which looks broken.
- **On the My Bid page, below the lines**, not a screen of its own: change a line, see the month change. A changed line reruns the same seed, so the difference comes from the line; "Run again" draws a new seed.
- **The 40 background runs always use the same 40 seeds**, in steps of 12 ms: a trip's word changes only when the bid or the seniority does.
- **Seniority is kept per category; credit window and credit on the line only for that bid period.**
- **Holiday pay is a word, never an amount**: the amount stays what the package prints.
- **"Away on …" is a Prefer Off line of its own**, also when picked with other facts (PBS joins nothing to a Prefer Off). Offered only for dates inside the bid period: the handbook doesn't say whether a listed date after it is accepted.
- **Pairings keeps hiding what an Avoid line catches; the 👍 👎 row has no switch** (Jeff, 2026-12-30).

## 2026-12-31 — simulator after the check against real bids (task/brief-pairboard-simulator, v2.0.38) (opus)
- **Credit in the bid period goes by the local date where a duty's first flight leaves** (replaces base time, 30 Dec): matches all 385 real trips over the month end. The card's strip still uses base time; its "In Dec: credit" can differ for a late west-coast departure on the last day.
- **PBS accepts Prefer Off dates after the bid period** (replaces "inside the period only", 30 Dec). The result names such a date when it is denied, if the pilot picked it; for a weekday only the period's own days are named.
- **Average December coverage of a category that isn't known** = the mean of each category's December numbers, or its general ones where it has none.
- **Limit for its own line only, and the feature definitions, are confirmed** by the check.

## 2026-12-31 — a month you could really get (task/brief-pairboard-bid-loop, v2.0.39) (opus)
- **Duty times for the legal check are the printed ones**: report to last block-in, + 30 minutes to the release, + the printed rest. On the real package here all 282 trips add up to the printed time away from base to the minute. A remainder (another kind of package) is spread over the duties; more than 4 hours a duty, or a rest that isn't printed: the trip counts as "not checked" and the page never says "Legal".
- **Training and "Other" days on the calendar count as on duty all day** (Other = where a trip from last month is marked): no rest then. Their hours aren't known, so the line says "Rest:" instead of "Legal:". Alt: count them as free, which could show an illegal month.
- **A line that gets stuck on the legal rules is built again, up to 4 times**, with other chance: "a complete line stays possible" doesn't look at the rules (it would cost too much).
- **The numbers go in with a script**, not by hand: `node scripts/sim_numbers.js <file>` replaces the block and nothing else; a test fails when the file names a factor the app has no function for. Regular lines and credit windows stay a list in `PB.sim`.
- **The trip's factors are worked out where the package is read** (`simFactors`), so the engine only multiplies names with weights.
- **A draw is kept as one number per trip** (the place at which it went), so open trips and the pressure of a day are read from it for any seniority. The draws sit in the package's `crew` object, made in steps of 12 ms (`PB.simDraws`).
- **A run whose draw leaves no complete line is read a little earlier** (at most a fifth of the category, in 8 steps): whoever holds a regular line had a complete one. Only matters for the last few pilots. Replaces "drawn again up to 20 times".
- **On a day where nothing fits the next pilot, the next-fullest day is tried**; the reference stops there.
- **Forced trip: only the one day with the highest pressure**, as briefed; when no open trip of that day fits the days taken or the legal rules, none is forced.
- **Help got subjects of their own below the screens** (`PB.help.about`): five lines a screen weren't enough for what a new pilot must find. Same limits: 12 words a line, 5 lines a subject.
- **No button "Use my Pairings filters"**: Pairings and My Bid already share one filter list, so filters set in Pairings are in My Bid at once and the button would do nothing.
- **Undo keeps the bid as it was before each change** (lines and PBS options), 20 steps, in the browser's storage with the package's name and period. Another package starts with none. Seniority and credit window are no steps. A line added from ⋯ in Pairings is a step ("a change made in Pairings"); a star or avoid is one only when tapped on My Bid. Alt: store the opposite of each change; more code and easier to get wrong.
- **The typical month** = of the 40 the one with the smallest distance to the means: each line's share, weekend days off, credit (20 hours counts as one whole line). Only full months. "Another" goes on in that order and round again.
- **"Hard to get" names one line**, the lowest share under a half.
- **A line's share**: Days off = mean part of the asked days that are off (a date after the period counts only when the pilot named it); Avoid = honored, of the months that get to it; Award = months with such a trip, whichever line brought it. Reached in fewer than half of the months: no share.
- **No seniority set, no dots at all** (the brief says it for trips; lines and days follow the same rule). The month is shown with the slider at 40 %, with "Move the slider to your place: then the dots come."
- **A trip card in Pairings stands for all its departures** that pass your filters: the dot is the chance that at least one is still open; a tap lists them by date. In My Bid the card is one departure.
- **A day's chance uses the mean pressure of the 40 draws**, put into the formula once. Alt: the formula for each draw and the mean of that.
- **Four or more asked days read "usually 5 of 8 days off", fewer "off in about 7 of 10 months".** The percentage of a line is on its sheet (tap the line).
- **The ring sits inside the trip number** on the card: the card's styles count the parts of that row.
- **One function for the credit before the end of the bid period** (`creditUntil`), used by the card and the simulator.

## 2027-01-01 — glance first, Standing and Current bid (task/brief-pairboard-bid-loop, v2.0.40) (opus)
- **Current stays in `bidFilters`, Standing gets its own `bidStanding`, and `bidFor` holds the month Current is for.** An update so changes nothing: saved filters are Current, Standing is empty. An older version that reads the save still finds its filters.
- **A bid line has an id**, so a changed line is "changed" and not "one new, one gone". A line that says the same as one in the other list takes its id.
- **Current is replaced only when the month changes AND Standing has lines.** No month known yet (the first start after the update): it stays. The old Current comes back by a button in the import window or by Undo.
- **Trip numbers are treated like dates: they stay in Current.** They change every month. An addition to the brief.
- **The PBS options (credit window, stoppers …) are shared by both bids.** Alt: a set each — more to keep in step, nobody asked.
- **"Another": the typical month first, the others shuffled, seeded from the package, the seniority and the bid.** One seed for all gave everybody the same order, and an unlucky one hid Dec 25 from a dozen seniorities at once (the draws are shared). Sorted by how typical they are, a rare day off came last and looked impossible. Now a round shows a day off exactly as often as its sheet says.
- **The day sheet has two figures**: the chance when asked first (the formula) and the count in the 40 months with the bid as it is. They differ on purpose, and say what each is.
- **"Usually goes between" is the middle half of the 40 draws**, of the last departure that counts, turned back into seniority numbers. An unknown category: parts of the list, no made-up ranks.
- **The ranking dots are off by default = behind the ring.** Who switched them on or off keeps that. Without a seniority there is no ring: a tap on a number still explains it.
- **The count sheet runs the filter functions of the list itself, a line at a time.** Checked on 60 random bids: the last row is the list's count.
- **Two columns from 760 to 840 and from 1000 wide, at least 600 high.** Between 841 and 999 the menu stands next to the page and leaves too little room for two.

## 2027-01-01 — a flight in a screenshot is never lost (task/brief-pairboard-screenshot-legs, v2.0.41) (opus)
- **Lines without a header are looked for only when the page asks (`parseEzioText(text, true)`)**: an existing test wants no flights from a text without any header, and existing tests stay. The page always asks, so a text with every header lost gives all its flights.
- **A single Dep, Arr or Blk line is a flight only where the picture can be cut off** (the very top without a report line, or a Dep at the very end). Elsewhere two existing tests say it is none; the card then says "Not used, it belongs to no flight". Alt: count it; safer for the limit, but it breaks those tests.
- **When in doubt one flight too many, never one too few**: too many shortens the limit and ✕ takes it out. The same Dep and Arr (or Arr and Blk) once more is the same flight; an equal block alone proves nothing.
- **A list above the details names the lost ones** only when another flight of the list stands in the details again and the numbers match.
- **Confirmation # between two flights belongs to the one before it**, unless it stands below what is left of the lost header.
- **The ground of a picture is found per half row (most frequent brightness, middle value of the rows around it)** and all of it becomes dark on white, by distance from the ground. So any header colour and dark mode work, not only dark rows. Alt: the negative of dark rows (87 of 105 drawn flights right, this 104, v2.0.40 54).
- **Icon and logo are taken out of a header** (one line of text, everything taller than a letter or touching the edge). That, not enlarging or shrinking, made the letters right: shrinking changed nothing.
- **A picture without dark or coloured ground goes the old way, byte for byte**, so it can't read worse.
- **No second look at the strips**: the count was right in every drawn picture and a header cut in half can't be read by looking twice. Costs 1 to 2 s on a phone.
- **Tests draw their screenshots and read them in the real app in headless Chromium**, started by the test without a package; without a Chromium they are skipped. About a minute longer.
- **Several days in one text are split into duties (`parseEzioText(text, true).duties`) and the pilot picks; nothing is filled in before the tap.** Alt: take today's or the first; a silent choice is what went wrong.
- **Signs of a new duty, each enough alone:** a layover line (also misread), the hotel's `Rest-`, another `Rpt-`, or 10:30 or more between landing and takeoff. A rest is 10 hours and at least 11 with release and report; no sit comes near. When `Turn-` agrees with the two clock times the dates don't count; where a flight's own two dates disagree, the shortest gap counts. 20,000 random trips: all right; with much lost or misread 99.5 %.
- **A report belongs to the flight below it, and only within 12 hours before it.** This holds for one duty too: the trip's head above a later day gave that day the wrong report.
- **One duty: no question.** New are only notes when the text itself shows something is missing (a turn to another flight that isn't there; airports that don't meet).
- **"May go on below" isn't said when `Turn-` shows a rest**: then the duty is over, also without the layover line.
- **The employee number goes before anything is shown or kept (`PB.withoutPersonal`)**, with its line, or only the number when flight data stands in the same line. FAR 117 drops phone numbers too. Rotation's reader leaves the line out too. Res Coverage doesn't show or keep the text: unchanged.
- **No crop tool**: no drawn or real picture needed one.

## 2027-01-02 — "What it read" folded (task/brief-pairboard-screenshot-legs, v2.0.41) (opus)
- **Facts, days and warnings are outside the fold**, also "No flights found…": a warning is never behind a tap. The facts say "No report" when flights were read without one.
- **After Read again the text stays open for what is put right in it**: no flight, a flight without its header, one that may be missing, a line left over. Not for a report that isn't there, a cut picture, or the question which day.
- **Hide is gone.** It would also have taken warnings away, and the card is one line now. Clear, Clear legs and the next reading take it away.
- **Opening doesn't draw the page again** (`hidden` and `aria-expanded` change), so typed text, cursor and scroll stay. Another day keeps the fold as the pilot left it.
- **Day buttons are one line, 44 px**: a long route is shortened with "…", never the date or the number of flights. "May go on below / begin above" is a second line in the same 44 px; once tapped it stands with the warnings only.
- **The page below was left as it is**: the card was the part that pushed the limit down. Alternative: results above the inputs, a bigger change than asked.
