# AGENTS.md — madbus

Guidelines for coding agents working in `gtracy/madbus`.

## Stack & Runtime
- **Runtime:** Node.js **24**
- **Frontend:** React + Vite + MUI + React Router + Google Maps (`@vis.gl/react-google-maps`)
- **Tests:** Vitest + React Testing Library + jsdom

## Setup & Verification Commands
```bash
npm ci          # Install dependencies
npm test        # Run Vitest unit tests
npm run build   # Build production bundle
```

## Deploy & Branch Rules
- **Deploys:** AWS Amplify (automated builds matching Node 24 CI) and `release.yml`.
- **Branch discipline:** Always work on a feature branch and open a PR against `main`.

## Security & Code Conventions
- Never commit API keys (e.g., Google Maps keys) or `.env` files.
- Keep `npm test` and `npm run build` green before opening a PR.
- Always link PRs to the corresponding GitHub issue (`Closes #<n>`).
