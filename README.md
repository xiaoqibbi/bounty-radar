# 🎯 BountyRadar

**Burn The Chat (OpenUI Buildathon) — Application track + Best Use of Monid**

Type a bounty signal ("AI video contest bounty"). BountyRadar uses
[Monid](https://monid.ai) to discover live data tools, inspect their
schemas and run them, then the model answers with a **generated interface**
— KPI cards, a bounty table and a chart — instead of a wall of chat text.
The interface is written by the model in
[OpenUI Lang](https://openui.com) and rendered by
`@openuidev/react-lang` against a small, typed component library
(`Stack`, `Header`, `MetricRow`, `BountyTable`, `SignalChart`, `Note`).

## Why

Hunting bounties means reading the same wall of text every day: prize,
deadline, source, fit. BountyRadar turns that scan into an interface you
can read in five seconds — and because the UI is generated per scan, the
layout adapts to what was actually found.

## How it works

1. **Monid discover** — find data endpoints for the signal (free).
2. **Monid inspect** — read each endpoint's input schema and price (free).
3. **Monid run** — execute the best endpoints for live results
   (billed per call; only when `MONID_ALLOW_RUN=1`).
4. **OpenUI Lang** — tool data + a system prompt generated from the
   component library (`library.prompt()`) go to the Thesys Gateway;
   the streamed OpenUI Lang is rendered progressively by `<Renderer>`.

The model may only render rows that exist in the tool data — the prompt
forbids inventing bounties, prizes, deadlines or URLs. Before keys are
configured, the app shows a clearly labelled sample render (not live data).

## Run it

```bash
npm install
cp .env.example .env   # fill in your keys, never commit .env
npm run server         # API server on :8787 (reads keys from env)
npm run dev            # Vite app, proxies /api to :8787
```

Keys:

- `MONID_API_KEY` — create at https://app.monid.ai/access/api-keys
- `THESYS_API_KEY` — OpenUI Gateway key
  (`npx @openuidev/cli@latest generate-api-key`), free tier available
- `MONID_ALLOW_RUN=1` — opt in to billed Monid runs (discover/inspect are free)

## Stack

React 19 + Vite + TypeScript, `@openuidev/react-lang`, Zod 4 schemas,
a dependency-free Node server for Monid + Gateway calls. Keys stay
server-side; the browser only receives streamed OpenUI Lang.

## Status

Built for the Burn The Chat buildathon (deadline 2026-12-21).
Demo video and live scan recording to be added once keys are configured.
