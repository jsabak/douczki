# DR-005 · Rehearsal loops and the starting pitch

**Status** Accepted for local use. Extends DR-002.

## Context

A singer needs to repeat a difficult passage and hear the starting pitch before each attempt. A silent interval or a missed measurement must not count as a pitch error.

## Decision

- Accept one-based first and last bar numbers. Include both bars. Convert the pair to a half-open score interval. Clip sustained pitches to that interval. Keep the original bar numbers and show time relative to the selection.
- Begin a new selection at its first beat. Allow a seek inside the interval. Repeat from the first selected bar after a partial pass. Reset the selection on import.
- For microphone practice, prepend a full measure at each start, resume, seek and repetition. Use the meter at the starting position, including for a pickup. Each pulse lasts four divided by the denominator in quarter notes. The numerator defines the pulse count. Accentuate the first pulse. The master volume controls the guide and the pulses.
- Find the first sounding pitch in the selected staff within this pass. Skip rests. For a chord, use the first pitch in file order as the reference. Accept every written pitch when grading. If the part is silent, emit only the pulses during preparation.
- Keep the cursor at the start during preparation. Play the piano sample with a quiet sustained fundamental. Suppress grading until the entrance. Leave previous marks visible until the corresponding note starts again. A missing verdict has no penalty.
- Schedule the next pass on the same audio clock. A tempo change must preserve the current beat, including during preparation. Listening without the microphone has no count-in.

## Verification cost

Wrong entrances and extra notes at loop boundaries teach an incorrect rhythm. Use small deterministic tests for ties, pickups, rests, bar limits and 4/4, 6/8, 3/4 and 2/2 meters. Extend the existing browser suite to observe scheduled ticks, a second entrance and the absence of grading during preparation. Reuse the local audio fixture. No extra service or job is required.
