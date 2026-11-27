# Kivisense CRM prototype instructions

This repository is a frontend-only, high-fidelity CRM product prototype. It must not add a backend, database, server authentication, mail server, queue, migration, or deployment architecture.

## Required reading and authority

Before frontend UI or UX changes, read these sources in order:

1. `docs/PROTOTYPE_ARCHITECTURE.md` for product, data, routing, persistence, and authorization boundaries.
2. `docs/DESIGN_SYSTEM.md` for the only normative visual and interaction rules.
3. `docs/SHADCN_UI_MIGRATION.md` for the active migration scope, phase order, component mapping, and verification gates.
4. `.agents/skills/kivisense-admin-design/SKILL.md` for the repository UI working method.

Module specifications define business behavior. Acceptance reports, QA evidence, issue logs, screenshots, and historical references describe evidence at a point in time; they do not override the architecture, design system, or migration contract.

## Active UI migration

`refactor/shadcn-ui` starts from commit `563d8adbe3c9ebdcca45d7fbdd2c5d633ae2647d`. Its target foundation is React, TypeScript, Vite, Tailwind CSS, source-owned shadcn/ui components, Radix primitives where required by shadcn/ui, Lucide icons, Recharts, and optional headless utilities explicitly approved in the migration contract.

New or changed UI must use the target foundation. Do not add Semi Design or Semi Icons usage, disguise Semi components behind compatibility wrappers, or copy shadcn markup without installing and owning the corresponding component source. Runtime source, tests and QA automation must not import `@douyinfe/semi-ui`, `@douyinfe/semi-icons`, the Semi React adapter, the Kivisense Semi theme, or depend on `.semi-*` / `--semi-*` selectors.

shadcn/ui supplies accessible primitives; it does not define the product. Preserve Kivisense density, hierarchy, restrained radii, semantic colors, table behavior, responsive behavior, and business interaction patterns from the design system. Before adding a primitive, check `frontend-react/src/components/ui/`; before adding a CRM composition, check the shared CRM components.

## Frozen product boundaries

Product data belongs in `frontend-react/src/mock/`; user changes belong in the frontend stores and their existing LocalStorage namespaces. Preserve routes, Demo authentication behavior, role and distributor scoping, reset/recovery behavior, and stored-data compatibility.

The canonical sales flow is `Lead → Qualified → Convert to Deal → Won/Lost`. Do not create an Opportunity module and do not add price, value, revenue, discount, quotation amount, transaction amount, or other monetary fields. Member operations and Marketing remain independent bounded contexts. Do not use a UI migration to change types, seed data, permissions, selectors, store actions, or business invariants unless the user separately authorizes that product change.

## Worktree and evidence safety

Preserve unrelated staged, unstaged, and untracked work. In particular, `artifacts/` is a local evidence archive: do not delete, move, rewrite, stage, or regenerate it as part of the shadcn/ui migration. Put any newly requested evidence in a new timestamped location without overwriting prior evidence.

Migrate in the phases defined by `docs/SHADCN_UI_MIGRATION.md`. At every phase boundary, run the relevant type, unit, build, residual-import, and browser gates. Update tests for the new accessible contract, not for implementation-only class names, and do not weaken business assertions to make the migration pass.

The initial migration request did not authorize deployment. A later explicit user request on 2026-09-21 authorized one static publication to `https://gridworks.cn/mockup/kivisensecrm/`, completed as build `shadcn-563d8ad-5c223a4125db`. On 2026-09-23, the user gave standing authorization to publish each completed adjustment to that same static prototype address after current verification. This standing authorization is limited to the Kivisense CRM static prototype: it does not authorize a commit, branch push, `main` change, merge, force-push, backend or database deployment, infrastructure changes, or deletion of `artifacts/`.
