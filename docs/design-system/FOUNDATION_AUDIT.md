# Design System Foundation Audit

Status: Phase 0 audit, read-only. Date: 2026-11-24. Branch: `feat/design-system-foundation`.
This document supersedes `docs/REDESIGN_PLAN.md`, `docs/GRACE_GIVING_REDESIGN_INVENTORY.md` and the design-token parts of `docs/UX_AUDIT.md`. Those files stay in place with a pointer to this folder.

Related: [TOKEN_SPECIFICATION](TOKEN_SPECIFICATION.md), [COMPONENT_INVENTORY](COMPONENT_INVENTORY.md), [ARCHITECTURE](ARCHITECTURE.md), [MIGRATION_ROADMAP](MIGRATION_ROADMAP.md), [QUALITY_GATES](QUALITY_GATES.md).

## 1. Repository baseline (verified this session)

| Check        | Command                                                                   | Result                                                                      |
| ------------ | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Git state    | `git status -sb`                                                          | `main...origin/main`, in sync. Only `scripts/run-visual-qa.mjs` untracked.  |
| Dependencies | `CI=true pnpm install --frozen-lockfile`                                  | Done. `package.json` and `pnpm-lock.yaml` unchanged (`md5sum -c` OK).       |
| Wouter patch | grep `__WOUTER_ROUTES__` in the installed `wouter@3.7.1_patch_hash=4e1_*` | 4 matches, so the patch is applied.                                         |
| Typecheck    | `pnpm check`                                                              | exit 0                                                                      |
| Tests        | `pnpm test`                                                               | exit 0. 118 files passed, 5 skipped. 1169 tests passed, 106 skipped. 178 s. |
| Build        | `pnpm build`                                                              | exit 0. `dist/index.js` 369.0 kB, `api/index.js` 365.7 kB.                  |

The first attempt failed with `MODULE_NOT_FOUND` for `node_modules/typescript/bin/tsc`, because the install was incomplete. The reinstall fixed it. pnpm reported ignored build scripts (`@tailwindcss/oxide`, `esbuild`, `puppeteer`); build and tests still pass. Skipped suites need `DATABASE_URL` and are expected to skip.

Not run: browser rendering, visual regression, responsive and accessibility inspection. These belong to the implementation phases in [QUALITY_GATES](QUALITY_GATES.md).

## 2. Existing implementation

- Single stylesheet `client/src/index.css` (869 lines, 284 custom properties). Tailwind v4 `@theme inline` maps semantic names to `:root` variables.
- Light tokens live in `:root`. Dark tokens live in `.dark, [data-theme="dark"]`.
- `ThemeContext.tsx` toggles the `.dark` class, persists to `localStorage` only when `switchable`, and syncs `<meta name="theme-color">` to `--ground`. It does not read `prefers-color-scheme`. `App.tsx` mounts `<ThemeProvider defaultTheme="light" switchable>`, so the toggle is on (`ThemeToggle` in the sidebar, theme switch in the mobile menu sheet) and the default is light.
- Fonts: Manrope (body), Plus Jakarta Sans (display), IBM Plex Sans Thai. Root font size 15.75 to 18 px by breakpoint.
- Brand `#087F5B` already exists as `--brand`, `--primary`, `--ring`, `--income`.
- `client/src/theme.contrast.test.ts` reads `index.css` and checks WCAG contrast of the tokens, resolving `var()` chains.
- Shell: `AppLayout.tsx` (sticky desktop sidebar from `lg`, fixed bottom nav below it), `AppNavigation.tsx` (role-aware through `ROUTE_ACCESS`), `GuardedLink`, `StationOnlyFrame`.
- Overlays: Radix `Dialog` (16 consumer files), `Sheet` (3), Sonner toaster, and the in-house confirm utility `client/src/lib/sweetalert.ts` (`Swal.fire` and `Swal.confirm`, 16 files including Approvals, Counting, TransactionDetail, Settings). Despite the name, `package.json` has no `sweetalert2` dependency: `sweetalert.ts` is a 195-line custom implementation. Its confirm and cancel buttons are rendered with the global classes `.btn-primary` and `.btn-secondary`, and the frame uses `.neo-modal`, so changing those classes would restyle every financial confirmation.

## 3. Reusable components

Keep and extend: `components/ui/*` Radix wrappers, `components/common/CommonUI` (LoadingSkeleton, EmptyState, ErrorState, 25 consumer files), `lib/formFeedback.tsx`, `hooks/useSubmitLock`, `components/finance/*`, `components/giving/*`. Detail in [COMPONENT_INVENTORY](COMPONENT_INVENTORY.md).

## 4. Design inconsistencies

1. Documentation overlaps. `DESIGN.md` (repo root, 2026-11-12) is the closest to the live CSS: pastel fintech, `#087f5b`, flat surfaces, light-default. Its Elevation section still describes hard offset ink shadows that `index.css` no longer has (the shadow classes are forced to `none`), so that section is stale. `docs/REDESIGN_PLAN.md` cites brand `#0F5338` with gold, and `docs/GRACE_GIVING_REDESIGN_INVENTORY.md` describes neo-brutalism; both are superseded here. `FIGMA_DESIGN_SYSTEM_RULES.md` (2026-09, its own header says hex values are out of date), `FRONTEND_SYSTEM_MAP.md`, `WCAG_22_AUDIT.md` and `UX_IMPROVEMENT_ROADMAP.md` are other root-level references. This folder extends `DESIGN.md` and does not replace it.
2. Class names lie. `.neo-input`, `.neo-modal`, `.bento-card` and `.clay-*` describe an older look. `--color-brand-orange` points to emerald. `--color-brand-cream` points to ink. `DESIGN.md` already tells authors not to use these aliases in new work.
3. Styling bypasses the component layer. `.btn-primary` is used in 43 files, `.btn-secondary` in 42, `.bento-card` in 41, `.neo-input` in 26, `.neo-modal` in 7. The shadcn `Button` is imported by 2 files outside `ui/`, `Input` by 1, `Card` by 1. The `default` Button variant only applies `.btn-primary`.
4. Two colour systems. Custom tokens coexist with 69 uses of Tailwind palette classes (`emerald-*`, `slate-*` and so on) and 17 hex literals in `.tsx` (`#171A18`, `#171311`, `#C94F16`, `#FAF8F5`, `#F8F9F4`, `#087F5B`, `#FFFFFF`). The `@theme` block re-points slate, gray, zinc and neutral to one identical ramp.
5. Accent identity conflicts with the target direction. `--accent` is acid lime and `--coral` is a highlight, while the target is Forest Teal, Deep Forest and Teal Accent.
6. Two select patterns (Radix `Select` in 1 file, `native-select` in 14, raw `<select>` in 6 files) and two confirm patterns (Radix `Dialog` and the in-house `Swal` in `lib/sweetalert.ts`).
7. Dark mode is user-switchable, but only 16 files carry `dark:` utilities. Dark correctness relies mostly on token re-mapping, so any hard-coded colour breaks it.
8. Shared pieces exist but are unused or partial. `CommonUI` already exports `PageHeader` (0 consumers; `AppLayout` renders its own header from props), `BackLink` (used by detail pages), `StatusBadge`, `MoneyDisplay`, `Chip`, `FilterBar` (4 files), `LedgerPagination` (3 files) and `ConfirmDialog` (0 consumers). `ui/breadcrumb` has one consumer, `ComponentShowcase.tsx`.

## 5. Technical debt

- Dead or near-dead aliases: `--color-clay-*` (class use in 1 file), `--color-brand-*` legacy names (0 class uses found). Removal needs the full usage audit in [MIGRATION_ROADMAP](MIGRATION_ROADMAP.md).
- `ui/form` (react-hook-form wrapper) has 0 consumers outside `ui/`; feedback goes through `formFeedback.tsx` instead.
- `ui/alert-dialog` and `CommonUI.ConfirmDialog` have 0 consumers; `lib/sweetalert.ts` fills that role.
- `ComponentShowcase.tsx` is a page, not documentation. Its status is unverified.
- Unlayered CSS utilities beat Tailwind utilities in places (the `.neo-input` comment documents one case). Any change to those classes has wide effect.

## 6. Risk assessment

| Risk                                                                                                | Level         | Why                                                                                                                                       |
| --------------------------------------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Editing `.btn-primary`, `.bento-card`, `.neo-input` globally                                        | High          | 41 to 43 files each. Forbidden by sprint constraints.                                                                                     |
| Token value changes breaking `theme.contrast.test.ts`                                               | High          | Test is a CI gate inside the Vercel build.                                                                                                |
| Replacing `lib/sweetalert.ts` confirms, or editing `.btn-primary`, `.btn-secondary` or `.neo-modal` | High          | Financial confirmations (approve, void, delete) are built from those global classes. Behaviour and look must not change without approval. |
| New tokens added without consumers                                                                  | Low           | Additive. No render change.                                                                                                               |
| Teal Accent `#35B4B0` as text or fill with white                                                    | High          | Contrast 2.53:1 on white. See token spec.                                                                                                 |
| Forest Teal as text on dark surfaces                                                                | Medium        | `#087F5B` on `#151918` is 3.54:1, below 4.5:1. Dark `--income` already uses a lighter value.                                              |
| Business logic, API, schema, RBAC                                                                   | None proposed | No change in this sprint.                                                                                                                 |

## 7. Recommended migration order

1. Documentation (this sprint).
2. Add tokens only, with tests. No visual change.
3. Component layer: let `Button`, `Card`, `Input`, `Badge` own their styles; keep the legacy classes as aliases.
4. Shell standardisation.
5. Feature adoption page by page, financial confirmation flows last. See [MIGRATION_ROADMAP](MIGRATION_ROADMAP.md).

## 8. Files inspected

Read in full or in the relevant part: `client/src/index.css` (lines 1 to 720), `client/src/contexts/ThemeContext.tsx`, `client/src/theme.contrast.test.ts` (first 60 lines), `client/src/components/ui/button.tsx` (first 60 lines), `client/src/components/layout/AppLayout.tsx` (all), `client/src/components/layout/AppNavigation.tsx` (grep of structure), `client/src/components/common/CommonUI.tsx` (exports, StatusBadge, PageHeader, BackLink), `client/src/lib/sweetalert.ts` (first 120 lines), `client/src/lib/routeAccess.ts` (first 40 lines), `DESIGN.md`, `FRONTEND_SYSTEM_MAP.md`, headers of `FIGMA_DESIGN_SYSTEM_RULES.md`, `WCAG_22_AUDIT.md`, `UX_IMPROVEMENT_ROADMAP.md`, `AGENTS.md`, `docs/REDESIGN_PLAN.md`, `docs/GRACE_GIVING_REDESIGN_INVENTORY.md`, `docs/UX_AUDIT.md`, `patches/wouter@3.7.1.patch`, plus usage counts by grep across `client/src`.

Not read in full: `AppNavigation.tsx` body, `index.css` lines 720 to 869, individual page files, most `ui/*` wrappers, `FIGMA_DESIGN_SYSTEM_RULES.md` and `WCAG_22_AUDIT.md` bodies. Findings about them are counts or headers, not behaviour. Nothing was verified in a browser.
