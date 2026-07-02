# PGE Quiz Demo

A zero-party-data personalization demo: an AI-authored, Contentful-backed quiz that
profiles a visitor into an "energy personality," streams that profile to the parent
site, and personalizes the hero via Ninetailed. Built to show why Contentful + p13n
beats a locked-in tool like Ceros.

This monorepo packages the two things you build/run locally. The customer-facing
Next.js site (`colorful-preview`) lives in the separate `rbe.com` repo — see
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## What's here

| Folder | What it is |
|---|---|
| [`quiz-app/`](quiz-app/) | The **Contentful App** (App Framework). Renders the flow-graph **canvas** as the `quiz` entry editor + the `flow` field widget, and generates quizzes with Anthropic. Deployed as a hosted bundle under one org-level app definition. |
| [`pge-quiz/`](pge-quiz/) | The **runtime player** (Vite + React). Iframed into the site; reads the published `quiz` entry over the CDA and plays the flow. |
| [`backup/`](backup/) | Read-only JSON snapshot of the live `pge` quiz content model + entry (restore point). |
| [`docs/`](docs/) | Architecture + how the pieces + Contentful spaces fit together. |

## Source of truth

- Contentful space **`phci7gs546o3`**, environment **`pge`** ("001 - Demo 2.0") is canonical.
- The app + content model already match here; `pge`'s `quiz` and `quizResult` content
  types are exactly what the app expects.
- The older space **`qytp95jwpg2e`** ("quiz-app", master) was the app's dev space and is
  **retired / dev-only** — do not point the demo at it.

## Quick start

```bash
# 1) Runtime player
cd pge-quiz
cp .env.example .env      # fill in VITE_CTF_CDA_TOKEN
npm install
npm run dev -- --port 5174

# 2) Site (separate rbe.com repo) — see docs/ARCHITECTURE.md
#    then open http://localhost:3000/en-US/home
```

The Contentful App (`quiz-app/`) only needs to be built/uploaded when you change it —
see [`quiz-app/README.md`](quiz-app/README.md).

## Key IDs

- Org: `0EJtkVUGWJCta9Kk8Q3ZCB`
- App definition: `3tuGgZ2TBq1dm2DYSL0xrw`
- Live space / env: `phci7gs546o3` / `pge`
- Live quiz entry: `2U1tL5onBIQkoj5xJ1S9jH`

## Secrets

No credentials are committed. Copy each `.env.example` to `.env` and fill in tokens
locally. Runtime AI/CMA secrets are stored as **app installation parameters** in
Contentful (see `quiz-app/README.md`), not in code.
