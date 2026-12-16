# MadTransit
Minimalist interface for finding your Madison bus.

[madisonbus.org](https://madisonbus.org)

[![CI](https://github.com/gtracy/madbus/actions/workflows/ci.yml/badge.svg)](https://github.com/gtracy/madbus/actions/workflows/ci.yml)
[![CodeQL](https://github.com/gtracy/madbus/actions/workflows/github-code-scanning/codeql/badge.svg)](https://github.com/gtracy/madbus/actions/workflows/github-code-scanning/codeql)

## Developers

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.<br />
Open [http://localhost:3000](http://localhost:3000) to view it in the browser.

The page will reload if you make edits.<br />
You will also see any lint errors in the console.

### `npm run build`

Builds the app for production to the `build` folder.<br />
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.<br />
Your app is ready to be deployed!

## Deployment
For the live project, the build pipeline is baked into AWS Amplify but anything is possible.

### Environment Variables
Set the following environment variable in AWS Amplify (and in `.env.local` for local development):

- `REACT_APP_TRANSIT_API_KEY` — Madison Metro BusTime v3 API key.

### AWS Amplify Hosting Reverse-Proxy Rewrite Rule
Arrivals are fetched from Madison Metro's native BusTime v3 API via the same-origin path `/bustime/api/v3/getpredictions` (proxied locally by Vite's dev server in `vite.config.js`).

In **AWS Amplify Console → Hosting → Rewrites and redirects**, add the following `200 (Rewrite)` rules:

| Source address | Target address | Type |
| --- | --- | --- |
| `/bustime/<*>` | `https://metromap.cityofmadison.com/bustime/<*>` | `200 (Rewrite)` |
| `/stop/<*>` | `/stop-shell.html` | `200 (Rewrite)` |

> **Important:** If you add a catch-all SPA rewrite (such as `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>` → `/index.html`), these rules must appear above it; otherwise API and stop-page requests will be rewritten to `index.html`. The live app currently has no catch-all, so unknown paths return a real 404.

The `/stop/<*>` rule serves the prerendered stop-page shell (`build/stop-shell.html`; kept outside `/stop/` so the target never matches its own source pattern), which has a static `noindex` and no canonical tag. Without it, stop pages get the home page's canonical in their raw HTML, and Google reports them as "Alternate page with proper canonical tag". A client-side fallback in `index.html` partly covers for a missing rule, but the static shell is the reliable fix.

### URL convention
Prerendered pages are served from `build/<page>/index.html`, and Amplify 301-redirects `/map` → `/map/`. Canonical URLs, the sitemap, and internal links therefore all use the trailing-slash form (`/map/`, `/about/`). Keep them consistent: a canonical tag that points at a URL which redirects back to the page itself stops Google from indexing either version.

