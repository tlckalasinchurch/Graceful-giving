# Phased Implementation Roadmap

Status: plan only. Nothing below is implemented or approved. **Every phase needs its own written approval before work starts.** Token additions and visual migrations ship as separate changes. Work stays on `feat/design-system-foundation` (or a child branch of it), never on `main`.
Index: [README](README.md). Gates: [QUALITY_GATES](QUALITY_GATES.md).

## 0. Standing rules for every phase

- No change to `server/**`, `shared/**`, `drizzle/**`, API contracts, RBAC (`ROUTE_ACCESS`), money arithmetic, or financial workflows.
- `.btn-primary`, `.btn-secondary`, `.bento-card`, `.bento-card-static`, `.neo-input` and `.neo-modal` are not edited globally. `lib/sweetalert.ts` is not edited.
- `theme.contrast.test.ts` is never weakened. Legacy tokens and classes are removed only after the Phase 2 audit, in their own commit.
- Each phase ends with the automated gates (`pnpm check`, `pnpm test`, `pnpm build`) reported with real exit codes, plus the manual gates named in the phase.
- Stop and report if a change would touch a business-logic file or alter confirm-dialog behaviour.

Baseline before any phase (2026-11-24, `main` at `cfd94b4`): check exit 0; test exit 0 with 118 files passed, 5 skipped, 1169 tests passed, 106 skipped; build exit 0.

## 1. Phase summary

| Phase | Name                                | Visual change                      | Depends on                      | Risk                  |
| ----- | ----------------------------------- | ---------------------------------- | ------------------------------- | --------------------- |
| 0     | Documentation (this sprint)         | None                               | none                            | Low                   |
| 1     | Token additions                     | None                               | Phase 0 approved                | Low                   |
| 2     | Legacy usage audit                  | None                               | Phase 1                         | Low                   |
| 3     | Primitive adoption layer            | Only where adopted                 | Phase 1                         | Medium                |
| 4     | Application shell                   | Whole app chrome                   | Phases 1 and 3, owner decisions | Medium                |
| 5     | Feature adoption (F1 to F6)         | Per feature                        | Phases 3 and 4                  | High for F2 to F4, F6 |
| 6     | Accent re-point and lime retirement | App-wide hover and selected states | Phases 2 and 5                  | High                  |
| 7     | Alias retirement and docs close-out | None if audit is right             | Phases 2 and 6                  | Medium                |

## 2. Phases

### Phase 1: Token additions

Scope: add to `client/src/index.css` only: `--forest-deep`, `--forest-deep-ink`, `--teal-accent`, `--teal-accent-ink`, `--tile-teal`, `--tile-teal-ink`, `--shadow-xs`, `--shadow-sm`, `--shadow-md`, with `:root` and `.dark` values and `@theme inline` mappings, exactly as in [TOKEN_SPECIFICATION](TOKEN_SPECIFICATION.md). Add contrast assertions to `theme.contrast.test.ts` (additive).

Acceptance criteria:

1. No existing token value or class changes (`git diff` shows additions only in `index.css`).
2. New text pairs meet 4.5:1 and non-text pairs 3:1 in light and dark, asserted by the test.
3. Rendering is unchanged, because no component consumes the tokens. Check: build output differs only by the new variables.
4. `pnpm check`, `pnpm test`, `pnpm build` exit 0.

Dependencies: approval of the token spec; decision on Canvas and Ink values (open, [TOKEN_SPECIFICATION](TOKEN_SPECIFICATION.md) §2).
Risks: a typo breaks the contrast test's regex parse of `index.css`. Mitigation: run `pnpm exec vitest run client/src/theme.contrast.test.ts` first.
Regression tests: `theme.contrast.test.ts`, full suite.

### Phase 2: Legacy usage audit

Scope: a table committed under `docs/design-system/` listing every reference to: `--color-clay-*`, the `--color-brand-*` legacy names, the `emerald/amber/rose/slate/gray/zinc/neutral` ramps, `.clay-card-shadow`, `.clay-balance-glow`, `.clay-button-shadow`, `.card-elevation-*`, `.button-elevation`, `.btn-accent`, `.btn-coral`, `.glass-dark`, `.give-aurora`, `.dot-grid`, `.font-script`, `.alpha-display`, `.alpha-press`, `--accent-lime*`, `.eyebrow`, the 17 hex literals in `.tsx`, and the 69 palette-class uses. Search `client/src`, `client/index.html`, `client/public` and `docs`, including partial and template-string matches, and CSS-variable references.

Acceptance criteria: every item has a count, file list and a recommendation (keep, migrate, remove-candidate). No file changes outside `docs/`.
Dependencies: none beyond Phase 0. Risks: dynamic class strings hide usage; list those as unknown, not zero.
Regression tests: none needed (read-only).

### Phase 3: Primitive adoption layer

Scope: `Button`, `Input`, `Card`, `Badge` (alert variants only if needed) express their look by tokens inside `components/ui/*`. Add a `secondary` Button variant. Resolve the two input treatments with one visual decision. Legacy classes untouched. `StatusBadge` colour mapping untouched. Add component tests.

Acceptance criteria:

1. A page not yet migrated renders identically before and after (screenshot diff at 375, 768, 1280 px, light and dark, for Home, Transactions, CountingDetail and Approvals).
2. New variants have render tests (focus ring present, disabled state, 44 px min height).
3. `Button` default and destructive variants still resolve to the current classes.
4. Gates exit 0.

Dependencies: Phase 1. Risks: `ui/button` and `ui/input` have 2 and 1 outside consumers, but they are also used inside other `ui/*` wrappers; an unnoticed internal consumer may shift. Mitigation: grep for internal imports and add the screenshots above.
Regression tests: existing client suite, `station-giving-kit.test.tsx`, new component tests.

### Phase 4: Application shell

Scope per [LAYOUT_AND_RESPONSIVE_UX](LAYOUT_AND_RESPONSIVE_UX.md): sidebar active marker and brand context, header rendering through the shared `PageHeader`, mobile bar active style, optional breadcrumb on detail routes. Owner decisions needed first: sidebar colour (light or Deep Forest), tablet rail, breadcrumbs.

Acceptance criteria:

1. Same route set and same menu items for each of the five roles (compare `getAuthorizedNavItems` output per role; `navGroup.test.ts` and `routeAccess` tests pass).
2. 44 px targets, safe-area insets, skip link, landmark labels, `aria-current` and the unread badge unchanged.
3. Sidebar and bottom bar usable at 375, 768, 1024 and 1280 px; no horizontal scroll; content not hidden behind the bar.
4. Light, dark and print views checked (`print:hidden` intact).
5. Gates exit 0.

Dependencies: Phases 1 and 3. Risks: `AppLayout` wraps 36 pages, so one mistake is app-wide; the unsaved-changes guard lives in `GuardedLink`. Mitigation: small commits, shell-only diff, manual sign-in as each role.
Regression tests: `navGroup.test.ts`, `routeAccess` tests, `Login.test.tsx`, role-navigation manual pass, `scripts/run-visual-qa.mjs` only after review.

### Phase 5: Feature adoption, one feature per change

Order is by risk, lowest first among visible screens. Financial confirmation flows move last. Each feature is its own change and its own approval.

| Id  | Feature                  | Main files                                                                                                                              | Reuse                                     | Risk   | Notes                                                                                                                                               |
| --- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Dashboard                | `Home.tsx`, `Home/components/*`                                                                                                         | Card, `StatusBadge`, `MoneyDisplay`       | Low    | Read-only display. Pilot. Home has client tests.                                                                                                    |
| F2  | Giving and Transactions  | `Give.tsx`, `GivingStation.tsx`, `NewOffering.tsx`, `Offerings.tsx`, `Transactions.tsx`, `TransactionDetail.tsx`, `components/giving/*` | Input, Select, Button, `LedgerPagination` | High   | Money input and submit paths. `useSubmitLock`, `formFeedback`, split editor unchanged. TransactionDetail calls `Swal`. GivingStation is 2116 lines. |
| F3  | Expenses and Funds       | `Expenses.tsx`, `NewExpense.tsx`, `Funds.tsx`, `FundDetail.tsx`, `Budgets.tsx`, `BudgetDetail.tsx`                                      | as F2                                     | High   | Restricted-fund distinction must stay. BudgetDetail calls `Swal`.                                                                                   |
| F4  | Counting Sessions        | `Counting.tsx`, `CountingDetail.tsx`, `CountingDetail/components/*`                                                                     | Tabs, `StatusBadge`, `MoneyDisplay`       | High   | `Swal` in four tabs. Reconciliation arithmetic untouched.                                                                                           |
| F5  | Slip AI and Giving Inbox | `GivingInbox.tsx` (1877 lines), `ui/station-giving-kit.tsx`                                                                             | Card, Dialog                              | Medium | Slip images stay on signed URLs only. `GivingInbox.receiver.test.tsx` exists.                                                                       |
| F6  | Approvals and Reports    | `Approvals.tsx`, `NewWithdrawal.tsx`, `Reports.tsx`                                                                                     | `StatusBadge`, `MoneyDisplay`             | High   | Approval confirms keep exact wording and result handling. Reports page has no render test (`FRONTEND_SYSTEM_MAP.md` §7).                            |

Acceptance criteria per feature:

1. Diff touches presentation only: no changes to handlers, mutations, Zod or validation, money formatting or arithmetic, `Swal` call arguments, or access checks.
2. Before and after screenshots at 375, 768, 1280 px, light and dark.
3. Financial regression pass (below) with test data only.
4. Raw palette classes and hex literals in the touched files are replaced by tokens, or listed as exceptions with a reason.
5. Gates exit 0.

Financial regression pass (for F2, F3, F4, F6, and F5 where it applies): the same mutation fires with the same payload; amounts show the same digits and rounding; every `Swal` confirm shows the same text, buttons and cancel and confirm outcomes; `useSubmitLock` still stops a double submit; role access unchanged. Where a page has no render test (Reports, Expenses, Transactions, Budgets), add one or record manual evidence before migrating it.

Dependencies: Phases 3 and 4. Risks: untested pages, very large files, global-class coupling. Mitigation: keep each diff small, use existing client tests (`Give`, `GivingStation`, `GivingInbox.receiver`, `Counting.list`, `ledgers`, `NewExpense.success`, `NewWithdrawal.success`).

### Phase 6: Accent re-point and lime retirement

Scope: re-point `--accent` and `--accent-foreground` from lime to Teal Accent and its ink; decide the fate of `.btn-accent`, `.btn-coral`, `.glass-dark` and `--accent-lime`, using Phase 2 data. 41 `.tsx` files consume the accent utilities (13 in `ui/`, 28 elsewhere).

Acceptance criteria:

1. Every consumer inspected in light and dark; hover, selected and focus states keep at least 4.5:1 text and 3:1 non-text contrast.
2. No white text on Teal Accent; no Teal Accent line or icon on a light surface.
3. Coral appears only as warning or notice semantics.
4. Gates exit 0.

Risks: app-wide hover tint change; Select, Dropdown, Command, Calendar and Toggle selected states. Mitigation: component screenshots in a pre-built page (`ComponentShowcase` in dev) plus the feature screenshots from Phase 5.

### Phase 7: Alias retirement and docs close-out

Scope: remove only what Phase 2 proves unused, one family per commit; update `DESIGN.md` (colour tables, Elevation, accent) and add status notes to the superseded docs; add a decision log entry.

Acceptance criteria: removed items have zero references in a fresh grep; screenshots unchanged; `DESIGN.md` matches `index.css`; gates exit 0.
Risks: a class used only in a string built at runtime. Mitigation: revert is one commit.

## 3. Cross-phase dependencies and decisions

| Decision                                                                                                                                                         | Needed before                                 | Owner |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ----- |
| Canvas `#F7F8F6` and Ink `#202A26` replace `--ground` and `--ink`? (Ink contrast on white falls from 18.05 for `#141715` to 14.78 for `#202A26`; both pass AAA.) | Phase 1 value choice, applied in Phase 3 or 4 | Owner |
| Sidebar: light with teal marker, or Deep Forest surface                                                                                                          | Phase 4                                       | Owner |
| Tablet icon rail, breadcrumbs                                                                                                                                    | Phase 4                                       | Owner |
| Input treatment (primitive vs `.neo-input`)                                                                                                                      | Phase 3                                       | Owner |
| Respect `prefers-color-scheme` as first-visit default                                                                                                            | After Phase 4                                 | Owner |
| Any replacement for `lib/sweetalert.ts`                                                                                                                          | Not planned                                   | Owner |

## 4. Not in scope of this roadmap

Server code, schema, RBAC changes, new features, replacing React, Vite, Tailwind or Radix, and a Radix replacement for the confirm utility.
