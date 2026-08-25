# Agent Fleet Console — core_app_nextjs

Working implementation of the Agents Visibility Dashboard spec (`../ox_alpha_free_2.md` + `../technical_design_ox_alpha_free.md`), with the same dark UI as `../prototype_ox_alpha_free.html` — but backed by a **real server engine and SQLite persistence** with live SSE telemetry.

## Quick start

```bash
cd core_app_nextjs
npm install
npm run dev        # http://localhost:3102
```

That's it. The database (`data/fleet.db`) is created and seeded automatically on first request, and a server-side simulation engine starts producing live telemetry immediately (no API keys needed).

## What's inside

| Layer | Tech | Notes |
|---|---|---|
| UI | Next.js 14 App Router + React 18 (client component) | Ported prototype CSS — identical look |
| API | Next Route Handlers (REST + SSE) | 6 endpoints, see `summary.md` |
| Engine | In-process simulation runtime (`lib/engine.js`) | 1.5s ticks: token drift, tool errors, health EWMA, completions, queue promotion, copilot detectors |
| DB | SQLite via Node built-in `node:sqlite` | zero native deps; agents/events/audit tables |

## Docs

`features.md` · `technical_design.md` · `errors.md` · `todolist.md` · `testcases.md` · `instructions.md` · `summary.md`

## Status

v0.8.0 — see `../changelog.md`.
