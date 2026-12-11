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

In **AWS Amplify Console → Hosting → Rewrites and redirects**, add the following `200 (Rewrite)` rule **above** the SPA `/index.html` fallback rule:

| Source address | Target address | Type |
| --- | --- | --- |
| `/bustime/<*>` | `https://metromap.cityofmadison.com/bustime/<*>` | `200 (Rewrite)` |

> **Important:** The `/bustime/<*>` rewrite rule must appear above any catch-all SPA rewrite (such as `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>` → `/index.html`), otherwise API requests will be rewritten to `index.html`.

