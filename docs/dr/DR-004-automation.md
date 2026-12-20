# DR-004 · Build automation

**Status** Jenkins definition prepared locally. The GitHub Actions proposal was superseded by [DR-014](DR-014-github-releases.md). 2026-12-19.

## Jenkins

Use the repository Jenkinsfile for a manual build or a trusted branch update. Select a dedicated workspace with Node.js 24.2 or later, npm and an installed browser for the agent account. On Windows the default configuration detects Chrome in Program Files. On other agents provision Playwright Chromium for the locked version, including operating system libraries, or set CHROME_CHANNEL. Reserve loopback port 4186 for the suite.

The pipeline installs locked dependencies and runs `npm run release:portable`. It archives only Douczki.zip, Douczki.html and Douczki-macOS.zip after verification. See [DR-012](DR-012-distribution.md). It limits one job to one concurrent build and retains ten builds. Do not give the build deployment credentials. The pipeline has no schedule and no deployment step. Do not set PSALM_145 on a shared agent. A separate local job may supply the path when the owner wants the private check.

## Original GitHub Actions proposal (superseded)

If the repository moves to GitHub, use a single Linux job for pull requests and pushes to the default branch. Grant read access to repository contents. Use Node.js 24 LTS, npm cache keyed by the lock file and a short timeout. Cancel obsolete builds for the same branch. Run formatting, Node tests and the production build. Use pinned action revisions. Do not include private scores, secrets or deployment.

Keep browser audio tests on Jenkins while that job is available. If Jenkins is unavailable, add one Chromium run on GitHub for changes to source, dependencies, tests or build scripts. Compare actual queue time and included minutes before adding other browsers. Do not duplicate the same full suite on both systems by default.

No periodic job is justified yet. Revisit this decision if dependency updates or browser changes cause failures between releases. No GitHub workflow, remote repository or Jenkins job is created by this decision.
