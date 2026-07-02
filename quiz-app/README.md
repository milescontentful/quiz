# Quiz App (Contentful App Framework)

A Contentful App that turns a `quiz` entry into a visual, node-graph **flow canvas** and
can **generate quizzes with AI**. Built with [Create Contentful App](https://github.com/contentful/create-contentful-app)
(React 18 + TypeScript + Vite + Forma 36 + `@xyflow/react`).

## App locations

| Location | File | What it does |
|---|---|---|
| Entry editor | `src/locations/EntryEditor.tsx` | Full-screen flow canvas for a `quiz` entry |
| Entry field | `src/locations/Field.tsx` | Canvas widget bound to the `flow` (Object) field |
| Config screen | `src/locations/ConfigScreen.tsx` | Install params + one-click content-type setup |
| Page / Home / Sidebar / Dialog | `src/locations/*.tsx` | Supporting surfaces |

> If the canvas doesn't render on the `flow` field, confirm the **Entry field** location
> is enabled on the app definition (Contentful > Apps > your app > Locations), then rebuild
> and re-upload the bundle. This bundle is shared across every space in the org.

## Required content model

The Config screen (`REQUIRED_CTS` in `src/locations/ConfigScreen.tsx`) can create these
automatically, and the live `pge` space already matches them:

- **`quiz`** — `name`, `slug`, `quizType`, `status`, `flow` (Object), `quizOutline` (Text),
  `generationPrompt`, `audience`, `tone`, `goal`, `industry`, `quizLength`,
  `resultPages` (Array of Entry links)
- **`quizResult`** — `title`, `description`, `ctaLabel`, `ctaUrl`, `badge`, `icon`

## Secrets / installation parameters

Runtime secrets are **not** in code or `.env`. They are stored as app installation
parameters, entered on the Config screen when the app is installed in a space:

- `anthropicApiKey` — enables AI quiz generation (`src/lib/generateQuiz.ts`)
- `cmaToken` — used for one-click content-type scaffolding + programmatic entry creation

The only value in `.env` is `CONTENTFUL_ACCESS_TOKEN`, used solely to upload the bundle.

## Develop, build, deploy

```bash
npm install
npm start                 # local dev against your app definition
npm run build             # production bundle -> ./build
npm run upload            # interactive: upload + activate the bundle
npm run upload-ci         # non-interactive (reads .env: ORG_ID, APP_DEF_ID, ACCESS_TOKEN)
```

Copy `.env.example` to `.env` and fill in `CONTENTFUL_ACCESS_TOKEN` first.

### Handing off to a different Contentful org

The app definition (`3tuGgZ2TBq1dm2DYSL0xrw`) is org-scoped. In another org you must:

1. `npm run create-app-definition` (creates a new definition in your org)
2. `npm run add-locations` and enable Entry editor + Entry field
3. `npm run build && npm run upload`
4. Update `CONTENTFUL_ORG_ID` / `CONTENTFUL_APP_DEF_ID` in `.env`
5. Install the app in the target space and set install params on the Config screen

## `quiz-renderer/`

A tiny standalone Vite preview app used during development to render a flow outside
Contentful. Not required to run the demo — the production player is `pge-quiz/`.

## `test/seed-*.mjs`

Optional seed scripts that create demo quizzes / result entries via the CMA. They read
`CMA_TOKEN` and `ANTHROPIC_KEY` from the environment and are currently hardcoded to
`SPACE_ID='qytp95jwpg2e'` / `ENV_ID='master'` — change those to target another space.
