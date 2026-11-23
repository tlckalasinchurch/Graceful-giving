# Technical Architecture Assessment

Status: assessment of the current client architecture as it bears on the design system, plus architecture rules for the work ahead. No code changes.
Index: [README](README.md). Complements `FRONTEND_SYSTEM_MAP.md` (2026-11-08), which maps routes, layers and tests. Where this file and that one overlap, numbers here are from 2026-11-24.

## 1. Stack (verified in `package.json` and config)

React 19, Vite 7 (`@tailwindcss/vite`), Tailwind v4 (`tailwindcss ^4.1.14`; no `tailwind.config` file, theme lives in `index.css` `@theme inline`), Radix UI through shadcn (`components.json` present), `class-variance-authority`, Sonner, `vaul`, Lucide, wouter (patched), TanStack Query, tRPC v11. The server is Express with Drizzle and Postgres. `client/` is the Vite root; `client/src/lib/trpc.ts` imports `AppRouter` from `server/routers.ts`, so client and server are one deployable unit. None of this changes.

## 2. Layering

```
client/src/index.css   :root, .dark, @theme inline     tokens + legacy classes (single source of truth)
components/ui/*        Radix + cva primitives
components/common      CommonUI: StatusBadge, MoneyDisplay, PageHeader, BackLink, FilterBar, ...
components/{finance,giving,layout}
pages/*                feature screens; call tRPC hooks directly
lib/*, hooks/*         routeAccess, sweetalert, formFeedback, useSubmitLock, useUnsavedChanges
```

Rules for new work:

- Dependencies point downward. Components never import pages.
- Components consume semantic tokens (`bg-surface`, `text-ink`, `border-line`, `bg-primary`). No hex. No Tailwind palette names (`emerald-500`, `slate-200`), which `@theme` re-maps for legacy reasons.
- No token mirror in TypeScript and no second token file. `theme.contrast.test.ts` reads `index.css` directly.

## 3. Findings

| #   | Finding                                                 | Evidence                                                                                                                             | Effect on the plan                                                                                 |
| --- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| A1  | Global CSS classes are the real styling API.            | `.btn-primary` 43 files, `.btn-secondary` 42, `.bento-card` 41, `.neo-input` 26, `.neo-modal` 7. `ui/button` imported by 2 files.    | Primitives cannot be adopted by editing primitives alone. Pages migrate one by one.                |
| A2  | Confirmation dialogs are built from those same classes. | `lib/sweetalert.ts` renders `.neo-modal`, `.btn-primary`, `.btn-secondary`. 16 callers.                                              | Freezes the three classes. Any visual change must be proven not to alter confirm behaviour.        |
| A3  | `--accent` is lime and widely consumed.                 | 41 files use `bg-accent`, `text-accent`, `ring-accent` or `accent-foreground`; 28 outside `ui/`.                                     | Re-pointing it to teal is an app-wide visual change, not a token addition. Gated as its own phase. |
| A4  | Several decorative classes have no `.tsx` consumer.     | `btn-accent`, `btn-coral`, `glass-dark`, `accent-lime` 0 uses.                                                                       | Audit candidates; no removal yet.                                                                  |
| A5  | Shared pieces exist and are under-used.                 | `PageHeader` 0 consumers, `ConfirmDialog` 0, `ui/form` 0, `ui/alert-dialog` 0, `ui/breadcrumb` 1 (showcase).                         | Prefer adoption over creation.                                                                     |
| A6  | Two page-header implementations.                        | `AppLayout.tsx:312-355` and `CommonUI.PageHeader`.                                                                                   | Consolidate by having `AppLayout` render the shared one (phase 4), no prop change.                 |
| A7  | Docs disagree with code in places.                      | `DESIGN.md` Elevation section describes offset shadows that `index.css` sets to `none`. Older redesign docs describe other palettes. | Fix by superseding and pointing, not rewriting history.                                            |
| A8  | Dark mode relies on token re-mapping.                   | 16 files use `dark:`. 17 hex literals and 69 Tailwind palette-class uses bypass tokens.                                              | Each migrated file must remove its bypasses or it breaks in dark.                                  |
| A9  | Large pages concentrate risk.                           | GivingStation 2116 lines, GivingInbox 1877, Settings 1728 (`FRONTEND_SYSTEM_MAP.md`).                                                | Late in the order; smaller diffs per change.                                                       |
| A10 | Client tests are thin on ledger pages.                  | `FRONTEND_SYSTEM_MAP.md` §7 lists untested pages (Expenses, Transactions, Reports, Budgets and others).                              | Visual migration of those pages needs added render tests or manual regression evidence first.      |
| A11 | CI runs inside the Vercel build.                        | `vercel.json`, `CLAUDE.md`. `pnpm run ci` is `pnpm check` plus `pnpm test`.                                                          | Every commit on the branch must pass check and test or the preview is red.                         |
| A12 | Production DB migration is off.                         | `CLAUDE.md`: `SKIP_DB_MIGRATE=1` since 2026-11-13.                                                                                   | Design work must not touch `drizzle/`.                                                             |

## 4. Boundaries

The design system touches `client/src/index.css`, `client/src/components/**`, and presentation markup inside pages. It does not touch `server/**`, `shared/**`, `drizzle/**`, tRPC input or output shapes, `ROUTE_ACCESS`, money arithmetic or formatting logic, the content or order of `Swal` confirmations, or `lib/formFeedback.tsx` and `useSubmitLock` semantics. A change that needs any of these stops for review.

## 5. Application shell invariants

Detailed in [LAYOUT_AND_RESPONSIVE_UX](LAYOUT_AND_RESPONSIVE_UX.md). In short: same routes, `ROUTE_ACCESS` as the only role map, items hidden not disabled, 44 px targets, safe-area insets, skip link and landmark labels, unread badge, `GuardedLink` for unsaved-change protection.

## 6. Theming

Class-based dark (`.dark` and `[data-theme="dark"]`). `App.tsx` mounts `<ThemeProvider defaultTheme="light" switchable>`. `DESIGN.md` states the theme is applied before first paint by `client/public/theme-init.js` (not read in this sprint). `<meta name="theme-color">` follows `--ground`. Following `prefers-color-scheme` would be a behaviour change and needs approval.

## 7. Decisions recorded

1. Keep the stack. No new UI library.
2. `index.css` stays the single token source. New tokens are additive.
3. Primitives adopt token-based styles; legacy classes stay frozen until audited.
4. `lib/sweetalert.ts` stays as is.
5. `StatusBadge` stays the one status map. Its colour meanings do not change.
6. Lime is retired for new decoration; existing uses stay until the `--accent` phase is approved.
7. This folder extends `DESIGN.md`. After the token phase, `DESIGN.md` gets updated tables; until then it is the reference for current values.

## 8. Not assessed

Server-side code, bundle size beyond the Vite 500 kB warning noted in `FRONTEND_SYSTEM_MAP.md`, runtime rendering in a browser, `client/public/theme-init.js`, and the content of `FIGMA_DESIGN_SYSTEM_RULES.md`.
