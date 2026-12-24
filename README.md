# Douczki

**[Otwórz Douczki w przeglądarce](https://douczki.pages.dev/)**

Douczki pomagają chórzystom ćwiczyć swoje partie z plików MuseScore. Aplikacja działa w przeglądarce po polsku, odtwarza głosy na pianinie i ocenia intonację na urządzeniu śpiewającej osoby.

**[Instrukcja dla chórzysty](INSTRUKCJA.md)** · **[Instrukcja PDF](output/pdf/INSTRUKCJA.pdf)** · **[Decyzje techniczne](docs/dr/DR-001-browser.md)** · **[Kontrola jakości](docs/dr/DR-003-quality.md)**

**[Paczki dla Windows i macOS](https://github.com/jsabak/douczki/releases)** · **[Jak przygotować wydanie](docs/RELEASES.md)**

## Open a score from a link

Choose **Otwórz z linku** and paste a direct HTTPS URL for a public MuseScore file. In the web edition, use **Kopiuj link do próby** to copy a link that opens the score on arrival. To generate the same link in another application, encode the complete file URL once.

```js
const app = new URL('https://douczki.pages.dev/');
app.searchParams.set('url', 'https://choir.example/score.mscz?part=1&rev=3');
console.log(app.href);
```

Replace the example address with a public file. A cross-origin file host must allow the browser to read the response. For public scores, send `Access-Control-Allow-Origin: *` on the file response and any redirects. Use a direct download instead of a preview or login page. Keep secrets out of links. The page URL can appear in history and server logs. To keep the address private, download the file and use **Otwórz utwór**. See [DR-015](docs/dr/DR-015-score-links.md).

## Build all distributions

On a Windows x64 desktop with the tools below, run `npm ci` once and **`npm run release`** for a checked release. The command builds the website once, verifies the web and offline editions, then builds and tests the Windows application. Use `npm run release:portable` on a Mac or Linux to build and check the first three files.

| File in `release/<version>/` | Use |
| --- | --- |
| Douczki.html | Open one offline file in a browser |
| Douczki-macOS.zip | Send the offline file with guides and notices |
| Douczki.zip | Run the Node.js launcher or extract the static site |
| Douczki.exe | Start the standalone Windows application |
| Douczki-Windows-x64.zip | Send the Windows application with guides and notices |

The build also refreshes the same names under `release/`. Use the versioned files if Windows reports a locked copy. Publishing remains a separate action. See [DR-012](docs/dr/DR-012-distribution.md).

## Mac offline edition

Extract `release/Douczki-macOS.zip` and open `Douczki.html` in current Google Chrome. The HTML file can also travel on its own. It uses the installed browser on Intel and Apple silicon. No local server, installer or Node.js runtime is needed by the singer. For microphone access, allow Chrome in [macOS privacy settings](https://support.apple.com/pl-pl/guide/mac-help/mchla1b1e1fe/mac) and in the browser.

Run `npm run mac` to build the file and ZIP from any supported build host. Run `npm run test:mac` with Chrome installed. Run `npx playwright install webkit` and `npm run test:mac -- --webkit` for the extra WebKit check. A Windows WebKit run checks layout and import but lacks Web Audio. See [DR-011](docs/dr/DR-011-mac.md) for the scope of each check.

## Windows desktop

Run `release/Douczki.exe` directly or extract `release/Douczki-Windows-x64.zip`. Only the EXE and the system WebView2 Runtime are needed to run it. Drag a MuseScore file onto the EXE to open it at startup. The EXE is unsigned. The desktop application opens no server port.

To build on Windows x64, install Node.js 24.2 or later, Windows PowerShell 5.1 and Visual Studio 2022 Build Tools with Desktop development with C++ and the Windows SDK. Run `npm ci`, then `npm run desktop`. The build verifies the pinned Microsoft WebView2 SDK package, links the static loader and embeds the web build. The first build needs NuGet access. The SDK cache is in `.local/native`.

Run `npm run test:desktop` on a Windows desktop after building the EXE. It copies only the EXE to an empty folder, uses an isolated WebView2 profile, a temporary local automation port and synthetic microphone input. Set PSALM_145 to exercise startup file handling. The normal EXE uses no automation switches. See [DR-006](docs/dr/DR-006-windows.md).

The desktop build also creates the three portable files. Run `npm run desktop` for packaging alone or `npm run release` to include verification.

## Run the web version from source

Use Node.js 24.2 or later and npm. Run these commands in the repository root.

```sh
npm ci
npm run build:site
npm start
```

Open [the local server](http://127.0.0.1:4173/). To start with a local file, use `npm start -- "path/to/score.mscz"`. The optional file is readable at `/local.mscz` by clients of this loopback server until the server stops. Omit the argument to use the original exercise. Use the file picker for a private tab-only import. Set the PORT environment variable to change the port. Stop with Ctrl+C. Restart after a production build.

Use `npm run dev` for local development. The development server is separate from the local launcher. Keep personal files outside the project. Do not copy scores into public.

## Verify

Run `npm run check`. It checks formatting, runs Node tests, checks TypeScript, builds the site, generates notices and runs Playwright. The tests use port 4186. The configuration selects a standard Windows installation of Chrome if present. Otherwise install Chromium with `npx playwright install chromium` or set CHROME_CHANNEL to an installed channel such as msedge. Only the optional personal score test needs PSALM_145 to point to the original file. The default tests need no personal files, physical microphone, external model or account.

Use `npm run build` or `npm run package` for the static site and all three portable files. The launcher inside `Douczki.zip` needs Node.js. The standalone HTML inside `Douczki-macOS.zip` needs only a browser.

## License

The [MIT license](LICENSE) covers the project code, documentation and original materials including the built-in exercise. Keep the copyright and permission notice with copies or substantial portions. Third-party components retain their own terms. See the [piano credits](public/piano/SOURCES.md) and `dist/THIRD-PARTY-NOTICES.txt`. The Windows build adds WebView2 notices. Users retain responsibility for the scores they open.

## Deploy to Cloudflare Pages

In [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages), choose **Create application**, continue to **Pages** and [import an existing Git repository](https://developers.cloudflare.com/pages/get-started/git-integration/). Grant the Cloudflare GitHub app access to `jsabak/douczki` only. Choose the following settings and save the deployment.

| Setting | Value |
| --- | --- |
| Project name | `douczki` if available |
| Production branch | `main` |
| Framework preset | None |
| Root directory | Leave blank (repository root) |
| Build command | `npm run build:cloudflare` |
| Build output directory | `site` |

Use the default dependency installation and the Node.js version in `.node-version`. Keep automatic production deployments enabled. Each push to `main` runs the Node tests and builds one self-contained `site/index.html`. Share the production URL shown by Pages after a successful deployment. Preview URLs for other branches are public by default. Disable previews in branch settings if unnecessary.

To reproduce locally, run `npm ci` and `npm run build:cloudflare`. The output uses the same HTML generator as `Douczki.html`. The build refuses extra files in `site/` and files over the Pages size limit. Never select `release/` or the repository root as the output directory. See [DR-013](docs/dr/DR-013-cloudflare-pages.md).

## Serve on a VM

Copy the **contents of dist** to the root of a static HTTPS site. No Node process or database is required on that VM. For example, a Caddy site can serve a directory with this configuration after DNS and certificate access are ready.

```caddyfile
choir.example.org {
    root * /srv/douczki
    encode zstd gzip
    file_server
    header Permissions-Policy "microphone=(self)"
}
```

Replace the example host and directory. Serve MP3, WOFF2, CSS and JavaScript with their usual MIME types. Do not publish the repository, development server or local launcher. Each tab loads the built-in exercise and can open a different local score. The application has no shared library or live conductor. Public visitors can access all static files.

For a deployment check, open two independent tabs. Change the part and tempo in one tab. Verify that the second tab keeps its own settings. Test the microphone on the HTTPS origin with headphones. Verify that pause releases capture. See [the rehearsal decisions](docs/dr/DR-002-rehearsal.md) for limits.

## Maintenance

| Source | Responsibility |
| --- | --- |
| src/score.ts | Validate and unpack a score, normalize staves and derive beat intervals |
| src/navigation.ts | Read signs and plan [repeats, endings and jumps](docs/dr/DR-007-navigation.md) within the selected bars |
| src/layout.ts | [Balance written measures across systems](docs/dr/DR-008-layout.md) and apply author breaks |
| src/notation.ts | Lay out bars, draw nearby SVG systems and place the cursor and verdicts |
| src/player.ts | Schedule samples, mix parts and plan [loops and count-ins](docs/dr/DR-005-loop-and-count-in.md) |
| src/pitch.ts | Manage audio input and estimate one fundamental frequency |
| src/main.ts | Connect controls, import, feedback and session state |
| src/example.ts | Define the original four-part warm-up |
| src/releases.json | Supply Polish release notes for the offline history dialog |
| scripts/ | Serve a local build, check notices and package the release |

Record changes to playback semantics, input assumptions, privacy or quality gates in a new decision report. Keep tests independent of personal scores. Read [DR-004](docs/dr/DR-004-automation.md) before configuring Jenkins or GitHub Actions.

## Release a version

Follow the [GitHub release procedure](docs/RELEASES.md) for pull requests, release rehearsals and publication. Apply [DR-009](docs/dr/DR-009-releases.md). Run `npm version minor --no-git-tag-version` for compatible features. Use `patch` for a fix or `major` for a breaking release. Add the new version, release date and Polish notes at the top of `src/releases.json`. Refresh the PDF and run `npm run release` on Windows. The app and EXE use the version in `package.json`.

### Refresh the PDF

Run `python scripts/manual.py` from the project root after changing the version or the Polish manual. Use ReportLab 4.4.10. The script reads NotoSans-Regular.ttf, NotoSans-Bold.ttf, NotoSerif-Bold.ttf and DejaVuSans.ttf from `C:/Windows/Fonts` or the directory in MANUAL_FONTS. It formats the specific sections and table in INSTRUKCJA.md. Update the layout if their structure changes. Review all six pages and the links. Commit the PDF with the source. ZIP builds use the stored PDF and need no Python installation.
