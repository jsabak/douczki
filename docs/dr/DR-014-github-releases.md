# DR-014 · Desktop releases from reviewed main commits

**Status** Accepted, 2026-12-20. Replaces the Actions proposal in DR-004 and extends DR-012 and DR-013.

## Decision

Use the same two read-only jobs for pull requests, pushes to main and release builds. Test the packaged EXE and WebView2 on Windows x64. Run formatting, unit tests, browser tests and the extracted offline HTML on macOS with Chrome. Each platform builds from the same commit using the locked dependencies. Keep Jenkins available for separate local checks. Leave Pages connected to main.

Require a pull request, resolved conversations and both up-to-date GitHub Actions checks. A solo maintainer can merge without a second account. A Pages preview may be unavailable on forks. Protect version tags against updates and deletion.

The [release procedure](../RELEASES.md) requires a manual dispatch from main with an exact reviewed SHA and tag. Rehearsals can use the current version. Publication requires a newer version than historical local releases, remote tags and existing releases. Serialize dispatches. Use artifacts from the same attempt, validate the manuals and record SHA-256 checksums plus the CI and release run IDs. Only the explicit publish job gets contents write access. It runs without a checkout, rechecks main and tag availability and compares downloaded files before and after publishing.

## Windows runner

Test on Windows Server 2025. The initial [Server 2025 run](https://github.com/jsabak/douczki/actions/runs/50663637131) and [Server 2022 run](https://github.com/jsabak/douczki/actions/runs/50663878097) timed out waiting for the debugging port. Use a fresh profile in the current user's local temporary folder on each run. Restrict additional WebView2 logging to CI. Do not change the distributed host's browser options.

## Limits

The ZIP checks and synthetic inputs cover packaging and playback. The Windows application is unsigned. The Mac edition is an offline HTML page. Device permissions and actual singing still require a human check. The checksum file detects transfer errors. It does not authenticate the publisher independently of GitHub.
