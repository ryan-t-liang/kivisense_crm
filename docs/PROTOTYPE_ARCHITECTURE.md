# Kivisense CRM prototype architecture

This repository is intentionally frontend-only. `frontend-react/` contains the application; the root package delegates development, test, lint, and build commands to that workspace.

This document defines technical and product boundaries. It is not a UI specification. Visual and interaction decisions belong only to [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## Source boundaries

- `src/mock/`: canonical demo datasets and explicitly identified presentation fixtures.
- `src/stores/`: React state, scoped selectors, LocalStorage persistence, reset and recovery behavior.
- `src/types/`: product model contracts.
- `src/features/`: product modules and their UI composition.
- `src/i18n/`: display-only locale state, JSX text localization and the `kivisense-ui-locale` preference. It must not translate or rewrite persisted business values.
- `src/components/ui/`: source-owned shadcn/ui primitives. These components contain reusable interaction and accessibility behavior but no CRM domain state.
- `src/components/crm/`: shared CRM shell, record, list, table, form and feedback compositions built from `components/ui/`.
- `src/components/`: shared application compositions retained at their established imports; new primitives and CRM-wide patterns belong in the two owned boundaries above.
- `src/styles/`: Kivisense semantic tokens and product-specific composition. Tailwind utilities and shadcn/ui tokens are the target foundation; global CSS must not recreate component-library behavior.

The component-foundation migration is governed by `SHADCN_UI_MIGRATION.md`. Commit `563d8adbe3c9ebdcca45d7fbdd2c5d633ae2647d` is the audited historical Semi baseline; current runtime source uses the source-owned shadcn/ui foundation. Foundation work may change component implementation, styling and accessibility wiring, but it must not change the source boundaries above, hash routes, store ownership, LocalStorage schemas, selectors, reset/recovery behavior, or the bounded-context rules in this document.

The prototype must not add a backend, database, server authentication, SMTP/IMAP integration, server-side RBAC, queues, migrations, or deployment infrastructure. Role, distributor and brand isolation are frontend product simulations enforced by scoped stores and actions.

The standalone login page is a frontend Demo session only. It validates the bundled fictional accounts and a shared Demo password in the browser, stores only the selected user id in its own LocalStorage key, and does not claim production authentication or security.

## Sales

The canonical sales lifecycle is:

`Lead → Qualified → Convert to Deal → Won/Lost`

Contact is the customer-side person; Owner is the internal sales assignee. One Contact may be linked to multiple Leads. A personal Contact, Lead or Deal may have no Organization. An enterprise Lead or Deal must reference a Contact from the same Organization and distributor. The Create Lead flow may create a new Contact and its first Lead in one atomic store action, but it rejects an email or normalized phone number already used by another Contact in the same distributor scope.

Lead Source uses the shared channel taxonomy Website, Event / Trade Show, Partner Referral, Customer Referral, Paid Search / Social and Outbound Sales. “Other / Custom” is an input mode rather than a stored enum value: the user-entered source is persisted as business data and must not be translated.

Deals reference a Product and optional Add-ons. Activity is the shared history for Leads, Deals, Contacts and Organizations.

The Product catalog uses a generic two-level sales model. `Product` is the shared master record with brand, product code, category, delivery model, market, description and status. `ProductPlan` is a sellable edition with common billing-cycle, pricing-mode, currency, unit-price, audience and status fields. Each Product owns its own `ProductCustomFieldDefinition[]`; each Plan stores typed values against only that Product's definitions. Add-ons remain separately selectable capabilities and must not be overloaded as edition specifications. This product/pricing model is the explicit 2026-09-23 exception to the earlier no-monetary-fields scope: it adds catalog list prices only and does not add Deal amount, revenue, discount, quotation total or transaction value.

`CustomerSubscription` records an actual customer Contact (and optional Organization), Product edition, owner, distributor, contract dates, operational status, auto-renew setting and renewal stage. Expiry state is derived from the stored expiry date rather than duplicated. Active subscriptions due within 30 days, and overdue subscriptions not marked renewed, appear in the renewal queue. A renewal reminder becomes actionable only through `createRenewalTaskState`, which creates at most one open high-priority Sales task per subscription and links it to the Organization or personal Contact. Legacy Sales storage without Product plans/custom fields or customer subscriptions remains readable; defaults are adapted in memory and are persisted only on an explicit write.

Sales uses the `kivisense-crm-standalone-sales-v2` LocalStorage namespace on the standalone site. Valid existing records are not seed-merged or date-backfilled.

## Member and brand operations

Member operations is an additive bounded module under `src/features/member-operations/`. It uses:

- `src/types/member-operations.ts`;
- `src/mock/member-demo-data.ts`;
- `src/stores/member-operations-store.tsx`.

It mirrors four Sowind collections: `customer`, brand identity `user`, `user_profile`, and `user_purchase_intent`. The UI composes `user + user_profile`; it does not create a Membership entity.

`user.customer_id` and `user_purchase_intent.user_id` may remain `null`. Purchase-intent contact fields are independent historical snapshots and are not derived live from `user_profile`. Purchase Intents are not Sales Leads and never enter Deal conversion or sales analytics automatically.

Member operations uses the independent `kivisense-crm-standalone-members-v2` namespace. Its reset does not touch sales or marketing data.

## Dashboard

`#dashboard`, `#dashboard/sales`, and `#dashboard/members` share the read-only query layer in `features/dashboard/dashboard-model.ts`.

The query order is:

1. authority scope;
2. business-specific filters;
3. a fixed Shanghai-time snapshot;
4. metrics, buckets and drilldown records from the same selected data.

Current stock, created-in-period cohorts and the current results of those cohorts remain separate. The Dashboard does not infer a historical funnel or actual-close events that the data does not contain.

## Marketing activities

Marketing is an independent frontend bounded context implemented by:

- `src/types/marketing.ts`;
- `src/mock/marketing-demo-data.ts`;
- `src/features/marketing/`;
- `src/stores/marketing-store.tsx`.

It does not add SQL tables and does not replace sales or member models. Marketing may reference existing member identities, but participation, bookings, chances, draws, awards, redemptions and audits remain marketing-owned records.

Participant task progress is an optional four-clue snapshot on the marketing participation. Its displayed overall status is derived from all four clues: only four completed clues produce “已完成”. It does not change activity booking, check-in, draw or prize-redemption status.

All writes pass through validated marketing actions and one persistence commit. Activity and prize bookings remain distinct. Award contents and assigned codes are immutable historical facts. Copying an activity creates fresh configuration identities without copying business records or allocated codes.

Activity-owned PickupSchedule configurations share pickup-slot capacity across explicitly linked prizes. They reuse MarketingSlot and PRIZE bookings; they are not a cross-activity scheduling service. Pickup actions validate changes on the same cloned marketing state before its single persistence commit. Legacy private prize slots are exposed through deterministic read-only schedule IDs, materialized only on an explicit configuration write. Historical bookings, awards and draw snapshots are not migrated in place.

Demonstration records are created only by the initial/reset seed. Activity detail selectors never inject fictional bookings or draws into an existing activity; a new empty activity remains empty.

Explicit exception authorized on 2026-09-20: `mock/marketing-showcase-data.ts` adds one independent, versioned demonstration activity (200 ACTIVITY bookings and 200 persisted draws). A manager's loader adds it only once, validates the combined state and checks the original storage value before saving. It does not replace or amend any existing activity, customer, record, or timestamp; corrupt storage is untouched. The original seed and ordinary empty-activity behavior remain unchanged.

Lottery scope is selected once at activity creation: ACTIVITY uses one activity prize pool; SESSION uses only the participant's booked session pool. Missing, omitted or disabled session entries never fall back to activity probabilities. Scope cannot be switched in the same activity. Pre-scope local records with explicit session rows use SESSION uniformly; other records use ACTIVITY. This is a read adapter, not a rewrite of historical draws, awards or snapshots. A previously mixed legacy activity may therefore have unconfigured sessions which must be configured before further draws. Session mode currently requires reservation participation to identify a unique session. Activity information, booking rules and activity slots are edited together in one validated save; lottery timing/limits can be edited separately.

The marketing store uses `kivisense-crm-standalone-marketing-v2` with schema version 2. Safe V1 conversion preserves the exact source string at `kivisense-crm-standalone-marketing-v2:backup-v1`; unknown, corrupt or conflicting data is preserved rather than silently replaced. Marketing reset changes only the primary marketing namespace.

Frontend role, randomness, capacity and persistence checks demonstrate product behavior. They are not production concurrency, security or backend guarantees.

Detailed marketing field and business contracts remain in `MARKETING_ACTIVITY_MODULE.md` and `MARKETING_RECORD_FIELDS.md`. Their page descriptions and historical acceptance notes do not define the Design System.

## Routing and display-only compatibility

The authenticated shell has two display workspaces. Sales CRM contains the Sales Overview, Sales records and Management routes; its former Tasks navigation is no longer exposed. Member Marketing CRM contains the Member Operations Overview, Group Customers, Brand Members, Purchase Intents and Marketing Activities. Switching the top-level tab changes the visible navigation only; it does not merge stores or move records between bounded contexts. Member Marketing CRM remains HQ-only. `#dashboard` resolves directly to Sales Overview and `#dashboard/members` belongs only to Member Marketing CRM; the former combined Business Overview is not exposed.

HQ_ADMIN may create distributors with a free-form name and code. Country and region use linked, source-owned shadcn/ui Select controls backed by a global country and first-level administrative subdivision dataset; changing country clears the region and the Sales store rejects a region outside the selected country. Countries without subdivisions use the country itself as their selectable region so every country remains usable. Legacy demo geography aliases remain readable and are normalized when edited. HQ_ADMIN may also manage all demo users across all distributors. DISTRIBUTOR_MANAGER may create, read, update and delete only non-HQ users in their own distributor. Distributor and user actions are enforced in the Sales store as well as the UI. The current actor cannot be deleted, and a user referenced by business or historical records cannot be deleted or moved to another distributor until those references are reassigned.

Products belongs to SALES after Organizations and retains its existing routes and HQ-only write permissions.

Brand display names are Kivisense for the raw `gp` scope and Kivicube for the raw `un` scope. The raw `gp` / `un` codes remain in stored data, permissions and scope logic. `utils/brand-display.ts` owns display-only mapping.

The global Chinese / English switch is also display-only. Chinese remains the default and preserves established business-object terms such as Lead, Deal and Customer. English localizes interface copy, dates and known demo labels while raw names, IDs, codes and user-entered values remain unchanged. Its `kivisense-ui-locale` LocalStorage key is independent from the Sales, Member and Marketing namespaces.

Direct detail routes apply the same visible authority boundaries as their parent lists. Legacy marketing routes may resolve to current records, but compatibility routing does not create new business objects or rewrite stored history.

## Persistence and reset invariants

Each workspace owns its LocalStorage namespace and resets only that namespace. Loaders preserve unknown or damaged data and surface recovery errors rather than manufacturing empty state.

Successful actions persist before publishing new React state. Store actions enforce actor and scope checks independently of whether a UI control is visible.
