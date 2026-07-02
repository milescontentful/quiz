# Architecture & How It Fits Together

## The three moving parts

```mermaid
graph TD
  subgraph org["Contentful org 0EJtkVUGWJCta9Kk8Q3ZCB"]
    appDef["App Definition 3tuGgZ2TBq1dm2DYSL0xrw (hosted bundle)"]
    live["phci7gs546o3 / pge  — SOURCE OF TRUTH"]
    dev["qytp95jwpg2e / master — retired dev-only"]
    appDef -->|installed: entry editor + flow field| live
    appDef -.->|legacy install| dev
  end
  quizapp["quiz-app/ (this repo)"] -->|build + upload| appDef
  authoring["Author edits quiz on the canvas"] --> live
  pgequiz["pge-quiz/ (this repo) — runtime player"] -->|CDA: entry 2U1tL5onBIQkoj5xJ1S9jH| live
  preview["colorful-preview (rbe.com repo) — Next.js site"] -->|CDA/CPA + Ninetailed| live
  preview -->|iframes| pgequiz
  pgequiz -->|postMessage: progress/complete| preview
  preview -->|Ninetailed identify + audience| hero["Personalized hero banner"]
```

## End-to-end flow

1. An author opens a `quiz` entry in `pge`. The **quiz-app** canvas renders the flow
   graph (entry editor) and the `flow` field widget; AI generation is available via the
   app's Anthropic install param.
2. The **pge-quiz** player is iframed into the site, fetches the published `flow`, and
   plays it.
3. As the user answers, the player `postMessage`s `quiz-progress` (and finally
   `quiz-complete`) to the parent site.
4. **colorful-preview** listens, calls Ninetailed `identify()` + activates the matching
   audience, and the hero banner personalizes. The Zero-Party Data HUD visualizes the
   captured signals and lets you highlight the change.

## colorful-preview (lives in the `rbe.com` repo)

Not vendored here to avoid duplicating a large monorepo. Relevant pieces:

- Branch: `pge-zero-party-demo`
- `src/cms-components/banner/banner.tsx` — listens for `quiz-complete`, activates
  Ninetailed audiences (`TRAIT_TO_AUDIENCE_ID`), calls `identify()`.
- `src/personalization/zero-party-data-hud.tsx` — the HUD widget.
- `src/app/[locale]/(p13n-routes)/layout.tsx` — mounts the HUD.
- Env (`.env`, not committed):
  - `NEXT_PUBLIC_CTF_SPACE_ID=phci7gs546o3`
  - `NEXT_PUBLIC_CTF_ENVIRONMENT=pge`
  - `NEXT_PUBLIC_CTF_CDA_TOKEN` / `NEXT_PUBLIC_CTF_CPA_TOKEN`
  - `NEXT_PUBLIC_NINETAILED_API_KEY` + `NEXT_PUBLIC_NINETAILED_ENVIRONMENT=space-phci7gs546o3`
  - `NEXT_PUBLIC_QUIZ_URL=http://localhost:5174`

## Content model (already correct in `pge`)

- `quiz`: name, slug, quizType, status, `flow` (Object), quizOutline, generationPrompt,
  audience, tone, goal, industry, quizLength, resultPages (Array of Entry links)
- `quizResult`: title, description, ctaLabel, ctaUrl, badge, icon

The `flow` object is a graph: `{ version, startNodeId, nodes[] }` with node types
`start | question | result`. See `backup/pge_entry_quiz_2U1tL5onBIQkoj5xJ1S9jH.json`.

## The two spaces (why the cleanup)

| | `phci7gs546o3` / `pge` | `qytp95jwpg2e` / `master` |
|---|---|---|
| Name | 001 - Demo 2.0 | quiz-app |
| Role | **Canonical** — the demo runs here | **Retired** dev space |
| Content model | Matches the app exactly | Older/diverged (`questions`, `quizQuestion`, result type `6q7KPAIsAj05pfopPEs8JK`) |
| Site model | Full rbe.com model + Ninetailed | Quiz-only |

Both had the app installed (same org bundle). We standardized on `pge`. `qytp95jwpg2e`
is left in place as history but should not be pointed at by the demo.

## Deferred / future work

- **Field-location verify (Phase 3):** if the `flow` canvas ever renders as a plain
  object editor in `pge`, enable the Entry-field location on the app definition and
  re-upload the bundle (affects both spaces — keep the current bundle for rollback).
- **AI Action:** quiz generation currently uses the app's own Anthropic call. A dedicated
  Contentful "Generate Quiz" AI Action is possible future work.
