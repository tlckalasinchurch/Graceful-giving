# Design System Vision and Principles

Status: approved direction, specification only. Date: 2026-11-24.
Index: [README](README.md). Related: [TOKEN_SPECIFICATION](TOKEN_SPECIFICATION.md), [LAYOUT_AND_RESPONSIVE_UX](LAYOUT_AND_RESPONSIVE_UX.md).

## 1. Product and users

Graceful-giving is a church financial system: offerings, expenses, funds, budgets, withdrawal approvals, counting sessions, slip intake, reports. The product is Thai-first and used on phones after worship by treasurers, pastors, counters and members, many of them older adults (`docs/UX_AUDIT.md`, `docs/UX_ROLE_INTERVIEW_SHEET.md`). Five church roles gate what each person sees (`shared/roles.ts`, `client/src/lib/routeAccess.ts`).

## 2. Direction: Modern Premium Fintech with Editorial Minimalism

| Quality     | What it means in this product                                                                               |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| Trustworthy | Numbers are the hero. Amounts use tabular figures (`.money`). Nothing decorative competes with a balance.   |
| Calm        | Neutral surfaces, 1 px hairline borders, no hard offset shadows, restrained colour.                         |
| Editorial   | Clear type hierarchy: a section label, a display title, one short supporting line. Generous whitespace.     |
| Thai-first  | Thai labels on every control, line-height that does not clip tone marks, base size 1 rem or more.           |
| Accessible  | Contrast checked by test, 44 px touch targets, keyboard focus always visible, status never by colour alone. |
| Role-aware  | The interface shows only what the role may do. The design system never changes who can see what.            |

## 3. Brand

| Role                 | Value                           | Rule                                                                                                 |
| -------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Primary, Forest Teal | `#087F5B` (existing `--brand`)  | Actions, active states, focus. White text on it is 5.00:1.                                           |
| Deep Forest          | `#123B36` (new `--forest-deep`) | Strong surface and brand context. White on it is 12.32:1.                                            |
| Teal Accent          | `#35B4B0` (new `--teal-accent`) | Fill with Deep Forest text only (4.87:1). Never white text or thin lines on light surfaces (2.53:1). |
| Acid Lime            | `--accent-lime`                 | Not used for any new decoration. Legacy uses stay until audited.                                     |
| Coral                | `--coral`                       | Warning and notice semantics only, never as text on light surfaces (2.74:1).                         |

Full values, contrast table and dark behaviour: [TOKEN_SPECIFICATION](TOKEN_SPECIFICATION.md).

## 4. Principles

1. **Financial correctness over appearance.** A visual change never alters arithmetic, payloads, confirmation flow or permissions. If it would, stop and report.
2. **One source of truth.** Tokens live in `client/src/index.css` only. Components consume semantic tokens, not hex or Tailwind palette names.
3. **Reuse before create.** Extend the Radix wrappers in `client/src/components/ui/` and the shared pieces in `components/common`. A new component needs a named gap.
4. **Additive before subtractive.** Add tokens first. Remove legacy tokens or classes only after a usage audit, in a separate change.
5. **Compose, don't global-replace.** `.btn-primary`, `.bento-card` and `.neo-input` are used in 43, 41 and 26 files. They are not edited globally. Primitives adopt the same look and pages move one at a time.
6. **Separate token changes from visual migrations**, and visual migrations from functional changes.
7. **Evidence in every claim.** Documents cite files and counts. Anything not read is marked as not read.
8. **Status is words and icons, then colour.**
9. **Confirmations are sacred.** The in-house `Swal` confirm utility (`lib/sweetalert.ts`, called SweetAlert2 in project notes) keeps its confirm and cancel behaviour for financial operations stays exactly as is.

## 5. Out of scope

React, Vite, Tailwind and Radix stay. No change to `server/`, `shared/`, `drizzle/`, API contracts, RBAC, or financial workflows. No mock data. No removal of existing features.

## 6. Success measures

- `pnpm check`, `pnpm test`, `pnpm build` green at every step, with `theme.contrast.test.ts` unweakened.
- Each migrated screen passes the checks in [QUALITY_GATES](QUALITY_GATES.md) with before and after evidence.
- The count of files using raw Tailwind palette classes and hex literals falls over time (baseline: 69 palette-class uses, 17 hex literals in `.tsx`, measured 2026-11-24).
- No financial regression found in the pass defined for each feature phase.
