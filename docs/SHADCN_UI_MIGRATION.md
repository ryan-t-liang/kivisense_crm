# Kivisense CRM shadcn/ui migration contract

Status: IMPLEMENTATION COMPLETE — DEPLOYED; FULL BUSINESS ACCEPTANCE REMAINS BLOCKED BY BASELINE TESTS
Branch: `refactor/shadcn-ui`
Audited baseline: `563d8adbe3c9ebdcca45d7fbdd2c5d633ae2647d`
Audit date: 2026-09-21
Release state: DEPLOYED BY STANDING USER AUTHORIZATION; LATEST PUBLICATION 2026-09-24
Published build: `shadcn-system-consistency-563d8ad-b6e4ccc58ba6` at `https://gridworks.cn/mockup/kivisensecrm/`

## 1. Decision

Replace the frontend component foundation with Tailwind CSS and source-owned shadcn/ui components while continuing from the existing React/Vite application. This is not a greenfield rebuild and does not introduce Next.js, a backend, a database, a second application, a new router, or a new state layer.

The migration changes UI implementation only. It preserves the existing hash routes, information architecture, feature boundaries, mock data, stores, LocalStorage namespaces and upgrade behavior, role and distributor scoping, recovery behavior, user-visible business copy, and business outcomes.

## 2. Verified baseline

The baseline is already a React 19 + TypeScript + Vite SPA. The 2026-09-21 source audit found:

| Surface                | Baseline fact                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------- |
| Application source     | 35 `.tsx`, 42 `.ts`, and 6 `.css` files under `frontend-react/src/`                 |
| UI imports             | 27 source/test files import `@douyinfe/semi-ui`                                     |
| Icon imports           | 14 source files import `@douyinfe/semi-icons`                                       |
| CSS coupling           | 38 `.semi-*` selector or `--semi-*` token references in source CSS                  |
| Runtime entry          | `main.tsx` loads the Semi React 19 adapter and Kivisense Semi theme                 |
| Shared UI              | `AppShell.tsx`, `CrmUi.tsx`, `ActivityTimeline.tsx` plus feature-local compositions |
| Major bounded contexts | Sales, Member & Brand, Dashboard, Marketing, Work, Management, Demo Auth            |
| Verification           | TypeScript lint, Vitest, Vite build, and repository browser QA scripts              |

Semi is therefore not isolated to a theme import. It owns primitives, overlays, tables, feedback, icons, tests, and CSS assumptions. The migration is complete only when those dependencies and assumptions are removed from runtime source, tests, packages, and generated lock state.

Historical shadcn work elsewhere in Git history is reference material only. This branch must be implemented and verified against the `563d8ad` application and its current product contracts; no old migration commit or archived screenshot proves this branch complete.

### Baseline gate status

The gates were run before any UI implementation change on 2026-09-21:

| Gate            | Result             | Evidence                                                                                                |
| --------------- | ------------------ | ------------------------------------------------------------------------------------------------------- |
| `npm run lint`  | PASS               | TypeScript project build completed with exit code 0                                                     |
| `npm run build` | PASS with warnings | Vite built successfully; inherited warnings report direct `eval` in `lottie-web` and chunks over 500 kB |
| `npm test`      | FAIL               | 5 of 23 files failed; 109 of 454 tests failed; 345 tests passed                                         |

The test failures are a pre-existing `563d8ad` baseline mismatch, not a shadcn/ui regression. A fixed-clock single-file rerun reproduced them. Examples include `createMarketingDemoState()` now returning five activities while an existing test expects four, session-scoped draw timing rejecting scenarios that still expect the former activity-level outcome, and changed Marketing metric labels/results. Do not relabel these failures as migration passes, delete the assertions, or update expected values without establishing which current product contract is authoritative. Browser QA was not run as a substitute for this deterministic failure.

Foundation work may isolate its own new tests, but final migration acceptance remains blocked until the inherited Marketing contract mismatch is resolved in a separately attributable change or explicitly accepted as a documented baseline exception.

### Migration result

The implementation completed locally on 2026-09-21 without changing the frozen product model:

| Gate              | Current result              | Evidence                                                                                                                                                                                                   |
| ----------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI foundation     | PASS                        | Tailwind CSS, `components.json`, source-owned shadcn/ui primitives, Radix behavior, Lucide icons, semantic tokens and the shared CRM composition layer are present                                         |
| Semi removal      | PASS                        | No Semi package, adapter, theme, import, `.semi-*` selector or `--semi-*` token remains in runtime source, tests, QA selectors or lock state                                                               |
| `npm run lint`    | PASS                        | TypeScript project build completed after full dependency removal                                                                                                                                           |
| `npm run build`   | PASS with warning           | Vite production build completed; the remaining warning is the existing application chunk-size warning. CSS output fell from about 767 kB at the mixed-foundation checkpoint to about 123 kB after removal  |
| Migrated UI tests | PASS                        | 35 focused shared UI, overlay and store tests plus 3 display-locale tests passed                                                                                                                           |
| `npm test`        | FAIL, unchanged failure set | 5 of 24 files failed; 109 of 458 tests failed; 349 passed — the same 109 inherited Marketing failures, with the new locale and composition tests passing                                                        |
| Browser smoke     | PASS for covered scope      | Demo login, all 14 main routes, Chinese/English persistence, business-store isolation, 1440 px and 390 px overflow checks, and console/request errors passed locally and against the published HTTPS build |
| Release gate      | BLOCKED                     | The inherited Marketing business-contract mismatch prevents the required deterministic clean gate; it was not weakened or folded into this UI migration                                                    |

No screenshot or QA archive was written into `artifacts/`; the existing evidence archive remains preserved and untracked.

### 2026-09-22 composition conformance audit

The current implementation follows the official shadcn open-code composition model instead of treating installed files as proof of adoption. The detail-state refinement described below is included in the published build above.

| Pattern    | Repository composition                                                       | Product use                                                                                      |
| ---------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Login      | `Card + Field + Input + Button`                                              | Controlled Kivisense demo authentication with field-level invalid state                          |
| Sidebar    | `SidebarProvider + Sidebar + SidebarGroup + SidebarMenu + SidebarRail`       | Grouped CRM navigation, counts, collapse and mobile Sheet behavior                               |
| Tabs       | `Tabs + TabsList + TabsTrigger + TabsContent + Card`                          | Dashboard views and record detail workspaces; each active panel has a real Card boundary          |
| Date       | `Field + Popover + Calendar + Button`                                        | Shared single-date, date-time and two-month range pickers; one month on mobile                   |
| Pagination | `Pagination + PaginationContent + PaginationLink + Previous/Next + Ellipsis` | Shared CRM tables, localized navigation and optional rows-per-page control                       |
| Validation | `Field data-invalid + control aria-invalid + FieldError`                     | Login, shared Marketing fields and required Contact fields; only after a real validation failure |
| Choice     | `FieldLabel + horizontal Field + RadioGroupItem`                             | Marketing activity, participation and lottery-scope choices                                      |
| Switch     | `FieldLabel + horizontal Field + Switch`                                     | Explained Marketing boolean settings; compact table switches remain compact                      |
| Skeleton   | Structure-matched shadcn `Skeleton`                                          | Generic loading plus contact-card loading layout                                                 |
| Summary    | Shared `SummaryStrip` with adjacent 1px borders                               | Key Deal and Organization context without decorative grey gaps                                   |
| Chart      | `ChartContainer + ChartTooltip + LineChart`                                  | Interactive metric selector and drilldown-preserving Dashboard trends                            |
| Metric help | `CircleHelp + Tooltip + Popover`                                             | Hover summary and click-through calculation logic for Dashboard KPI, trend, distribution and table metrics |

The audit also confirmed that every runtime `date` / `datetime-local` use passes through the shared CRM `Input`, which renders the Calendar composition rather than a native date control. Generated sample-only block files were removed. `artifacts/` remains untouched.

## 3. Frozen scope

The following are out of scope unless separately authorized:

- CRM types, relationships, state transitions, validation, calculations, permissions and data visibility;
- mock records, record identifiers, demonstration timestamps and business copy;
- LocalStorage keys, schemas, backup/upgrade behavior, reset boundaries and corruption recovery;
- hash routes, direct-detail authorization behavior, Demo login/session behavior and redemption-surface isolation;
- Marketing allocation, booking, draw, award, redemption, pickup and audit invariants;
- test assertions about business behavior or persisted final state;
- backend, database, server authentication, deployment or infrastructure work.

`artifacts/` is a preserved local evidence archive. The migration must not delete, move, rewrite, stage or regenerate it. New evidence, when requested, must use a new timestamped directory.

## 4. Target foundation

The approved UI stack is:

- React, TypeScript and Vite;
- Tailwind CSS with Kivisense semantic CSS variables;
- shadcn/ui component source stored in `frontend-react/src/components/ui/`;
- Radix primitives used by shadcn/ui components;
- `lucide-react` for interface icons;
- Recharts for existing charts;
- TanStack Table only for headless table state that the current product actually needs;
- Sonner for shared transient notifications if the implementation uses shadcn's toast recommendation;
- `class-variance-authority` and the current shadcn `cn` utility for component variants and class composition.

shadcn/ui is source code owned by this repository, not a visual theme package. Generated components must be reviewed and adapted through semantic tokens. Do not edit third-party package output, paste minified component code, or create a local wrapper whose implementation still renders Semi.

Target ownership:

```text
frontend-react/
├── components.json
└── src/
    ├── components/
    │   ├── ui/       # shadcn/ui primitives; no CRM domain state
    │   └── crm/      # shared CRM compositions and product patterns
    ├── features/         # bounded-context composition and behavior
    ├── lib/utils.ts      # cn() and UI-neutral helpers
    └── styles/           # semantic tokens and product-only layout/composition
```

## 5. Design and implementation rules

1. Preserve the Kivisense visual language defined in `DESIGN_SYSTEM.md`; do not ship default shadcn demo styling.
2. Reuse a `components/ui` primitive before creating another primitive. Reuse a `components/crm` pattern before creating a feature-local copy.
3. Keep domain state and persistence in the existing stores. UI primitives cannot import mock data, stores or feature types.
4. Keep feature behavior in its existing bounded context. A visual migration cannot move Sales, Member or Marketing records into a shared generic store.
5. Use semantic tokens for brand, surface, text, border, focus and status colors. Avoid arbitrary color utilities that duplicate the palette.
6. Preserve compact desktop density. Do not introduce oversized cards, large whitespace, gradients, glass effects, decorative shadows, pill-heavy status treatment or a generic dashboard template.
7. Preserve accessible names and keyboard behavior. Dialog, AlertDialog, Sheet, DropdownMenu, Select, Tabs, Tooltip and Popover must retain managed focus and Escape behavior appropriate to the existing task.
8. Use semantic HTML for typography and structure. Do not replace `Typography` with a second typography component API.
9. Runtime source, tests and QA automation cannot depend on Semi directly, through a compatibility component, or through legacy implementation selectors.
10. Do not change tests from durable role, label, text and persisted-state assertions to Tailwind classes or Radix implementation attributes.
11. Editable controls use the normal white surface; grey surfaces are reserved for actual disabled or read-only state. Every required-field failure uses `Field data-invalid`, control `aria-invalid` and a local `FieldError`.
12. Tabs in record workspaces are compact and content-sized. Select, Combobox, MultiSelect, DropdownMenu and Command popups must have a bounded height, vertical scrolling and a reachable last item.
13. A detail information card is not complete until authorized users can open a working edit Sheet and persist the supported fields. Build success and primitive presence are not page acceptance.
14. Browser acceptance must exercise real detail records, non-default tabs, edit sheets, validation failures, long option lists, Chinese and English, and desktop/mobile overflow; screenshots of only the default route are insufficient.

## 6. Primitive mapping

| Semi baseline                      | Target                                                                                                               |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Avatar`                           | shadcn `Avatar`                                                                                                      |
| `Banner`                           | shadcn `Alert` plus a CRM recovery/permission composition                                                            |
| `Button`                           | shadcn `Button`                                                                                                      |
| `Dropdown`                         | shadcn `DropdownMenu`                                                                                                |
| `Empty`                            | shared CRM `EmptyState` built from semantic HTML and `Button`                                                        |
| `Form`                             | existing controlled state with shadcn `Label`/field primitives; do not change data ownership                         |
| `Input`, `InputNumber`, `TextArea` | shadcn `Input` / `Textarea` with product validation composition                                                      |
| `Modal.confirm`                    | shadcn `AlertDialog` controlled by React state                                                                       |
| `Modal`                            | shadcn `Dialog`                                                                                                      |
| `Radio`, `RadioGroup`              | shadcn `RadioGroup`                                                                                                  |
| `Select`                           | shadcn `Select`; use Combobox only for searchable entity selection                                                   |
| `SideSheet`                        | shadcn `Sheet` with shared CRM header/body/footer composition                                                        |
| `Skeleton`                         | shadcn `Skeleton`                                                                                                    |
| `Switch`                           | shadcn `Switch`                                                                                                      |
| `Table`                            | shadcn `Table`; add TanStack Table only where sorting/filtering/pagination/selection requires it                     |
| `Tabs`, `TabPane`                  | shadcn `Tabs`                                                                                                        |
| `Tag`                              | shadcn `Badge` through a semantic CRM status mapping                                                                 |
| `Toast`                            | shared Sonner calls with the existing success/warning/error meaning                                                  |
| `Tooltip`                          | shadcn `Tooltip`                                                                                                     |
| `Typography`                       | semantic `h1`-`h6`, `p`, `span`, `small` and shared CRM text classes                                                 |
| `Upload`                           | accessible native file input composed with shadcn controls; preserve current file validation and object-URL behavior |
| Semi Icons                         | `lucide-react` equivalents with accessible names on icon-only controls                                               |

## 7. Migration phases

Each phase is a reviewable vertical slice. Implementation phases 0–6 are complete; final acceptance remains blocked by the deterministic baseline recorded above.

### Phase 0 — governance

- Replace obsolete Semi-first repository instructions.
- Make the design system, architecture, repository Skill, README and this contract agree.
- Record the audited baseline and preservation boundary for `artifacts/`.

Exit: COMPLETE. Normative documents contain no instruction to add or prefer Semi; historical evidence remains unchanged and clearly non-normative.

### Phase 1 — foundation

- Add Tailwind, `components.json`, `cn()`, semantic tokens and the required shadcn/ui primitives.
- Establish `components/ui/` and `components/crm/` ownership.
- Replace runtime adapter/theme loading only when every rendered route has the styles it needs during the transition.
- Add primitive-level accessibility and behavior tests where existing coverage is insufficient.

Exit: COMPLETE. The foundation builds independently and has no domain dependency.

### Phase 2 — shared shell and CRM compositions

- Migrate AppShell, navigation, topbar, user/scope controls, confirmation flows and shared feedback.
- Migrate PageHeader, FormSheet, status, entity cells, loading/empty states, detail workspace, side sections, data lists and activity timeline.
- Replace shared CSS selectors with semantic tokens and owned composition styles.

Exit: COMPLETE for implementation and covered browser smoke. Shared components have no Semi imports; shell routing and responsive overflow checks passed. Destructive reset confirmation was not executed because the evidence archive and browser state were preserved.

### Phase 3 — Sales, Work, Catalog, Management and Auth

- Migrate Leads, Deals, Contacts, Organizations, Products, Tasks, Distributors, Users, Settings and Login.
- Preserve direct-route authorization, record relationships, create/edit behavior, attachments and LocalStorage outcomes.

Exit: COMPLETE for implementation. Every route family is free of Semi imports/selectors; focused migrated tests and the all-route browser smoke passed.

### Phase 4 — Member, Dashboard and charts

- Migrate Member Customers, Brand Members, Purchase Intents and the three Dashboard views.
- Preserve independent member storage/reset behavior, scope rules, fixed snapshot semantics, drilldowns and chart calculations.

Exit: COMPLETE for implementation. Member and Dashboard routes are free of Semi imports/selectors and rendered successfully in the all-route browser smoke.

### Phase 5 — Marketing and redemption

- Migrate Marketing list, overview, editors, sessions, prizes, codes, records, pickup, draw, booking, participant details and the independent redemption surface.
- Preserve nested overlay rules, activity/session lottery scope, immutable facts, capacity, code allocation and all persistence invariants.

Exit: IMPLEMENTATION COMPLETE; DETERMINISTIC ACCEPTANCE BLOCKED. Marketing source/tests contain no Semi imports or `.semi-*` assumptions. The inherited business assertions remain unchanged and still report the exact 109-failure baseline.

### Phase 6 — removal and final review

- Remove `@douyinfe/semi-ui`, `@douyinfe/semi-icons`, `@semi-bot/semi-theme-kivicrm` and their lockfile graph.
- Remove the React 19 adapter import, Semi token aliases, `.semi-*` selectors and obsolete compatibility code.
- Update selectors in QA scripts to accessible product contracts.
- Run the complete deterministic and browser gates, capture new review evidence when requested, and audit the final diff.

Exit: REMOVAL COMPLETE; FINAL VERDICT `BLOCKED`. Runtime/test/package residual scans are zero and the covered 1280/390 browser views have no document-level horizontal overflow. A clean business-regression gate is unavailable because the baseline deterministic suite is already red.

## 8. Verification gates

At every implementation phase:

```bash
npm run lint
npm test
npm run build
git diff --check
```

Run the browser suites relevant to the changed slice against a frozen preview build. Validate at 1440, 1280 and 1024 pixels; validate the independent redemption surface at its supported narrow viewport. Browser success must include no unexpected console errors, page errors, failed application requests or document-level horizontal overflow.

Residual scans at final removal:

```bash
rg -n '@douyinfe/semi-ui|@douyinfe/semi-icons|@semi-bot/semi-theme-kivicrm|semi-ui/react19-adapter' frontend-react package.json package-lock.json
rg -n '\\.semi-|--semi-' frontend-react/src qa
```

Historical acceptance and issue documents are excluded from residual-source failure because their Semi references describe the implementation that was actually tested at that time.

## 9. Reporting and release gate

Keep deterministic/type/unit/build results separate from browser results. Missing browser coverage is not a pass. Archived evidence from another commit or earlier migration is not current evidence.

The migration may be committed to its feature branch only when the user requests that handoff. It must not modify `main`, merge, force-push, publish or deploy without explicit authorization.

On 2026-09-21, the user explicitly authorized one static publication of the current shadcn/ui migration worktree to `https://gridworks.cn/mockup/kivisensecrm/`. That authorization was limited to that publication. It did not authorize a commit, branch push, `main` change, merge or force-push. The release metadata recorded baseline HEAD `563d8adbe3c9ebdcca45d7fbdd2c5d633ae2647d`, branch `refactor/shadcn-ui`, build ID `shadcn-563d8ad-5c223a4125db`, and the dirty-worktree source fingerprint.

On 2026-09-22, the user explicitly requested a Chinese / English switch and publication to the same address. Build `shadcn-i18n-563d8ad-de3b4a986c2f` replaced the public static directory through a backup-first atomic switch; the previous directory remains at `/var/www/gridworks/mockup/kivisensecrm.prev-shadcn-i18n-563d8ad-de3b4a986c2f-20260922T035716Z`. Public `release.json`, HTML build marker, JS/CSS checksums, all 14 English routes, locale persistence, business-store isolation, console/request errors, and 1440/390 px overflow checks passed against HTTPS. This publication did not create a commit, push the branch, modify `main`, alter backend/infrastructure, or delete `artifacts/`.

Later on 2026-09-22, the user explicitly authorized publication after the bilingual copy audit and Organization contact-card refinement. Build `shadcn-bilingual-563d8ad-bfd47fb5443b` replaced the public static directory through the same backup-first atomic switch; its rollback directory is `/var/www/gridworks/mockup/kivisensecrm.prev-shadcn-bilingual-563d8ad-bfd47fb5443b-20260922T045256Z`. Public `release.json`, HTML marker, JS/CSS SHA-256 values, 20 routes in each locale, the Chinese and English Create Lead sheet, locale/business-store isolation, Organization contact cards, console/request errors, and desktop/mobile overflow checks passed against HTTPS. Proper names, organizations, products, IDs and entered CRM values remain source data rather than translated interface copy. This publication also created no commit or push, did not modify `main`, and preserved all 4,001 files under `artifacts/`.

After a screenshot exposed untranslated controls inside the non-default Deal tabs, build `shadcn-bilingual-tabs-563d8ad-e00f3aab2e9f` extended the gate beyond default route states. The public check opened all eight Deal detail tabs in both locales plus the email, call and task sheets; it verified localized tab labels, record actions, side sections and seeded system-activity labels while preserving CRM names, organizations, products and entered content. The 20-route bilingual gate also passed again against HTTPS. The prior public directory remains recoverable at `/var/www/gridworks/mockup/kivisensecrm.prev-shadcn-bilingual-tabs-563d8ad-e00f3aab2e9f-20260922T052249Z`; no commit, push, `main` mutation or `artifacts/` deletion occurred.

On 2026-09-22, the user explicitly authorized publication after the full shadcn composition and governance audit. The first candidate exposed two newly added Dashboard chart strings that were only partially translated; exact locale pairs and regression assertions were added before the final build `shadcn-governed-563d8ad-b773fdddb64a` replaced it. Public `release.json`, HTML marker and JS/CSS SHA-256 values matched; 20 routes per locale, all eight Deal tabs per locale, the Create Lead sheet, Organization contact cards, desktop/mobile overflow, console errors, request failures and business-store isolation passed against HTTPS. The user then explicitly retired the Sowind production/test stacks, the Kivisense CRM UAT backend and database, their releases/backups/routes/images/volumes, all static rollback directories, and the AI voice interpreter service. Only the current static Kivisense CRM prototype remains for this product, so no server-side CRM rollback directory remains. ProjectAI services were preserved. No commit, branch push or `main` mutation occurred, and all 4,001 local `artifacts/` files remain preserved.

Later on 2026-09-22, build `shadcn-detail-review-563d8ad-bec17250e4a4` completed the real-state detail review. It added working Lead, Deal, Contact and Organization editors; field-local invalid states; white editable Select surfaces; bounded scrollable option lists; compact content-width record Tabs; border-only SummaryStrip dividers; a 320px detail information rail; simplified Marketing participant progress; and complete Chinese/English interface copy for the reviewed states. The repository now includes `qa/shadcn-detail-browser-qa.mjs` as a permanent gate. Locally and against HTTPS, 10 real detail routes, edit Sheets, Create Lead validation and long product-interest options passed at desktop/mobile sizes; the separate 20-route bilingual gate also passed without console or request errors. Public HTML metadata and JS/CSS SHA-256 values matched `release.json`. The transient previous static directory was removed after successful verification, consistent with the user's earlier server-cleanup direction, so it is not recoverable from the server. No commit, branch push or `main` mutation occurred, and the 4,001 local `artifacts/` files remain preserved.

Later on 2026-09-22, the user explicitly authorized publication of the Dashboard date, metric-definition and complete member-seed refinement. Build `shadcn-dashboard-metrics-563d8ad-d7a475ea49a8` replaced the public static directory through an atomic switch. Every business metric now exposes bilingual hover help and a click-through calculation popover; the Dashboard uses the composite shadcn date-range picker with presets and two visible desktop calendars; incomplete member records are replaced by a fresh complete prototype seed instead of being presented as business metrics. Public `release.json`, HTML build marker and JS/CSS SHA-256 values matched. The Dashboard gate and the 10-route detail gate both passed against HTTPS, including bilingual, desktop/mobile, date-picker, role-guard, console, request and horizontal-overflow assertions. The transient previous static directory was removed only after those checks passed and is not recoverable from the server. No commit, branch push or `main` mutation occurred, and all 4,131 local `artifacts/` files remain preserved.

The date-picker claim in that gate was a false positive: it checked only that two calendar panels, populated dates and enabled actions existed, so it missed duplicate visible outside-month dates and did not compare the visual range modifiers with the input values after arbitrary clicks. Build `shadcn-date-interaction-fix-563d8ad-f7ec24fe955e` corrected the component by disabling outside-month days and using React DayPicker's controlled `resetOnSelect` behavior. The permanent Dashboard gate now executes forward and reverse two-click selections, verifies first-click reset, unique visible dates, exactly one visual range start/end matching the inputs, no selected days left in the preceding month, Cancel rollback and Apply persistence. Those assertions passed locally and against HTTPS; an additional visible-browser check reproduced the reported `2026-09-01 — 2026-09-17` path with exactly 17 selected dates. The incorrect public build and its transient server copy were removed after verification. No commit, push or `main` mutation occurred, and all 4,170 local `artifacts/` files remain preserved.

Deployment does not convert the inherited failing Marketing business suites into acceptance passes; full business acceptance remains blocked until those baseline failures are resolved or separately dispositioned.

On 2026-09-24, build `shadcn-lead-information-tabs-563d8ad-9d5984538bd2` tightened the Lead detail information hierarchy and record-workspace composition after direct screenshot review. The header now presents three explicit fields in order: Lead description, counterparty customer name and organization. Personal-customer Leads use one shadcn `Card` with `Avatar`, `Badge` and `DataList` rather than duplicated generic side cards, and the loading state mirrors that final card with shadcn `Skeleton`. Record workspaces and Dashboard view switching now use the default shadcn `TabsList` / `TabsTrigger` surface, while every active `TabsContent` owns a real `Card` with `CardHeader`, `CardTitle`, `CardDescription` and `CardContent`. The Dashboard adopts the relevant `dashboard-01` composition principles—shared Tabs, section Cards, charts and data views—without importing its unrelated demo data-table and drag-and-drop dependencies. Lead descriptions are persisted as optional CRM data and remain backward-compatible with existing browser state. Public-network QA also exposed and fixed a mobile-only loading-state overflow: the Lead header Skeleton now follows the responsive final grid and wraps its three context placeholders. TypeScript, the production build and 135 focused tests passed; the detail gate passed against 10 public routes and the complete Dashboard gate passed against public HTTPS, including bilingual content, personal-Lead creation and reload, all eight active Tab Cards, desktop/mobile overflow, date interactions, role guards, console errors and failed requests. Public JS/CSS hashes matched `release.json`. Both transient deployment directories were removed after successful verification, leaving only `kivisensecrm`. This release remains static-only and preserves Contact 1:N Lead, RBAC, the current business stores and all local `artifacts/` evidence.

Later on 2026-09-24, build `shadcn-lead-list-fields-563d8ad-c41288b557dd` corrected the Lead-list surface that the prior detail-only refinement had left unchanged. The first three business columns are now Lead name/description, customer name and organization. Customer identity has its own avatar cell with role or email context, the Lead cell uses the persisted description instead of duplicating the customer name, organization names open the Organization record, and personal Leads explicitly show no linked organization. Search now includes the Lead description. The loading table is a structure-matched shadcn `Table` plus `Skeleton` composition, including a dedicated customer identity placeholder, rather than a generic block. The permanent detail browser gate now reloads the application to observe that transient loading state, verifies seeded and newly created personal Leads at exact column positions, asserts Chinese and English headers, persistence, all ten detail routes and desktop/mobile overflow, and rejects console or network errors. TypeScript, the production build, 105 focused tests and the frozen-preview browser gate passed before publication. The first static candidate was immediately rolled back when the public gate proved it had been built before the final singular English Organization label; the application was rebuilt, frozen and republished under the final build ID above. That final package then passed the same gate against public HTTPS, and its HTML build marker plus JS/CSS hashes matched `release.json`. Both exact transient server directories were removed after verification and are not recoverable from the server. This remains a frontend-only static release; Contact 1:N Lead, RBAC, stores and local `artifacts/` remain preserved.

Later on 2026-09-24, build `shadcn-lead-description-only-563d8ad-105e80047261` removed the redundant user-facing Lead-name task. Create and Edit now expose one required Lead Description field; the existing required internal `Lead.name` remains only as a compatibility key and is derived deterministically from the normalized description, so salespeople never have to invent or maintain it. The Lead list displays only the description in its first business column, followed by customer identity and organization, and Lead details use the description as the record heading without repeating it in the context strip. The structure-matched loading table preserves the same column order and keeps the customer identity Skeleton. The frozen package and the final public HTTPS deployment both passed TypeScript, production build, 105 focused tests, the ten-route detail/create/persistence/bilingual/mobile gate, and the RBAC/conversion/token gate; public HTML/release metadata and JS/CSS hashes matched the frozen package. The RBAC test was also corrected to inspect the actual shadcn record Card rather than the intentionally transparent Tabs root. The exact transient rollback directory was removed after public verification and is not recoverable from the server. This remains a frontend-only static change and preserves IDs, Contact 1:N Lead, RBAC, conversion links, stores and local `artifacts/`.

On 2026-09-23, the user gave standing authorization to publish each completed and currently verified adjustment to the same Kivisense CRM static prototype address. Each release must still run proportionate deterministic and browser checks and record its public provenance. The authorization does not extend to commits, pushes, `main`, backend or database services, infrastructure, or deletion of `artifacts/`.

Later on 2026-09-23, build `shadcn-product-catalog-563d8ad-da99e6c08bc3` replaced the public static prototype through an atomic switch. The Catalog now separates reusable product-master fields, sellable editions and pricing, per-product custom-field definitions and edition-specific values. Kivicube demonstrates four editions using the current official pricing structure; Kiviview and KiviStudio retain their own schemas instead of inheriting Kivicube-only fields. Customer purchases are persisted as subscriptions with start/expiry dates, status, renewal stage, internal owner, counterparty contact and auto-renew metadata. Active subscriptions expiring within 30 days, plus overdue subscriptions, appear in a renewal queue and can create a deduplicated open Sales task. The permanent `qa/product-catalog-browser-qa.mjs` gate verifies the renewal task, custom-field persistence, customer-purchase persistence/reload, bilingual copy and mobile overflow. It and the 10-route detail gate passed against the frozen build and public HTTPS release with no console or request errors; JS/CSS hashes matched `release.json`. Focused Catalog/store/demo-data tests passed 100/100, while the unchanged inherited Marketing baseline remains 109 failures among the full 470 tests. Both transient static rollback directories were removed only after public verification, leaving only the current `kivisensecrm` directory. No commit, branch push, `main` mutation, backend/database change or `artifacts/` deletion occurred; all 4,170 local artifact files remain preserved.

Later on 2026-09-23, build `shadcn-lead-detail-563d8ad-2ae52ed4f0b4` aligned the Lead creation, conversion and record-detail workflows with the reviewed CRM contract and the shared shadcn token layer. Distributor users now receive their permission-derived team as a locked value, while HQ users retain an editable team selector. The counterparty contact flow distinguishes the customer from the internal sales owner, supports quick contact creation, and exposes only the three product masters. Lead conversion now persists customer type, counterparty contact, sales owner, product, priority, expected close date, initial stage, requirement summary/detail and conversion note. The shared detail shell uses shadcn Card, Separator, Tabs and form primitives with the canonical card, border, foreground, muted-foreground and radius tokens; dynamic CRM values are explicitly excluded from interface translation. The permanent Lead/RBAC/conversion gate and the 10-route detail gate passed locally and against public HTTPS, including Chinese/English copy, shadcn Calendar behavior, persisted reload, desktop/mobile overflow, console errors and request failures. Public `release.json` and JS/CSS SHA-256 values matched the frozen build. The 4,170 pre-existing artifact files were preserved and nine new online evidence files were added. No commit, branch push, `main` mutation, backend/database change or production service change occurred.

The previous statement that the Lead detail page was fully normalized was too broad: code review after a user screenshot found that the record Tabs still entered through the legacy CRM compatibility wrapper, a universal focus outline stacked on top of the shadcn focus ring, and substring replacement rendered `UNQUALIFIED` as `UN已确认`. Build `shadcn-lead-detail-native-563d8ad-7493c859290b` corrects those findings. Record workspaces now compose `Tabs`, `TabsList`, `TabsTrigger` and `TabsContent` directly; the back action is a shadcn Button; activity entries directly use shadcn Card, CardHeader, CardContent, Avatar, Badge and Empty primitives; and token translation handles complete status values. The permanent detail gate now asserts direct shadcn slot composition, a single accessible keyboard focus ring, and absence of partial status translation. TypeScript, build and 108 focused tests passed. Both browser gates passed locally and against public HTTPS across ten detail routes, bilingual copy, RBAC, persistence, mobile overflow, console errors and request failures. Public asset hashes matched `release.json`; the online evidence set added ten files without deleting earlier artifacts.

On 2026-09-26, build `shadcn-system-consistency-563d8ad-b6e4ccc58ba6` completed the requested cross-system consistency pass. Last Activity and Created Time now use a locale-aware seconds-level formatter (`yyyy/MM/dd HH:mm:ss` in Chinese and an English month form in English). Contact creation and editing now include organization position, country/region and preference/notes fields with Chinese interface labels. Every top-level list resolves full-record and related-record values through the shared full-field matcher; Marketing participation and booking lists use the same rule. Lead detail now exposes the customer's confirmed product masters and legacy capability interests in a shadcn Card immediately below the customer context. Contact and Organization workspaces use the shared default shadcn Tabs surface and shadcn Card panels, matching Lead and Deal. Filter controls are 2px smaller, PageHeader and record-panel boilerplate descriptions are removed, and the Dashboard keeps the adopted `dashboard-01` structure of Tabs, section Cards, chart and data views. TypeScript, production build and 50 focused tests passed. The inherited Marketing business baseline remains separately reported at 365 passing and 109 failing assertions. The ten-route detail gate and complete Dashboard gate passed locally and against public HTTPS, including Chinese/English date formats, Contact fields, hidden-field search, product summary, Tabs/Card composition, date interactions, role guards, desktop/mobile overflow, console errors and failed requests. Public HTML metadata and JS/CSS SHA-256 values match `release.json`. The exact transient rollback directory was removed after successful public verification, leaving only `kivisensecrm`; the removal is not recoverable from the server. No commit, branch push, `main` mutation, backend/database change or deletion of existing local evidence occurred; new browser evidence brought the local `artifacts/` count to 4,318 files.
