# DR-001 · A static rehearsal application

**Status** Accepted for the first release, 2026-12-19.

## Context

A singer needs to practise one of one to four vocal parts. Each part occupies one staff. The user permits local use of the supplied score. The application must also support concurrent users on a small VM. It must not require accounts.

## Decision

- The build shall produce static HTML, CSS, JavaScript, fonts and audio files. Use TypeScript, Vite and browser APIs. No application server or database shall process a rehearsal.
- The browser shall read MSCZ and MSCX, lay out the parts and derive audio and feedback from the same timeline. Use SVG with the Bravura music font. Prefer a small subset of notation over a full editor or a server instance of MuseScore.
- The browser shall acquire microphone input only on request. Do not store or transmit recordings, pitch samples or imported scores. Keep the current rehearsal in tab memory.
- Use nine local piano samples from VSCO 2 CE. Select the nearest pitch, compensate for measured tuning and change the playback rate. Use a sine oscillator if decoding fails. See [asset notes](../../public/piano/SOURCES.md).
- Keep the user's score outside Git and the static build. Supply an original example for a fresh checkout.

## Consequences

The VM serves the same files to all singers. Each device pays its own rendering and audio cost. Remote microphone use needs HTTPS. A reload clears the session. A shared repertoire, full engraving and synchronized group playback would require new decisions.
