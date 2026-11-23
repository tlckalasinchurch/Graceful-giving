# Token Specification

Status: proposal. Nothing here is implemented. `client/src/index.css` stays the single source of truth; this document describes additions to it.
Related: [FOUNDATION_AUDIT](FOUNDATION_AUDIT.md), [ARCHITECTURE](ARCHITECTURE.md), [MIGRATION_ROADMAP](MIGRATION_ROADMAP.md).

## 1. Principles

1. One source of truth: `:root` and `.dark, [data-theme="dark"]` in `index.css`. No second token file, no JS token copy.
2. Additive first. Every existing token keeps its name and value until a usage audit proves it unused. Token additions ship separately from any visual migration.
3. Three tiers: primitive (raw colour), semantic (role, such as `--brand`), component (such as `--card`). Components consume semantic and component tokens only.
4. Every foreground and background pair that carries text is covered by `theme.contrast.test.ts`.

## 2. Brand decisions (approved 2026-11-24)

| Role                       | Value           | Status                                                                                                     |
| -------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------- |
| Primary brand, Forest Teal | `#087F5B`       | Keep. Exists as `--brand`.                                                                                 |
| Deep Forest                | `#123B36`       | Add as `--forest-deep`.                                                                                    |
| Teal Accent                | `#35B4B0`       | Add as `--teal-accent`.                                                                                    |
| Canvas                     | `#F7F8F6`       | Proposed. Current `--ground` is `#f5f7f6`. Change is a visual migration, not part of token additions.      |
| Surface                    | `#FFFFFF`       | Matches `--surface`.                                                                                       |
| Ink                        | `#202A26`       | Proposed. Current `--ink` is `#141715` (higher contrast). Change is a visual migration and needs approval. |
| Acid Lime                  | `--accent-lime` | Retired as a new decorative accent. Stays defined so existing uses keep working.                           |
| Coral                      | `--coral`       | Kept for semantic warning or notice use only.                                                              |

## 3. Verified contrast (computed this session, WCAG relative luminance)

| Pair                                            | Ratio | Use                                                                                                                                       |
| ----------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Forest Teal on white                            | 5.00  | Text and fills with white text: pass AA.                                                                                                  |
| Forest Teal on `#F7F8F6`                        | 4.70  | Pass AA.                                                                                                                                  |
| Deep Forest on white                            | 12.32 | Pass AAA.                                                                                                                                 |
| White on Deep Forest                            | 12.32 | Sidebar and dark bands.                                                                                                                   |
| Ink `#202A26` on `#F7F8F6`                      | 13.88 | Pass AAA.                                                                                                                                 |
| Deep Forest on Teal Accent                      | 4.87  | Pass AA. This is the only valid text pairing on a Teal Accent fill.                                                                       |
| White on Teal Accent                            | 2.53  | **Fail.** Never put white text on Teal Accent.                                                                                            |
| Teal Accent on white                            | 2.53  | **Fail**, even for 3:1 non-text. Do not use as text, icon, border or focus ring on light surfaces.                                        |
| Teal Accent on dark ground `#0c0f0e`            | 7.62  | Pass. Usable as text and icon on dark surfaces.                                                                                           |
| Forest Teal on Deep Forest                      | 2.46  | **Fail.** Do not stack them.                                                                                                              |
| Forest Teal `#087F5B` on dark surface `#151918` | 3.54  | Fails 4.5 for text. Dark theme uses a lighter `--income` for text. Keep that rule.                                                        |
| `#0b6663` on `#dff3f2`                          | 5.89  | Proposed teal tile ink on tile. Pass.                                                                                                     |
| Deep Forest on `#dff3f2`                        | 10.70 | Pass.                                                                                                                                     |
| `#7fe0dc` on `#10302e`                          | 9.16  | Proposed dark teal tile. Pass.                                                                                                            |
| Coral `#ff6b7d` on white                        | 2.74  | **Fail** as text. Existing `--coral-ink` (`#141715`) on coral fill is the allowed pairing. Use `--danger` for error text (5.92 on white). |

Rule for Teal Accent on light surfaces: use it only as a fill carrying Deep Forest text, or as a tint tile (below). Decorative marks such as a 2 px divider are allowed only if they carry no meaning.

## 4. Semantic colours

Add (light / dark). Names avoid clashing with `--accent` (currently lime).

| Token               | Light     | Dark      | Note                                              |
| ------------------- | --------- | --------- | ------------------------------------------------- |
| `--forest-deep`     | `#123B36` | `#123B36` | Sidebar, hero bands, strong headings.             |
| `--forest-deep-ink` | `#ffffff` | `#ffffff` | 12.32 on deep.                                    |
| `--teal-accent`     | `#35B4B0` | `#35B4B0` | Fill with `--teal-accent-ink`.                    |
| `--teal-accent-ink` | `#123B36` | `#123B36` | 4.87.                                             |
| `--tile-teal`       | `#dff3f2` | `#10302e` | New tint tile, same shape as existing `--tile-*`. |
| `--tile-teal-ink`   | `#0b6663` | `#7fe0dc` | 5.89 and 9.16.                                    |

Existing, unchanged: `--brand`, `--brand-hover`, `--brand-ink`, `--income`, `--danger`, `--ground`, `--paper`, `--paper-2`, `--surface`, `--line`, `--ink`, `--ink-2`, `--ink-3`, `--field`, all `--tile-*`, shadcn component tokens (`--primary`, `--card`, `--muted`, `--border`, `--ring` and so on), `--line-brand` (LINE sign-in only).

Deferred decision, needs approval in the visual-migration step: re-point `--accent` and `--accent-foreground` from lime to `--teal-accent` and its ink. **Measured impact:** 41 `.tsx` files use `bg-accent`, `text-accent`, `border-accent`, `ring-accent` or `accent-foreground` (13 inside `components/ui/` as hover and selected states for Select, Dropdown, Command, Calendar, Toggle, Badge and Button; 28 pages and feature components). Most are hover or selected backgrounds, so the lime tint would become teal across the app. Separately, `.btn-accent`, `.btn-coral`, `.glass-dark` and the `--accent-lime` variable have 0 `.tsx` uses (grep 2026-11-24); they are candidates for the usage audit, not for removal now. Do not re-point in the token-addition step.

## 5. Financial status colours

No new hex values. Map statuses onto the existing tile pairs, so contrast stays covered by the existing test pattern.

| Meaning                    | Token pair                                                         | Notes                             |
| -------------------------- | ------------------------------------------------------------------ | --------------------------------- |
| Income, confirmed          | `--tile-mint` / `--tile-mint-ink`, text `--income`                 |                                   |
| Expense                    | `--tile-rose` / `--tile-rose-ink`                                  | Not red-alarm; expense is normal. |
| Pending, awaiting approval | `--tile-sand` / `--tile-sand-ink`                                  |                                   |
| Approved, verified, posted | `--tile-mint` / `--tile-mint-ink` (existing `StatusBadge` mapping) | Unchanged. See below.             |
| Info, in counting          | `--tile-sky` / `--tile-sky-ink`                                    |                                   |
| Rejected, void, error      | `--danger` text, `--destructive` fill                              | Never coral.                      |
| Restricted fund marker     | `--tile-lilac` / `--tile-lilac-ink`                                |                                   |

The single status mapping today is `StatusBadge` in `client/src/components/common/CommonUI.tsx` (mint approved, completed, active, verified, posted; sand pending, counting; sky submitted, counted; rose rejected, needs_review; paper-2 draft, inactive, unknown, closed, voided). This sprint does not change it. Remapping a status colour changes its meaning in financial screens, so any change needs its own approval. `--tile-teal` is available for new statuses only.

Status must never rely on colour alone. `StatusBadge` already pairs a Thai label with a dot; keep that.

## 6. Typography

Keep the stack: Manrope, Plus Jakarta Sans for display, IBM Plex Sans Thai as the Thai face. Keep the current `--text-xs` to `--text-5xl` scale and line heights, which were tuned for Thai marks. Rules:

- `.money` (tabular figures) on every amount.
- Display line-height 1.18 minimum, to prevent Thai vowel and tone clipping.
- Body 1 rem or more. No financial label under 0.8125 rem.
- Editorial direction: restrain weights to 400, 500, 600, 700. Use `--font-display` for page titles and amounts only.

## 7. Spacing

Use Tailwind's 4 px scale. Standardise these roles in components, not new variables: page gutter 1 rem mobile, 1.5 rem `sm`, 2 rem `lg`; card padding 1.25 rem; field gap 1 rem; section gap 1.5 rem to 2 rem. Existing `--content-max: 88rem` and `--mobile-nav-clearance: 7.5rem` stay.

## 8. Radius

Existing scale `--radius-sm` 0.375 rem through `--radius-3xl` 1.5 rem, and `--radius` 0.875 rem. Roles: controls `--radius-lg`/`xl`, cards `--radius-2xl`, pills 999px. No new radii.

## 9. Borders

1 px hairline `--line` (light `#e4e8e5`, dark `#272d2b`). Hover raises to a `color-mix` of `--ink` into `--line`. Inputs use `--field` (`#767d78`, 4.22:1 on white, passes the 3:1 control-boundary minimum) via `--input`. No 2 px ink borders.

## 10. Shadows and elevation

Today only `--modal-shadow` exists; `.card-elevation-*` and `.clay-*` shadow classes are forced to `none`. Proposal, controlled elevation, added as new tokens:

| Token            | Light                                  | Dark                               | Use                  |
| ---------------- | -------------------------------------- | ---------------------------------- | -------------------- |
| `--shadow-xs`    | `0 1px 2px rgb(18 59 54 / 0.06)`       | `none`                             | Raised controls.     |
| `--shadow-sm`    | `0 2px 6px -1px rgb(18 59 54 / 0.08)`  | `none`                             | Popovers, dropdowns. |
| `--shadow-md`    | `0 8px 24px -8px rgb(18 59 54 / 0.14)` | `0 8px 24px -8px rgb(0 0 0 / 0.5)` | Sheets.              |
| `--modal-shadow` | existing                               | existing                           | Dialogs.             |

Elevation levels: 0 page, 1 card (border only, no shadow), 2 popover (`--shadow-sm`), 3 sheet (`--shadow-md`), 4 modal (`--modal-shadow`). In dark mode elevation comes from surface lightness (`--ground` < `--paper` < `--paper-2`), not shadow.

## 11. Focus states

Global rule exists: `outline: 2px solid var(--color-brand)` with 2 px offset on button, a, input, textarea, select. Keep it. Inputs add `0 0 0 3px` brand tint on focus. `--ring` stays `--brand` (5.00 on white). In dark mode, focus colour must be re-checked against the dark surface (`#087F5B` on `#151918` is 3.54, which passes the 3:1 non-text minimum). Never use Teal Accent as the focus ring on light surfaces.

## 12. Chart colours

No chart library dependency was found in `package.json` (no recharts, chart.js or d3). How the dashboard chart is drawn was not inspected. Proposal for a categorical set, to be contrast-checked against `--surface` before use: Forest Teal `#087F5B`, Deep Forest `#123B36`, and `--tile-*` ink colours for further series. Teal Accent may be used for a chart series only with a Deep Forest outline or on dark surfaces. Always add direct labels or patterns so colour is not the only cue. Exact hex set is deferred until a chart is migrated.

## 13. Light and dark behaviour

Keep class-based dark (`.dark` and `[data-theme="dark"]`). Today the default is light and the user switches by hand (`switchable`). Proposal for later: honour `prefers-color-scheme` as the initial value when the user has not chosen. This is a behaviour change in `ThemeContext.tsx` and needs approval.

## 14. Legacy aliases

Preserve until proven unused: `--color-clay-*`, `--color-brand-bg|cream|sage|lightsage|peach|orange|sky|brown|dark|muted|border`, the `emerald|amber|rose|slate|gray|zinc|neutral` ramps in `@theme`, `.clay-card-shadow`, `.clay-balance-glow`, `.clay-button-shadow`, `.card-elevation-*`, `.button-elevation`. Removal requires the audit in Phase 2 of [MIGRATION_ROADMAP](MIGRATION_ROADMAP.md).

## 15. Test impact

`theme.contrast.test.ts` stays unchanged. Each new token pair in section 4 gets an added assertion in the token-addition step, in light and dark. The test reads `index.css` directly, so it will see the new tokens without any change to its parser.
