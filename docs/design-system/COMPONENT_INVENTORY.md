# Component Architecture and Migration Strategy

Status: audit plus strategy. No component is changed by this document.
Index: [README](README.md). Counts are the number of non-test files outside `client/src/components/ui/` that import or use the item, from `grep` on 2026-11-24. They show adoption, not quality.

## 1. Layers

| Layer           | Location                                                                                               | Role                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Primitives      | `client/src/components/ui/*`                                                                           | shadcn and Radix wrappers (cva for variants). Own interaction and accessibility. |
| Shared composed | `components/common/CommonUI.tsx`, `components/finance/*`, `components/giving/*`, `components/layout/*` | Product-level pieces used by many pages.                                         |
| Global classes  | `client/src/index.css`                                                                                 | `.btn-*`, `.bento-*`, `.neo-*`, `.money`, `.display`. Used directly by pages.    |
| Feature-local   | `pages/*/components/*`, `Settings/*`                                                                   | Used by one feature.                                                             |

## 2. Shared composed components that already exist (`CommonUI.tsx`)

| Export                                        | Consumers                                                                         | Notes                                                                   |
| --------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `StatusBadge` + `StatusType`                  | Approvals, Counting, CountingDetail (+DeductionsTab), Expenses                    | The only status to colour map. Thai default labels and a dot.           |
| `MoneyDisplay`                                | Approvals, BudgetDetail, CountingDetail tabs and others                           | Amount rendering. Not audited for rounding; arithmetic is out of scope. |
| `PageHeader`                                  | 0                                                                                 | Title, subtitle, action. Same shape as the header in `AppLayout`.       |
| `BackLink`                                    | BudgetDetail, CountingDetail, FundDetail, MemberDetail, MinistryDetail and others | Detail-page return button.                                              |
| `FilterBar`, `Chip`                           | 4 files, 3 files                                                                  | List filters.                                                           |
| `LedgerPagination`                            | Expenses, Offerings, Transactions                                                 | Cursor pagination UI.                                                   |
| `ConfirmDialog`                               | 0                                                                                 | Unused. Confirms go through `lib/sweetalert.ts`.                        |
| `LoadingSkeleton`, `EmptyState`, `ErrorState` | 25 files import `CommonUI`                                                        | Reuse.                                                                  |

Consequence for the plan: the status, money, header and back-navigation components the sprint asked for already exist. The work is to point them at tokens and adopt them, not to build new ones.

## 3. Requested components

| Component             | Existing implementation                                                                                   | Consumers  | Primitive          | Decision                                                                                                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------------- | ---------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button                | `ui/button.tsx` (cva). `default` applies `.btn-primary`, `destructive` applies `.btn-destructive`.        | 2          | Radix Slot         | Pages use `.btn-primary` and `.btn-secondary` as classes (43 and 42 files). Keep both. Add a `secondary` variant that matches `.btn-secondary` visually. Do not edit the classes. |
| Input                 | `ui/input.tsx` (h-12, 3 px focus ring); `.neo-input` class (min-height 2.75 rem, 16 px font, brand focus) | 1 and 26   | none               | Two treatments differ already (`DESIGN.md` notes this). Choose one in the primitive step; do not edit `.neo-input`.                                                               |
| Select                | `ui/select.tsx` (Radix), `ui/native-select.tsx`, raw `<select>`                                           | 1, 14, 6   | Radix Select       | Keep both. Native for long mobile lists, Radix for search or custom rows. Convert the 6 raw selects only inside a feature phase.                                                  |
| Checkbox              | `ui/checkbox.tsx`                                                                                         | 1          | Radix Checkbox     | Check 44 px touch area.                                                                                                                                                           |
| Dialog                | `ui/dialog.tsx`, `.neo-modal`                                                                             | 16, 7      | Radix Dialog       | Reference overlay.                                                                                                                                                                |
| Sheet                 | `ui/sheet.tsx`, `ui/drawer.tsx`                                                                           | 3, 1       | Radix Dialog, vaul | Mobile menu uses `Sheet` (left). Keep.                                                                                                                                            |
| Card                  | `ui/card.tsx`; `.bento-card`, `.bento-card-static`                                                        | 1 and 41   | none               | `Card` should express the `.bento-card-static` look through tokens. Keep the classes.                                                                                             |
| Badge                 | `ui/badge.tsx`; `StatusBadge`                                                                             | 1; 6       | none               | Do not add a second status badge. Status stays in `StatusBadge`.                                                                                                                  |
| Tooltip               | `ui/tooltip.tsx`                                                                                          | 2          | Radix Tooltip      | Not a substitute for visible labels on touch.                                                                                                                                     |
| Table                 | `ui/table.tsx`                                                                                            | 1          | none               | Ledgers use custom markup with a card fallback on mobile (`DESIGN.md`). Leave.                                                                                                    |
| Pagination            | `ui/pagination.tsx`, `LedgerPagination`, `hooks/useCursorPagination`                                      | 1, 3       | none               | Prefer `LedgerPagination` for ledgers.                                                                                                                                            |
| Form                  | `ui/form.tsx` (react-hook-form), `lib/formFeedback.tsx`                                                   | 0 and many | RHF                | `ui/form` unused. The live pattern is `formFeedback` plus inline Thai validation. Keep `ui/form`, do not adopt.                                                                   |
| Alert                 | `ui/alert.tsx`                                                                                            | 1          | none               | Add token-based status variants only when a page needs one.                                                                                                                       |
| Toast                 | `ui/sonner.tsx` (`position="top-center" richColors`), `formToastId` for one slot per form                 | 1          | Sonner             | Keep.                                                                                                                                                                             |
| Loading, Empty, Error | `CommonUI`, `ui/skeleton.tsx`, `components/Illustration`, `ErrorBoundary`                                 | 25         | none               | Reuse.                                                                                                                                                                            |

## 4. Other `ui/` components

`accordion`, `alert-dialog` (0), `arrow-fill-button`, `aspect-ratio`, `avatar`, `breadcrumb` (1, `ComponentShowcase.tsx` only), `calendar`, `carousel`, `collapsible`, `command`, `context-menu`, `dropdown-menu` (1), `flip-text`, `hover-card`, `input-otp`, `interactive-hover-button`, `menubar`, `popover` (1), `progress` (1), `promptpay-qr-card`, `radio-group` (1), `resizable`, `scroll-area`, `separator` (1), `slider`, `station-giving-kit` (feature-specific, has a test), `switch` (1), `tabs` (1), `textarea` (2), `toggle`, `toggle-group`. Counts for unlisted ones were not measured. Nothing here is deleted before a usage analysis.

## 5. Confirmation dialogs

`client/src/lib/sweetalert.ts` exports `Swal` with `fire` and `confirm`. It is a custom implementation (no `sweetalert2` package in `package.json`). The frame is `.neo-modal`; default confirm is `.btn-primary`, default cancel is `.btn-secondary`; callers can pass a CSS colour string for the confirm button. 16 files call it, including financial flows (Approvals, TransactionDetail, BudgetDetail, Counting, CountingDetail tabs, Settings, BankSignersSection).

Rules:

1. Do not change its API, button order, wording, return shape or timing.
2. Because it uses `.btn-primary`, `.btn-secondary` and `.neo-modal`, any edit to those classes restyles every confirmation. They are therefore frozen in this sprint.
3. A Radix-based replacement (`ConfirmDialog` is a stub that nobody uses) is not planned. If ever proposed, it needs its own approval and a financial regression pass.

## 6. Migration strategy

1. **Tokens first, no consumers.** Add tokens ([TOKEN_SPECIFICATION](TOKEN_SPECIFICATION.md)). Nothing renders differently.
2. **Compose, don't replace.** A primitive applies token-based styles itself. Legacy classes stay byte-for-byte. A page migrates by swapping a class for the primitive inside that page's files only.
3. **One feature per change**, with before and after screenshots, and no handler, mutation, validation or arithmetic edits in the same diff.
4. **Reuse the existing shared set** (`StatusBadge`, `MoneyDisplay`, `PageHeader`, `BackLink`, `FilterBar`, `LedgerPagination`) before writing anything new.
5. **Retire only with evidence.** A class or alias is removed after a usage audit that lists every reference, in its own commit.

Usage already measured (2026-11-24, `.tsx` files, non-test): `btn-accent` 0, `btn-coral` 0, `glass-dark` 0, `accent-lime` 0, `give-aurora` 1 (`Give.tsx`), `dot-grid` 0, `.eyebrow` 3 (`AppLayout`, `station-giving-kit`, `GivingStation`). These numbers feed the audit in Phase 2 of [MIGRATION_ROADMAP](MIGRATION_ROADMAP.md); they do not by themselves authorise removal, since classes can also be built from strings or used in `.css`, `.html` and other files.

## 7. Standards for every component

Radix for interaction primitives. Touch target at least 44 px (`min-h-11`). Thai-first labels. Tabular numerals for money. Status never by colour alone. Visible focus. Semantic tokens only; no hex.
