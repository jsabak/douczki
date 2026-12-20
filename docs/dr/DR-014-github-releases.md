# DR-014 · Desktop releases from reviewed main commits

**Status** Accepted, 2026-12-20. Replaces the Actions proposal in DR-004 and extends DR-012 and DR-013.

## Decision

Use the same two read-only jobs for pull requests, pushes to main and release builds. Test the packaged EXE and WebView2 on Windows x64. Run formatting, unit tests, browser tests and the extracted offline HTML on macOS with Chrome. Each platform builds from the same commit using the locked dependencies. Keep Jenkins available for separate local checks. Leave Pages connected to main.

Require a pull request, resolved conversations and both up-to-date GitHub Actions checks. A solo maintainer can merge without a second account. A Pages preview may be unavailable on forks. Protect version tags against updates and deletion.

The [release procedure](../RELEASES.md) requires a manual dispatch from main with an exact reviewed SHA and tag. Rehearsals can use the current version. Publication requires a newer version than historical local releases, remote tags and existing releases. Serialize dispatches. Use artifacts from the same attempt, validate the manuals and record SHA-256 checksums plus the CI and release run IDs. Only the explicit publish job gets contents write access. It runs without a checkout, rechecks main and tag availability and compares downloaded files before and after publishing.

## Windows runner

Use Windows Server 2022 with Visual Studio 2022. On the [Server 2025 run](https://github.com/jsabak/douczki/actions/runs/50663637131), the runtime was installed but the isolated WebView2 profile never yielded a debugging port. [Runner image issue 14738](https://github.com/actions/runner-images/issues/14738) reports a similar symptom with WebDriver. Recheck the real EXE before changing the runner image.

## Limits

The ZIP checks and synthetic inputs cover packaging and playback. The Windows application is unsigned. The Mac edition is an offline HTML page. Device permissions and actual singing still require a human check. The checksum file detects transfer errors. It does not authenticate the publisher independently of GitHub.
