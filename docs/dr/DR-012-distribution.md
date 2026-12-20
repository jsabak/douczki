# DR-012 · Build all distributions together

**Status** Accepted, 2026-12-20. Extends DR-004 and DR-011.

## Decision

Use one production site per release. Running several builds made it easy to omit the offline edition or mix files from different builds.

- `npm run build:site` produces the static site for development and tests. The main packaging entry points `npm run build` and `npm run package` also produce Douczki.zip, Douczki.html and Douczki-macOS.zip. The existing Mac command can still produce just the two offline files.
- `npm run desktop` adds Douczki.exe and Douczki-Windows-x64.zip to the three portable files. Keep the Windows toolchain on a Windows host. Reuse the same built site.
- `npm run release:portable` checks the application, packages the checked site and tests the actual offline page. Jenkins runs this command and archives the three named outputs. Keep arbitrary files, previous versions and private scores out of the archive selection.
- `npm run release` runs the portable release and then builds and checks the Windows edition on a Windows desktop. Both distribution paths use the existing PDF. Generate it separately when the user guide or application version changes.
- Write every output to release/<version>/ and refresh its conventional copy in release/. Do not publish, tag or increment the product version during packaging.

## Verification and cost

Check the web launcher entries, portable file copies, shared manuals, notices and offline page as part of the existing portable smoke test. Compare the Windows archive with the EXE and PDF before launching the smoke test. Reuse the browser selection from the web suite. Run the existing full suite once per release. This covers missing and inconsistent packages with a few local reads and one offline browser run. No extra service, schedule or remote workflow is required.
