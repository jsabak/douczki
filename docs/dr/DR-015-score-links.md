# DR-015 · Open public scores from HTTPS links

**Status** Accepted, 2026-12-24. Extends DR-001, DR-006 and DR-011.

## Decision

Use the browser to fetch a score when the singer submits the link dialog or opens a page with a `url` query parameter. Give an explicit local launcher file priority. Never start playback or microphone capture on arrival. Keep the existing score until import succeeds.

Accept an absolute HTTPS URL without embedded credentials. Omit cookies and the referrer. Allow HTTPS connections in the three content security policies. Restrict WebView2 resource interception to the virtual application host. Keep navigation restrictions. Use the same score parser and limits for local and remote inputs. Count decoded bytes while streaming, reject more than 16 MiB and abort after 30 seconds. Cancel a pending download when the dialog closes or a local file replaces it.

Only the web edition offers a share link. Build it from the current origin and path. Encode the file address with URLSearchParams. Discard unrelated page parameters. An existing query on the score URL must survive the round trip.

## Consequences

The score host receives a request from each singer. A copied link exposes the score URL to readers, browser history and the web host. Use public scores. File hosts must allow cross-origin reads. Keep local import available for private files and hosts that block downloads. A proxy would add bandwidth, maintenance and server-side request risks. Keep the application static.

## Verification cost

Use deterministic response fixtures. Check size limits and URL handling in Node. Check startup, copying, errors and cancellation in the existing browser suite. Exercise one intercepted HTTPS response after the offline checks in each package. This covers policy drift at low cost and avoids dependence on a third-party score host. No new CI job is required.
