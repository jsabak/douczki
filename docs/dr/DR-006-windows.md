# DR-006 · Portable Windows application

**Status** Accepted for Windows x64. Adds a desktop delivery option to DR-001.

## Context

A singer should be able to open the application without a local server. The web version must remain deployable on a VM. Maintain a single implementation of rehearsal, grading and score import.

## Decision

- Use a small native Windows host with the Microsoft Edge WebView2 Runtime. Use the x64 static WebView2 loader and static C++ runtime. A system WebView2 installation keeps the download small. Bundling Chromium through Electron would add a separate browser runtime to distribute and update.
- Embed the production HTML, JavaScript, CSS, fonts, logo, nine piano samples and notices as read-only resources. Allow only specific file patterns at build time. Do not embed user scores.
- Handle WebResourceRequested for a synthetic HTTPS origin. Resolve virtual paths from the compiled resource list. Return a local error for unknown paths. Use no loopback listener or directory mapping. A secure origin enables the browser microphone API. See [Microsoft local content guidance](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/working-with-local-content).
- Keep WebView2 consent for microphone capture. Deny other permission requests. Block new windows and navigation away from the app. Keep the WebView2 profile under LocalAppData/Douczki/WebView2. The runtime can persist browser settings and permission choices. The app does not save score contents, singing or results there.
- Accept one optional MSCX or MSCZ startup argument up to 16 MiB. Keep its bytes in process memory until exit. A reload restores the initial file. A file selected inside the app replaces the current rehearsal in memory.

## Verification and release

Run the shared web checks for rehearsal changes. Run the separate Windows smoke test after host, packaging or runtime changes. It exercises the real EXE in a directory with no supporting files. Only the test process requests a temporary automation port, fake devices and an isolated profile. No permanent schedule is required. Check a normal launch separately for open ports and microphone consent before public release.

Distribute the single executable or the ZIP with instructions and license texts. A missing WebView2 runtime needs a separate installation. The EXE is unsigned. Plan code signing before a broad public rollout. [DR-009](DR-009-releases.md) records the subsequent application license decision.
