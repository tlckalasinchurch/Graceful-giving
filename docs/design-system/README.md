# Grace Giving Design System

Direction: Modern Premium Fintech with Editorial Minimalism. Status: specification only, written 2026-11-24 on `feat/design-system-foundation`. No UI code has changed.

| #   | Document                                                | Answers                                                                              |
| --- | ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1   | [VISION_AND_PRINCIPLES](VISION_AND_PRINCIPLES.md)       | What the system is for, brand roles, principles, what is out of scope                |
| 2   | [TOKEN_SPECIFICATION](TOKEN_SPECIFICATION.md)           | Colours with verified contrast, status colours, type, radius, shadows, focus, charts |
| 3   | [COMPONENT_INVENTORY](COMPONENT_INVENTORY.md)           | Component architecture, what already exists, migration strategy                      |
| 4   | [LAYOUT_AND_RESPONSIVE_UX](LAYOUT_AND_RESPONSIVE_UX.md) | The shell as built, breakpoints, target spec, open decisions                         |
| 5   | [ARCHITECTURE](ARCHITECTURE.md)                         | Technical assessment with evidence, boundaries, decisions                            |
| 6   | [MIGRATION_ROADMAP](MIGRATION_ROADMAP.md)               | Phases 0 to 7 with acceptance criteria, dependencies, risks, regression tests        |

Supporting: [FOUNDATION_AUDIT](FOUNDATION_AUDIT.md) (baseline results and findings), [QUALITY_GATES](QUALITY_GATES.md) (commands and manual checks).

## Relationship to existing documents

- `DESIGN.md` (repo root) is the current design reference and is closest to the live CSS. This folder extends it. Its Elevation section is stale (see [FOUNDATION_AUDIT](FOUNDATION_AUDIT.md) §4). It is updated in roadmap Phase 7.
- `docs/REDESIGN_PLAN.md`, `docs/GRACE_GIVING_REDESIGN_INVENTORY.md` and `docs/UX_AUDIT.md` are superseded by this folder and carry a notice. Nothing was deleted.
- `FRONTEND_SYSTEM_MAP.md`, `WCAG_22_AUDIT.md`, `UX_IMPROVEMENT_ROADMAP.md` and `FIGMA_DESIGN_SYSTEM_RULES.md` (repo root) are not changed. The Figma rules file states its own hex values are out of date.

Source of truth for token values stays `client/src/index.css`.
