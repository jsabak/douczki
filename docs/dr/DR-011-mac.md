# DR-011 · Offline Mac delivery

**Status** Accepted for 0.3.0. Extends DR-001 and DR-009.

## Decision

Ship a single HTML file and a ZIP with that file, both user guides and notices. Use the installed browser on Intel and Apple silicon. The file opens in a browser tab. It starts no local service. A native macOS bundle would add a separate host, platform signing and distribution work. A bundled browser would increase download and update costs.

Build from the production site. Inline its application module, CSS, fonts, icon, all nine piano samples and dependency notices. Keep the same XML parser, playback scheduler and pitch detector. A content security policy limits the script to the build hash and resource loading to embedded data. Keep personal scores outside the package. Read the file chosen by the singer only in the open tab.

Recommend current Chrome for rehearsal. Microphone capture from a local document depends on [browser permission and origin handling](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) and [macOS microphone settings](https://support.apple.com/pl-pl/guide/mac-help/mchla1b1e1fe/mac). Provide Polish recovery guidance for unsupported browser audio, unavailable capture and denied permission.

## Verification and cost

Run the release check on the page extracted from the ZIP into an empty directory with a space and a Polish character. Disable networking. Check the browser requests, policy violations, notation font, image, history, licenses, compressed score, all nine decoded samples and a repeat in practice mode with simulated input. This check covers packaging failures that the HTTP suite cannot detect. Keep the additional browser installation optional.

Windows WebKit can check the page, file input, layout and unsupported-audio message. It lacks Web Audio on the development host. Chrome on Windows exercises the full audio path with a synthetic device. Neither run verifies macOS device permission prompts or physical input. For acceptance on a Mac, open the extracted file offline in Chrome, allow microphone access, sing a sustained note with headphones and check that pausing releases capture.
