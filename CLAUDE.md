# CLAUDE.md — spillit-dashboard

Admin panel za Spillit (interni alat). Opšta pravila: `../CLAUDE.md`. Specifikacija: `../PLAN.md` §10 (ekrani), §12 (dizajn), §13.2 (ugovor s backendom), §15 Faza 4.

## Stack
Next.js 16 (App Router, `cacheComponents`), TypeScript strict, Tailwind CSS v4 (CSS-first, bez `tailwind.config`), shadcn/ui (stil `base-nova`, Base UI primitivi), TanStack Query + Table, Recharts, zod, orval. pnpm.

Next.js 16 ima breaking promjene (npr. `middleware.ts` → `proxy.ts`) — prije pisanja koda pogledaj `node_modules/next/dist/docs/` (vidi `AGENTS.md`).

## Struktura
- `src/app/(admin)/` — stranice sa sidebarom: overview, users, groups, packs, questions, purchases, support, moderation, promo-codes, broadcasts, config, admins. `/` → redirect na `/overview` (`next.config.ts`).
- `src/app/login/` — admin login (email + lozinka, pa korak s 6-cifrenim kodom kad backend vrati `TOTP_REQUIRED`), bez sidebara.
- `src/app/(admin)/account/` — promjena lozinke, 2FA (QR iz `qrcode` + secret, potvrda kodom; isključivanje kodom).
- **Sesija (httpOnly cookie):**
  - Dva httpOnly cookieja (SameSite=Strict, Secure u produkciji): `sp_admin` = access token (~15 min, ističe s `expiresAt`), `sp_admin_rt` = refresh token (rotira se, ističe s `refreshTokenExpiresAt`). Logika u `src/lib/server/admin-session.ts` (`refreshSession` je single-flight po refresh tokenu + 20 s keš rezultata, da paralelni zahtjevi ne aktiviraju backend detekciju ponovne upotrebe; `setSessionCookies` / `clearSessionCookies` / `revokeSession`).
  - `src/app/api/session/route.ts` — `POST` prosljeđuje login na `/v1/admin/auth/login`, postavlja oba cookieja i vraća samo `{ admin }`; `DELETE` = logout (`/v1/admin/auth/logout` gasi sesiju na backendu + briše cookieje).
  - `src/app/api/backend/[...path]/route.ts` — catch-all proxy `/api/backend/<path>?<query>` → `${API_URL}/v1/<path>` s `Authorization: Bearer <cookie>`; vraća status + body (i `content-disposition` za CSV). Nema access cookieja ili backend vrati 401 za token → jednom obnovi sesiju refresh tokenom, ponovi zahtjev i vrati nove cookieje; neuspjela obnova briše oba cookieja.
  - `src/proxy.ts` (Next 16, bivši `middleware.ts`) — bez ijednog session cookieja → `/login?next=…`; prijavljen + `/login` → `next` ili `/overview`. Provjerava samo postojanje cookieja; token validira backend.
  - Account stranica: kartica "Sessions" (`POST /admin/me/sessions/revoke-others`).
  - `src/lib/session.ts` (ime cookieja, `safeNextPath`, `isSessionExpired`), `src/lib/server/backend.ts` (server-only `API_URL`).
- `src/lib/admin.ts` — `AdminProfile`/`AdminRole` tipovi (privremeno ručno, dok se ne regeneriše orval) + `hasRole` (OWNER prolazi sve).
- `src/hooks/use-admin.ts` — `useAdmin()` (TanStack Query na `/admin/me`, `can(roles)`), `useSetAdmin()`.
- `src/components/admin/` — shell i UI kit za stranice:
  - shell: `sidebar.tsx`, `topbar.tsx` (email, role badge, Account, Sign out), `admin-gate.tsx` (no-access / greška po ruti), `nav.ts` (stavke + `roles`: SUPPORT = overview, users, groups, support, moderation; CONTENT = overview, packs, questions; ADMIN = sve osim admins; admins = samo OWNER), `role-gate.tsx` (`<RoleGate roles={['ADMIN']}>`).
  - kit: `page-header.tsx`, `data-table.tsx` (TanStack Table v9, server-side paginacija/sort, debounced search, filter slot, klik na red, empty/loading/error; `useDataTableState()` daje `params` = `page` (1-based), `pageSize`, `sort`, `order`, `q`; kolone su sortabilne samo uz `enableSorting: true`), `stat-card.tsx`, `chart-card.tsx` (Recharts, boje `--chart-1..5` fiksnim redom), `confirm-dialog.tsx` (destruktivna potvrda, opcioni "reason" za AuditLog), `json-view.tsx` (`JsonView`, `JsonDiff`), `status-badge.tsx` (`StatusBadge`, `RoleBadge`, `StatusValueBadge`), `format.tsx` (`DateTime` — en-GB u UTC, lokalno vrijeme u tooltipu; `Money` — major units, USD default; `Num`), `states.tsx` (`EmptyState`, `ErrorState`, `errorMessage`), `coming-next.tsx`.
  - toastovi: `import { toast } from 'sonner'` (`<Toaster>` je u `providers.tsx`).
- Dodaci: `packs/pack-icon-upload.tsx` (upload/zamjena/brisanje ikone paketa u tabu Details — sprema odmah, pregled kartice pokazuje sliku), `broadcasts/edit-broadcast.tsx` + ruta `/broadcasts/[id]` (ista `BroadcastForm` s `initial`; olovka u listi za neposlane), `questions/question-search.tsx` (na `/questions`: pretraga svih paketa + filteri; klik otvara isti `QuestionFormSheet` uz učitan paket).
- Brza igra (PLAN §3.7): `Pack.mode` DAILY/QUICK — select "Mode" u create dijalogu i tabu Details (zaključan za sistemski `daily`; za QUICK: "Questions per unlock" = veličina paketa uz dugme "Use N", "Daily quota" onemogućen); u tabeli paketa `PackModeBadge` (⚡ "Quick") + filter po modu; pregled kartice ima chip "Quick game". Labele u `packs/lib.ts` (`PACK_MODE_LABELS`, `PACK_MODE_HINT`). Izvor pitanja `QUICK` → "Quick game" preko `questionSourceLabel` (`users/common.ts`, grupe + moderacija). Config editor: `FIELD_INFO` u `config/config-fields.ts` daje labelu/hint pojedinačnim ključevima (`limits.quickCoinAnswersPerDay`, `features.quickGame`), ostalo `humanize`.
- Ton, foto izazov, sedmične nagrade (PLAN §5.4, §3.9–§3.13): `QUESTION_TONES` / `QUESTION_TONE_ORDER` / `GROUP_TONE_HINT` u `questions/question-types.ts` + `ToneBadge` (`question-bits.tsx`) — izbor tona u `QuestionFormSheet`, kolona + filter u tabeli pitanja paketa i u pretrazi, chipovi s brojem po tonu (tri count upita `pageSize: 1`), bulk "Set tone…" (jedan PATCH po pitanju jer bulk endpoint nema ton), `tone` kolona u import pomoći. Grupa: ton u Settings + akcija "Generate weekly awards" (ADMIN). Moderacija: `PHOTO` prijave (thumbnail, tema, uploader, glasovi; "Remove photo" preko `deleteLabel` u `moderation/report-target.tsx`). Config: `FIELD_INFO` podržava `min`/`max`/`integer` (`numberIssue`) — novi ključevi nagrada, limita i feature flagova.
- Napiši odgovor, AI pitanja, godina u pregledu, rivali, TV, widget (PLAN §3.14–§3.19): tip `WRITE` u `QUESTION_TYPES` ("Written answer", bez opcija; u formi poseban opis, a za `QUICK` paket dugme onemogućeno + lokalna provjera — `typeAllowedInPack` / `WRITE_IN_QUICK_HINT`); import pomoć + CSV primjer (WRITE red se preskače u QUICK paketu); `contentErrorMessage` za `INVALID_CHOICE` s jednim issueom vraća njegovu poruku (bulk move WRITE u QUICK). `questionTypeLabel` / `questionSourceLabel` (`AI` → "AI") / `coinReasonLabel` u `users/common.tsx` — mape tipova, izvora i razloga coina su iscrpne (`Record<…>`), pa novi enum iz backenda pada na typecheck umjesto prazne labele. Moderacija: `ANSWER` prijave (pitanje + odgovor + autor, napomena da anonimno pitanje ne otkriva autora članovima; "Remove answer" = prazni tekst, filter "Written answers"). Grupa: "Generate year recap" (ADMIN, `FormDialog`: godina, push checkbox podrazumijevano isključen — `notify` se uvijek šalje jer je backend default `true`; 409 `INVALID_STATE` → nema zatvorenih pitanja s glasovima). Ekonomija: razlog `AI_QUESTIONS` + kartica "AI questions" kad backend vrati `ai`. Config: `FIELD_INFO` za `prices.aiQuestions`, `limits.writeAnswerMaxLength` (20–300), `limits.aiQuestionsPerBatch` (3–10), `limits.aiGenerationsPerWeek` (0–14) i flagove `writeAnswers`, `aiQuestions` (traži `ANTHROPIC_API_KEY`), `yearRecap`, `tvScreen`, `rivalries`, `widgets`.
- `src/components/ui/` — shadcn komponente (`pnpm dlx shadcn@latest add <ime>`).
- `src/api/client.ts` — fetch mutator za orval (ručno pisan): generisane putanje `/v1/...` idu na `/api/backend/...`; `ApiError` (`status`, `body`, `code`); 401 zbog sesije → redirect na `/login?next=…`. Za pozive bez generisanih hookova: `api.get/post/put/patch/delete('/admin/...')`.
- `src/api/generated/` — **generisano** (`pnpm api:generate`), commituje se.
- `src/theme/tokens.ts` — dizajn tokeni (isti u mobile/web), `src/theme/css.ts` iz njih pravi `--sp-*` CSS varijable.

## Komande
- `pnpm dev` (port 3001), `pnpm build`, `pnpm start`
- `pnpm lint`, `pnpm typecheck` (`next typegen && tsc --noEmit`)
- `pnpm api:generate` — orval iz `API_SPEC_URL` ili `../spillit-backend/contracts/openapi.json` + kopira `socket-events.ts`; ako fajlovi ne postoje, preskače uz upozorenje.

## Pravila
- **Admin tokeni nikad u JS-u** (ni localStorage, ni state, ni `NEXT_PUBLIC_*`): žive samo u httpOnly cookiejima `sp_admin` i `sp_admin_rt`.
- **Svi API pozivi idu kroz `/api/backend/*`** (orval mutator ili `api` helper iz `src/api/client.ts`), nikad direktno na backend iz browsera. `API_URL` je server-only env.
- Uloge u UI-ju (`nav.ts`, `RoleGate`) su samo UX — backend provjerava ulogu na svakom endpointu; nove stranice dodati u `nav.ts` s `roles`.
- **Nikad ručno ne uređivati `src/api/generated/`.** Promjena API-ja ide u backend → `contracts:build` → ovdje `pnpm api:generate`.
- Boje samo kroz Tailwind tokene (`bg-bg`, `bg-surface`, `bg-surface-alt`, `text-text`, `text-text-muted`, `bg-primary`/`primary-deep`, `bg-accent`/`text-on-accent`, `pink`, `sky`, `sun`, `danger`, `text-highlight`, `text-on-dark`/`text-on-light`, mirne ispune `bg-{primary,accent,pink,sky,sun,danger}-soft` + AA tekst `text-{primary,accent,pink,sky,sun}-text`; radijusi `rounded-card|input|pill`; fontovi `font-display`/`font-sans`). Bez hardkodiranih hex vrijednosti; promjena palete → `tokens.ts` (i u ostalim frontend repoima).
- shadcn varijable (`--background`, `--primary`, …) mapirane su na Spillit tokene u `globals.css`; `primary` = violet, `accent` = limeta.
- UI je samo na engleskom (interni alat, bez i18n).
- Cijene, nagrade i limiti dolaze iz backenda (`/v1/config`), ne hardkodirati.
- Coini, premium i kupovine mijenjaju se isključivo preko backend API-ja (s razlogom → AuditLog).
- Uloge: OWNER, ADMIN, CONTENT, SUPPORT (SUPPORT ne vidi finansije).
- Commit samo u ovom repou; ne praviti zajedničke pakete s drugim repoima.
