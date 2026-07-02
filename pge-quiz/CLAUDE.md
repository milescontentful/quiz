# PGE Quiz

Vite + React 19 quiz app (TypeScript). Runs iframed inside the **rbe.com** Next.js front end. Contentful-backed.

## Stack
- React 19 + Vite 8, TypeScript
- Lint: `oxlint` (`npm run lint`)
- No CSS framework — inline styles + `App.css`/`index.css`. PGE accent teal is `#006D75`.

## Layout
- `src/QuizPlayer.tsx` — everything: fetches the quiz flow from Contentful CDA, walks the node graph, renders questions/results. Persona result copy is the hardcoded `PERSONA_COPY` map keyed by result-node `label`.
- `src/App.tsx` / `src/main.tsx` — thin shell around `QuizPlayer`.

## Data model
Quiz entry's `flow` field is a graph: `{ version, startNodeId, nodes[] }`. Nodes are `start | question | result`. Questions have `answers[]`, each with a `nextNodeId`. A `result` node's `label` must match a key in `PERSONA_COPY` or it renders blank — add the key when adding a result.

## Contentful
- Space `phci7gs546o3`, env `pge` (NOT the default demo space `4v601zggympe`).
- Quiz entry: `2U1tL5onBIQkoj5xJ1S9jH`.
- Config comes from `.env` (`VITE_CTF_*`, `VITE_QUIZ_ENTRY_ID`). Read-only CDA token.

## Running
See README. Quiz on **5174** (`npm run dev -- --port 5174`), front end on 3000. If the port changes, update `NEXT_PUBLIC_QUIZ_URL` in `colorful-preview/.env` and restart Next.
