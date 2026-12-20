# DR-009 · Version, history and license

**Status** Accepted, 2026-12-20. Resolves the license decision in DR-006.

## Decision

Use [Semantic Versioning](https://semver.org/) for the public contract. This contract covers score import, launcher arguments and documented rehearsal behaviour. Keep the existing 0.1.0 as the initial baseline. Release the layout and help features as 0.2.0. Use a patch for compatible fixes and a minor version for compatible features. Document breaking changes explicitly. Reserve 1.0.0 for the first stable contract. After that, increment the major version for incompatible changes.

Use plain MAJOR.MINOR.PATCH for distributed builds. Read the current version from package.json. Share the value between the web UI and Windows resources. Windows numeric fields use a zero fourth component. Keep Polish release notes in src/releases.json. Show the newest entry first in a separate dialog. Use the same offline bundle in both applications.

Keep a versioned Windows executable and archive. Refresh the conventional release paths when Windows permits replacement. A running rehearsal may lock the previous build. Keep the working session open and report any stale copy.

Use the Markdown manual as the source for a six-page A4 guide. Generate the PDF with ReportLab when the version or manual changes. Include it in both archives. Keep the generated PDF under version control so a normal build needs no Python or system fonts. Review the rendered pages at release time. Keep layout checks outside the browser test suite.

Use the [MIT license](https://opensource.org/license/mit) for project code, documentation and original materials. It permits reuse, changes and commercial distribution with the required notices. Use the project owner's name in the notice. Keep the third-party terms and credits separate. The license grants no rights to imported scores. Include the terms in the offline UI and both packages.

## Verification and cost

Reject inconsistent manifest, lock and history versions before building. Check release order, dates and notes. Verify Windows version fields after linking. Exercise both help controls in the existing browser and desktop suites. These checks cover version drift and packaging regressions without an external release service or automatic publishing.
