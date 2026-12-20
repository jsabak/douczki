# DR-013 · Publish the standalone page from GitHub

**Status** Accepted, 2026-12-20. Extends DR-004 and DR-012.

## Decision

Use Cloudflare Pages Git integration for the public site. The production branch is `main` in the public GitHub repository. Configure the project using the [deployment settings](../../README.md#deploy-to-cloudflare-pages). No GitHub Actions workflow, API token or Jenkins deployment credential is needed.

Run Node tests, version checks, TypeScript, Vite and notices before generating the self-contained page. Publish only `site/index.html`. Keep the existing desktop and ZIP release checks separate. Site updates do not tag a release or change the version. Keep scores, local configuration and recordings out of Git and deployment artifacts.

## Verification

Compare `site/index.html` with `release/Douczki.html` from the same build. Check the production deployment commit against GitHub and open the production HTTPS address. Confirm that Poranek loads, playback starts and local score import works. Test microphone permission on the production origin separately. If a deployment regresses, restore the previous successful production deployment in Pages and correct the source on GitHub before the next push.
