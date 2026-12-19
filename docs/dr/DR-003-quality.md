# DR-003 · Cost of quality

**Status** Accepted for local checks, 2026-12-19.

## Rule

Add a gate when expected avoided failure cost exceeds implementation, execution, maintenance and false alarm cost. Use relative cost until incidents provide better evidence. A missed rehearsal, incorrect learning or unintended capture has high impact. Minor spacing differences have low impact. Reassess after a defect escapes or a check becomes unreliable.

| Risk | Expected failure cost | Prevention or appraisal cost | Decision |
| --- | --- | --- | --- |
| Wrong beat, pitch spelling, mix or octave | High. Singers learn the wrong part. | Low. Small fixed input tables. | Run Node tests for timeline boundaries, spelling, ties, mix and thresholds. |
| Pitch drift or grading silence | High. A singer receives misleading corrections. | Low. Generate harmonics at three sample rates, silence and seeded noise. | Require detected fundamentals within 12 cents on the reference set. Require no verdict for the negative cases. |
| UI and audio disagree | High. A passing unit test can hide a broken connection. | Moderate. A short browser run with a generated input stream. | Check rendered marks, real gain values, output signal, tempo, navigation, fallback and looping. |
| Microphone stays active or imports leave the tab | High. Privacy loss. | Low incremental cost in the browser suite. | Check capture start, pause, denial, import requests and separate tabs. |
| A long score creates too many SVG nodes or audio stays active on pause | Medium to high on small devices. | Low. Count rendered systems for 160 bars and observe the audio context state. | Check structural limits. Avoid wall-clock CPU thresholds on shared machines. |
| Unsupported files replace a valid rehearsal | Medium. A singer loses their place. | Low. Generate archives and bad inputs. | Check one to four parts, rejection, limits and recovery. |
| Refactoring breaks interfaces or produces an incomplete package | Medium to high. The app fails to start or omits notices. | Low. Compiler, formatter, lock file and build checks. | Require strict TypeScript, consistent formatting, a production build and runtime notices. Reject score files in the static build. |

Run `npm run check` after a change. Use `npm test` during short edits. The functional oracles use fixed inputs, thresholds and states. Browser execution still depends on the local audio clock. Investigate timeouts before changing assertions. A private score test is optional. Do not copy its input or failure reports to public CI.

## Checks deferred

- Skip pixel-perfect snapshots. Rendering varies with fonts, scale and device. Inspect an actual score after engraving changes.
- Skip an arbitrary coverage percentage, mutation jobs, load generators and LLM review. The small release has no server computation per singer. Focus on the costs above. No local model is required.
- Before a choir trial, use wired headphones. Sing a comfortable sustained note, then sing a semitone below and above. Check the three indications and a silent rest. Repeat with a bass and a soprano. Treat device latency and room interference as trial observations. Do not retain recordings.
