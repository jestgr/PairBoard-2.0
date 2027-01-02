# Task: a flight in a screenshot is never lost (v2.0.41)

Brief: BRIEF-pairboard-screenshot-legs (Office Manager, 2027-01-01). Branch `task/brief-pairboard-screenshot-legs`, from v2.0.40. No push, no merge.

## Goal
Every flight in a duty screenshot or pasted text counts as a segment, also when its header line can't be read. White-on-blue headers are read.

## Done when
- [x] 1 Dep / Arr / Blk lines without a header are a flight of their own, said plainly
- [x] 2 Dark rows are turned to their negative before reading; only the strips of headers still missing are read once more, if it pays
- [x] 2b Rotation and Res Coverage share the preparation, if they read at least as well
- [x] 3 Help, if a visible text changes
- [x] 4 Tests, checks, version 2.0.41, report
- [x] 5 Several days in one picture: split into duties, each with its own report; the pilot picks; employee number out of the text
- [x] 6 "What it read" folded; warnings and days always visible

## Progress
- 2027-01-01: lines without a header count (11 tests, 40,000 random duties: all headers read = same as v2.0.40).
- 2027-01-01: picture preparation shared by FAR 117, Rotation, Res Coverage. Second look left out: it doesn't pay (DECISIONS).
- 2027-01-01: version 2.0.41, checks done. Waiting for the preview test.
- 2027-01-01: several days in one picture (section 5 of the brief): split, pick, notes, personal data; 14 text tests and 4 drawn ones.
- 2027-01-02: "What it read" folded (section 6), measured at 360 and 390 wide.

## Open questions
None.
