# Dashboard pages — shared rules (Faza 4)

Read first: `spillit-dashboard/CLAUDE.md`, `spillit-dashboard/AGENTS.md` (Next 16 — check `node_modules/next/dist/docs/` before using unfamiliar APIs), `../PLAN.md` §10 (your sections) + §12 (design).

## What exists
- Session cookie + proxy: every API call goes through `/api/backend/...` (never store/handle the admin token in JS). The orval client is regenerated: `src/api/generated/endpoints/admin-*` hooks (e.g. `useAdminListUsers`) + models in `src/api/generated/model`. Use these hooks (TanStack Query) — never hand-write fetches for endpoints that exist in the contract. Swagger: http://localhost:4000/docs (tags `admin-*`), contract file `../spillit-backend/contracts/openapi.json`.
- UI kit in `src/components/admin/`: `PageHeader`, `DataTable` + `useDataTableState()` (server-side `page` (1-based), `pageSize`, `sort`, `order`, `q`), `StatCard`, `ChartCard`, `ConfirmDialog` (destructive + reason), `JsonView`/`JsonDiff`, `StatusBadge`/`RoleBadge`, `DateTime`, `Money`, `Num`, `EmptyState`/`ErrorState`/`errorMessage`, `RoleGate`, `useAdmin()`; shadcn components in `src/components/ui/` (add more with `pnpm dlx shadcn@latest add <name>` if needed); toasts via `sonner`.
- Roles: OWNER/ADMIN see everything (OWNER also admins); SUPPORT: overview, users, groups, support, moderation — no money; CONTENT: overview, packs/questions. The backend enforces roles; hide finance UI for non-finance roles (`useAdmin()`).

## Rules
- Work ONLY in your page folders under `src/app/(admin)/<page>/` and your own component folder `src/components/admin/<area>/`. Don't rewrite shared kit files; if something small is missing in the kit, add a new component in your area folder instead (or make a minimal additive change and mention it in your report).
- Every mutation: confirm destructive actions (`ConfirmDialog`, with a reason where the backend takes one), toast success/error (map backend `code` → readable message), invalidate the affected queries with the generated `get…QueryKey` helpers.
- Tables: loading/empty/error states, search, filters, sort, pagination; row click → detail page (`/users/[id]` etc.). Detail pages: sections/cards/tabs, breadcrumbs back to the list.
- Colors only via Tailwind tokens (CLAUDE.md), dark "night party / neon" look, English UI, responsive down to laptop width. Numbers/dates via `Num`/`Money`/`DateTime`.
- Verify with `pnpm typecheck` and `pnpm lint` only. **Don't run `pnpm build` or `pnpm dev`** (other developers work in parallel; the final build/browser check happens afterwards). Don't commit/stage. Don't touch the backend or other repos. If an endpoint is missing or wrong, don't work around it in a hacky way — note it in your report.
