# Task: a flight in a screenshot is never lost (v2.0.41)

Brief: BRIEF-pairboard-screenshot-legs (Office Manager, 2027-01-01). Branch `task/brief-pairboard-screenshot-legs`, from v2.0.40. No push, no merge.

## Goal
Every flight in a duty screenshot or pasted text counts as a segment, also when its header line can't be read. White-on-blue headers are read.

## Done when
- [ ] 1 Dep / Arr / Blk lines without a header are a flight of their own, said plainly
- [ ] 2 Dark rows are turned to their negative before reading; only the strips of headers still missing are read once more, if it pays
- [ ] 2b Rotation and Res Coverage share the preparation, if they read at least as well
- [ ] 3 Help, if a visible text changes
- [ ] 4 Tests, checks, version 2.0.41, report

## Progress
- 2027-01-01: started.

## Open questions
None.
