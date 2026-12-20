# DR-010 · Meter changes within a system

**Status** Accepted, 2026-12-20. Amends DR-008 for 0.2.1.

## Evidence

A three-part score has explicit line breaks after measures 4, 8 and 12. It switches from 4/4 to 2/4 in measure 4 and returns to 4/4 in measure 6. The earlier rule placed measures 4 and 5 on separate lines even when each four-bar phrase fit.

## Decision

- Allow a meter change between bars in the same system. Keep author breaks, keys and clefs as required boundaries. Show the initial or changed meter once per staff at the correct bar. Reserve 25 units for a single digit or 40 for two digits. Deduct each signature once before distributing the remaining space among measures.
- Set a minimum width of 72 units for a single time column. Keep the larger width when notes, text or signs require it. Add 0.08 to the cost of a single-bar row. A required break still takes priority. Reserve the vertical scrollbar gutter during reflow.
- Keep a common lyric baseline on each staff in a system. Reserve at least 22 units between a sung note centre and its lyric baseline. Increase vertical spacing to preserve the gap to the following staff.
- Use only the written score for layout. Keep the playback timeline, repeats and practice meter unchanged.

## Verification and cost

Use synthetic tests for the meter width, balancing on narrow screens, voice alignment, lyric clearance and stepping across a repeat. Compare the planner to exhaustive enumeration with the updated cost. Check the original file locally without including it in the repository or release. The existing suites cover these risks without an extra job.
