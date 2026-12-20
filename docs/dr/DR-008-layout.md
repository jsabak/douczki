# DR-008 · Score layout

**Status** Accepted, 2026-12-20. Extends DR-002.

[DR-010](DR-010-inline-meter.md) supersedes the mandatory break at a meter change and revises the cost of single-bar systems in 0.2.1.

## Decision

Use dynamic programming over the written measures. Keep one shared layout for all voices and visits. Recompute it on import, zoom or resize. Leave the playback clock unchanged.

- End the current system after an explicit line, page or section break on any staff. A page break starts a new row in the scrolling view. A section break also keeps its navigation meaning. Start a new system on a change of meter, key or clef.
- Respect the two boundaries of a [MuseScore system lock](https://handbook.musescore.org/formatting/systems-and-horizontal-spacing) when its [measure IDs](https://github.com/musescore/MuseScore/blob/v4.6.5/src/engraving/rw/write/twrite.cpp#L464-L468) resolve. Treat the interior and a no-break sign as a request to keep bars together. Allow a split for a required boundary or a narrow view. Automatic page layout in the editor is outside this import contract.
- Estimate the natural width of each bar from all voices. Deduct each candidate row's own header and end margin. Allow at most 4 percent excess over the available music width. Give an oversized single bar a horizontal scroll area.
- For each possible row start, minimize the sum of its cost and the optimal remaining cost. The row cost is the squared difference between 1 and the ratio of natural width to usable width. Apply this to the final row too. Prefer the longer first row on an exact tie.
- Add 0 at a forced break or a likely phrase end, 0.025 at an ordinary boundary, 0.08 inside a word, slur or tie, and 1000 inside a keep group. A forced break has priority. The keep penalty exceeds all ordinary costs combined for the 500-bar limit. Phrase cues include punctuation, common rests and repeat signs. The cues are heuristics.
- Store one cost and one choice per start. Stop extending a candidate when it exceeds the width limit or reaches a mandatory break. Worst case planning time is quadratic in the bar count. Extra storage is linear.

## Verification and cost

Check the optimum against exhaustive enumeration for eight uneven bars at six widths. Include tests for hard boundaries, unbreakable bars, keep groups and phrase preferences. Exercise compressed XML, changes of voice, zoom, screen width and ID references in the existing browser suite. A local MuseScore 4 conversion of an eight-bar example supplied line and page breaks after bars 2 and 5. No new test service or image comparison job is needed.
