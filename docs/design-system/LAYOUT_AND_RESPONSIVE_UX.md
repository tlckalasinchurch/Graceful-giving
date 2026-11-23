# Application Layout and Responsive UX Specification

Status: documents the shell as it is (read from code on 2026-11-24) and specifies the target. Nothing here is implemented.
Index: [README](README.md). Source files: `client/src/components/layout/AppLayout.tsx` (410 lines), `AppNavigation.tsx` (350), `GuardedLink.tsx`, `StationOnlyFrame.tsx`, `client/src/lib/routeAccess.ts`.

## 1. Current shell (verified in code)

`AppLayout` is a wrapper component. 36 files under `client/src/pages` use it. There is no router-level layout; each page renders `<AppLayout title subtitle action>`.

| Part              | Current behaviour                                                                                                                                                                                                                                                                                                 | Evidence                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Skip link         | "ข้ามไปยังเนื้อหาหลัก" jumps to `#main-content` (`main` has `tabIndex={-1}`).                                                                                                                                                                                                                                     | `AppLayout.tsx:210`, `:307`                      |
| Desktop sidebar   | `hidden lg:flex`, sticky, `h-dvh`, width `w-64`, `xl:w-68`, `bg-ground`, right border `border-line`. Contents: logo tile (`bg-brand`) and church name, a "บันทึกการถวาย" `btn-primary` button for roles that can record offerings, grouped nav, then theme toggle, notifications with unread badge, profile card. | `:218-304`                                       |
| Nav groups        | Seven Thai groups from `NAV_GROUPS`: ภาพรวม, ถวายและนับเงิน, การเงิน, วางแผนและควบคุม, คริสตจักร, วิเคราะห์, บัญชีผู้ใช้. Group headings render once per group. Items come from `getAuthorizedNavItems(user)`, which filters by `ROUTE_ACCESS`.                                                                   | `AppNavigation.tsx:119-137`, `AppLayout.tsx:251` |
| Active item       | Surface fill plus 1 px border, brand-coloured icon, `aria-current="page"`.                                                                                                                                                                                                                                        | `SidebarLink`, `:113-144`                        |
| Mobile bottom bar | `lg:hidden`, fixed, `border-t`, `bg-surface`, safe-area padding. A grid of up to 4 tabs plus a centre "ถวาย" button inserted after `ceil(n/2)` tabs. Tabs: หน้าแรก, รายการ, then รายจ่าย (finance roles) or รายงาน, then ฉัน. Each tab `min-h-14`. Active tab shows a `tile-mint` pill.                           | `:34-63`, `:187-205`, `:362-405`                 |
| Mobile header     | Page header row holds `AppMenu` (a left `Sheet` with the full grouped menu, theme switch and sign-out) and a 44 px notification button with badge.                                                                                                                                                                | `:317-331`, `AppNavigation.tsx:196-348`          |
| Page header       | Rendered from props: `title`, `subtitle`, `action`, `hideHeaderOnPrint`. A small section label (the nav group of the route) sits above the `h1`. `h1` uses the `.display` class, size `clamp(1.5rem, 3vw, 2rem)`. `eyebrow` prop is deprecated and not rendered. Actions wrap, buttons get `min-h-11`.            | `:146-156`, `:312-355`                           |
| Content container | `max-w-[var(--content-max)]` (88 rem), gutters `max(1rem, safe-area)` then `sm:px-6`, `lg:px-8`. Bottom padding clears the mobile bar: `--mobile-nav-clearance` (7.5 rem) plus safe-area; `lg:pb-12`. Children sit in a `space-y-5 sm:space-y-6` stack.                                                           | `:307-357`, `index.css` `:root`                  |
| Print             | Sidebar and mobile bar use `print:hidden`. Header can opt out through `hideHeaderOnPrint`.                                                                                                                                                                                                                        | `:218`, `:364`                                   |
| Access            | `canAccessRoute` hides tabs and the give button; `App.tsx` guards direct URLs; `stationOnlyRedirect` sends station-only users to the giving station; `StationOnlyFrame` is their reduced shell.                                                                                                                   | `AppLayout.tsx:186-206`, `App.tsx:88`            |
| Theme             | `ThemeToggle` in the sidebar footer; theme switch inside the mobile menu.                                                                                                                                                                                                                                         | `AppNavigation.tsx:175`, `:199`                  |

## 2. Breakpoints and sizing

| Width                       | Layout                                                                                                         |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| below 640 px                | Single column, gutter 1 rem, bottom bar, header with menu and bell. Root font 16.5 px (15.75 px below 360 px). |
| 640 to 1023 px (`sm`, `md`) | Same shell as mobile with 1.5 rem gutter. Bottom bar stays centred at `max-w-lg`. Root font 17 px.             |
| 1024 px and up (`lg`)       | Sidebar appears, bottom bar and menu button hide, gutter 2 rem. Root font 17.5 px.                             |
| 1440 px and up              | Root font 18 px. Content capped at 88 rem.                                                                     |

Tablet (640 to 1023 px) gets the phone shell with wider content. That is a known gap for landscape tablets; see section 5.

## 3. Rules the shell must keep

1. Same routes and URLs. `ROUTE_ACCESS` stays the only role map; menu and guards both read it.
2. Items a role cannot open are not shown. Never show then disable.
3. 44 px minimum touch target for bar tabs, bell, menu button and header actions.
4. Safe-area insets on top, sides and bottom.
5. Skip link, `aria-label` on both nav landmarks, `aria-current` on the active item.
6. Unread badge stays visible on both the sidebar and the bell, and clamps at "99+".
7. Unsaved-change guard: navigation goes through `GuardedLink` and `useGuardedNavigate`.
8. Expired-session redirect to `/login?reason=expired` is outside the shell and untouched.

## 4. Target specification

| Area              | Target                                                                                                                                                                                                                                                                                                                                                                                            | Change type           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Sidebar           | Keep structure and width. Brand tile and the "บันทึกการถวาย" button keep Forest Teal. Teal Accent may mark the active item only as a fill with Deep Forest text. Whether the whole sidebar becomes a Deep Forest surface is an open decision (section 6).                                                                                                                                         | Visual                |
| Page header       | Keep props `title`, `subtitle`, `action`, `hideHeaderOnPrint`. `CommonUI` already exports a `PageHeader` with the same title, subtitle and action shape (0 consumers). Reuse it as the single implementation that `AppLayout` renders, instead of creating a third. No new prop is needed.                                                                                                        | Structural, optional  |
| Section label     | Keep the group label above the title. It already acts as the section context.                                                                                                                                                                                                                                                                                                                     | None                  |
| Breadcrumb        | Detail pages already use `BackLink` from `CommonUI` (BudgetDetail, CountingDetail, FundDetail, MemberDetail, MinistryDetail and others). Breadcrumb is optional on detail routes `/transactions/:id`, `/counting/:id`, `/funds/:id`, `/budgets/:id`, `/ministries/:id`, `/members/:id`. `ui/breadcrumb` exists (used only by `ComponentShowcase.tsx`). Parent link must go through `GuardedLink`. | Visual and structural |
| Mobile bar        | Keep four tabs plus the give button and role filtering. Active pill moves from `tile-mint` to the same tile family, no behavioural change.                                                                                                                                                                                                                                                        | Visual                |
| Content container | Keep `--content-max`, gutters and clearance. Document them as the one container.                                                                                                                                                                                                                                                                                                                  | None                  |
| Tablet            | Evaluate a collapsed icon rail between 768 and 1023 px. Needs a decision, since it changes the nav model.                                                                                                                                                                                                                                                                                         | Structural, deferred  |
| Dark              | Shell uses `bg-ground`, `bg-surface`, `border-line`, so it follows the token re-map. Any new shell colour must have a dark value.                                                                                                                                                                                                                                                                 | Token                 |

## 5. Known gaps (from code, not yet browser-verified)

- The sidebar nav is `overflow-y-auto` inside a `h-dvh` column. Behaviour with all roles' items on short screens was not measured.
- The bottom bar is `max-w-lg`; on tablets the bar is narrower than the page. Not verified visually.
- `ui/breadcrumb` has no page consumer. Detail pages rely on the `BackLink` button instead, which gives one level of context only.
- Header actions rely on `[&_button]:min-h-11` from the wrapper; actions rendered as links are not covered by that selector.

Items above are code observations. They must be confirmed by the responsive inspection in [QUALITY_GATES](QUALITY_GATES.md) before any change.

## 6. Open decisions for the owner

1. **Sidebar colour.** A) Keep the light `bg-ground` sidebar and use Teal Accent only for the active marker. B) Make the sidebar a Deep Forest surface with white text. A is lower risk and keeps print and dark behaviour unchanged. B is a stronger brand statement and needs dark and print review.
2. **Tablet navigation.** Keep the phone shell up to 1023 px, or add an icon rail from 768 px.
3. **Breadcrumbs on detail routes.** Keep `BackLink` only, or add `ui/breadcrumb` above it.
