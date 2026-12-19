# DR-007 · Written repeats and jumps

**Status** Accepted. Supersedes the navigation limit in DR-002. Extends DR-005.

## Context

A singer must hear the same bar order as the other parts. A printed bar may occur several times. A manual loop must keep the singer inside the selected bars. The schedule must stay continuous during a written return.

## Decision

- Read [repeat signs](https://handbook.musescore.org/notation/repeats/repeat-signs), [voltas](https://handbook.musescore.org/notation/repeats/voltas) and [jump properties](https://handbook.musescore.org/notation/repeats/jumps-and-markers) from the score. Merge staff directions by written bar. Expand one, two or four measure copy signs on the affected staff during import. Require equal source and destination lengths.
- Use the most recent repeat start or the section start. Keep a counter for each end. Group adjacent endings. Use the specified turns for each volta. Apply a jump after the repeat at the same bar.
- Resolve named markers in the same section first. Handle the special section boundaries `start` and `end`. Use `jumpTo`, `playUntil`, `continueAt` and `playRepeats`. With repeats disabled on a return, use the final ending. Stop at Fine or continue at the coda. Skip unresolved jumps with a warning.
- Support exact common staff and system text forms of D.C., D.S., Fine, Segno, To Coda and Coda. Warn when text supplies a jump. This choice can differ from MuseScore playback after a MusicXML conversion. Allow linear playback with one checkbox. Keep staff copy notes in linear mode.
- Build a visit sequence on import or range change. Use one forward clock for all voices, seeking, time, count-in and grading. Reuse the written score for a full linear pass. Draw one copy of each bar. Use the original note ID for feedback and a new note object for each visit. Reset the measurement on each visit. Break outgoing ties at discontinuities.
- A click selects the current visit or the nearest visit start. Step through visits in playback order. Limit navigation to complete repeat groups and jumps inside the inclusive manual range. A partial selection can isolate an ending. Add a count-in before each manual practice pass. Keep automatic returns inside that pass.

## Limits

Support one jump per bar and a single active return. Take each jump once per pass. Do not interpret additional jump instructions during a return, arbitrary prose, overlapping voltas or mid-bar jumps. Display the first lyric line on each visit. Limit each repeat count and ending number to 100. Reject expansion above 5000 visits, 20000 planning steps or 100000 note and rest events. Keep the previous score on import failure.

## Verification and cost

A wrong turn can teach every voice the wrong entrance. Use the existing Node suite for order, bounds, ties and clock continuity. Use the existing browser suite for compressed input, drawing, controls, measure copies and fresh grading. Check a repeated bar in the Windows smoke test. These checks require no new service, model or scheduled job.

The initial reference used eight whole notes with MIDI pitches 60, 62, 64, 65, 67, 69, 71 and 72. Compare the pitch order in MuseScore 4 MIDI exports with the bar numbers at successive four-beat offsets in Douczki. The following cases matched.

| Signs in the eight bars | Played bars |
| --- | ---: |
| Repeat from 2 through 4 with endings 1–2 and 3, Segno at 2, To Coda at 6, D.S. al Coda at 7, Coda at 8 | 15 |
| Same score with repeats on the return | 21 |
| End repeats at 3 and 6 with an implicit start | 17 |
| Starts at 2 and 3, ends at 4 and 6 | 14 |
| Fine at 2, end repeat and D.C. al Fine at 6 | 14 |

Keep the expected sequences in `tests/navigation.test.ts`. Repeat the export comparison when a new MuseScore encoding or traversal rule appears. Requiring MuseScore on every build would add installation and runtime cost for little additional coverage.
