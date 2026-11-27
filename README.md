# Kivisense CRM Design Prototype

Frontend-only, fully interactive CRM product prototype for product design, UX, sales-flow, dashboard, and distributor-operation iteration.

## Run

```bash
npm install
npm run dev
npm run build
```

The prototype uses React, TypeScript, Vite, Tailwind CSS, source-owned shadcn/ui components, Radix primitives, Lucide icons, Recharts, a shared mock dataset, and LocalStorage persistence. The `refactor/shadcn-ui` branch replaces the former Semi Design foundation without changing the product model. The checked-in dependencies and [migration contract](docs/SHADCN_UI_MIGRATION.md) identify the exact implementation and acceptance state; no API server or database is required.

## Product scope

- `Lead → Qualified → Convert to Deal → Won / Lost`
- HQ and distributor Demo Users with frontend-only data scoping
- Lead list/detail, Deal list/Kanban/detail, shared Activity and communication workspace
- Organizations, Contacts, Products/Add-ons, Tasks, Distributors, Users, and filterable Dashboard
- Mock email, comments, calls, tasks, notes, attachments, and Reset Demo Data
- Independent Sowind member/brand operations, three-view Dashboard and Activity-centered Marketing V2 (physical/virtual prizes, reservations and readonly business data)
- Marketing staff redemption is a separate frontend surface, not a CRM workbench; no backend or external coupon service
- Global Chinese / English display switch on Login and the authenticated Topbar; the preference is isolated from all business stores
- No price, revenue, discount, quotation amount, or other monetary fields

## Source layout

```text
frontend-react/
├── public/
├── src/
│   ├── app/
│   ├── components/
│   ├── features/
│   ├── i18n/
│   ├── mock/
│   ├── stores/
│   ├── styles/
│   ├── types/
│   └── utils/
├── package.json
├── tsconfig.json
└── vite.config.ts
```

The shared dataset lives in `frontend-react/src/mock/demo-data.ts`. The state store scopes records by the selected Demo User and writes mutations to `kivisense-crm-prototype-v1` in LocalStorage.

## UI foundation migration

The migration baseline is `563d8adbe3c9ebdcca45d7fbdd2c5d633ae2647d`. It is a component-foundation replacement, not a product redesign: routes, information architecture, stores, LocalStorage compatibility, role and distributor scope, and business behavior remain frozen unless separately authorized.

- `docs/DESIGN_SYSTEM.md` is the only normative visual and interaction document.
- `docs/SHADCN_UI_MIGRATION.md` records the audited baseline, target file boundaries, component mapping, phase sequence, and acceptance gates.
- `.agents/skills/kivisense-admin-design/SKILL.md` defines the repository UI working method.

Runtime source, tests and QA automation use the shared shadcn/ui foundation and contain no Semi imports, adapter/theme loading or Semi CSS selectors. Historical acceptance documents remain historical evidence and are not rewritten to imply that old runs used the new foundation.

## Verify

```bash
npm run lint
npm test
npm run build
```

For current browser QA, build first and keep `npm --workspace frontend-react run preview -- --host 127.0.0.1 --port 4174` running. Execute `npm run qa:browser`, `npm run qa:dashboard`, and `npm run qa:marketing` (the V2 runner) against that build; override the URL with `PROTOTYPE_BASE_URL` when needed. These tests use isolated mock-data browser contexts, not the user's browser storage.

Marketing opens at `#marketing`; per-activity tabs own configuration and business data. The separate staff surface is `#redemption/<credential>`. V1 marketing data upgrades in the existing namespace only after an exact raw backup; there is no automatic clearing. See `docs/MARKETING_ACTIVITY_MODULE.md` for the business contract and `docs/MARKETING_ACTIVITY_ACCEPTANCE.md` for historical evidence and limits.

`docs/DESIGN_SYSTEM.md` is the only normative visual and interaction document. Module specifications, acceptance records and QA artifacts do not define a separate Design System. The latest explicitly authorized static publication is the 2026-09-22 bilingual build recorded in the migration contract. It did not authorize a commit, branch push, `main` change, merge, or force-push; later publications require a new explicit request.
