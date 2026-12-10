# spillit-dashboard

Internal admin panel for **Spillit** (users, groups, packs & questions, purchases, support inbox, moderation, config).
Spec: `../PLAN.md` §10.

## Stack

Next.js (App Router, Cache Components) · TypeScript strict · Tailwind CSS v4 · shadcn/ui (Base UI) · TanStack Query & Table · Recharts · zod · orval

## Getting started

```bash
cp .env.example .env.local
pnpm install
pnpm dev            # http://localhost:3001
```

The backend (`../spillit-backend`) runs on `http://localhost:4000`.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Dev server on port 3001 |
| `pnpm build` / `pnpm start` | Production build / server (port 3001) |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `next typegen` + `tsc --noEmit` |
| `pnpm api:generate` | Generate the API client from the backend OpenAPI contract into `src/api/generated/` and copy `socket-events.ts` |

## API client

`pnpm api:generate` reads `API_SPEC_URL` or `../spillit-backend/contracts/openapi.json` and writes React Query hooks to
`src/api/generated/` (committed, never edited by hand). Requests go through `src/api/client.ts` → same-origin proxy `/api/backend/*` (server env `API_URL`, token from the httpOnly session cookie).
