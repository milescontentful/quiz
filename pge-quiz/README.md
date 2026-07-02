# PGE Quiz — Runtime Player

The player that end users actually take. A Vite + React 19 (TypeScript) app, iframed
into the **rbe.com** Next.js front end. It fetches the `quiz` entry's `flow` graph from
Contentful (CDA), walks the node graph, renders questions/results with a cinematic,
animated UI, and streams zero-party signals to the parent site via `postMessage`.

## Run locally

```bash
cp .env.example .env      # fill in VITE_CTF_CDA_TOKEN
npm install
npm run dev -- --port 5174
```

Then run the front end (separate `rbe.com/colorful-preview` repo) and open
**http://localhost:3000/en-US/home**. Click "Find My Energy Profile" to open the quiz.

If Vite serves on a different port, update `NEXT_PUBLIC_QUIZ_URL` in
`colorful-preview/.env` and restart Next.js.

## Contentful

- Space `phci7gs546o3`, environment `pge` (canonical). See `.env.example`.
- Quiz entry: `2U1tL5onBIQkoj5xJ1S9jH` (content type `quiz`).
- A `result` node's `label` must match a key in `PERSONA_COPY` in `src/QuizPlayer.tsx`,
  or the result renders blank — add the key when you add a result.

## postMessage events (to parent site)

- `quiz-progress` — emitted as answers are chosen (drives the Zero-Party Data HUD)
- `quiz-complete` — final persona/traits (activates Ninetailed audiences + `identify`)
- `quiz-reset` / `quiz-close`

## Stack

React 19, Vite, `framer-motion`, `canvas-confetti`, `html-to-image`. Lint: `oxlint`
(`npm run lint`). Inline styles + `App.css` / `index.css`; PGE accent teal `#006D75`.
