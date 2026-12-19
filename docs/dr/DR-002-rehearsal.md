# DR-002 · Score, audio and intonation

**Status** Accepted for the first release, 2026-12-19.

[DR-007](DR-007-navigation.md) supersedes the original limit on repeat navigation below.

## Input and display

- Read a single root MSCX entry or a plain MSCX file. Accept one to four aligned staves. Reject two independent chord voices on one staff. Accept multiple simultaneous pitches in a chord.
- Limit the input and extracted score to 16 MiB each. Limit the archive to 4096 entries. Limit the score to 500 measures, 30000 events, 1024 events per measure across parts and 12 pitches per event.
- Use quarter notes as the time unit. All intervals include the start and exclude the end. Use the written measure length for a pickup. Advance the next bar after the longest part or the specified bar length, whichever is later.
- Use the first printed metronome value when available. Convert the supported beat unit to quarter notes. Otherwise use the stored tempo in beats per second, then 80 BPM as a fallback. Clamp to 20–240 BPM. In the supplied Psalm 145, the printed mark gives 60 and the stored number gives 120. Prefer the singer's visible mark. The eight measures span 32 quarter notes.
- Use sounding MIDI pitches for playback. Apply the octave sign of a tenor clef only to the staff position. Use MuseScore tonal pitch class for spelling when it agrees with the pitch.
- Display common clefs, keys, time signatures, notes, rests, augmentation dots, explicit beams, simple arcs and the first lyric line. Reflow by measure. Render nearby systems. The display is approximate. Grace notes, dynamics, complex tuplets, other verses, exact slur endpoints, repeat navigation, layout marks and tempo maps are outside this release. Use an expanded score for repeats.

## Audio

Use the Web Audio clock. Schedule 100 ms ahead at 25 ms intervals. On a tempo change, keep the current beat and adjust future attacks and releases. Keep tied pitches continuous. A piano sample decays naturally and can end before a long note at a slow tempo. Use the same piano for all parts. Apply equal channel gain in the full mix. Use zero background gain in solo and 0.22 in the lead mix. The selected part keeps unity gain. The master control applies to the mix. Pause shall stop scheduled playback and suspend an idle context after the release tail.

## Intonation

Use one singer, headphones and A4 at 440 Hz. Acquire the microphone at playback start when practice is enabled. Close input on pause, finish, input loss, page exit and when the practice tab becomes hidden. A late permission response must release its tracks if the request was cancelled.

Use a YIN difference function on recent mono audio. Average samples before downsampling. Use up to 64 ms of audio and a frequency range of 60–1200 Hz. Omit low energy or unclear frames. Skip the attack, require two readings and compare the median signed deviation for the note with ±40 cents, inclusive. Use the nearest written pitch in a chord. Preserve octave errors. Positive means high. Negative means low. Show the sign and color on the note. Treat silence as missing evidence.

The tolerance is a starting point for amateur singers. Vibrato, competing voices, loudspeakers, input latency and very short notes can affect the result. A synthetic signal verifies the processing path. It cannot measure usability for a live singer. Revisit the tolerance after a choir trial.
