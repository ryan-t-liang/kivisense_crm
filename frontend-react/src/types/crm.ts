export type UserRole =
  "HQ_ADMIN" | "DISTRIBUTOR_MANAGER" | "DISTRIBUTOR_SALES" | "VIEWER";
export type LeadStatus =
  "NEW" | "CONTACTED" | "NURTURING" | "QUALIFIED" | "CONVERTED" | "UNQUALIFIED";
export type DealStage =
  "DISCOVERY" | "SOLUTION" | "QUOTATION" | "NEGOTIATION" | "WON" | "LOST";
export type DealPriority = "LOW" | "MEDIUM" | "HIGH";
export type ActivityType =
  | "EMAIL"
  | "CALL"
  | "COMMENT"
  | "TASK"
  | "NOTE"
  | "ATTACHMENT"
  | "STATUS_CHANGE"
  | "STAGE_CHANGE"
  | "SYSTEM";
export type TaskStatus = "OPEN" | "DONE" | "CANCELED";
export type CrmTaskStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "WAITING" | "DEFERRED";
export type CrmTaskPriority = "HIGH" | "NORMAL" | "LOW";
export type CrmTaskSubtype = "TASK" | "CALL" | "EMAIL";
export type ActivityWhoType = "LEAD" | "CONTACT";
export type ActivityWhatType = "ORGANIZATION" | "DEAL";

export interface Distributor {
  id: string;
  name: string;
  code: string;
  country: string;
  region: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  distributorId: string;
  title: string;
  avatarColor: string;
  /** Optional for legacy LocalStorage; missing means ACTIVE. */
  status?: "ACTIVE" | "INACTIVE";
  autoAddDefaultDealTeamOnCreate?: boolean;
  autoAddDefaultDealTeamOnTransfer?: boolean;
  /** Apply this user's default Account Team when they become an account owner. */
  autoAddDefaultOrganizationTeam?: boolean;
}

export interface ProductCapability {
  id: string;
  name: string;
  /** Optional for legacy LocalStorage; normalized from the stable id when absent. */
  code?: string;
  description: string;
  enabled: boolean;
}

export type ProductDeliveryModel = "SAAS" | "LICENSE" | "SERVICE" | "HYBRID";
export type ProductBillingCycle =
  "FREE" | "MONTHLY" | "ANNUAL" | "ONE_TIME" | "CUSTOM";
export type ProductPricingMode = "FIXED" | "CONTACT";
export type ProductCustomFieldType = "TEXT" | "NUMBER" | "BOOLEAN" | "SELECT";
export type ProductCustomValue = string | number | boolean | null;

export interface ProductCustomFieldDefinition {
  id: string;
  key: string;
  label: string;
  group: string;
  type: ProductCustomFieldType;
  unit: string;
  required: boolean;
  options: string[];
  /** Optional additive metadata for legacy compatibility and product-creation defaults. */
  defaultValue?: ProductCustomValue;
  description?: string;
}

export interface ProductPlan {
  id: string;
  name: string;
  code: string;
  status: "ACTIVE" | "DISABLED";
  audience: string;
  billingCycle: ProductBillingCycle;
  pricingMode: ProductPricingMode;
  currency: string;
  unitPrice?: number;
  description?: string;
  customValues: Record<string, ProductCustomValue>;
}

export type ProductStatus = "DRAFT" | "ACTIVE" | "DISABLED";

export interface Product {
  id: string;
  name: string;
  brand: string;
  code: string;
  category: string;
  deliveryModel: ProductDeliveryModel;
  market: string;
  description: string;
  status: ProductStatus;
  plans: ProductPlan[];
  customFields: ProductCustomFieldDefinition[];
  capabilities: ProductCapability[];
  /** Optional for legacy LocalStorage; never backfilled until an explicit write. */
  createdAt?: string;
  lastModifiedAt?: string;
}

export type ProductAuditAction =
  | "CREATED"
  | "UPDATED"
  | "PLAN_ADDED"
  | "PLAN_UPDATED"
  | "PLAN_DISABLED"
  | "PLAN_DELETED"
  | "PUBLISHED"
  | "DISABLED"
  | "REENABLED";

export interface ProductAuditEntry {
  id: string;
  productId: string;
  action: ProductAuditAction;
  actorId: string;
  detail: string;
  createdAt: string;
}

export type RenewalStage =
  "NOT_STARTED" | "CONTACTED" | "PROPOSAL" | "RENEWED" | "NOT_RENEWING";

export type CustomerSubscriptionStatus =
  "DRAFT" | "ACTIVE" | "SUSPENDED" | "EXPIRED" | "CANCELED";

export interface CustomerSubscription {
  id: string;
  organizationId?: string;
  contactId?: string;
  productId: string;
  planId: string;
  /** Product-owned Add-ons selected for this service lifecycle. */
  capabilityIds?: string[];
  sourceDealId?: string;
  sourceDealProductId?: string;
  /** Optional display snapshots preserve historical labels after catalog changes. */
  productNameSnapshot?: string;
  planNameSnapshot?: string;
  capabilityNameSnapshots?: string[];
  ownerId: string;
  distributorId: string;
  /** Drafts intentionally have no implied service dates. */
  startedAt?: string;
  expiresAt?: string;
  status: CustomerSubscriptionStatus;
  renewalStage: RenewalStage;
  autoRenew: boolean;
  notes: string;
  activatedById?: string | null;
  activatedAt?: string | null;
  createdAt: string;
  lastActivityAt: string;
}

export interface Organization {
  id: string;
  name: string;
  industry: string;
  country: string;
  /** Optional street / office address; absent on legacy LocalStorage records. */
  address?: string;
  parentOrganizationId?: string;
  ownerId: string;
  distributorId: string;
  lastActivityAt: string;
}

export interface Contact {
  id: string;
  name: string;
  organizationId?: string;
  jobTitle: string;
  email: string;
  phone: string;
  linkedin: string;
  whatsapp: string;
  wechat: string;
  country: string;
  /** Customer preferences, communication notes, or other useful context. */
  notes?: string;
  ownerId: string;
  distributorId: string;
  lastActivityAt: string;
}

export type ContactOrganizationRelationshipType = "EMPLOYEE" | "CONSULTANT" | "BOARD_MEMBER" | "ADVISOR" | "PARTNER" | "OTHER";
export type ContactOrganizationRelationshipStatus = "ACTIVE" | "FORMER";

export interface ContactOrganizationRelationship {
  id: string;
  contactId: string;
  organizationId: string;
  relationshipType: ContactOrganizationRelationshipType;
  jobTitle: string;
  department: string;
  isPrimary: boolean;
  startDate: string;
  endDate?: string;
  status: ContactOrganizationRelationshipStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  id: string;
  name: string;
  description?: string;
  organizationId?: string;
  contactId: string;
  productInterest: string[];
  /** Shared commercial classification. Missing on legacy LocalStorage records. */
  leadCategoryId?: string | null;
  /** Fixed OTHER option; it is never a LeadCategory record. */
  leadCategoryOtherText?: string;
  /** Active Product Catalog IDs, only for STANDARD_SOFTWARE leads. */
  standardProductIds?: string[];
  status: LeadStatus;
  ownerId: string;
  distributorId: string;
  source: string;
  createdAt: string;
  lastActivityAt: string;
  convertedDealId?: string;
}

export interface LeadCategory {
  id: string;
  code: string;
  name: string;
  nameEn: string;
  description: string;
  sortOrder: number;
  status: "ACTIVE" | "DISABLED";
  createdAt: string;
  updatedAt: string;
}

export interface Deal {
  id: string;
  name: string;
  organizationId?: string;
  /** Compatibility projection of the primary DealContactRole. */
  primaryContactId?: string;
  productId: string;
  capabilityIds: string[];
  stage: DealStage;
  ownerId: string;
  distributorId: string;
  expectedClose: string;
  probability: number;
  /** Optional only for compatibility with prototype data saved before this contract was introduced. */
  priority?: DealPriority;
  requirementSummary?: string;
  requirementDetail?: string;
  conversionNote?: string;
  sourceLeadId?: string;
  createdAt: string;
  lastActivityAt: string;
}

/** Product relationship for a Deal. Catalog pricing is intentionally not copied here. */
export interface DealProduct {
  id: string;
  dealId: string;
  productId: string;
  planId: string | null;
  capabilityIds: string[];
  createdById: string | null;
  createdAt: string;
  updatedById: string | null;
  updatedAt: string;
}

export type DealHistoryRecordType = "CREATED" | "BASELINE" | "UPDATED";
export type DealHistoryCoreField = "stage" | "probability" | "expectedClose";

/** Immutable core sales-state snapshot. Amount is intentionally absent because Deal has no amount field. */
export interface DealHistory {
  id: string;
  dealId: string;
  stage: DealStage;
  probability: number;
  closeDate: string;
  previousCloseDate?: string;
  createdById: string | null;
  createdAt: string;
  changeSetId: string;
  recordType: DealHistoryRecordType;
  sequence: number;
  changedFields: DealHistoryCoreField[];
}

export type DealTrackableField =
  | "stage"
  | "ownerId"
  | "organizationId"
  | "primaryContactId"
  | "expectedClose"
  | "probability"
  | "priority"
  | "productId";
export type DealHistoryValue = string | number | boolean | null;

/** Immutable field-level audit fact. Reference IDs and their display snapshots are stored separately. */
export interface DealFieldHistory {
  id: string;
  dealId: string;
  field: DealTrackableField | "__created__";
  oldValue: DealHistoryValue;
  newValue: DealHistoryValue;
  dataType: "STRING" | "NUMBER" | "BOOLEAN" | "REFERENCE" | "DATE" | "EVENT";
  oldDisplayValue?: string;
  newDisplayValue?: string;
  createdById: string | null;
  createdAt: string;
  changeSetId: string;
  recordType: "CREATED" | "UPDATED";
}

export interface DealHistoryTrackingSettings {
  enabled: boolean;
  trackedFields: DealTrackableField[];
  updatedById: string | null;
  updatedAt: string | null;
}

export interface DealContactRole {
  id: string;
  dealId: string;
  contactId: string;
  role: string | null;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DealContactRoleOption {
  id: string;
  name: string;
  active: boolean;
  sortOrder: number;
}

export type DealAccessLevel = "READ" | "EDIT";

export interface SalesTeamRole {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  isSystem: boolean;
}

export interface DealTeamMember {
  id: string;
  dealId: string;
  userId: string;
  teamRoleId: string;
  dealAccessLevel: DealAccessLevel;
  createdAt: string;
  updatedAt: string;
}

export interface UserDefaultDealTeamMember {
  id: string;
  ownerUserId: string;
  userId: string;
  teamRoleId: string;
  dealAccessLevel: DealAccessLevel;
  createdAt: string;
  updatedAt: string;
}

export type OrganizationAccessLevel = "READ" | "EDIT";
export type RelatedRecordAccessLevel = "NONE" | "READ" | "EDIT";

export interface OrganizationTeamMember {
  id: string;
  organizationId: string;
  userId: string;
  teamRoleId: string;
  organizationAccessLevel: OrganizationAccessLevel;
  contactAccessLevel: RelatedRecordAccessLevel;
  dealAccessLevel: RelatedRecordAccessLevel;
  createdAt: string;
  updatedAt: string;
}

export interface UserDefaultOrganizationTeamMember {
  id: string;
  ownerUserId: string;
  userId: string;
  teamRoleId: string;
  organizationAccessLevel: OrganizationAccessLevel;
  contactAccessLevel: RelatedRecordAccessLevel;
  dealAccessLevel: RelatedRecordAccessLevel;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  entityType: "LEAD" | "DEAL" | "CONTACT" | "ORGANIZATION";
  entityId: string;
  type: ActivityType;
  actorId: string;
  title: string;
  detail?: string;
  createdAt: string;
}

export interface EmailMessage {
  id: string;
  entityType: "LEAD" | "DEAL";
  entityId: string;
  threadId: string;
  from: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  body: string;
  attachmentNames: string[];
  sentAt: string;
}

export interface InternalComment {
  id: string;
  entityType: "LEAD" | "DEAL";
  entityId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface CallLog {
  id: string;
  entityType: "LEAD" | "DEAL";
  entityId: string;
  direction: "INBOUND" | "OUTBOUND";
  contactId: string;
  occurredAt: string;
  durationMinutes: number;
  summary: string;
  result: string;
  nextAction: string;
  actorId: string;
}

export interface CrmTask {
  id: string;
  title: string;
  relationType: "LEAD" | "DEAL" | "CONTACT" | "ORGANIZATION";
  relationId: string;
  ownerId: string;
  distributorId: string;
  dueAt: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: TaskStatus;
  description: string;
  /** Salesforce-style sales activity fields. Legacy `tasks` may omit them. */
  subject?: string;
  taskSubtype?: CrmTaskSubtype;
  activityStatus?: CrmTaskStatus;
  activityPriority?: CrmTaskPriority;
  activityDate?: string;
  completedAt?: string | null;
  whoType?: ActivityWhoType | null;
  whoId?: string | null;
  whatType?: ActivityWhatType | null;
  whatId?: string | null;
  createdById?: string;
  createdAt?: string;
  updatedAt?: string;
  callDirection?: "INBOUND" | "OUTBOUND";
  callDurationMinutes?: number;
  callResult?: string;
}

export interface CrmEvent {
  id: string;
  subject: string;
  description: string;
  startDateTime: string;
  endDateTime: string;
  isAllDay: boolean;
  location: string;
  ownerId: string;
  distributorId: string;
  whoType: ActivityWhoType | null;
  whoId: string | null;
  whatType: ActivityWhatType | null;
  whatId: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  entityType: "LEAD" | "DEAL" | "CONTACT" | "ORGANIZATION";
  entityId: string;
  authorId: string;
  title: string;
  body: string;
  createdAt: string;
}

export interface Attachment {
  id: string;
  entityType: "LEAD" | "DEAL" | "CONTACT" | "ORGANIZATION";
  entityId: string;
  name: string;
  mimeType: string;
  size: number;
  uploadedBy: string;
  createdAt: string;
  objectUrl?: string;
}

export interface CrmState {
  version: 1;
  currentUserId: string;
  distributors: Distributor[];
  users: DemoUser[];
  products: Product[];
  /** Optional product-master audit; legacy storage reads it as empty. */
  productAudits?: ProductAuditEntry[];
  customerSubscriptions?: CustomerSubscription[];
  organizations: Organization[];
  contacts: Contact[];
  /** Optional for LocalStorage compatibility; selectors materialize legacy Contact.organizationId links. */
  contactOrganizationRelationships?: ContactOrganizationRelationship[];
  leads: Lead[];
  /** Optional for compatibility; default categories are materialized by selectors. */
  leadCategories?: LeadCategory[];
  deals: Deal[];
  /** Optional for LocalStorage compatibility; legacy Deal product fields are exposed as one derived relationship. */
  dealProducts?: DealProduct[];
  /** Optional for LocalStorage compatibility; old states begin without structured Deal history. */
  dealHistories?: DealHistory[];
  dealFieldHistories?: DealFieldHistory[];
  dealHistoryTrackingSettings?: DealHistoryTrackingSettings;
  /** Optional for LocalStorage compatibility; legacy primaryContactId is exposed as one primary role. */
  dealContactRoles?: DealContactRole[];
  dealContactRoleOptions?: DealContactRoleOption[];
  /** Optional for LocalStorage compatibility; legacy state starts with no ordinary Deal team members. */
  dealTeamMembers?: DealTeamMember[];
  userDefaultDealTeamMembers?: UserDefaultDealTeamMember[];
  /** Optional for LocalStorage compatibility; Account Team membership is direct and never inherited. */
  organizationTeamMembers?: OrganizationTeamMember[];
  userDefaultOrganizationTeamMembers?: UserDefaultOrganizationTeamMember[];
  salesTeamRoles?: SalesTeamRole[];
  activities: Activity[];
  emails: EmailMessage[];
  comments: InternalComment[];
  calls: CallLog[];
  tasks: CrmTask[];
  /** Optional Salesforce-style activity collections; legacy storage reads them as empty. */
  crmTasks?: CrmTask[];
  crmEvents?: CrmEvent[];
  notes: Note[];
  attachments: Attachment[];
}
