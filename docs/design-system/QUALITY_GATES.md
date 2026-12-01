# Quality Gates

Status: policy. Applies to every implementation phase in [MIGRATION_ROADMAP](MIGRATION_ROADMAP.md).
Related: [FOUNDATION_AUDIT](FOUNDATION_AUDIT.md), [ARCHITECTURE](ARCHITECTURE.md).

## 1. Automated gates

Run from the repo root. Report the real exit code and counts. A gate that did not run is "not run", never "passed".

| Gate      | Command                                      | Baseline on 2026-11-24 (before any design change)                    |
| --------- | -------------------------------------------- | -------------------------------------------------------------------- |
| Typecheck | `pnpm check`                                 | exit 0                                                               |
| Tests     | `pnpm test`                                  | exit 0. 118 files passed, 5 skipped. 1169 tests passed, 106 skipped. |
| Build     | `pnpm build`                                 | exit 0                                                               |
| Format    | `pnpm exec prettier --check <changed files>` | not part of baseline                                                 |

Notes:

- Use `pnpm run ci`, not `pnpm ci`. The `ci` script in `package.json` runs `pnpm check` and then `pnpm test` with the DB variables blanked. This session ran the three commands separately and did not run `pnpm run ci`. Vercel runs the full CI inside its build (see `CLAUDE.md`), so a red check blocks deploy.
- Skipped suites (`counting.workflow`, `reports.integration`) need `DATABASE_URL` and write rows. Do not point them at production. Leave them skipped locally.
- `theme.contrast.test.ts` must stay green and must not be weakened. New tokens add assertions, never remove them.
- Install problems: if `MODULE_NOT_FOUND` appears for `node_modules/...`, run `CI=true pnpm install --frozen-lockfile`. Confirm `package.json` and `pnpm-lock.yaml` are unchanged afterwards.

## 2. Manual and browser gates

Recorded per phase with screenshots in `docs/screenshots/` or the PR.

| Gate                 | Method                                                                                                                                                                                                                                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Responsive           | 375, 768, 1280 px. No horizontal scroll. Bottom nav clearance intact. Safe-area insets intact.                                                                                                                                                                                     |
| Accessibility        | Keyboard-only pass: visible focus on every control, dialog focus trap and Escape, no keyboard trap. Contrast of any new pair via the test. Touch targets at least 44 px. Status not by colour alone. Thai text not clipped (display line-height).                                  |
| Visual regression    | Before and after screenshots of each touched screen, light and dark. `scripts/run-visual-qa.mjs` exists (untracked at the time of writing) and has not been reviewed for this use.                                                                                                 |
| Role navigation      | Sign in as each of the five roles; menu items and route access identical to before.                                                                                                                                                                                                |
| Financial regression | For any touched page in F2 to F6: the same mutations fire with the same payloads, amounts display with the same digits and rounding, `Swal` confirms show the same text and the same cancel and confirm behaviour, `useSubmitLock` still blocks double submit. Use test data only. |

## 3. Stop conditions

Stop and report instead of continuing if a change would: alter a tRPC input or output, a Zod schema, `ROUTE_ACCESS`, a `server/` or `drizzle/` file, money arithmetic, or confirm-dialog wording or flow. Also stop if a schema file under `drizzle/` appears in the diff; production migration is switched off (`SKIP_DB_MIGRATE=1`), so such a change would deploy without its migration. Read "Production state" in `drizzle/README.md` first.

## 4. Reporting template

```
Phase:
Branch / commit:
Files changed:
pnpm check:   exit _
pnpm test:    exit _, files _ passed / _ skipped, tests _ passed / _ skipped
pnpm build:   exit _
Responsive:   done / not run
Accessibility: done / not run
Visual:       done / not run
Financial:    done / not run / not applicable
Risks:
```
