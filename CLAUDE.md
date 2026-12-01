# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Graceful-giving ("Grace-giving" / เกรซกิฟวิง) is a church financial management and member-communication system: offerings/tithes, expenses, funds, budgets, withdrawal approvals, ministries, members, and a news/events feed. Fullstack TypeScript, single deployable Node process (Express serves both the API and the built SPA).

The codebase is more feature-complete than `README.md` describes — the README documents an earlier "news & events" milestone only. Prefer reading `server/routers.ts` and `drizzle/schema.ts` over the README for current scope.

## Commands

Package manager is **pnpm** (see `packageManager` in `package.json`).

```bash
pnpm install          # install deps (also applies the wouter patch via patches/)
pnpm dev              # dev server: tsx watch on server/_core/index.ts, Vite middleware for the client
pnpm build            # vite build (client) + esbuild bundle of server/_core/index.ts -> dist/
pnpm start            # run the production build (dist/index.js)
pnpm check            # tsc --noEmit (project-wide type check)
pnpm format           # prettier --write .
pnpm test             # vitest run (server/**/*.test.ts only, see vitest.config.ts)
pnpm ci               # pnpm check + pnpm test, with the DB env vars blanked (see below)
pnpm db:push          # drizzle-kit generate && pnpm db:migrate (needs a real DATABASE_URL)
pnpm db:migrate       # apply pending migrations to the database in the environment (see drizzle/README.md)
```

Run a single test file: `pnpm exec vitest run server/updates.access.test.ts`. Tests are named `*.test.ts(x)`. The vitest config includes `server/**/*.test.ts`, `server/**/*.spec.ts` and `client/**/*.{test,spec}.{ts,tsx}`; client tests run in jsdom. `client/src/theme.contrast.test.ts` checks the WCAG contrast of the colour tokens in `client/src/index.css`.

There is no separate lint script; `pnpm check` (tsc) and `pnpm format` (prettier) are the enforced checks. `tsconfig.json` excludes `*.test.ts`.

**CI runs inside the Vercel build.** `vercel.json` sets `buildCommand` to `pnpm run ci && pnpm run build && pnpm run db:migrate:deploy`, so a typecheck error or a failing test turns the PR check red and nothing deploys. The last step migrates the database, on **production builds only** (previews share the production database and must not change it); a failed migration fails the build. **As of 2026-11-13 this step is switched off in production** (`SKIP_DB_MIGRATE=1`, no `DATABASE_URL_MIGRATE`), so a schema change deploys without its migration. Read "Production state" in `drizzle/README.md` before you merge a change under `drizzle/`. There is no GitHub Actions workflow — runners cannot be allocated on this account, so Vercel is the only automation. `pnpm ci` blanks `DATABASE_URL`, `POSTGRES_URL` and `POSTGRES_PRISMA_URL` for the test run: Vercel's build environment sets them, and without the guard the integration suites below would run against the live database.

## Environment

No `.env` is committed. Required variables (read in `server/_core/env.ts`):

- `DATABASE_URL_MIGRATE` — optional, production build only. A connection for the role that **owns** the tables (in Supabase, `postgres`). `pnpm db:migrate` uses it before `DATABASE_URL`. Without it the production build's migration step fails on purpose when `DATABASE_URL` is not the owner.
- `DATABASE_URL` — PostgreSQL connection string. Production points at **Supabase Postgres through its transaction pooler**, as the comment on the Vercel variable says. The app connects as the `app_user` role, which owns only the tables it created itself; most tables belong to `postgres`. Changing a table needs the owner, so migrations use `DATABASE_URL_MIGRATE` (see below). Production and preview share this one `DATABASE_URL`. `getDb()` reads `DATABASE_URL`, then `POSTGRES_URL`, then `POSTGRES_PRISMA_URL`, and builds `drizzle-orm/postgres-js` + a `postgres` client with `prepare: false`, which any transaction pooler requires. If none is set — or the URL is unreachable (one eager `SELECT 1` runs at init) — `getDb()` returns `null` and every DB-backed function degrades to a no-op/empty read rather than throwing — keep this behavior in mind when adding new `db.ts` functions.
- `CHURCH_ID` — optional tenant override, defaulting to `demo-church`. **Only the test suite sets it.** `server/test/setupTenant.ts` assigns a unique `test-<uuid>` per test file so an integration run against a real database cannot touch application rows. `server/db.ts` throws at module scope if a `test-` tenant reaches production, so never set this on a deployment.
- `LINE_LOGIN_CHANNEL_ID`, `LINE_LOGIN_CHANNEL_SECRET` (a LINE Login channel under the same provider as the Messaging API channel), `APP_URL` (public origin registered as the LINE callback host), `JWT_SECRET` (signs the session cookie), `OWNER_OPEN_ID` (the owner's openId, `line:<LINE userId>`; signing in as this user creates an active `SUPER_ADMIN`; everyone else starts as `pending`).
- `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) — Google AI Studio key that reads transfer slips (`server/line/slipOcr.ts` tries Gemini first). This is the key production uses; any spending limit for slip reading is set on this key.
- `BUILT_IN_FORGE_API_URL`, `BUILT_IN_FORGE_API_KEY` — optional. Used by the `_core` helpers (`llm`, `dataApi`, image generation, maps, voice) and as the slip-reading fallback when no Gemini key is set. Not set in the Vercel project as of 2026-11-24.

## Architecture

### Directory layout and path aliases

- `client/` — Vite root. React 19 SPA, path alias `@` → `client/src`, `@shared` → `shared`, `@assets` → `attached_assets`.
- `server/` — Express + tRPC backend. Domain logic (`routers.ts`, `db.ts`, `storage.ts`) sits at the top of `server/`; framework plumbing (auth, context, vite dev middleware, oauth, the SDK client) lives under `server/_core/` — treat `_core` as scaffolding you extend carefully, not where new business features go.
- `shared/` — Code imported by both client and server: constants, error helpers, `shared/const.ts` (cookie name, OAuth state encode/decode, error message strings shared with the tRPC error codes on the client).
- `drizzle/` — `schema.ts` (source of truth for tables/types) and `relations.ts`, plus generated SQL migrations and `meta/` snapshots. Edit `schema.ts`, then run `pnpm db:push` (generate + apply) — do not hand-write migration SQL. The app does **not** change the schema when it connects: migrations run at deploy time (the last step of the Vercel production build, `pnpm db:migrate:deploy`). Read `drizzle/README.md` before changing the schema.

### Request flow

`server/_core/index.ts` boots one Express app: body parsing → storage proxy routes → OAuth routes (`server/_core/oauth.ts`) → tRPC router mounted at `/api/trpc` (`createExpressMiddleware`) → Vite dev middleware (development) or static file serving (production). Port selection auto-probes for a free port starting at `PORT`/3000.

Auth: sign-in is **LINE Login** (`server/_core/lineLogin.ts`). `/api/auth/line/login` redirects to LINE with a state and nonce cookie; `/api/auth/line/callback` exchanges the code, verifies the id_token, finds or creates the `users` row (`openId = "line:<userId>"`), and sets the `app_session_id` cookie (an HS256 JWT signed with `JWT_SECRET`, see `server/_core/session.ts`). `server/_core/context.ts` builds the tRPC context per request with `sdk.authenticateRequest(req)`. A new person is created as `status = "pending"`: `authenticateRequest` throws `AccountNotActiveError`, the context sets `user: null` and `account`, so every protected procedure answers UNAUTHORIZED. `auth.status` tells the login screen whether the person is pending or disabled. A SUPER_ADMIN approves them in Settings (`auth.setChurchRole` or `auth.setUserStatus`). Only `OWNER_OPEN_ID` is created active. The LINE userId is the same one the slip webhook sees, so it can be linked to `members.lineUserId`.

### tRPC API (`server/routers.ts`)

Single `appRouter` composed of sub-routers by domain: `auth`, `church`, `finance`, `offerings`, `expenses`, `withdrawals`, `reports`, `updates` (legacy news/events), plus `system` (`server/_core/systemRouter.ts`). Client consumes it type-safely via `@trpc/react-query` (`client/src/lib/trpc.ts` imports `AppRouter` directly from `server/routers.ts` — client and server are not independently deployable packages).

Procedure layering, all defined in `routers.ts` on top of the base `publicProcedure`/`protectedProcedure` from `server/_core/trpc.ts`:

- `adminProcedure` — `user.role === "admin"`
- `financeProcedure` — admin or `churchRole` in `TREASURER`/`SUPER_ADMIN` (see `canManageFinance`)
- `churchLeaderProcedure` — admin or `churchRole` in `SUPER_ADMIN`/`PASTOR` (see `canManageChurchSettings`)

Donor names on offerings are only ever returned when `canViewDonorNames(ctx.user)` is true (same check as `financeProcedure`) — this filtering happens in `db.listOfferings`, not just at the router layer, so don't bypass it when adding new offering read paths. All mutation inputs are validated with Zod schemas inline in `routers.ts`; money fields are `z.number()` on input but persisted as decimal strings (`amount.toFixed(2)`) matching the Drizzle `decimal` column type.

There are two authorization concepts on `User` (`drizzle/schema.ts`): the coarse `role` (`user`/`admin`, used for admin-only content management like `updates.*`) and the finer-grained `churchRole` (`SUPER_ADMIN`/`PASTOR`/`TREASURER`/`MEMBER`, used for financial permissions). Both are checked independently in the permission helpers — read both when adding a new gated procedure.

### Data layer

`server/db.ts` holds all Drizzle queries as plain exported async functions (no repository classes/ORM abstraction beyond Drizzle itself). `getDb()` lazily creates a single `drizzle(...)` instance and caches it in module scope; it returns `null` (never throws) when no connection string is set, so callers must handle the `null`/empty case. `DEFAULT_CHURCH_ID` resolves to `process.env.CHURCH_ID || "demo-church"` — the schema supports multi-church (`churchId` column on most tables) but the app runs single-tenant, and every query defaults to this constant. Treat the env var as test-only (see Environment above).

File and object storage is separate from the relational data, and split across two unrelated backends:

- `server/storage.ts` — **Supabase Storage**, called over its REST API with `fetch` and `SUPABASE_SERVICE_ROLE_KEY`. Two buckets: `SUPABASE_STORAGE_BUCKET` (`receipts`, public) and `SUPABASE_SLIP_BUCKET` (`slips`, private — LINE slip images are financial records, so they are only ever served through the 1-hour signed URLs from `getSlipSignedUrl`).
- `server/_core/storageProxy.ts` / `server/_core/dataApi.ts` — proxy to the Forge API, unrelated to Supabase.

Supabase also hosts the database (see `DATABASE_URL` above). `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` are still in `package.json` but no source file imports them.

### Frontend

`client/src/App.tsx` is a flat `wouter` `<Switch>` of top-level routes (no nested layouts/route config file) — grouped by comment into Core/Auth, Transactions, Offerings, Expenses, Funds, Budgets, Ministries, Members, Reports, Approvals, Notifications, Settings, Updates. Pages live directly under `client/src/pages/` (one file per route, not per-feature folders). Server state goes through `@tanstack/react-query` + the tRPC client; `client/src/components/ui/` is the shadcn/Radix primitive layer — extend it rather than duplicating a primitive.

### Testing

Server tests are `server/*.test.ts`. Client tests (`client/**/*.test.tsx`, jsdom) cover pages, hooks and the theme tokens. Server tests run against `appRouter.createCaller(context)` directly, with no HTTP layer — see `server/updates.access.test.ts` or `server/line.inbox.test.ts` for the pattern: build a fake `TrpcContext` with a plain `User` object, call procedures via the caller, and assert on thrown tRPC error codes (`UNAUTHORIZED`/`FORBIDDEN`/`BAD_REQUEST`) for access-control tests.

Two suites are different and need care. `server/counting.workflow.test.ts` and `server/reports.integration.test.ts` hit a real Postgres and **write rows**. They skip themselves unless `DATABASE_URL` is set, which is why `pnpm test` reports skipped files on a normal machine. The app no longer creates tables when it connects, so migrate that database first with `pnpm db:migrate`.

When a database is configured, `server/test/setupTenant.ts` (a vitest `setupFile`, which runs before each test file's modules load — early enough for `DEFAULT_CHURCH_ID` to read it) assigns a unique `test-<uuid>` tenant per file, and `purgeTenant` in `server/test/tenant.ts` drops the whole tenant afterwards. That keeps a run away from application data even if a test fails partway. `purgeTenant` refuses to act unless the tenant starts with `test-`, so a misconfigured `CHURCH_ID` cannot turn cleanup into a wipe. If you add a suite that writes rows, scope every statement by `churchId` and let it inherit this tenant rather than naming one.

## Notable local tooling

- `vite.config.ts` includes Manus-specific dev plugins (`vite-plugin-manus-runtime`, a custom debug-log collector writing to `.manus-logs/`) — these are dev-only (no-op/absent in production) and unrelated to app business logic; don't remove them assuming they're dead code.
- `pnpm.overrides` and `patchedDependencies` in `package.json` pin `tailwindcss`'s nested `nanoid` and patch `wouter@3.7.1` (see `patches/wouter@3.7.1.patch`) — if upgrading either package, check whether the override/patch is still needed.

## AI workflow

How Claude Code works in this repo. The tooling comes from the Superpowers, agent-skills, Matt Pocock (`mattpocock-skills`), Ponytail and Unslop plugins and the `impeccable` skill; nothing here replaces the rules above.

- **Order of work:** plan (`superpowers:writing-plans`) → tests first (one TDD skill, see Skill routing) → implement → review → verify (`superpowers:verification-before-completion`). Bugs start with `superpowers:systematic-debugging`.
- **Subagents:** `developer` (`.claude/agents/developer.md`) implements a scoped task. `agent-skills:code-reviewer` reviews a diff before merge. `agent-skills:test-engineer` designs or fills test coverage. `agent-skills:security-auditor` reviews anything touching auth, permissions, donor names, slips, storage or money.
- **Skill routing:** use one primary skill per job. Add a specialist only when the task needs it. Never invoke every skill.

  | Job          | Primary                                                                                                                          | Add only when needed                                                                                                                                          |
  | ------------ | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Engineering  | `superpowers:writing-plans`, then one TDD skill: Matt Pocock `tdd` or `superpowers:test-driven-development` (pick one, not both) | Matt Pocock `to-spec`, Matt Pocock `grill-with-docs`                                                                                                          |
  | UI/UX        | `impeccable`                                                                                                                     | `frontend-design`, `design-taste-frontend`, `hallmark` (new pages only), `unslop:unslop` (screen looks AI-made). Review the rendered UI, not only the source. |
  | Code quality | `agent-skills:code-reviewer` agent                                                                                               | `ponytail:ponytail-review`                                                                                                                                    |
  | Security     | `agent-skills:security-auditor` agent                                                                                            | `/security-review`                                                                                                                                            |
  | Testing      | `agent-skills:test-engineer` agent                                                                                               | Mutation and differential checks for money logic (as on PR #164)                                                                                              |
  | Bugs         | `superpowers:systematic-debugging`                                                                                               | Matt Pocock `diagnosing-bugs`, `ponytail:ponytail-audit`                                                                                                      |

  Not installed on purpose: Claude-BugHunter (external red-team/bug-bounty tooling, not for this codebase) and third-party security-audit skills (no trustworthy source; the security-auditor agent covers it).

- **Hooks** (`.claude/settings.json`): after each Write/Edit, Prettier formats that one file (`.claude/hooks/format-edited.mjs`). When Claude stops with uncommitted `.ts`/`.tsx` changes, `tsc --noEmit` runs and its errors go back to Claude (`.claude/hooks/stop-typecheck.mjs`). The test suite is not in a hook (about 5 minutes): run `pnpm run ci` before reporting work done.
- **Needs the owner's approval:** changes to business logic (money, approvals, permissions, what a role sees), anything under `drizzle/`, any database command, and any commit, push, merge or deploy.
- **Evidence:** report a check as passed only with its command output from this session.
- **Goal (owner decision, 2026-11-30):** production readiness for real church use. Proven core treasurer workflow, correct amounts and amount-in-words, correct permissions, no data loss or duplicates, usable on desktop and mobile, no open Critical/High bugs, test evidence for key workflows, and a safe check against production. Missing features go on a gap list and do not block launch. Coverage, database tests and code quality are improved by risk, with no refactors that are not needed.
- **Definition of done (each task):** requirement and acceptance criteria; an audit before the change; tests that cover the changed behaviour; QA pass; independent code review pass; security review pass where relevant; `pnpm run ci` passes or its limits are stated; the diff has nothing out of scope; evidence in the report; the owner approves the merge.
- **UX rule (owner decision, 2026-12-01):** every page, component and workflow must be self-explanatory to a first-time user. See "Self-explanatory UX" in `DESIGN.md`; UI work and UI reviews are judged by it.
- **Never:** change business logic, money or permissions without approval; change migrations on your own; add mock data to make a test pass; hide a failing or skipped test; claim "production verified" without a real production check; mix several tasks in one branch.
- **`node_modules` after moving the repo:** pnpm links are absolute. If `tsc` or `vitest` fail with `Cannot find module …\node_modules\…`, run `pnpm install --frozen-lockfile --force`.
