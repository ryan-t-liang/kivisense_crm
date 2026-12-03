# Kivisense CRM prototype architecture

This repository is intentionally frontend-only. `frontend-react/` contains the application; the root package delegates development, test, lint, and build commands to that workspace.

This document defines technical and product boundaries. It is not a UI specification. Visual and interaction decisions belong only to [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## Lead category dictionary

Sales Lead classification is a shared frontend dictionary in the existing Sales LocalStorage namespace. Nine defaults are materialized idempotently when legacy state has no `leadCategories`. `OTHER` is a form-only option and never a dictionary record. New Leads store `leadCategoryId`, optional `leadCategoryOtherText`, and Product Catalog IDs in `standardProductIds`; legacy `productInterest` remains intact for storage and conversion compatibility. Only HQ Admin may mutate the dictionary; distributor roles have read access.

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

Organization is also the sole Sales enterprise-account model. Its optional `parentOrganizationId` forms an arbitrarily deep parent/child hierarchy without persisting derived levels or ultimate-parent fields. Store actions reject missing parents, self-links and cycles. HQ administrators may establish cross-distributor organization relationships, but the relationship never changes either organization's distributor, owner or access scope. Distributor users can select parents only from their own distributor; when an HQ-created parent sits outside their scope, the UI exposes only a restricted-parent indicator and never the parent identity or any related Contact, Lead, Deal or Activity data. Legacy Sales records without `parentOrganizationId` remain valid roots in the unchanged v2 LocalStorage namespace and state version.

The Product catalog uses a generic two-level sales model. `Product` is the shared master record with brand, product code, category, delivery model, market, description and status. `ProductPlan` is a sellable edition with common billing-cycle, pricing-mode, currency, unit-price, audience and status fields. Each Product owns its own `ProductCustomFieldDefinition[]`; each Plan stores typed values against only that Product's definitions. Add-ons remain separately selectable capabilities and must not be overloaded as edition specifications. This product/pricing model is the explicit 2026-09-23 exception to the earlier no-monetary-fields scope: it adds catalog list prices only and does not add Deal amount, revenue, discount, quotation total or transaction value.

Product lifecycle is `DRAFT → ACTIVE ↔ DISABLED`. HQ administrators create a Product through one atomic three-step client-side flow covering the master record, zero or more Plans, and product-owned specifications/Add-ons. A Draft may have no active Plan; publishing or re-enabling requires at least one active Plan. Product and Plan codes are unique case-insensitively within their respective scopes. Fixed list pricing requires a non-negative value, while Contact pricing stores no amount. A Plan referenced by `CustomerSubscription` cannot be deleted and must instead be disabled. Product creation, publication, lifecycle changes and Plan maintenance write optional `ProductAuditEntry` facts in the Sales state. Distributor roles retain read-only catalog access. Existing LocalStorage records without lifecycle timestamps, capability codes, field defaults/descriptions or audit entries remain readable through normalization, and no catalog field is copied into Deal value or amount data.

`DealProduct` is the many-to-many relationship between a Deal and the shared Product catalog. It stores Product, optional ProductPlan, selected product-owned capabilities and audit identities/timestamps; it intentionally has no quantity, currency, list price, sales price, discount, amount, revenue or total fields. New relationships require an active Product and an active Plan belonging to that Product, and their capabilities must be unique, enabled and owned by the same Product. A Deal may use the same Product with different Plans, while `dealId + productId + planId` is unique. Relationship writes inherit the Deal's existing effective Edit permission, commit atomically through the Sales store and append immutable system Activity facts without creating Task, Call, Email, Event or core DealHistory snapshots.

The optional `dealProducts` collection is the canonical multi-product source after it is materialized. Legacy state without the collection is exposed read-only as one deterministic plan-less relationship per existing `Deal.productId`; the first explicit relationship write materializes all legacy Deal relationships once, without generating historical Activity or DealHistory. `Deal.productId` and `Deal.capabilityIds` remain compatibility projections of the earliest remaining relationship and cannot overwrite the collection. Removing the final relationship leaves those legacy fields as historical compatibility data but does not recreate the removed relationship. Lead conversion creates plan-less DealProduct rows only for exact Product ID or exact Product name matches, preserves unmatched `productInterest` text unchanged, and remains idempotent through the existing single Lead-to-Deal conversion link. Disabled or unresolved historical products remain visible but cannot be newly selected or edited.

Customer Subscription integration is an explicit user action after a Deal reaches `WON`; stage changes, rendering and reloads never create subscriptions. The preview evaluates every current DealProduct as ready, already created or invalid. One ready DealProduct creates one `DRAFT` CustomerSubscription carrying the exact Organization, optional primary Contact, Product, Plan, Add-ons, Deal owner, Distributor, `sourceDealId` and unique `sourceDealProductId`. The batch validates before the persist-first Store commit, writes one Deal system Activity, skips already-created and invalid rows without overwriting them, and remains idempotent on repeated clicks. Legacy subscriptions may omit all source, Add-on, snapshot and activation metadata and are never reverse-matched by name.

Customer Subscription status and renewal stage remain separate. A generated draft has no implied service start or end date and cannot count as active. An authorized user may edit its Product, active Plan, product-owned Add-ons, owner and service dates, then explicitly activate it. Activation requires an existing customer association, valid Product/Plan, a service start date and an end date later than the start except for `ONE_TIME` perpetual service; it records `activatedById` and `activatedAt`. Monthly and annual plans offer a calendar-month/year end-date suggestion clamped to the target month's last day, but the user may override it; Free and Custom cycles are never guessed. Existing `ACTIVE`, `SUSPENDED` and `CANCELED` semantics are preserved, `EXPIRED` may be stored or derived for an active subscription whose end date has passed, and the existing RenewalStage plus deduplicated renewal-task flow remains the only renewal model.

Subscription management follows the Organization data boundary rather than Deal ownership alone. HQ may manage all visible subscriptions. Distributor roles remain limited to their Distributor and require effective Organization Edit access; Viewer is read-only. Reverse selectors for Deal, Organization and Product apply the same Distributor scope, and source Deal links are rendered only from records already present in that scope. Subscription changes append Organization or Contact system Activity facts, while draft generation appends one Deal Activity; no Task, Call, Event, DealHistory or DealFieldHistory is manufactured. CustomerSubscription stores no catalog price copy, transaction price, quantity, amount, discount, currency, ARR, MRR, revenue, quote or order data.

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

The Sales Dashboard extends the same query with three read-only analysis sections. Sales stage duration and Won/Lost events use structured DealHistory only: BASELINE snapshots never become stage-entry facts, terminal events require an UPDATED snapshot whose changed fields include stage, and incomplete histories are excluded from averages while remaining visible in coverage counts. Owner performance uses current ownership; it does not reconstruct historical ownership.

Product analytics use the canonical DealProduct collection after authorization. Relationship totals and distinct Deal totals remain separate, Product and ProductPlan rows preserve unresolved or plan-less historical relationships, Add-ons are keyed by Product ID plus Capability ID, and product combinations aggregate distinct Product IDs per Deal. Product filters do not change the existing Lead and Deal KPI cohorts.

Subscription analytics use CustomerSubscription, its effective lifecycle status, activatedAt, expiresAt, RenewalStage, sourceDealId and sourceDealProductId. Status and renewal stage remain independent; activation trends never fall back to createdAt or service dates, future-expiry bands are mutually exclusive, perpetual subscriptions are excluded, and Deal-to-subscription conversion includes only exact source DealProduct relationships. The Dashboard does not read or display ProductPlan price, Deal amount, subscription amount, revenue, ARR, MRR, discount or forecast values.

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

Organization detail supports a read-only Customer 360 data scope. `CURRENT` is the default and preserves the record-level view. `DESCENDANTS` is offered only when the current actor can access at least one recursive child; it resolves the current node plus visible descendants, then aggregates Contacts, Leads, Deals, Activities and Attachments by their existing Organization relationships. The selector intersects the hierarchy with role/distributor scope, excludes personal or distributor-mismatched records, and deduplicates every collection by record ID. Organization breakdown rows show direct records only while overview totals cover the deduplicated selection. Group mode never invents cross-object links or assigns a new record to HQ, and record-specific write permissions remain unchanged.

`ContactOrganizationRelationship` is the canonical many-to-many relationship between one Contact master and Organizations. It stores organization-specific relationship type, position, department, tenure, current/former status and the single active primary organization. `Contact.organizationId` and `Contact.jobTitle` remain compatibility projections of that primary relationship; all relationship writes are atomic Store actions which update the projection, preserve historical Leads and Deals, and record a Contact Activity naming the affected Organization. Legacy Sales state without the relationship collection remains readable: selectors deterministically expose each existing `Contact.organizationId` as one active primary relationship, and the collection is materialized on the next explicit Contact or relationship write without changing IDs or the LocalStorage namespace.

Lead, Deal and subscription consistency checks accept any active Contact-Organization relationship rather than only the primary projection. Distributor users may view and manage only relationships where both the Contact master and Organization are in their distributor scope; an in-scope relationship never reveals another distributor's relationship details. HQ may manage cross-distributor relationships. Customer 360 counts active Contacts per Organization relationship, deduplicates group totals by Contact ID, and may therefore show direct Organization counts whose sum is larger than the group total. Former relationships are available only through the explicit relationship-status filter and do not contribute to current Contact metrics.

`DealContactRole` is the canonical many-to-many relationship between Deals and Contacts, modeled after Salesforce Opportunity Contact Roles. It stores only Deal, Contact, optional configurable role, Primary flag and audit timestamps; it never copies Organization or employment data. A Deal may have zero or one Primary role. `Deal.primaryContactId` remains an optional compatibility projection of that role and is synchronized by every Store action. Legacy Sales state without the role collection exposes each existing `primaryContactId` as one primary role and materializes the collection on the next explicit write. Lead conversion creates exactly one primary role with an empty role value while preserving the Lead, Organization, Contact and `sourceLeadId` links.

Opportunity Contact Role options are a Sales-state picklist with name, active state and sort order. HQ may add, rename, reorder and deactivate options; renamed options update their existing uses, deactivated historical values remain displayed, and only active options may be selected for new or changed roles. Role membership is independent from `ContactOrganizationRelationship`: any Contact visible to the actor may be added to an editable Deal, no employment relationship is created or required, and removing either relationship never mutates the other. Distributor users see and manage only roles where both the Deal and Contact are within their existing scope; HQ retains global scope. Customer 360 Organization Contact metrics remain based only on active Contact-Organization relationships and do not count Deal roles.

`DealTeamMember` is the internal-employee collaboration relationship for a Deal and is independent from `DealContactRole`. It stores only Deal, User, shared `SalesTeamRole`, Read/Edit access and audit timestamps. `Deal.ownerId` remains the single canonical owner; the Opportunity Owner row is derived at display time, always has full access and is never duplicated in `dealTeamMembers`. Ordinary Deal team membership is unique by Deal plus User. The shared role dictionary contains one protected system Owner role and configurable ordinary roles; HQ may add, rename, reorder, activate and deactivate ordinary roles while historical references continue to resolve by role ID.

`UserDefaultDealTeamMember` stores each user's reusable default Deal team separately from actual Deal membership. Its two optional User preferences control automatic application on Lead conversion and on transfer of an open Deal. Both default-team application and the explicit Update Existing Open Deals action perform an upsert after a preview: missing members are added, differing role/access values are updated only after confirmation, duplicates are never created, and closed Deals are not changed. The Deal detail Add Default Team action always reads the current Deal owner's defaults, not the clicking actor's defaults.

Deal team access is additive only inside the existing Sales and distributor boundary. HQ administrators and in-scope distributor managers retain their established Deal write authority; a Deal owner has full access; a distributor salesperson who is not the owner must have an active Edit team membership to change that Deal, while Read membership remains read-only. Membership never grants cross-distributor visibility, owner-transfer authority, Contact/Organization/Lead permissions, a global User role or any backend security claim. All team/default-team/config writes use the Sales Store and the unchanged `kivisense-crm-standalone-sales-v2` namespace. Legacy state without `dealTeamMembers`, `userDefaultDealTeamMembers`, `salesTeamRoles`, User status or automatic-add preferences is adapted in memory without reseeding or rewriting IDs.

`OrganizationTeamMember` is the direct internal-employee collaboration relationship for one Organization (Account). It stores Organization, User, the shared `SalesTeamRole`, Organization Read/Edit access, Contact None/Read/Edit access, Deal None/Read/Edit access and audit timestamps. `Organization.ownerId` remains the canonical Account Owner and is rendered as a separate full-access row rather than duplicated in the collection. Membership is unique by Organization plus User, never inherits to parents or children, never changes Contact-Organization relationships and never creates `DealTeamMember` rows. Contact access applies only where an active `ContactOrganizationRelationship` links the Contact to that exact Organization. Deal access applies only where `Deal.organizationId` equals that Organization and combines additively with Opportunity Team access.

Direct Account Team permissions and effective permissions remain distinct. Effective access is the maximum allowed by current RBAC, Account ownership, Account Team and (for an individual Deal) Opportunity Team, but distributor and module authority remain hard upper boundaries. None never revokes a separate legal access source, and Account Team membership never grants cross-distributor visibility or owner-transfer/team-administration authority. The Organization list's My Account Teams filter includes directly assigned Accounts and Accounts owned by the current user without changing the default scope. The Organization detail Add Default Team action always reads the current Account owner's defaults.

`UserDefaultOrganizationTeamMember` is independent from `UserDefaultDealTeamMember`. One optional User preference applies the reusable default Account Team both when the user creates an Organization and when ownership is transferred to that user. Automatic and explicit Update Existing Organizations operations use previewed upserts: existing members are retained, matching Users are updated rather than duplicated, inactive/out-of-scope Users and inactive roles are skipped, and Organization hierarchy remains unchanged. Actual/default Organization teams share the same Sales team role dictionary as Opportunity Teams, so role usage counts include both bounded contexts. These optional collections and preferences use the unchanged Sales LocalStorage namespace and schema version; legacy state without them remains readable as empty Account Team data.

Sales activity management keeps system audit history separate from user-authored sales activities. Existing `Activity` rows remain immutable operational/audit facts produced by Lead, Deal, relationship and team actions. The optional `crmTasks` collection stores Salesforce-style Task, Call and manual Email activity records with Who (`Lead` or `Contact`) and What (`Organization` or `Deal`) references, while `crmEvents` stores meetings and visits with the same reference model. Legacy simplified `tasks`, `calls`, `emails` and all existing audit rows remain readable and are not migrated, duplicated or rewritten.

Every new sales activity has at least one reference. A Lead Who cannot also have a What. A Contact Who may pair with an Organization or Deal What, and an Organization or Deal What may pair with a Contact Who. Both references must exist, remain in one distributor boundary and pass the current record write checks. A Timeline selector may expose the same stored activity from either referenced record, but never duplicates the underlying row. Lead conversion preserves Lead-linked activities unchanged rather than rewriting historical associations or timestamps.

Lead, Contact, Organization and Deal details reuse one Activity Composer and one Activity Timeline. Calls are stored as completed `CrmTask` rows, open Tasks remain in Upcoming & Overdue, completed Tasks and ended Events appear in Past Activity, and Events never receive Task completion state. The Timeline presents existing `Activity` audit rows in a separate System Change History section. The prototype has no real outbound mail integration, so the Composer's Send Email action remains disabled and never represents a local record as a successful delivery. These optional collections use the unchanged `kivisense-crm-standalone-sales-v2` namespace and schema version; missing collections adapt to empty arrays without reseeding.

Deal history is structured separately from Activity. `DealHistory` stores one immutable core sales-state snapshot when a Deal is created or when its existing Stage, derived Probability or Expected Close changes; one update produces at most one snapshot even when several core fields change. `DealFieldHistory` stores one immutable typed old/new fact per configured field, including reference IDs and point-in-time display snapshots. HQ controls the optional Deal-only tracking configuration, with a 20-field maximum; disabling it retains prior field facts and never disables fixed core snapshots. The actual supported fields are Stage, Owner, Organization, Primary Contact, Expected Close, derived Probability, Priority and Product. Amount and a separate Status are absent because the current Deal model has neither.

Lead conversion creates one `CREATED` Deal snapshot and one explicit record-created field event without manufacturing per-field changes. All later histories are calculated in `updateDealState` after existing permission and business validation, then persisted with the Deal in the same Store commit. Existing Deal Activity rows remain unchanged and are not counted as structured history. Legacy state without the optional history collections remains valid. The first authorized access to a legacy Deal may persist one idempotent `BASELINE` snapshot with no actor; it records only the current state and explicitly does not claim an earlier stage-entered time or reconstruct history from Activity text.

Stage duration is derived at read time from actual created and stage-change snapshots rather than stored as another master record. Re-entry creates a new interval, non-stage core changes do not reset stage timing, terminal stages stop elapsed-time growth, and baseline-only intervals remain Unknown instead of treating the upgrade time as a historical stage entry. Deal History visibility follows current Deal access, including distributor, owner, Opportunity Team and Account Team boundaries; the UI exposes no edit or delete action and does not claim backend-grade tamper resistance.

Brand display names are Kivisense for the raw `gp` scope and Kivicube for the raw `un` scope. The raw `gp` / `un` codes remain in stored data, permissions and scope logic. `utils/brand-display.ts` owns display-only mapping.

The global Chinese / English switch is also display-only. Chinese remains the default and preserves established business-object terms such as Lead, Deal and Customer. English localizes interface copy, dates and known demo labels while raw names, IDs, codes and user-entered values remain unchanged. Its `kivisense-ui-locale` LocalStorage key is independent from the Sales, Member and Marketing namespaces.

Direct detail routes apply the same visible authority boundaries as their parent lists. Legacy marketing routes may resolve to current records, but compatibility routing does not create new business objects or rewrite stored history.

## Persistence and reset invariants

Each workspace owns its LocalStorage namespace and resets only that namespace. Loaders preserve unknown or damaged data and surface recovery errors rather than manufacturing empty state.

Successful actions persist before publishing new React state. Store actions enforce actor and scope checks independently of whether a UI control is visible.
