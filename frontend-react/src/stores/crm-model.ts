import type { Activity, ActivityWhatType, ActivityWhoType, Attachment, Contact, ContactOrganizationRelationship, CrmEvent, CrmState, CrmTask, CrmTaskPriority, CrmTaskStatus, CrmTaskSubtype, CustomerSubscription, Deal, DealAccessLevel, DealContactRole, DealContactRoleOption, DealFieldHistory, DealHistory, DealHistoryCoreField, DealHistoryTrackingSettings, DealHistoryValue, DealProduct, DealStage, DealTeamMember, DealTrackableField, DemoUser, Distributor, Lead, Organization, OrganizationAccessLevel, OrganizationTeamMember, Product, ProductAuditAction, ProductAuditEntry, ProductCustomValue, RelatedRecordAccessLevel, SalesTeamRole, UserDefaultDealTeamMember, UserDefaultOrganizationTeamMember } from "@/types/crm";
import { isDistributorRegion } from "@/mock/distributor-geography";

export class CrmBusinessError extends Error {
  constructor(public code: string, message: string) { super(message); this.name = "CrmBusinessError"; }
}
const fail = (code: string, message: string): never => { throw new CrmBusinessError(code, message); };
function uniqueRecord<T extends { id: string }>(items: T[], recordId: string, label: string): T {
  const matches = items.filter((item) => item.id === recordId);
  if (!matches.length) return fail(`${label}_MISSING`, `${label} 不存在`);
  if (matches.length !== 1) return fail(`${label}_ID_CONFLICT`, `${label} ID 存在冲突，未执行修改`);
  return matches[0];
}
export const ordinaryLeadStatuses: Lead["status"][] = ["NEW", "CONTACTED", "NURTURING", "QUALIFIED", "UNQUALIFIED"];
export const stageProbability: Record<DealStage, number> = { DISCOVERY: 20, SOLUTION: 40, QUOTATION: 60, NEGOTIATION: 75, WON: 100, LOST: 0 };
export const isTerminalDeal = (deal: Pick<Deal, "stage">) => deal.stage === "WON" || deal.stage === "LOST";
export const dealTrackableFields: ReadonlyArray<{ id: DealTrackableField; dataType: DealFieldHistory["dataType"] }> = [
  { id: "stage", dataType: "STRING" },
  { id: "ownerId", dataType: "REFERENCE" },
  { id: "organizationId", dataType: "REFERENCE" },
  { id: "primaryContactId", dataType: "REFERENCE" },
  { id: "expectedClose", dataType: "DATE" },
  { id: "probability", dataType: "NUMBER" },
  { id: "priority", dataType: "STRING" },
  { id: "productId", dataType: "REFERENCE" },
];
const defaultTrackedDealFields: DealTrackableField[] = dealTrackableFields.map((item) => item.id);
export function getDealHistoryTrackingSettings(state: CrmState): DealHistoryTrackingSettings {
  return state.dealHistoryTrackingSettings || { enabled: true, trackedFields: defaultTrackedDealFields, updatedById: null, updatedAt: null };
}
export const getDealHistories = (state: CrmState) => state.dealHistories || [];
export const getDealFieldHistories = (state: CrmState) => state.dealFieldHistories || [];

const historyValue = (value: unknown): DealHistoryValue => value === undefined ? null : value as DealHistoryValue;
function referenceDisplay(state: CrmState, field: DealTrackableField, value: DealHistoryValue) {
  if (typeof value !== "string") return undefined;
  if (field === "ownerId") return state.users.find((item) => item.id === value)?.name;
  if (field === "organizationId") return state.organizations.find((item) => item.id === value)?.name;
  if (field === "primaryContactId") return state.contacts.find((item) => item.id === value)?.name;
  if (field === "productId") return state.products.find((item) => item.id === value)?.name;
  return undefined;
}
function nextHistorySequence(state: CrmState, dealId: string) {
  return Math.max(0, ...getDealHistories(state).filter((item) => item.dealId === dealId).map((item) => item.sequence)) + 1;
}
function buildDealHistorySnapshot(state: CrmState, deal: Deal, context: MutationContext, recordType: DealHistory["recordType"], changedFields: DealHistoryCoreField[], previousCloseDate?: string): DealHistory {
  const changeSetId = context.id("deal-change");
  return { id: context.id("deal-history"), dealId: deal.id, stage: deal.stage, probability: deal.probability, closeDate: deal.expectedClose, previousCloseDate, createdById: recordType === "BASELINE" ? null : resolveActor(state).id, createdAt: context.now, changeSetId, recordType, sequence: nextHistorySequence(state, deal.id), changedFields };
}
function buildDealFieldHistories(state: CrmState, before: Deal, after: Deal, context: MutationContext, changeSetId: string): DealFieldHistory[] {
  const settings = getDealHistoryTrackingSettings(state);
  if (!settings.enabled) return [];
  const configured = new Set(settings.trackedFields);
  return dealTrackableFields.flatMap(({ id: field, dataType }) => {
    if (!configured.has(field)) return [];
    const oldValue = historyValue(before[field]);
    const newValue = historyValue(after[field]);
    if (Object.is(oldValue, newValue)) return [];
    return [{ id: context.id("deal-field-history"), dealId: after.id, field, oldValue, newValue, dataType, oldDisplayValue: referenceDisplay(state, field, oldValue), newDisplayValue: referenceDisplay(state, field, newValue), createdById: resolveActor(state).id, createdAt: context.now, changeSetId, recordType: "UPDATED" as const }];
  });
}
export function updateDealHistoryTrackingSettingsState(state: CrmState, enabled: boolean, trackedFields: DealTrackableField[], context: MutationContext) {
  const actor = assertHq(state);
  const supported = new Set(dealTrackableFields.map((item) => item.id));
  const unique = [...new Set(trackedFields)];
  if (unique.length > 20) fail("DEAL_HISTORY_FIELD_LIMIT", "最多可追踪 20 个商机字段");
  if (unique.some((field) => !supported.has(field))) fail("DEAL_HISTORY_FIELD_INVALID", "包含不支持的商机历史字段");
  return { ...state, dealHistories: getDealHistories(state), dealFieldHistories: getDealFieldHistories(state), dealHistoryTrackingSettings: { enabled, trackedFields: unique, updatedById: actor.id, updatedAt: context.now } };
}
export function ensureDealHistoryBaselineState(state: CrmState, dealId: string, context: MutationContext) {
  const deal = uniqueRecord(state.deals, dealId, "DEAL");
  if (!actorCanReadRecord(state, "DEAL", dealId)) fail("OUT_OF_SCOPE", "无权查看当前商机历史");
  if (getDealHistories(state).some((item) => item.dealId === dealId)) return state;
  const baseline = buildDealHistorySnapshot(state, deal, context, "BASELINE", []);
  return { ...state, dealHistories: [baseline, ...getDealHistories(state)], dealFieldHistories: getDealFieldHistories(state), dealHistoryTrackingSettings: getDealHistoryTrackingSettings(state) };
}

export interface DealStageDuration {
  stage: DealStage;
  enteredAt: string | null;
  exitedAt: string | null;
  durationMs: number | null;
  isCurrent: boolean;
  historyIncomplete: boolean;
}
export function calculateDealStageDuration(deal: Deal, histories: DealHistory[], now = new Date().toISOString()): DealStageDuration[] {
  const ordered = histories.filter((item) => item.dealId === deal.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.sequence - b.sequence);
  const entries = ordered.filter((item) => item.recordType === "CREATED" || item.recordType === "BASELINE" || item.changedFields.includes("stage"));
  if (!entries.length) return [{ stage: deal.stage, enteredAt: null, exitedAt: null, durationMs: null, isCurrent: !isTerminalDeal(deal), historyIncomplete: true }];
  return entries.map((entry, index) => {
    const next = entries[index + 1];
    const baseline = entry.recordType === "BASELINE";
    const isLast = index === entries.length - 1;
    const exit = next?.createdAt || (isLast && isTerminalDeal(deal) ? entry.createdAt : null);
    const end = exit || now;
    const duration = baseline ? null : Math.max(0, Date.parse(end) - Date.parse(entry.createdAt));
    return { stage: entry.stage, enteredAt: baseline ? null : entry.createdAt, exitedAt: exit, durationMs: Number.isFinite(duration as number) ? duration : null, isCurrent: isLast && !isTerminalDeal(deal), historyIncomplete: baseline };
  });
}
export function getAssignableOwnersForDistributor(users: DemoUser[], distributorId: string) {
  return users.filter((user) => user.distributorId === distributorId && user.status !== "INACTIVE" && users.filter((candidate) => candidate.id === user.id).length === 1 && ["HQ_ADMIN", "DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES"].includes(user.role));
}
export function resolveActor(state: CrmState): DemoUser {
  return uniqueRecord(state.users, state.currentUserId, "ACTOR");
}
export function assertWritableDistributor(state: CrmState, distributorId: string) {
  const actor = resolveActor(state);
  if (!state.distributors.some((item) => item.id === distributorId)) fail("DISTRIBUTOR_MISSING", "分销商不存在");
  if (actor.role === "HQ_ADMIN") return actor;
  if (!["DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES"].includes(actor.role)) fail("READ_ONLY", "当前角色为只读，禁止写入");
  if (actor.distributorId !== distributorId) fail("OUT_OF_SCOPE", "不能修改其他分销商的数据");
  return actor;
}
export function assertHq(state: CrmState) {
  const actor = resolveActor(state);
  if (actor.role !== "HQ_ADMIN") fail("ADMIN_REQUIRED", "只有 HQ 管理员可以执行此操作");
  return actor;
}
export function addDistributorState(state: CrmState, input: Omit<Distributor, "id">, context: MutationContext) {
  assertHq(state);
  const name = input.name.trim();
  const code = input.code.trim().toUpperCase();
  const country = input.country.trim();
  const region = input.region.trim();
  if (!name) fail("NAME_REQUIRED", "分销商名称不能为空");
  if (!code) fail("CODE_REQUIRED", "分销商代码不能为空");
  if (!country) fail("COUNTRY_REQUIRED", "国家不能为空");
  if (!region) fail("REGION_REQUIRED", "区域不能为空");
  if (!isDistributorRegion(country, region)) fail("DISTRIBUTOR_GEOGRAPHY_INVALID", "区域必须属于所选国家");
  if (state.distributors.some((item) => item.name.trim().toLowerCase() === name.toLowerCase())) fail("DISTRIBUTOR_NAME_CONFLICT", "分销商名称已存在");
  if (state.distributors.some((item) => item.code.trim().toLowerCase() === code.toLowerCase())) fail("DISTRIBUTOR_CODE_CONFLICT", "分销商代码已存在");
  const record: Distributor = { ...input, id: context.id("dist"), name, code, country, region };
  return { state: { ...state, distributors: [record, ...state.distributors] }, record };
}
function validateDistributor(state: CrmState, distributor: Distributor, ignoreId?: string) {
  const name = distributor.name.trim();
  const code = distributor.code.trim().toUpperCase();
  const country = distributor.country.trim();
  const region = distributor.region.trim();
  if (!name) fail("NAME_REQUIRED", "分销商名称不能为空");
  if (!code) fail("CODE_REQUIRED", "分销商代码不能为空");
  if (!country) fail("COUNTRY_REQUIRED", "国家不能为空");
  if (!region) fail("REGION_REQUIRED", "区域不能为空");
  if (!isDistributorRegion(country, region)) fail("DISTRIBUTOR_GEOGRAPHY_INVALID", "区域必须属于所选国家");
  if (state.distributors.some((item) => item.id !== ignoreId && item.name.trim().toLowerCase() === name.toLowerCase())) fail("DISTRIBUTOR_NAME_CONFLICT", "分销商名称已存在");
  if (state.distributors.some((item) => item.id !== ignoreId && item.code.trim().toLowerCase() === code.toLowerCase())) fail("DISTRIBUTOR_CODE_CONFLICT", "分销商代码已存在");
  return { ...distributor, name, code, country, region };
}
export function updateDistributorState(state: CrmState, distributorId: string, patch: Partial<Distributor>) {
  assertHq(state);
  const current = uniqueRecord(state.distributors, distributorId, "DISTRIBUTOR");
  if (distributorId === "dist-hq") fail("HQ_DISTRIBUTOR", "HQ 组织不能编辑");
  if (Object.prototype.hasOwnProperty.call(patch, "id") && patch.id !== current.id) fail("IMMUTABLE_LINK", "不能修改分销商 ID");
  const next = validateDistributor(state, { ...current, ...patch }, distributorId);
  return { ...state, distributors: state.distributors.map((item) => item.id === distributorId ? next : item) };
}
function distributorReferenceCount(state: CrmState, distributorId: string) {
  return state.users.filter((item) => item.distributorId === distributorId).length
    + state.organizations.filter((item) => item.distributorId === distributorId).length
    + state.contacts.filter((item) => item.distributorId === distributorId).length
    + state.leads.filter((item) => item.distributorId === distributorId).length
    + state.deals.filter((item) => item.distributorId === distributorId).length
    + state.tasks.filter((item) => item.distributorId === distributorId).length
    + (state.customerSubscriptions || []).filter((item) => item.distributorId === distributorId).length;
}
export function deleteDistributorState(state: CrmState, distributorId: string) {
  assertHq(state);
  uniqueRecord(state.distributors, distributorId, "DISTRIBUTOR");
  if (distributorId === "dist-hq") fail("HQ_DISTRIBUTOR", "HQ 组织不能删除");
  if (distributorReferenceCount(state, distributorId)) fail("DISTRIBUTOR_REFERENCED", "分销商仍关联用户或业务记录，不能删除");
  return { ...state, distributors: state.distributors.filter((item) => item.id !== distributorId) };
}
function assertUserManager(state: CrmState, distributorId: string, role: DemoUser["role"]) {
  const actor = resolveActor(state);
  if (!state.distributors.some((item) => item.id === distributorId)) fail("DISTRIBUTOR_MISSING", "分销商不存在");
  if (actor.role === "HQ_ADMIN") return actor;
  if (actor.role !== "DISTRIBUTOR_MANAGER") fail("ADMIN_REQUIRED", "只有 HQ 管理员或分销商经理可以管理用户");
  if (distributorId !== actor.distributorId) fail("OUT_OF_SCOPE", "不能管理其他分销商的用户");
  if (role === "HQ_ADMIN") fail("OUT_OF_SCOPE", "分销商经理不能管理 HQ 管理员");
  return actor;
}
function validateUser(state: CrmState, user: Omit<DemoUser, "id">, ignoreId?: string) {
  assertUserManager(state, user.distributorId, user.role);
  if (!user.name.trim()) fail("NAME_REQUIRED", "用户姓名不能为空");
  if (!user.title.trim()) fail("TITLE_REQUIRED", "职位不能为空");
  if (!/^\S+@\S+\.\S+$/u.test(user.email.trim())) fail("EMAIL_INVALID", "请输入有效的 Email");
  if (state.users.some((item) => item.id !== ignoreId && item.email.trim().toLowerCase() === user.email.trim().toLowerCase())) fail("EMAIL_CONFLICT", "Email 已被其他用户使用");
  if (user.role === "HQ_ADMIN" && user.distributorId !== "dist-hq") fail("HQ_DISTRIBUTOR", "HQ 管理员必须属于 HQ 组织");
  if (user.role !== "HQ_ADMIN" && user.distributorId === "dist-hq") fail("ROLE_DISTRIBUTOR", "分销商用户必须属于具体分销商");
  if (user.status !== undefined && !["ACTIVE", "INACTIVE"].includes(user.status)) fail("USER_STATUS_INVALID", "用户状态无效");
}
function userReferenceCount(state: CrmState, userId: string) {
  return state.organizations.filter((item) => item.ownerId === userId).length
    + state.contacts.filter((item) => item.ownerId === userId).length
    + state.leads.filter((item) => item.ownerId === userId).length
    + state.deals.filter((item) => item.ownerId === userId).length
    + state.tasks.filter((item) => item.ownerId === userId).length
    + (state.customerSubscriptions || []).filter((item) => item.ownerId === userId).length
    + state.activities.filter((item) => item.actorId === userId).length
    + state.comments.filter((item) => item.authorId === userId).length
    + state.calls.filter((item) => item.actorId === userId).length
    + state.notes.filter((item) => item.authorId === userId).length
    + state.attachments.filter((item) => item.uploadedBy === userId).length
    + (state.dealTeamMembers || []).filter((item) => item.userId === userId).length
    + (state.userDefaultDealTeamMembers || []).filter((item) => item.userId === userId || item.ownerUserId === userId).length
    + (state.organizationTeamMembers || []).filter((item) => item.userId === userId).length
    + (state.userDefaultOrganizationTeamMembers || []).filter((item) => item.userId === userId || item.ownerUserId === userId).length
    + (state.crmTasks || []).filter((item) => item.ownerId === userId || item.createdById === userId).length
    + (state.crmEvents || []).filter((item) => item.ownerId === userId || item.createdById === userId).length
    + (state.dealProducts || []).filter((item) => item.createdById === userId || item.updatedById === userId).length
    + (state.productAudits || []).filter((item) => item.actorId === userId).length;
}
export function addUserState(state: CrmState, input: Omit<DemoUser, "id">, context: MutationContext) {
  const user = { ...input, status: input.status || "ACTIVE" as const, autoAddDefaultDealTeamOnCreate: Boolean(input.autoAddDefaultDealTeamOnCreate), autoAddDefaultDealTeamOnTransfer: Boolean(input.autoAddDefaultDealTeamOnTransfer), autoAddDefaultOrganizationTeam: Boolean(input.autoAddDefaultOrganizationTeam), name: input.name.trim(), email: input.email.trim().toLowerCase(), title: input.title.trim() };
  validateUser(state, user);
  const record: DemoUser = { ...user, id: context.id("user") };
  return { state: { ...state, users: [record, ...state.users] }, record };
}
export function updateUserState(state: CrmState, userId: string, patch: Partial<DemoUser>) {
  const current = uniqueRecord(state.users, userId, "USER");
  assertUserManager(state, current.distributorId, current.role);
  if (Object.prototype.hasOwnProperty.call(patch, "id") && patch.id !== current.id) fail("IMMUTABLE_LINK", "不能修改用户 ID");
  const next = { ...current, ...patch, name: (patch.name ?? current.name).trim(), email: (patch.email ?? current.email).trim().toLowerCase(), title: (patch.title ?? current.title).trim() };
  if (userId === state.currentUserId && next.status === "INACTIVE") fail("CURRENT_USER", "不能停用当前登录用户");
  validateUser(state, next, userId);
  if (next.distributorId !== current.distributorId && userReferenceCount(state, userId)) fail("USER_REFERENCED", "用户仍被业务记录引用，不能变更所属分销商");
  return { ...state, users: state.users.map((item) => item.id === userId ? next : item) };
}
export function deleteUserState(state: CrmState, userId: string) {
  const current = uniqueRecord(state.users, userId, "USER");
  assertUserManager(state, current.distributorId, current.role);
  if (userId === state.currentUserId) fail("CURRENT_USER", "不能删除当前登录用户");
  if (userReferenceCount(state, userId)) fail("USER_REFERENCED", "用户仍被业务记录引用，请先完成负责人或历史记录交接");
  return { ...state, users: state.users.filter((item) => item.id !== userId) };
}
export function normalizeProduct(product: Product): Product {
  const legacy = product as Product & Partial<Pick<Product, "brand" | "code" | "category" | "deliveryModel" | "market" | "plans" | "customFields">>;
  return {
    ...product,
    brand: typeof legacy.brand === "string" && legacy.brand.trim() ? legacy.brand : product.name,
    code: typeof legacy.code === "string" && legacy.code.trim() ? legacy.code : product.id.replace(/^product-/, "").toUpperCase(),
    category: typeof legacy.category === "string" && legacy.category.trim() ? legacy.category : "Software",
    deliveryModel: ["SAAS", "LICENSE", "SERVICE", "HYBRID"].includes(String(legacy.deliveryModel)) ? legacy.deliveryModel as Product["deliveryModel"] : "SAAS",
    market: typeof legacy.market === "string" && legacy.market.trim() ? legacy.market : "Global",
    status: ["DRAFT", "ACTIVE", "DISABLED"].includes(String(product.status)) ? product.status : "ACTIVE",
    plans: Array.isArray(legacy.plans) ? legacy.plans.map((plan) => ({ ...plan, description: typeof plan.description === "string" ? plan.description : "" })) : [],
    customFields: Array.isArray(legacy.customFields) ? legacy.customFields.map((field) => ({ ...field, description: typeof field.description === "string" ? field.description : "" })) : [],
    capabilities: Array.isArray(product.capabilities) ? product.capabilities.map((capability) => ({ ...capability, code: typeof capability.code === "string" && capability.code.trim() ? capability.code.trim().toUpperCase() : capability.id.replace(/^cap-/, "").toUpperCase() })) : [],
  };
}
export function assertProductConfiguration(product: Omit<Product, "id">) {
  assertName(product.name);
  const requiredStrings = [product.brand, product.code, product.category, product.market];
  const deliveryModels = ["SAAS", "LICENSE", "SERVICE", "HYBRID"];
  const billingCycles = ["FREE", "MONTHLY", "ANNUAL", "ONE_TIME", "CUSTOM"];
  const pricingModes = ["FIXED", "CONTACT"];
  const customTypes = ["TEXT", "NUMBER", "BOOLEAN", "SELECT"];
  const customFields = Array.isArray(product.customFields) ? product.customFields : [];
  const plans = Array.isArray(product.plans) ? product.plans : [];
  const invalidCapabilities = !Array.isArray(product.capabilities) || product.capabilities.some((item) => !item || typeof item.id !== "string" || !item.id || typeof item.name !== "string" || !item.name.trim() || typeof item.code !== "string" || !item.code.trim() || typeof item.description !== "string" || typeof item.enabled !== "boolean") || new Set(product.capabilities.map((item) => item.id)).size !== product.capabilities.length || new Set(product.capabilities.map((item) => item.code!.trim().toLowerCase())).size !== product.capabilities.length;
  const invalidFields = !Array.isArray(product.customFields) || customFields.some((field) => !field || typeof field.id !== "string" || !field.id || typeof field.key !== "string" || !field.key.trim() || typeof field.label !== "string" || !field.label.trim() || typeof field.group !== "string" || !field.group.trim() || !customTypes.includes(field.type) || typeof field.unit !== "string" || typeof field.required !== "boolean" || typeof field.description !== "string" || !Array.isArray(field.options) || field.options.some((option) => typeof option !== "string" || !option.trim()) || (field.type === "SELECT" && field.options.length === 0) || (field.defaultValue !== undefined && field.defaultValue !== null && (field.type === "NUMBER" ? typeof field.defaultValue !== "number" || !Number.isFinite(field.defaultValue) : field.type === "BOOLEAN" ? typeof field.defaultValue !== "boolean" : field.type === "SELECT" ? typeof field.defaultValue !== "string" || !field.options.includes(field.defaultValue) : typeof field.defaultValue !== "string"))) || new Set(customFields.map((field) => field.id)).size !== customFields.length || new Set(customFields.map((field) => field.key.toLowerCase())).size !== customFields.length;
  const fieldByKey = new Map(customFields.map((field) => [field.key, field]));
  const invalidPlans = !Array.isArray(product.plans) || plans.some((plan) => {
    if (!plan || typeof plan.id !== "string" || !plan.id || typeof plan.name !== "string" || !plan.name.trim() || typeof plan.code !== "string" || !plan.code.trim() || !["ACTIVE", "DISABLED"].includes(plan.status) || typeof plan.audience !== "string" || typeof plan.description !== "string" || !billingCycles.includes(plan.billingCycle) || !pricingModes.includes(plan.pricingMode) || typeof plan.currency !== "string" || !plan.currency.trim() || (plan.pricingMode === "FIXED" && (typeof plan.unitPrice !== "number" || !Number.isFinite(plan.unitPrice) || plan.unitPrice < 0)) || !plan.customValues || Array.isArray(plan.customValues) || typeof plan.customValues !== "object") return true;
    return Object.entries(plan.customValues).some(([key, value]) => {
      const field = fieldByKey.get(key);
      if (!field || value === null) return !field || field.required;
      if (field.type === "NUMBER") return typeof value !== "number" || !Number.isFinite(value);
      if (field.type === "BOOLEAN") return typeof value !== "boolean";
      if (field.type === "SELECT") return typeof value !== "string" || !field.options.includes(value);
      return typeof value !== "string";
    }) || customFields.some((field) => field.required && (plan.customValues[field.key] === undefined || plan.customValues[field.key] === null || plan.customValues[field.key] === ""));
  }) || new Set(plans.map((plan) => plan.id)).size !== plans.length || new Set(plans.map((plan) => plan.code.trim().toLowerCase())).size !== plans.length;
  if (requiredStrings.some((value) => typeof value !== "string" || !value.trim()) || typeof product.description !== "string" || !deliveryModels.includes(product.deliveryModel) || !["DRAFT", "ACTIVE", "DISABLED"].includes(product.status) || product.status === "ACTIVE" && !plans.some((plan) => plan.status === "ACTIVE") || invalidCapabilities || invalidFields || invalidPlans) fail("PRODUCT_CONFIGURATION", "产品配置无效；启用产品必须包含有效销售版本，目录字段、规格与 Add-on 必须完整且一致");
}

export type ProductCreateInput = Omit<Product, "id" | "createdAt" | "lastModifiedAt">;
export const getProductAudits = (state: CrmState) => state.productAudits || [];
function productAudit(state: CrmState, productId: string, action: ProductAuditAction, detail: string, context: MutationContext): ProductAuditEntry {
  return { id: context.id("product-audit"), productId, action, actorId: resolveActor(state).id, detail, createdAt: context.now };
}
function normalizeProductInput(input: ProductCreateInput | Product): ProductCreateInput {
  const product = normalizeProduct({ ...input, id: "pending-product" } as Product);
  return { name: product.name.trim(), brand: product.brand.trim(), code: product.code.trim().toUpperCase(), category: product.category.trim(), deliveryModel: product.deliveryModel, market: product.market.trim(), description: product.description.trim(), status: product.status, plans: product.plans.map((plan) => ({ ...plan, name: plan.name.trim(), code: plan.code.trim().toUpperCase(), audience: plan.audience.trim(), description: plan.description?.trim() || "", currency: plan.currency.trim().toUpperCase() })), customFields: product.customFields.map((field) => ({ ...field, key: field.key.trim(), label: field.label.trim(), group: field.group.trim(), unit: field.unit.trim(), description: field.description?.trim() || "" })), capabilities: product.capabilities.map((capability) => ({ ...capability, name: capability.name.trim(), code: capability.code!.trim().toUpperCase(), description: capability.description.trim() })) };
}
function assertUniqueProductCode(state: CrmState, code: string, ignoreId?: string) {
  if (state.products.some((item) => item.id !== ignoreId && normalizeProduct(item).code.trim().toLowerCase() === code.trim().toLowerCase())) fail("PRODUCT_CODE_CONFLICT", "产品编码已存在");
}
export function addProductState(state: CrmState, input: ProductCreateInput, context: MutationContext) {
  assertHq(state);
  const normalized = normalizeProductInput(input);
  assertUniqueProductCode(state, normalized.code);
  assertProductConfiguration(normalized);
  const record: Product = { ...normalized, id: context.id("product"), createdAt: context.now, lastModifiedAt: context.now };
  const audits = [productAudit(state, record.id, "CREATED", `Product ${record.code} created as ${record.status}`, context), ...(record.status === "ACTIVE" ? [productAudit(state, record.id, "PUBLISHED", `Product ${record.code} published`, context)] : [])];
  return { state: { ...state, products: [record, ...state.products], productAudits: [...audits, ...getProductAudits(state)] }, record };
}
export function updateProductState(state: CrmState, productId: string, patch: Partial<Product>, context: MutationContext) {
  assertHq(state);
  const currentRaw = uniqueRecord(state.products, productId, "PRODUCT");
  if (Object.prototype.hasOwnProperty.call(patch, "id") && patch.id !== currentRaw.id) fail("IMMUTABLE_LINK", "不能修改产品 ID");
  for (const key of ["plans", "customFields", "capabilities"] as const) if (Object.prototype.hasOwnProperty.call(patch, key) && !Array.isArray(patch[key])) fail("PRODUCT_CONFIGURATION", "产品目录集合字段必须是有效数组");
  const current = normalizeProduct(currentRaw);
  const next = { ...current, ...patch, id: current.id, createdAt: current.createdAt, lastModifiedAt: context.now };
  const normalized = { ...next, ...normalizeProductInput(next) } as Product;
  if (current.status !== "DRAFT" && normalized.status === "DRAFT") fail("PRODUCT_STATUS_TRANSITION", "已发布产品不能恢复为草稿；请停用产品");
  assertUniqueProductCode(state, normalized.code, productId);
  const removedPlanIds = current.plans.filter((plan) => !normalized.plans.some((candidate) => candidate.id === plan.id)).map((plan) => plan.id);
  if ((state.customerSubscriptions || []).some((item) => item.productId === productId && removedPlanIds.includes(item.planId))) fail("PRODUCT_PLAN_REFERENCED", "销售版本已被客户订阅引用，不能删除；请改为停用");
  assertProductConfiguration(normalized);
  let action: ProductAuditAction = "UPDATED"; let detail = `Product ${normalized.code} updated`;
  if (current.status !== normalized.status) {
    action = normalized.status === "DISABLED" ? "DISABLED" : current.status === "DRAFT" ? "PUBLISHED" : "REENABLED";
    detail = `Product status ${current.status} → ${normalized.status}`;
  } else {
    const added = normalized.plans.find((plan) => !current.plans.some((item) => item.id === plan.id));
    const removed = current.plans.find((plan) => !normalized.plans.some((item) => item.id === plan.id));
    const changed = normalized.plans.find((plan) => current.plans.some((item) => item.id === plan.id && JSON.stringify(item) !== JSON.stringify(plan)));
    if (added) { action = "PLAN_ADDED"; detail = `Plan ${added.code} added`; }
    else if (removed) { action = "PLAN_DELETED"; detail = `Plan ${removed.code} deleted`; }
    else if (changed) { const before = current.plans.find((item) => item.id === changed.id)!; action = before.status === "ACTIVE" && changed.status === "DISABLED" ? "PLAN_DISABLED" : "PLAN_UPDATED"; detail = `Plan ${changed.code} updated`; }
  }
  return { ...state, products: state.products.map((item) => item.id === productId ? normalized : item), productAudits: [productAudit(state, productId, action, detail, context), ...getProductAudits(state)] };
}
export function assertOwner(state: CrmState, ownerId: string, distributorId: string) {
  if (!getAssignableOwnersForDistributor(state.users, distributorId).some((owner) => owner.id === ownerId)) fail("OWNER_DISTRIBUTOR", "负责人必须属于记录的分销商且具备写入角色");
}
export function entityRecord(state: CrmState, entityType: Activity["entityType"], entityId: string) {
  const pool = entityType === "LEAD" ? state.leads : entityType === "DEAL" ? state.deals : entityType === "CONTACT" ? state.contacts : entityType === "ORGANIZATION" ? state.organizations : [];
  return uniqueRecord<Lead | Deal | Contact | Organization>(pool, entityId, "RECORD");
}
export function assertEntityWrite(state: CrmState, entityType: Activity["entityType"], entityId: string) {
  const record = entityRecord(state, entityType, entityId);
  if (entityType === "DEAL") assertDealEditAccess(state, entityId);
  else assertWritableDistributor(state, record.distributorId);
  return record;
}
export function getContactOrganizationRelationships(state: CrmState): ContactOrganizationRelationship[] {
  if (Array.isArray(state.contactOrganizationRelationships)) return state.contactOrganizationRelationships;
  return state.contacts.flatMap((contact) => contact.organizationId ? [{ id: `legacy-contact-org-${contact.id}-${contact.organizationId}`, contactId: contact.id, organizationId: contact.organizationId, relationshipType: "EMPLOYEE" as const, jobTitle: contact.jobTitle, department: "", isPrimary: true, startDate: "", status: "ACTIVE" as const, notes: "", createdAt: contact.lastActivityAt, updatedAt: contact.lastActivityAt }] : []);
}
export function activeContactOrganizationRelationships(state: CrmState, contactId?: string, organizationId?: string) {
  return getContactOrganizationRelationships(state).filter((item) => item.status === "ACTIVE" && (!contactId || item.contactId === contactId) && (!organizationId || item.organizationId === organizationId));
}
export function contactHasActiveOrganization(state: CrmState, contactId: string, organizationId: string) {
  return activeContactOrganizationRelationships(state, contactId, organizationId).length > 0;
}
function assertRelations(state: CrmState, organizationId: string | undefined, contactId: string | undefined, distributorId: string) {
  if (organizationId) {
    const organization = state.organizations.find((item) => item.id === organizationId);
    if (!organization || organization.distributorId !== distributorId) fail("ORGANIZATION_DISTRIBUTOR", "组织必须属于记录的分销商");
  }
  if (!contactId) return;
  const contact = state.contacts.find((item) => item.id === contactId) || fail("CONTACT_DISTRIBUTOR", "客户联系人必须属于记录的分销商");
  const actor = resolveActor(state);
  if (actor.role !== "HQ_ADMIN" && contact.distributorId !== distributorId) fail("CONTACT_DISTRIBUTOR", "客户联系人必须属于记录的分销商");
  if (!organizationId) return;
  if (!contactHasActiveOrganization(state, contactId, organizationId)) fail("CONTACT_ORGANIZATION", "客户联系人必须与所选组织存在有效企业关联");
}
function assertImmutable<T extends object>(before: T, patch: Partial<T>, keys: (keyof T)[]) {
  for (const key of keys) if (Object.prototype.hasOwnProperty.call(patch, key) && patch[key] !== before[key]) fail("IMMUTABLE_LINK", `不能通过普通编辑修改 ${String(key)}`);
}
function assertName(name: string) { if (typeof name !== "string" || !name.trim()) fail("NAME_REQUIRED", "名称不能为空"); }
function assertProduct(state: CrmState, productId: string, capabilityIds: string[], requireActive = true) {
  const product = state.products.find((item) => item.id === productId);
  if (!product) return fail("PRODUCT_INVALID", "请选择有效产品");
  if (requireActive && product.status !== "ACTIVE") fail("PRODUCT_INVALID", "请选择有效产品");
  if (!Array.isArray(capabilityIds) || capabilityIds.some((key) => !product.capabilities.some((item) => item.id === key && (!requireActive || item.enabled)))) fail("CAPABILITY_INVALID", "Add-on 必须属于所选产品；新配置必须已启用");
}
export interface MutationContext { now: string; id: (prefix: string) => string }
export interface OrganizationHierarchyNode {
  organization: Organization;
  children: OrganizationHierarchyNode[];
}
export type OrganizationScopeMode = "CURRENT" | "DESCENDANTS";
export interface OrganizationBreakdownRow {
  organization: Organization;
  depth: number;
  contacts: Contact[];
  leads: Lead[];
  deals: Deal[];
  activities: Activity[];
  attachments: Attachment[];
}
export interface OrganizationCustomer360Selection {
  organizations: Organization[];
  contacts: Contact[];
  leads: Lead[];
  deals: Deal[];
  activities: Activity[];
  attachments: Attachment[];
  breakdown: OrganizationBreakdownRow[];
  contactRelationships: ContactOrganizationRelationship[];
}
export function getOrganizationChildren(organizations: Organization[], organizationId: string) {
  return organizations.filter((item) => item.parentOrganizationId === organizationId);
}
export function getOrganizationAncestors(organizations: Organization[], organizationId: string) {
  const byId = new Map(organizations.map((item) => [item.id, item]));
  const ancestors: Organization[] = [];
  const seen = new Set([organizationId]);
  let parentId = byId.get(organizationId)?.parentOrganizationId;
  while (parentId) {
    if (seen.has(parentId)) break;
    seen.add(parentId);
    const parent = byId.get(parentId);
    if (!parent) break;
    ancestors.unshift(parent);
    parentId = parent.parentOrganizationId;
  }
  return ancestors;
}
export function getOrganizationHierarchy(organizations: Organization[]): OrganizationHierarchyNode[] {
  const visibleIds = new Set(organizations.map((item) => item.id));
  const children = new Map<string, Organization[]>();
  for (const organization of organizations) {
    const parentId = organization.parentOrganizationId && visibleIds.has(organization.parentOrganizationId) ? organization.parentOrganizationId : "__root__";
    children.set(parentId, [...(children.get(parentId) || []), organization]);
  }
  const build = (organization: Organization, path: Set<string>): OrganizationHierarchyNode => {
    if (path.has(organization.id)) return { organization, children: [] };
    const nextPath = new Set(path).add(organization.id);
    return { organization, children: (children.get(organization.id) || []).map((item) => build(item, nextPath)) };
  };
  return (children.get("__root__") || []).map((item) => build(item, new Set()));
}
function uniqueById<T extends { id: string }>(items: T[]) {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}
export function resolveOrganizationScope(organizations: Organization[], organizationId: string, mode: OrganizationScopeMode) {
  const byId = new Map(organizations.map((item) => [item.id, item]));
  const root = byId.get(organizationId);
  if (!root) return [];
  if (mode === "CURRENT") return [root];
  const children = new Map<string, Organization[]>();
  for (const organization of organizations) if (organization.parentOrganizationId && byId.has(organization.parentOrganizationId)) children.set(organization.parentOrganizationId, [...(children.get(organization.parentOrganizationId) || []), organization]);
  const rows: Organization[] = [];
  const queue = [root];
  const seen = new Set<string>();
  while (queue.length) {
    const organization = queue.shift()!;
    if (seen.has(organization.id)) continue;
    seen.add(organization.id);
    rows.push(organization);
    queue.push(...(children.get(organization.id) || []));
  }
  return rows;
}
export function organizationIdForEntity(state: CrmState, entityType: Activity["entityType"] | Attachment["entityType"], entityId: string) {
  if (entityType === "ORGANIZATION") return state.organizations.find((item) => item.id === entityId)?.id;
  if (entityType === "CONTACT") return state.contacts.find((item) => item.id === entityId)?.organizationId;
  if (entityType === "LEAD") return state.leads.find((item) => item.id === entityId)?.organizationId;
  return state.deals.find((item) => item.id === entityId)?.organizationId;
}
export function selectOrganizationCustomer360(state: CrmState, accessibleOrganizations: Organization[], organizationId: string, mode: OrganizationScopeMode): OrganizationCustomer360Selection {
  const organizations = resolveOrganizationScope(accessibleOrganizations, organizationId, mode);
  const organizationById = new Map(organizations.map((item) => [item.id, item]));
  const belongsToScope = (record: { organizationId?: string; distributorId: string }) => {
    const organization = record.organizationId ? organizationById.get(record.organizationId) : undefined;
    return Boolean(organization && organization.distributorId === record.distributorId);
  };
  const contactRelationships = getContactOrganizationRelationships(state).filter((item) => item.status === "ACTIVE" && organizationById.has(item.organizationId));
  const contactIdsInScope = new Set(contactRelationships.map((item) => item.contactId));
  const accessibleDistributorIds = new Set(organizations.map((item) => item.distributorId));
  const contacts = uniqueById(state.contacts.filter((item) => contactIdsInScope.has(item.id) && (resolveActor(state).role === "HQ_ADMIN" || accessibleDistributorIds.has(item.distributorId))));
  const leads = uniqueById(state.leads.filter(belongsToScope));
  const deals = uniqueById(state.deals.filter(belongsToScope));
  const contactIds = new Set(contacts.map((item) => item.id));
  const leadIds = new Set(leads.map((item) => item.id));
  const dealIds = new Set(deals.map((item) => item.id));
  const relationAllowed = (entityType: Activity["entityType"], entityId: string) => entityType === "ORGANIZATION" ? organizationById.has(entityId) : entityType === "CONTACT" ? contactIds.has(entityId) : entityType === "LEAD" ? leadIds.has(entityId) : dealIds.has(entityId);
  const activities = uniqueById(state.activities.filter((item) => relationAllowed(item.entityType, item.entityId))).sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const attachments = uniqueById(state.attachments.filter((item) => relationAllowed(item.entityType, item.entityId))).sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const depthById = new Map<string, number>([[organizationId, 0]]);
  const pending = [organizationId];
  while (pending.length) {
    const parentId = pending.shift()!;
    const depth = depthById.get(parentId) || 0;
    for (const child of organizations.filter((item) => item.parentOrganizationId === parentId)) if (!depthById.has(child.id)) { depthById.set(child.id, depth + 1); pending.push(child.id); }
  }
  const breakdown = organizations.map((organization) => ({
    organization,
    depth: depthById.get(organization.id) || 0,
    contacts: contacts.filter((item) => contactRelationships.some((relationship) => relationship.contactId === item.id && relationship.organizationId === organization.id)),
    leads: leads.filter((item) => item.organizationId === organization.id),
    deals: deals.filter((item) => item.organizationId === organization.id),
    activities: activities.filter((item) => organizationIdForEntity(state, item.entityType, item.entityId) === organization.id),
    attachments: attachments.filter((item) => organizationIdForEntity(state, item.entityType, item.entityId) === organization.id),
  }));
  return { organizations, contacts, leads, deals, activities, attachments, breakdown, contactRelationships: contactRelationships.filter((item) => contacts.some((contact) => contact.id === item.contactId)) };
}
function assertOrganizationParent(state: CrmState, organizationId: string | undefined, distributorId: string, parentOrganizationId?: string) {
  if (!parentOrganizationId) return;
  const parent = uniqueRecord(state.organizations, parentOrganizationId, "PARENT_ORGANIZATION");
  if (organizationId && parent.id === organizationId) fail("ORGANIZATION_SELF_PARENT", "组织不能将自己设为上级组织");
  const actor = resolveActor(state);
  if (actor.role !== "HQ_ADMIN" && parent.distributorId !== distributorId) fail("ORGANIZATION_PARENT_SCOPE", "只能选择当前分销商范围内的上级组织");
  const seen = new Set<string>();
  let cursor: Organization | undefined = parent;
  while (cursor) {
    if (organizationId && cursor.id === organizationId) fail("ORGANIZATION_HIERARCHY_CYCLE", "不能将下级组织设为上级组织");
    if (seen.has(cursor.id)) fail("ORGANIZATION_HIERARCHY_CYCLE", "组织层级存在循环关系");
    seen.add(cursor.id);
    cursor = cursor.parentOrganizationId ? state.organizations.find((item) => item.id === cursor!.parentOrganizationId) : undefined;
  }
}
export function activityFor(state: CrmState, context: MutationContext, entityType: Activity["entityType"], entityId: string, type: Activity["type"], title: string, detail?: string): Activity {
  return { id: context.id("activity"), entityType, entityId, type, title, detail, actorId: resolveActor(state).id, createdAt: context.now };
}
export function getOrganizationTeamMembers(state: CrmState): OrganizationTeamMember[] { return state.organizationTeamMembers || []; }
export function getUserDefaultOrganizationTeamMembers(state: CrmState): UserDefaultOrganizationTeamMember[] { return state.userDefaultOrganizationTeamMembers || []; }
const organizationAccessLevels: OrganizationAccessLevel[] = ["READ", "EDIT"];
const relatedAccessLevels: RelatedRecordAccessLevel[] = ["NONE", "READ", "EDIT"];
const validOrganizationAccessLevel = (value: unknown): value is OrganizationAccessLevel => organizationAccessLevels.includes(value as OrganizationAccessLevel);
const validRelatedAccessLevel = (value: unknown): value is RelatedRecordAccessLevel => relatedAccessLevels.includes(value as RelatedRecordAccessLevel);
const maxRelatedAccess = (...values: RelatedRecordAccessLevel[]): RelatedRecordAccessLevel => values.reduce<RelatedRecordAccessLevel>((best, value) => relatedAccessLevels.indexOf(value) > relatedAccessLevels.indexOf(best) ? value : best, "NONE");
export interface OrganizationEffectiveAccess {
  organization: RelatedRecordAccessLevel;
  contacts: RelatedRecordAccessLevel;
  deals: RelatedRecordAccessLevel;
  direct?: Pick<OrganizationTeamMember, "organizationAccessLevel" | "contactAccessLevel" | "dealAccessLevel">;
  sources: string[];
}
export function getOrganizationEffectiveAccess(state: CrmState, organizationId: string, userId = state.currentUserId): OrganizationEffectiveAccess {
  const organization = uniqueRecord(state.organizations, organizationId, "ORGANIZATION");
  const user = uniqueRecord(state.users, userId, "USER");
  const direct = getOrganizationTeamMembers(state).find((item) => item.organizationId === organizationId && item.userId === userId);
  if (!activeUser(user) || user.role !== "HQ_ADMIN" && user.distributorId !== organization.distributorId) return { organization: "NONE", contacts: "NONE", deals: "NONE", direct, sources: [] };
  if (user.id === organization.ownerId) return { organization: "EDIT", contacts: "EDIT", deals: "EDIT", direct, sources: ["OWNER"] };
  const sources: string[] = [];
  let base: RelatedRecordAccessLevel = "NONE";
  if (user.role === "HQ_ADMIN" || ["DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES"].includes(user.role)) { base = "EDIT"; sources.push("RBAC"); }
  else if (user.role === "VIEWER") { base = "READ"; sources.push("RBAC"); }
  const dealBase: RelatedRecordAccessLevel = user.role === "HQ_ADMIN" || user.role === "DISTRIBUTOR_MANAGER" ? "EDIT" : user.role === "DISTRIBUTOR_SALES" || user.role === "VIEWER" ? "READ" : "NONE";
  if (direct) sources.push("ACCOUNT_TEAM");
  const directOrganization: RelatedRecordAccessLevel = direct?.organizationAccessLevel || "NONE";
  const bounded = (value: RelatedRecordAccessLevel) => user.role === "VIEWER" && value === "EDIT" ? "READ" : value;
  return {
    organization: bounded(maxRelatedAccess(base, directOrganization)),
    contacts: bounded(maxRelatedAccess(base, direct?.contactAccessLevel || "NONE")),
    deals: bounded(maxRelatedAccess(dealBase, direct?.dealAccessLevel || "NONE")),
    direct,
    sources,
  };
}
export function canEditOrganization(state: CrmState, organization: Organization, actor = resolveActor(state)) { return getOrganizationEffectiveAccess(state, organization.id, actor.id).organization === "EDIT"; }
export function hasContactAccessThroughOrganizationTeam(state: CrmState, contactId: string, organizationId: string, access: "READ" | "EDIT", userId = state.currentUserId) {
  const relationship = getContactOrganizationRelationships(state).some((item) => item.contactId === contactId && item.organizationId === organizationId && item.status === "ACTIVE");
  if (!relationship) return false;
  const level = getOrganizationEffectiveAccess(state, organizationId, userId).contacts;
  return level === "EDIT" || access === "READ" && level === "READ";
}
export function hasDealAccessThroughOrganizationTeam(state: CrmState, deal: Deal, access: "READ" | "EDIT", userId = state.currentUserId) {
  if (!deal.organizationId) return false;
  const level = getOrganizationEffectiveAccess(state, deal.organizationId, userId).deals;
  return level === "EDIT" || access === "READ" && level === "READ";
}
function canManageOrganizationTeam(state: CrmState, organization: Organization) {
  const actor = resolveActor(state);
  if (!activeUser(actor)) return false;
  if (actor.role === "HQ_ADMIN") return true;
  return actor.distributorId === organization.distributorId && (actor.role === "DISTRIBUTOR_MANAGER" || actor.id === organization.ownerId);
}
function assertOrganizationTeamManager(state: CrmState, organizationId: string) {
  const organization = uniqueRecord(state.organizations, organizationId, "ORGANIZATION");
  if (!canManageOrganizationTeam(state, organization)) fail("ACCOUNT_TEAM_MANAGER_REQUIRED", "只有企业负责人、分销商经理或 HQ 管理员可以维护企业客户团队");
  return organization;
}
export function getEligibleOrganizationTeamUsers(state: CrmState, organization: Organization) {
  return state.users.filter((user) => activeUser(user) && user.id !== organization.ownerId && (user.distributorId === organization.distributorId || user.role === "HQ_ADMIN"));
}
function assertEligibleOrganizationTeamUser(state: CrmState, organization: Organization, userId: string) {
  if (userId === organization.ownerId) fail("ACCOUNT_TEAM_OWNER_DUPLICATE", "企业负责人已单独展示，不能重复添加");
  const user = uniqueRecord(state.users, userId, "USER");
  if (!activeUser(user)) fail("ACCOUNT_TEAM_USER_INACTIVE", "已停用用户不能加入企业客户团队");
  if (user.distributorId !== organization.distributorId && user.role !== "HQ_ADMIN") fail("OUT_OF_SCOPE", "只能添加同一分销商的有效用户或 HQ 用户");
  return user;
}
function assertOrganizationTeamAccess(input: Pick<OrganizationTeamMember, "organizationAccessLevel" | "contactAccessLevel" | "dealAccessLevel">) {
  if (!validOrganizationAccessLevel(input.organizationAccessLevel)) fail("ORGANIZATION_ACCESS_INVALID", "请选择有效的企业访问级别");
  if (!validRelatedAccessLevel(input.contactAccessLevel)) fail("CONTACT_ACCESS_INVALID", "请选择有效的联系人访问级别");
  if (!validRelatedAccessLevel(input.dealAccessLevel)) fail("DEAL_ACCESS_INVALID", "请选择有效的商机访问级别");
}
export type OrganizationTeamMemberInput = Pick<OrganizationTeamMember, "userId" | "teamRoleId" | "organizationAccessLevel" | "contactAccessLevel" | "dealAccessLevel">;
export function addOrganizationTeamMembersState(state: CrmState, organizationId: string, inputs: OrganizationTeamMemberInput[], context: MutationContext) {
  const organization = assertOrganizationTeamManager(state, organizationId);
  if (!inputs.length || inputs.length > 200) fail("ACCOUNT_TEAM_BATCH_LIMIT", "一次必须选择 1 至 200 个团队成员");
  const current = getOrganizationTeamMembers(state); const selected = new Set<string>();
  for (const input of inputs) {
    assertEligibleOrganizationTeamUser(state, organization, input.userId); assertSalesTeamRole(state, input.teamRoleId); assertOrganizationTeamAccess(input);
    if (selected.has(input.userId) || current.some((item) => item.organizationId === organizationId && item.userId === input.userId)) fail("ACCOUNT_TEAM_DUPLICATE", "该用户已是当前企业客户团队成员，请编辑现有成员");
    selected.add(input.userId);
  }
  const records = inputs.map<OrganizationTeamMember>((input) => ({ ...input, id: context.id("organization-team-member"), organizationId, createdAt: context.now, updatedAt: context.now }));
  const detail = records.map((item) => `${state.users.find((user) => user.id === item.userId)?.name || item.userId} · ${getSalesTeamRoles(state).find((role) => role.id === item.teamRoleId)?.name || item.teamRoleId} · ${item.organizationAccessLevel}/${item.contactAccessLevel}/${item.dealAccessLevel}`).join("；");
  return { state: { ...state, organizationTeamMembers: [...records, ...current], userDefaultOrganizationTeamMembers: getUserDefaultOrganizationTeamMembers(state), salesTeamRoles: getSalesTeamRoles(state), activities: [activityFor(state, context, "ORGANIZATION", organizationId, "SYSTEM", "企业客户团队成员已添加", detail), ...state.activities] }, records };
}
export function updateOrganizationTeamMemberState(state: CrmState, memberId: string, patch: Partial<Pick<OrganizationTeamMember, "teamRoleId" | "organizationAccessLevel" | "contactAccessLevel" | "dealAccessLevel">>, context: MutationContext) {
  const current = getOrganizationTeamMembers(state); const member = uniqueRecord(current, memberId, "ORGANIZATION_TEAM_MEMBER"); assertOrganizationTeamManager(state, member.organizationId);
  assertImmutable(member, patch as Partial<OrganizationTeamMember>, ["id", "organizationId", "userId", "createdAt"]);
  if (patch.teamRoleId) assertSalesTeamRole(state, patch.teamRoleId); const next = { ...member, ...patch, updatedAt: context.now }; assertOrganizationTeamAccess(next);
  const userName = state.users.find((user) => user.id === member.userId)?.name || member.userId; const beforeRole = getSalesTeamRoles(state).find((role) => role.id === member.teamRoleId)?.name || member.teamRoleId; const afterRole = getSalesTeamRoles(state).find((role) => role.id === next.teamRoleId)?.name || next.teamRoleId;
  return { ...state, organizationTeamMembers: current.map((item) => item.id === memberId ? next : item), salesTeamRoles: getSalesTeamRoles(state), activities: [activityFor(state, context, "ORGANIZATION", member.organizationId, "SYSTEM", "企业客户团队成员已更新", `${userName} · ${beforeRole}/${member.organizationAccessLevel}/${member.contactAccessLevel}/${member.dealAccessLevel} → ${afterRole}/${next.organizationAccessLevel}/${next.contactAccessLevel}/${next.dealAccessLevel}`), ...state.activities] };
}
export function deleteOrganizationTeamMemberState(state: CrmState, memberId: string, context: MutationContext) {
  const current = getOrganizationTeamMembers(state); const member = uniqueRecord(current, memberId, "ORGANIZATION_TEAM_MEMBER"); assertOrganizationTeamManager(state, member.organizationId);
  const role = getSalesTeamRoles(state).find((item) => item.id === member.teamRoleId)?.name || member.teamRoleId;
  return { ...state, organizationTeamMembers: current.filter((item) => item.id !== memberId), activities: [activityFor(state, context, "ORGANIZATION", member.organizationId, "SYSTEM", "企业客户团队成员已移除", `${state.users.find((user) => user.id === member.userId)?.name || member.userId} · ${role}/${member.organizationAccessLevel}/${member.contactAccessLevel}/${member.dealAccessLevel}`), ...state.activities] };
}
export type DefaultOrganizationTeamMemberInput = Pick<UserDefaultOrganizationTeamMember, "userId" | "teamRoleId" | "organizationAccessLevel" | "contactAccessLevel" | "dealAccessLevel">;
export function addUserDefaultOrganizationTeamMemberState(state: CrmState, ownerUserId: string, input: DefaultOrganizationTeamMemberInput, context: MutationContext) {
  const owner = assertDefaultTeamOwner(state, ownerUserId); if (input.userId === ownerUserId) fail("DEFAULT_TEAM_OWNER_DUPLICATE", "不能将自己加入默认企业客户团队");
  const user = uniqueRecord(state.users, input.userId, "USER"); if (!activeUser(user)) fail("DEFAULT_TEAM_USER_INACTIVE", "已停用用户不能加入默认团队");
  if (user.distributorId !== owner.distributorId && user.role !== "HQ_ADMIN") fail("OUT_OF_SCOPE", "默认团队成员必须在当前分销商范围内");
  assertSalesTeamRole(state, input.teamRoleId); assertOrganizationTeamAccess(input);
  const current = getUserDefaultOrganizationTeamMembers(state); if (current.some((item) => item.ownerUserId === ownerUserId && item.userId === input.userId)) fail("DEFAULT_TEAM_DUPLICATE", "该用户已在默认企业客户团队中");
  const record: UserDefaultOrganizationTeamMember = { ...input, id: context.id("default-organization-team-member"), ownerUserId, createdAt: context.now, updatedAt: context.now };
  return { state: { ...state, userDefaultOrganizationTeamMembers: [record, ...current], salesTeamRoles: getSalesTeamRoles(state) }, record };
}
export function updateUserDefaultOrganizationTeamMemberState(state: CrmState, memberId: string, patch: Partial<Omit<DefaultOrganizationTeamMemberInput, "userId">>, context: MutationContext) {
  const current = getUserDefaultOrganizationTeamMembers(state); const member = uniqueRecord(current, memberId, "DEFAULT_ORGANIZATION_TEAM_MEMBER"); assertDefaultTeamOwner(state, member.ownerUserId);
  assertImmutable(member, patch as Partial<UserDefaultOrganizationTeamMember>, ["id", "ownerUserId", "userId", "createdAt"]); if (patch.teamRoleId) assertSalesTeamRole(state, patch.teamRoleId);
  const next = { ...member, ...patch, updatedAt: context.now }; assertOrganizationTeamAccess(next);
  return { ...state, userDefaultOrganizationTeamMembers: current.map((item) => item.id === memberId ? next : item), salesTeamRoles: getSalesTeamRoles(state) };
}
export function deleteUserDefaultOrganizationTeamMemberState(state: CrmState, memberId: string) {
  const current = getUserDefaultOrganizationTeamMembers(state); const member = uniqueRecord(current, memberId, "DEFAULT_ORGANIZATION_TEAM_MEMBER"); assertDefaultTeamOwner(state, member.ownerUserId);
  return { ...state, userDefaultOrganizationTeamMembers: current.filter((item) => item.id !== memberId) };
}
export function updateMyDefaultOrganizationTeamSettingsState(state: CrmState, enabled: boolean) {
  const actor = resolveActor(state); return { ...state, users: state.users.map((user) => user.id === actor.id ? { ...user, autoAddDefaultOrganizationTeam: enabled } : user) };
}
export interface DefaultOrganizationTeamPreview { organizationIds: string[]; additions: OrganizationTeamMemberInput[]; updates: Array<OrganizationTeamMemberInput & { memberId: string }>; skippedUserIds: string[] }
export function previewDefaultOrganizationTeam(state: CrmState, organizationIds: string[], ownerUserId: string): DefaultOrganizationTeamPreview {
  const additions: OrganizationTeamMemberInput[] = []; const updates: Array<OrganizationTeamMemberInput & { memberId: string }> = []; const skipped = new Set<string>();
  for (const organizationId of organizationIds) {
    const organization = state.organizations.find((item) => item.id === organizationId); if (!organization || organization.ownerId !== ownerUserId) continue;
    for (const item of getUserDefaultOrganizationTeamMembers(state).filter((candidate) => candidate.ownerUserId === ownerUserId)) {
      const user = state.users.find((candidate) => candidate.id === item.userId); const role = getSalesTeamRoles(state).find((candidate) => candidate.id === item.teamRoleId);
      if (!activeUser(user) || !role?.isActive || role.isSystem || item.userId === organization.ownerId || user!.distributorId !== organization.distributorId && user!.role !== "HQ_ADMIN") { skipped.add(item.userId); continue; }
      const input: OrganizationTeamMemberInput = { userId: item.userId, teamRoleId: item.teamRoleId, organizationAccessLevel: item.organizationAccessLevel, contactAccessLevel: item.contactAccessLevel, dealAccessLevel: item.dealAccessLevel };
      const existing = getOrganizationTeamMembers(state).find((candidate) => candidate.organizationId === organizationId && candidate.userId === item.userId);
      if (!existing) additions.push(input); else if (existing.teamRoleId !== input.teamRoleId || existing.organizationAccessLevel !== input.organizationAccessLevel || existing.contactAccessLevel !== input.contactAccessLevel || existing.dealAccessLevel !== input.dealAccessLevel) updates.push({ ...input, memberId: existing.id });
    }
  }
  return { organizationIds: organizationIds.filter((id) => state.organizations.some((organization) => organization.id === id && organization.ownerId === ownerUserId)), additions, updates, skippedUserIds: [...skipped] };
}
function applyDefaultOrganizationTeamUnchecked(state: CrmState, organizationIds: string[], ownerUserId: string, context: MutationContext) {
  const preview = previewDefaultOrganizationTeam(state, organizationIds, ownerUserId); let members = getOrganizationTeamMembers(state); let added = 0; let updated = 0;
  for (const organizationId of preview.organizationIds) for (const item of getUserDefaultOrganizationTeamMembers(state).filter((candidate) => candidate.ownerUserId === ownerUserId)) {
    const organization = state.organizations.find((candidate) => candidate.id === organizationId)!; const user = state.users.find((candidate) => candidate.id === item.userId); const role = getSalesTeamRoles(state).find((candidate) => candidate.id === item.teamRoleId);
    if (!activeUser(user) || !role?.isActive || role.isSystem || item.userId === organization.ownerId || user!.distributorId !== organization.distributorId && user!.role !== "HQ_ADMIN") continue;
    const existing = members.find((candidate) => candidate.organizationId === organizationId && candidate.userId === item.userId);
    const values = { teamRoleId: item.teamRoleId, organizationAccessLevel: item.organizationAccessLevel, contactAccessLevel: item.contactAccessLevel, dealAccessLevel: item.dealAccessLevel };
    if (existing) { if (Object.entries(values).some(([key, value]) => existing[key as keyof typeof values] !== value)) { members = members.map((candidate) => candidate.id === existing.id ? { ...candidate, ...values, updatedAt: context.now } : candidate); updated += 1; } }
    else { members = [{ id: context.id("organization-team-member"), organizationId, userId: item.userId, ...values, createdAt: context.now, updatedAt: context.now }, ...members]; added += 1; }
  }
  const activities = preview.organizationIds.map((organizationId) => activityFor(state, context, "ORGANIZATION", organizationId, "SYSTEM", "默认企业客户团队已应用", `新增 ${added} · 更新 ${updated}`));
  return { state: { ...state, organizationTeamMembers: members, userDefaultOrganizationTeamMembers: getUserDefaultOrganizationTeamMembers(state), salesTeamRoles: getSalesTeamRoles(state), activities: [...activities, ...state.activities] }, preview };
}
export function applyOrganizationOwnerDefaultTeamState(state: CrmState, organizationId: string, context: MutationContext) {
  const organization = assertOrganizationTeamManager(state, organizationId); return applyDefaultOrganizationTeamUnchecked(state, [organization.id], organization.ownerId, context);
}
export function applyMyDefaultTeamToOrganizationsState(state: CrmState, context: MutationContext) {
  const actor = resolveActor(state); return applyDefaultOrganizationTeamUnchecked(state, state.organizations.filter((item) => item.ownerId === actor.id).map((item) => item.id), actor.id, context);
}
export function addOrganizationState(state: CrmState, input: Omit<Organization, "id" | "lastActivityAt">, context: MutationContext) {
  assertWritableDistributor(state, input.distributorId); assertOwner(state, input.ownerId, input.distributorId); assertName(input.name);
  assertOrganizationParent(state, undefined, input.distributorId, input.parentOrganizationId);
  const organization: Organization = { ...input, id: context.id("org"), lastActivityAt: context.now };
  let nextState: CrmState = { ...state, organizations: [organization, ...state.organizations], organizationTeamMembers: getOrganizationTeamMembers(state), userDefaultOrganizationTeamMembers: getUserDefaultOrganizationTeamMembers(state), salesTeamRoles: getSalesTeamRoles(state) };
  return { state: nextState, record: organization };
}
export function updateOrganizationState(state: CrmState, organizationId: string, patch: Partial<Organization>, context: MutationContext) {
  const organization = uniqueRecord(state.organizations, organizationId, "ORGANIZATION");
  assertWritableDistributor(state, organization.distributorId);
  assertImmutable(organization, patch, ["id", "distributorId", "lastActivityAt"]);
  const next = { ...organization, ...patch, lastActivityAt: context.now };
  assertName(next.name);
  if (!next.industry.trim()) fail("INDUSTRY_REQUIRED", "行业不能为空");
  if (!next.country.trim()) fail("COUNTRY_REQUIRED", "国家不能为空");
  assertOwner(state, next.ownerId, organization.distributorId);
  if (Object.prototype.hasOwnProperty.call(patch, "parentOrganizationId")) {
    const actor = resolveActor(state);
    const currentParent = organization.parentOrganizationId ? state.organizations.find((item) => item.id === organization.parentOrganizationId) : undefined;
    if (actor.role !== "HQ_ADMIN" && currentParent && currentParent.distributorId !== organization.distributorId && next.parentOrganizationId !== organization.parentOrganizationId) fail("ORGANIZATION_PARENT_SCOPE", "跨分销商组织关系只能由 HQ 管理员调整");
    assertOrganizationParent(state, organizationId, organization.distributorId, next.parentOrganizationId);
  }
  const parentChanged = organization.parentOrganizationId !== next.parentOrganizationId;
  const ownerChanged = organization.ownerId !== next.ownerId;
  const ownerActivity = ownerChanged ? activityFor(state, context, "ORGANIZATION", organizationId, "SYSTEM", "企业负责人已变更", `${state.users.find((user) => user.id === organization.ownerId)?.name || organization.ownerId} → ${state.users.find((user) => user.id === next.ownerId)?.name || next.ownerId}`) : undefined;
  let updatedState: CrmState = {
    ...state,
    organizations: state.organizations.map((item) => item.id === organizationId ? next : item),
    organizationTeamMembers: getOrganizationTeamMembers(state).filter((item) => !(ownerChanged && item.organizationId === organizationId && item.userId === next.ownerId)),
    activities: [activityFor(state, context, "ORGANIZATION", organizationId, "SYSTEM", parentChanged ? "组织关系已变更" : "Organization updated", parentChanged ? "上级组织关系已更新" : undefined), ...(ownerActivity ? [ownerActivity] : []), ...state.activities],
  };
  return updatedState;
}
export function addContactState(state: CrmState, input: Omit<Contact, "id" | "lastActivityAt">, context: MutationContext) {
  assertWritableDistributor(state, input.distributorId); assertOwner(state, input.ownerId, input.distributorId); assertName(input.name);
  if (!input.email.trim()) fail("EMAIL_REQUIRED", "Email 不能为空");
  if (input.organizationId && !state.organizations.some((item) => item.id === input.organizationId && item.distributorId === input.distributorId)) fail("ORGANIZATION_DISTRIBUTOR", "联系人组织必须属于相同分销商");
  const contact: Contact = { ...input, id: context.id("contact"), lastActivityAt: context.now };
  const relationship: ContactOrganizationRelationship | undefined = input.organizationId ? { id: context.id("contact-org"), contactId: contact.id, organizationId: input.organizationId, relationshipType: "EMPLOYEE", jobTitle: input.jobTitle, department: "", isPrimary: true, startDate: context.now.slice(0, 10), status: "ACTIVE", notes: "", createdAt: context.now, updatedAt: context.now } : undefined;
  return { state: { ...state, contacts: [contact, ...state.contacts], contactOrganizationRelationships: relationship ? [relationship, ...getContactOrganizationRelationships(state)] : getContactOrganizationRelationships(state) }, record: contact };
}

export type ContactOrganizationRelationshipInput = Pick<ContactOrganizationRelationship, "organizationId" | "relationshipType" | "jobTitle" | "department" | "startDate" | "endDate" | "status" | "notes"> & { isPrimary?: boolean };
function assertRelationshipManager(state: CrmState, contactId: string, organizationId: string) {
  const contact = uniqueRecord(state.contacts, contactId, "CONTACT");
  const organization = uniqueRecord(state.organizations, organizationId, "ORGANIZATION");
  const actor = resolveActor(state);
  if (actor.role === "HQ_ADMIN") return { contact, organization };
  if (!["DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES"].includes(actor.role) || contact.distributorId !== actor.distributorId || organization.distributorId !== actor.distributorId) fail("OUT_OF_SCOPE", "只能管理当前分销商范围内的企业关联");
  return { contact, organization };
}
function validateRelationshipInput(input: ContactOrganizationRelationshipInput) {
  if (!["EMPLOYEE", "CONSULTANT", "BOARD_MEMBER", "ADVISOR", "PARTNER", "OTHER"].includes(input.relationshipType)) fail("RELATIONSHIP_TYPE_INVALID", "请选择有效的关系类型");
  if (!["ACTIVE", "FORMER"].includes(input.status)) fail("RELATIONSHIP_STATUS_INVALID", "请选择有效的关系状态");
  if (input.startDate && !Number.isFinite(Date.parse(input.startDate))) fail("RELATIONSHIP_DATE_INVALID", "请选择有效的开始日期");
  if (input.endDate && (!Number.isFinite(Date.parse(input.endDate)) || (input.startDate && Date.parse(input.endDate) < Date.parse(input.startDate)))) fail("RELATIONSHIP_DATE_INVALID", "结束日期不能早于开始日期");
  if (input.status === "ACTIVE" && input.endDate) fail("RELATIONSHIP_DATE_INVALID", "有效关系不能填写结束日期");
}
function syncContactPrimary(state: CrmState, contactId: string, relationships: ContactOrganizationRelationship[], now: string) {
  const active = relationships.filter((item) => item.contactId === contactId && item.status === "ACTIVE");
  if (active.length && active.filter((item) => item.isPrimary).length !== 1) fail("RELATIONSHIP_PRIMARY_REQUIRED", "有效企业关联必须有且只有一个主要任职企业");
  if (relationships.some((item) => item.contactId === contactId && item.status === "FORMER" && item.isPrimary)) fail("RELATIONSHIP_PRIMARY_FORMER", "历史关联不能设为主要任职企业");
  const primary = active.find((item) => item.isPrimary);
  return state.contacts.map((contact) => contact.id === contactId ? { ...contact, organizationId: primary?.organizationId, jobTitle: primary?.jobTitle || contact.jobTitle, lastActivityAt: now } : contact);
}
export function addContactOrganizationRelationshipState(state: CrmState, contactId: string, input: ContactOrganizationRelationshipInput, context: MutationContext) {
  const { organization } = assertRelationshipManager(state, contactId, input.organizationId);
  validateRelationshipInput(input);
  const current = getContactOrganizationRelationships(state);
  if (input.status === "ACTIVE" && current.some((item) => item.contactId === contactId && item.organizationId === input.organizationId && item.status === "ACTIVE")) fail("RELATIONSHIP_DUPLICATE", "该联系人与企业已存在有效关联");
  const hasActive = current.some((item) => item.contactId === contactId && item.status === "ACTIVE");
  const isPrimary = input.status === "ACTIVE" && (!hasActive || Boolean(input.isPrimary));
  const relationship: ContactOrganizationRelationship = { ...input, id: context.id("contact-org"), contactId, isPrimary, endDate: input.status === "ACTIVE" ? undefined : input.endDate, createdAt: context.now, updatedAt: context.now };
  const relationships = [relationship, ...current.map((item) => isPrimary && item.contactId === contactId ? { ...item, isPrimary: false, updatedAt: context.now } : item)];
  const next = { ...state, contacts: syncContactPrimary(state, contactId, relationships, context.now), contactOrganizationRelationships: relationships, activities: [activityFor(state, context, "CONTACT", contactId, "SYSTEM", "企业关联已新增", organization.name), ...state.activities] };
  return { state: next, record: relationship };
}
export function updateContactOrganizationRelationshipState(state: CrmState, relationshipId: string, patch: Partial<ContactOrganizationRelationshipInput>, context: MutationContext, replacementPrimaryRelationshipId?: string) {
  const current = getContactOrganizationRelationships(state);
  const relationship = uniqueRecord(current, relationshipId, "CONTACT_ORGANIZATION_RELATIONSHIP");
  const { organization } = assertRelationshipManager(state, relationship.contactId, relationship.organizationId);
  assertImmutable(relationship, patch, ["organizationId"]);
  const nextRelationship = { ...relationship, ...patch, updatedAt: context.now };
  validateRelationshipInput(nextRelationship);
  if (patch.isPrimary && nextRelationship.status !== "ACTIVE") fail("RELATIONSHIP_PRIMARY_FORMER", "历史关联不能设为主要任职企业");
  if (nextRelationship.status === "FORMER") nextRelationship.isPrimary = false;
  if (nextRelationship.status === "ACTIVE" && !current.some((item) => item.id !== relationshipId && item.contactId === relationship.contactId && item.status === "ACTIVE")) nextRelationship.isPrimary = true;
  const makingPrimary = nextRelationship.status === "ACTIVE" && Boolean(patch.isPrimary);
  let relationships = current.map((item) => item.id === relationshipId ? nextRelationship : makingPrimary && item.contactId === relationship.contactId ? { ...item, isPrimary: false, updatedAt: context.now } : item);
  const active = relationships.filter((item) => item.contactId === relationship.contactId && item.status === "ACTIVE");
  if (active.length && !active.some((item) => item.isPrimary)) {
    const replacement = relationships.find((item) => item.id === replacementPrimaryRelationshipId && item.contactId === relationship.contactId && item.status === "ACTIVE") || fail("RELATIONSHIP_PRIMARY_REQUIRED", "结束主要关联时必须选择另一个有效的主要任职企业");
    relationships = relationships.map((item) => item.contactId === relationship.contactId ? { ...item, isPrimary: item.id === replacement.id, updatedAt: context.now } : item);
  }
  const detail = `${organization.name} · ${relationship.relationshipType} → ${nextRelationship.relationshipType} · ${relationship.status} → ${nextRelationship.status}`;
  return { ...state, contacts: syncContactPrimary(state, relationship.contactId, relationships, context.now), contactOrganizationRelationships: relationships, activities: [activityFor(state, context, "CONTACT", relationship.contactId, "SYSTEM", makingPrimary ? "主要任职企业已更新" : nextRelationship.status !== relationship.status ? nextRelationship.status === "FORMER" ? "企业关联已结束" : "企业关联已恢复" : "企业关联已更新", detail), ...state.activities] };
}
export function deleteContactOrganizationRelationshipState(state: CrmState, relationshipId: string, context: MutationContext, replacementPrimaryRelationshipId?: string) {
  const current = getContactOrganizationRelationships(state);
  const relationship = uniqueRecord(current, relationshipId, "CONTACT_ORGANIZATION_RELATIONSHIP");
  const { organization } = assertRelationshipManager(state, relationship.contactId, relationship.organizationId);
  let relationships = current.filter((item) => item.id !== relationshipId);
  const active = relationships.filter((item) => item.contactId === relationship.contactId && item.status === "ACTIVE");
  if (active.length && !active.some((item) => item.isPrimary)) {
    const replacement = active.find((item) => item.id === replacementPrimaryRelationshipId) || fail("RELATIONSHIP_PRIMARY_REQUIRED", "解除主要关联时必须选择另一个有效的主要任职企业");
    relationships = relationships.map((item) => item.contactId === relationship.contactId ? { ...item, isPrimary: item.id === replacement.id, updatedAt: context.now } : item);
  }
  return { ...state, contacts: syncContactPrimary(state, relationship.contactId, relationships, context.now), contactOrganizationRelationships: relationships, activities: [activityFor(state, context, "CONTACT", relationship.contactId, "SYSTEM", "企业关联已解除", organization.name), ...state.activities] };
}
const defaultDealContactRoleNames = ["Decision Maker", "Evaluator", "Business User", "Executive Sponsor", "Economic Buyer", "Technical Buyer", "Other"];
export function getDealContactRoleOptions(state: CrmState): DealContactRoleOption[] {
  return (state.dealContactRoleOptions || defaultDealContactRoleNames.map((name, index) => ({ id: `legacy-deal-contact-role-option-${index + 1}`, name, active: true, sortOrder: index + 1 }))).slice().sort((left, right) => left.sortOrder - right.sortOrder);
}
export function getDealContactRoles(state: CrmState): DealContactRole[] {
  if (Array.isArray(state.dealContactRoles)) return state.dealContactRoles;
  return state.deals.flatMap((deal) => deal.primaryContactId ? [{ id: `legacy-deal-contact-role-${deal.id}-${deal.primaryContactId}`, dealId: deal.id, contactId: deal.primaryContactId, role: null, isPrimary: true, createdAt: deal.createdAt, updatedAt: deal.lastActivityAt }] : []);
}
function assertDealContactRoleAccess(state: CrmState, dealId: string, contactId: string, write: boolean) {
  const deal = uniqueRecord(state.deals, dealId, "DEAL");
  if (write) assertDealEditAccess(state, dealId);
  const actor = resolveActor(state);
  if (actor.role !== "HQ_ADMIN" && deal.distributorId !== actor.distributorId) fail("OUT_OF_SCOPE", "无权访问该商机联系人角色");
  const contact = uniqueRecord(state.contacts, contactId, "CONTACT");
  if (actor.role !== "HQ_ADMIN" && contact.distributorId !== actor.distributorId) fail("OUT_OF_SCOPE", "无权访问该联系人");
  return { deal, contact };
}
function validateDealContactRoleValue(state: CrmState, role: string | null) {
  if (role !== null && !getDealContactRoleOptions(state).some((option) => option.active && option.name === role)) fail("DEAL_CONTACT_ROLE_INVALID", "请选择当前有效的商机联系人角色，或留空");
}
function syncDealPrimaryContact(state: CrmState, dealId: string, roles: DealContactRole[], now: string) {
  const primary = roles.find((item) => item.dealId === dealId && item.isPrimary);
  return state.deals.map((deal) => deal.id === dealId ? { ...deal, primaryContactId: primary?.contactId, lastActivityAt: now } : deal);
}
export type DealContactRoleInput = Pick<DealContactRole, "contactId" | "role" | "isPrimary">;
export function addDealContactRolesState(state: CrmState, dealId: string, inputs: DealContactRoleInput[], context: MutationContext, allowDuplicate = false) {
  if (!inputs.length || inputs.length > 200) fail("DEAL_CONTACT_ROLE_BATCH_LIMIT", "一次必须选择 1 至 200 个联系人");
  if (inputs.filter((item) => item.isPrimary).length > 1) fail("DEAL_CONTACT_ROLE_PRIMARY_CONFLICT", "一次只能选择一个主要联系人");
  const current = getDealContactRoles(state);
  const seen = new Set<string>();
  for (const input of inputs) {
    assertDealContactRoleAccess(state, dealId, input.contactId, true); validateDealContactRoleValue(state, input.role);
    if (!allowDuplicate && (seen.has(input.contactId) || current.some((item) => item.dealId === dealId && item.contactId === input.contactId))) fail("DEAL_CONTACT_ROLE_DUPLICATE", "该联系人已关联当前商机，请编辑已有角色；如需重复关联请明确确认");
    seen.add(input.contactId);
  }
  const newPrimary = inputs.find((item) => item.isPrimary);
  const created = inputs.map((input) => ({ ...input, id: context.id("deal-contact-role"), dealId, createdAt: context.now, updatedAt: context.now }));
  const roles = [...created, ...current.map((item) => newPrimary && item.dealId === dealId ? { ...item, isPrimary: false, updatedAt: context.now } : item)];
  const detail = created.map((item) => `${state.contacts.find((contact) => contact.id === item.contactId)?.name || item.contactId}${item.role ? ` · ${item.role}` : ""}`).join("；");
  return { state: { ...state, deals: syncDealPrimaryContact(state, dealId, roles, context.now), dealContactRoles: roles, dealContactRoleOptions: getDealContactRoleOptions(state), activities: [activityFor(state, context, "DEAL", dealId, "SYSTEM", "商机联系人角色已添加", detail), ...state.activities] }, records: created };
}
export function updateDealContactRoleState(state: CrmState, roleId: string, patch: Partial<Pick<DealContactRole, "contactId" | "role" | "isPrimary">>, context: MutationContext, allowDuplicate = false) {
  const current = getDealContactRoles(state);
  const roleRecord = uniqueRecord(current, roleId, "DEAL_CONTACT_ROLE");
  assertDealContactRoleAccess(state, roleRecord.dealId, patch.contactId || roleRecord.contactId, true);
  validateDealContactRoleValue(state, patch.role === undefined ? roleRecord.role : patch.role);
  const next = { ...roleRecord, ...patch, updatedAt: context.now };
  if (!allowDuplicate && current.some((item) => item.id !== roleId && item.dealId === roleRecord.dealId && item.contactId === next.contactId)) fail("DEAL_CONTACT_ROLE_DUPLICATE", "该联系人已关联当前商机，请编辑已有角色；如需重复关联请明确确认");
  const roles = current.map((item) => item.id === roleId ? next : next.isPrimary && item.dealId === roleRecord.dealId ? { ...item, isPrimary: false, updatedAt: context.now } : item);
  const detail = `${state.contacts.find((contact) => contact.id === next.contactId)?.name || next.contactId} · ${next.role || "未指定角色"}${next.isPrimary ? " · Primary" : ""}`;
  return { ...state, deals: syncDealPrimaryContact(state, roleRecord.dealId, roles, context.now), dealContactRoles: roles, dealContactRoleOptions: getDealContactRoleOptions(state), activities: [activityFor(state, context, "DEAL", roleRecord.dealId, "SYSTEM", "商机联系人角色已更新", detail), ...state.activities] };
}
export function deleteDealContactRoleState(state: CrmState, roleId: string, context: MutationContext) {
  const current = getDealContactRoles(state);
  const roleRecord = uniqueRecord(current, roleId, "DEAL_CONTACT_ROLE");
  const { contact } = assertDealContactRoleAccess(state, roleRecord.dealId, roleRecord.contactId, true);
  const roles = current.filter((item) => item.id !== roleId);
  return { ...state, deals: syncDealPrimaryContact(state, roleRecord.dealId, roles, context.now), dealContactRoles: roles, dealContactRoleOptions: getDealContactRoleOptions(state), activities: [activityFor(state, context, "DEAL", roleRecord.dealId, "SYSTEM", "商机联系人角色已移除", contact.name), ...state.activities] };
}
export function addDealContactRoleOptionState(state: CrmState, name: string, context: MutationContext) {
  assertHq(state); const normalized = name.trim(); if (!normalized) fail("ROLE_NAME_REQUIRED", "角色名称不能为空");
  const options = getDealContactRoleOptions(state); if (options.some((item) => item.name.toLowerCase() === normalized.toLowerCase())) fail("ROLE_NAME_CONFLICT", "角色名称已存在");
  const option = { id: context.id("deal-contact-role-option"), name: normalized, active: true, sortOrder: Math.max(0, ...options.map((item) => item.sortOrder)) + 1 };
  return { state: { ...state, dealContactRoleOptions: [...options, option] }, record: option };
}
export function updateDealContactRoleOptionState(state: CrmState, optionId: string, patch: Partial<Pick<DealContactRoleOption, "name" | "active" | "sortOrder">>) {
  assertHq(state); const options = getDealContactRoleOptions(state); const option = uniqueRecord(options, optionId, "DEAL_CONTACT_ROLE_OPTION");
  const next = { ...option, ...patch, name: (patch.name ?? option.name).trim() }; if (!next.name) fail("ROLE_NAME_REQUIRED", "角色名称不能为空");
  if (options.some((item) => item.id !== optionId && item.name.toLowerCase() === next.name.toLowerCase())) fail("ROLE_NAME_CONFLICT", "角色名称已存在");
  return { ...state, dealContactRoleOptions: options.map((item) => item.id === optionId ? next : item), dealContactRoles: getDealContactRoles(state).map((role) => role.role === option.name ? { ...role, role: next.name } : role) };
}

const defaultSalesTeamRoleNames = ["Account Manager", "Sales Manager", "Sales Representative", "Executive Sponsor", "Solution Engineer", "Sales Support"];
export function getSalesTeamRoles(state: CrmState): SalesTeamRole[] {
  const roles = state.salesTeamRoles || [
    { id: "sales-team-role-owner", name: "Opportunity Owner", sortOrder: 0, isActive: true, isSystem: true },
    ...defaultSalesTeamRoleNames.map((name, index) => ({ id: `legacy-sales-team-role-${index + 1}`, name, sortOrder: index + 1, isActive: true, isSystem: false })),
  ];
  return roles.slice().sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name));
}
export function getDealTeamMembers(state: CrmState): DealTeamMember[] { return state.dealTeamMembers || []; }
export function getUserDefaultDealTeamMembers(state: CrmState): UserDefaultDealTeamMember[] { return state.userDefaultDealTeamMembers || []; }
const activeUser = (user: DemoUser | undefined) => Boolean(user && user.status !== "INACTIVE");
function validDealAccessLevel(value: unknown): value is DealAccessLevel { return value === "READ" || value === "EDIT"; }
export function canEditDeal(state: CrmState, deal: Deal, actor = resolveActor(state)) {
  if (!activeUser(actor) || actor.role === "VIEWER") return false;
  if (actor.role === "HQ_ADMIN") return true;
  if (actor.distributorId !== deal.distributorId) return false;
  if (actor.role === "DISTRIBUTOR_MANAGER" || actor.id === deal.ownerId) return true;
  return getDealTeamMembers(state).some((item) => item.dealId === deal.id && item.userId === actor.id && item.dealAccessLevel === "EDIT")
    || hasDealAccessThroughOrganizationTeam(state, deal, "EDIT", actor.id);
}
export function assertDealEditAccess(state: CrmState, dealId: string) {
  const deal = uniqueRecord(state.deals, dealId, "DEAL");
  assertWritableDistributor(state, deal.distributorId);
  if (!canEditDeal(state, deal)) fail("DEAL_READ_ONLY", "当前用户对该商机只有只读权限");
  return deal;
}

export type DealProductInput = Pick<DealProduct, "productId" | "planId" | "capabilityIds">;
export interface DealProductDetail {
  relation: DealProduct;
  product?: Product;
  plan?: Product["plans"][number];
  capabilities: Product["capabilities"];
}
function legacyDealProducts(state: CrmState): DealProduct[] {
  return state.deals.filter((deal) => typeof deal.productId === "string" && deal.productId).map((deal) => ({ id: `legacy-deal-product-${deal.id}`, dealId: deal.id, productId: deal.productId, planId: null, capabilityIds: Array.isArray(deal.capabilityIds) ? [...new Set(deal.capabilityIds)] : [], createdById: null, createdAt: deal.createdAt, updatedById: null, updatedAt: deal.lastActivityAt || deal.createdAt }));
}
export function selectDealProducts(state: CrmState, dealId?: string): DealProduct[] {
  const rows = state.dealProducts === undefined ? legacyDealProducts(state) : state.dealProducts;
  return rows.filter((item) => !dealId || item.dealId === dealId).slice().sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id));
}
export function selectDealProductDetails(state: CrmState, dealId: string): DealProductDetail[] {
  return selectDealProducts(state, dealId).map((relation) => {
    const product = state.products.find((item) => item.id === relation.productId);
    const normalized = product ? normalizeProduct(product) : undefined;
    return { relation, product: normalized, plan: normalized?.plans.find((item) => item.id === relation.planId), capabilities: normalized?.capabilities.filter((item) => relation.capabilityIds.includes(item.id)) || [] };
  });
}
function materializeLegacyDealProducts(state: CrmState) {
  return state.dealProducts === undefined ? legacyDealProducts(state) : state.dealProducts;
}
function validateDealProduct(state: CrmState, input: DealProductInput, allowMissingPlan = false) {
  const product = normalizeProduct(state.products.find((item) => item.id === input.productId) || fail("PRODUCT_INVALID", "请选择有效产品"));
  if (product.status !== "ACTIVE") fail("PRODUCT_INACTIVE", "只能新增或修改启用中的产品关联");
  if (!allowMissingPlan && !input.planId) fail("PRODUCT_PLAN_REQUIRED", "请选择有效销售版本");
  if (input.planId) {
    const plan = product.plans.find((item) => item.id === input.planId);
    if (!plan || plan.status !== "ACTIVE") fail("PRODUCT_PLAN_INVALID", "销售版本必须属于所选产品且处于启用状态");
  }
  if (!Array.isArray(input.capabilityIds) || new Set(input.capabilityIds).size !== input.capabilityIds.length || input.capabilityIds.some((id) => !product.capabilities.some((item) => item.id === id && item.enabled))) fail("CAPABILITY_INVALID", "附加能力必须属于所选产品、处于启用状态且不可重复");
  return product;
}
function syncDealProductProjection(state: CrmState, dealId: string, rows: DealProduct[], context: MutationContext) {
  const deal = uniqueRecord(state.deals, dealId, "DEAL");
  const primary = rows.filter((item) => item.dealId === dealId).slice().sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id))[0];
  if (!primary) return { ...state, deals: state.deals.map((item) => item.id === dealId ? { ...item, lastActivityAt: context.now } : item) };
  const nextDeal: Deal = { ...deal, productId: primary.productId, capabilityIds: [...primary.capabilityIds], lastActivityAt: context.now };
  const fieldHistories = buildDealFieldHistories(state, deal, nextDeal, context, context.id("deal-change"));
  return { ...state, deals: state.deals.map((item) => item.id === dealId ? nextDeal : item), dealFieldHistories: [...fieldHistories, ...getDealFieldHistories(state)], dealHistoryTrackingSettings: getDealHistoryTrackingSettings(state) };
}
export function addDealProductsState(state: CrmState, dealId: string, inputs: DealProductInput[], context: MutationContext) {
  assertDealEditAccess(state, dealId);
  if (!inputs.length) fail("DEAL_PRODUCT_REQUIRED", "请至少选择一个产品和销售版本");
  const rows = materializeLegacyDealProducts(state);
  const existingKeys = new Set(rows.filter((item) => item.dealId === dealId).map((item) => `${item.productId}:${item.planId || ""}`));
  const inputKeys = inputs.map((item) => `${item.productId}:${item.planId || ""}`);
  if (new Set(inputKeys).size !== inputKeys.length || inputKeys.some((key) => existingKeys.has(key))) fail("DEAL_PRODUCT_DUPLICATE", "同一产品和销售版本不能重复添加到当前商机");
  const actor = resolveActor(state);
  const products = inputs.map((input) => validateDealProduct(state, input));
  const records: DealProduct[] = inputs.map((input) => ({ id: context.id("deal-product"), dealId, productId: input.productId, planId: input.planId, capabilityIds: [...input.capabilityIds], createdById: actor.id, createdAt: context.now, updatedById: actor.id, updatedAt: context.now }));
  const allRows = [...rows, ...records];
  let next = syncDealProductProjection({ ...state, dealProducts: allRows }, dealId, allRows, context);
  next = { ...next, activities: [...records.map((record, index) => { const product = products[index]; const plan = product.plans.find((item) => item.id === record.planId); const addons = product.capabilities.filter((item) => record.capabilityIds.includes(item.id)).map((item) => item.name).join(" · ") || "None"; return activityFor(state, context, "DEAL", dealId, "SYSTEM", "商机产品已添加", `${product.name} / ${plan?.name || "待配置版本"} / Add-ons: ${addons}`); }), ...state.activities] };
  return { state: next, records };
}
export function updateDealProductState(state: CrmState, relationId: string, patch: Pick<DealProduct, "planId" | "capabilityIds">, context: MutationContext) {
  const rows = materializeLegacyDealProducts(state);
  const current = uniqueRecord(rows, relationId, "DEAL_PRODUCT");
  assertDealEditAccess(state, current.dealId);
  const nextInput: DealProductInput = { productId: current.productId, planId: patch.planId, capabilityIds: patch.capabilityIds };
  const product = validateDealProduct(state, nextInput);
  if (rows.some((item) => item.id !== relationId && item.dealId === current.dealId && item.productId === current.productId && item.planId === patch.planId)) fail("DEAL_PRODUCT_DUPLICATE", "同一产品和销售版本不能重复添加到当前商机");
  const actor = resolveActor(state); const updated: DealProduct = { ...current, ...patch, capabilityIds: [...patch.capabilityIds], updatedById: actor.id, updatedAt: context.now };
  const allRows = rows.map((item) => item.id === relationId ? updated : item);
  let next = syncDealProductProjection({ ...state, dealProducts: allRows }, current.dealId, allRows, context);
  const beforePlan = product.plans.find((item) => item.id === current.planId)?.name || "待配置版本"; const afterPlan = product.plans.find((item) => item.id === updated.planId)?.name || "待配置版本";
  const addons = product.capabilities.filter((item) => updated.capabilityIds.includes(item.id)).map((item) => item.name).join(" · ") || "None";
  next = { ...next, activities: [activityFor(state, context, "DEAL", current.dealId, "SYSTEM", "商机产品已更新", `${product.name} / ${beforePlan} → ${afterPlan} / Add-ons: ${addons}`), ...state.activities] };
  return next;
}
export function removeDealProductState(state: CrmState, relationId: string, context: MutationContext) {
  const rows = materializeLegacyDealProducts(state); const current = uniqueRecord(rows, relationId, "DEAL_PRODUCT");
  assertDealEditAccess(state, current.dealId);
  const product = state.products.find((item) => item.id === current.productId); const plan = product ? normalizeProduct(product).plans.find((item) => item.id === current.planId) : undefined;
  const allRows = rows.filter((item) => item.id !== relationId);
  let next = syncDealProductProjection({ ...state, dealProducts: allRows }, current.dealId, allRows, context);
  next = { ...next, activities: [activityFor(state, context, "DEAL", current.dealId, "SYSTEM", "商机产品已移除", `${product?.name || current.productId} / ${plan?.name || "待配置版本"}`), ...state.activities] };
  return next;
}
export function canTransferDealOwner(state: CrmState, deal: Deal, actor = resolveActor(state)) {
  return actor.role === "HQ_ADMIN" || actor.role === "DISTRIBUTOR_MANAGER" && actor.distributorId === deal.distributorId || actor.id === deal.ownerId;
}
export function getEligibleDealTeamUsers(state: CrmState, deal: Deal) {
  return state.users.filter((user) => activeUser(user) && user.id !== deal.ownerId && (user.distributorId === deal.distributorId || user.role === "HQ_ADMIN"));
}
function assertSalesTeamRole(state: CrmState, teamRoleId: string, allowInactive = false) {
  const role = uniqueRecord(getSalesTeamRoles(state), teamRoleId, "SALES_TEAM_ROLE");
  if (role.isSystem) fail("SALES_TEAM_ROLE_SYSTEM", "Opportunity Owner 是系统保留角色，不能分配给普通团队成员");
  if (!allowInactive && !role.isActive) fail("SALES_TEAM_ROLE_INACTIVE", "请选择已启用的销售团队角色");
  return role;
}
function assertEligibleDealTeamUser(state: CrmState, deal: Deal, userId: string) {
  if (userId === deal.ownerId) fail("DEAL_TEAM_OWNER_DUPLICATE", "商机负责人已作为系统成员展示，不能重复添加");
  const user = uniqueRecord(state.users, userId, "USER");
  if (!activeUser(user)) fail("DEAL_TEAM_USER_INACTIVE", "已停用用户不能加入商机团队");
  if (user.distributorId !== deal.distributorId && user.role !== "HQ_ADMIN") fail("OUT_OF_SCOPE", "只能添加同一分销商的有效用户或 HQ 用户");
  return user;
}
export type DealTeamMemberInput = Pick<DealTeamMember, "userId" | "teamRoleId" | "dealAccessLevel">;
export function addDealTeamMembersState(state: CrmState, dealId: string, inputs: DealTeamMemberInput[], context: MutationContext) {
  const deal = assertDealEditAccess(state, dealId);
  if (!inputs.length || inputs.length > 200) fail("DEAL_TEAM_BATCH_LIMIT", "一次必须选择 1 至 200 个团队成员");
  const current = getDealTeamMembers(state); const selected = new Set<string>();
  for (const input of inputs) {
    assertEligibleDealTeamUser(state, deal, input.userId); assertSalesTeamRole(state, input.teamRoleId);
    if (!validDealAccessLevel(input.dealAccessLevel)) fail("DEAL_ACCESS_INVALID", "请选择有效的商机访问级别");
    if (selected.has(input.userId) || current.some((item) => item.dealId === dealId && item.userId === input.userId)) fail("DEAL_TEAM_DUPLICATE", "该用户已是当前商机团队成员，请编辑现有成员");
    selected.add(input.userId);
  }
  const created: DealTeamMember[] = inputs.map((input) => ({ ...input, id: context.id("deal-team-member"), dealId, createdAt: context.now, updatedAt: context.now }));
  const detail = created.map((item) => `${state.users.find((user) => user.id === item.userId)?.name || item.userId} · ${getSalesTeamRoles(state).find((role) => role.id === item.teamRoleId)?.name} · ${item.dealAccessLevel}`).join("；");
  return { state: { ...state, dealTeamMembers: [...created, ...current], userDefaultDealTeamMembers: getUserDefaultDealTeamMembers(state), salesTeamRoles: getSalesTeamRoles(state), activities: [activityFor(state, context, "DEAL", dealId, "SYSTEM", "商机团队成员已添加", detail), ...state.activities] }, records: created };
}
export function updateDealTeamMemberState(state: CrmState, memberId: string, patch: Partial<Pick<DealTeamMember, "teamRoleId" | "dealAccessLevel">>, context: MutationContext) {
  const current = getDealTeamMembers(state); const member = uniqueRecord(current, memberId, "DEAL_TEAM_MEMBER");
  assertDealEditAccess(state, member.dealId);
  assertImmutable(member, patch as Partial<DealTeamMember>, ["id", "dealId", "userId", "createdAt"]);
  if (Object.prototype.hasOwnProperty.call(patch, "teamRoleId")) assertSalesTeamRole(state, patch.teamRoleId!);
  const next = { ...member, ...patch, updatedAt: context.now };
  if (!validDealAccessLevel(next.dealAccessLevel)) fail("DEAL_ACCESS_INVALID", "请选择有效的商机访问级别");
  const beforeRole = getSalesTeamRoles(state).find((role) => role.id === member.teamRoleId)?.name || member.teamRoleId;
  const afterRole = getSalesTeamRoles(state).find((role) => role.id === next.teamRoleId)?.name || next.teamRoleId;
  const user = state.users.find((item) => item.id === member.userId);
  return { ...state, dealTeamMembers: current.map((item) => item.id === memberId ? next : item), salesTeamRoles: getSalesTeamRoles(state), activities: [activityFor(state, context, "DEAL", member.dealId, "SYSTEM", "商机团队成员已更新", `${user?.name || member.userId} · ${beforeRole}/${member.dealAccessLevel} → ${afterRole}/${next.dealAccessLevel}`), ...state.activities] };
}
export function deleteDealTeamMemberState(state: CrmState, memberId: string, context: MutationContext) {
  const current = getDealTeamMembers(state); const member = uniqueRecord(current, memberId, "DEAL_TEAM_MEMBER");
  assertDealEditAccess(state, member.dealId);
  const user = state.users.find((item) => item.id === member.userId); const role = getSalesTeamRoles(state).find((item) => item.id === member.teamRoleId);
  return { ...state, dealTeamMembers: current.filter((item) => item.id !== memberId), activities: [activityFor(state, context, "DEAL", member.dealId, "SYSTEM", "商机团队成员已移除", `${user?.name || member.userId} · ${role?.name || member.teamRoleId} · ${member.dealAccessLevel}`), ...state.activities] };
}
export function addSalesTeamRoleState(state: CrmState, name: string, context: MutationContext) {
  assertHq(state); const normalized = name.trim(); if (!normalized) fail("ROLE_NAME_REQUIRED", "角色名称不能为空");
  const roles = getSalesTeamRoles(state); if (roles.some((item) => item.name.toLowerCase() === normalized.toLowerCase())) fail("ROLE_NAME_CONFLICT", "角色名称已存在");
  const role: SalesTeamRole = { id: context.id("sales-team-role"), name: normalized, sortOrder: Math.max(0, ...roles.map((item) => item.sortOrder)) + 1, isActive: true, isSystem: false };
  return { state: { ...state, salesTeamRoles: [...roles, role] }, record: role };
}
export function updateSalesTeamRoleState(state: CrmState, roleId: string, patch: Partial<Pick<SalesTeamRole, "name" | "sortOrder" | "isActive">>) {
  assertHq(state); const roles = getSalesTeamRoles(state); const role = uniqueRecord(roles, roleId, "SALES_TEAM_ROLE");
  if (role.isSystem) fail("SALES_TEAM_ROLE_SYSTEM", "Opportunity Owner 是系统保留角色，不能修改或停用");
  const next = { ...role, ...patch, name: (patch.name ?? role.name).trim() }; if (!next.name) fail("ROLE_NAME_REQUIRED", "角色名称不能为空");
  if (roles.some((item) => item.id !== roleId && item.name.toLowerCase() === next.name.toLowerCase())) fail("ROLE_NAME_CONFLICT", "角色名称已存在");
  return { ...state, salesTeamRoles: roles.map((item) => item.id === roleId ? next : item) };
}
export type DefaultDealTeamMemberInput = Pick<UserDefaultDealTeamMember, "userId" | "teamRoleId" | "dealAccessLevel">;
function assertDefaultTeamOwner(state: CrmState, ownerUserId: string) {
  const actor = resolveActor(state); if (actor.id !== ownerUserId) fail("OUT_OF_SCOPE", "只能维护自己的默认商机团队"); return actor;
}
export function addUserDefaultDealTeamMemberState(state: CrmState, ownerUserId: string, input: DefaultDealTeamMemberInput, context: MutationContext) {
  const owner = assertDefaultTeamOwner(state, ownerUserId); if (input.userId === ownerUserId) fail("DEFAULT_TEAM_SELF", "不能将自己加入自己的默认商机团队");
  const user = uniqueRecord(state.users, input.userId, "USER"); if (!activeUser(user)) fail("DEAL_TEAM_USER_INACTIVE", "已停用用户不能加入默认商机团队");
  if (owner.role !== "HQ_ADMIN" && user.distributorId !== owner.distributorId && user.role !== "HQ_ADMIN") fail("OUT_OF_SCOPE", "默认团队成员必须在当前分销商范围内");
  assertSalesTeamRole(state, input.teamRoleId); if (!validDealAccessLevel(input.dealAccessLevel)) fail("DEAL_ACCESS_INVALID", "请选择有效的商机访问级别");
  const current = getUserDefaultDealTeamMembers(state); if (current.some((item) => item.ownerUserId === ownerUserId && item.userId === input.userId)) fail("DEFAULT_TEAM_DUPLICATE", "该用户已在默认商机团队中");
  const member: UserDefaultDealTeamMember = { ...input, id: context.id("default-deal-team-member"), ownerUserId, createdAt: context.now, updatedAt: context.now };
  return { state: { ...state, userDefaultDealTeamMembers: [member, ...current], salesTeamRoles: getSalesTeamRoles(state) }, record: member };
}
export function updateUserDefaultDealTeamMemberState(state: CrmState, memberId: string, patch: Partial<Pick<UserDefaultDealTeamMember, "teamRoleId" | "dealAccessLevel">>, context: MutationContext) {
  const current = getUserDefaultDealTeamMembers(state); const member = uniqueRecord(current, memberId, "DEFAULT_DEAL_TEAM_MEMBER"); assertDefaultTeamOwner(state, member.ownerUserId);
  assertImmutable(member, patch as Partial<UserDefaultDealTeamMember>, ["id", "ownerUserId", "userId", "createdAt"]);
  if (patch.teamRoleId) assertSalesTeamRole(state, patch.teamRoleId); const next = { ...member, ...patch, updatedAt: context.now };
  if (!validDealAccessLevel(next.dealAccessLevel)) fail("DEAL_ACCESS_INVALID", "请选择有效的商机访问级别");
  return { ...state, userDefaultDealTeamMembers: current.map((item) => item.id === memberId ? next : item), salesTeamRoles: getSalesTeamRoles(state) };
}
export function deleteUserDefaultDealTeamMemberState(state: CrmState, memberId: string) {
  const current = getUserDefaultDealTeamMembers(state); const member = uniqueRecord(current, memberId, "DEFAULT_DEAL_TEAM_MEMBER"); assertDefaultTeamOwner(state, member.ownerUserId);
  return { ...state, userDefaultDealTeamMembers: current.filter((item) => item.id !== memberId) };
}
export function updateMyDefaultDealTeamSettingsState(state: CrmState, patch: Pick<DemoUser, "autoAddDefaultDealTeamOnCreate" | "autoAddDefaultDealTeamOnTransfer">) {
  const actor = resolveActor(state); return { ...state, users: state.users.map((user) => user.id === actor.id ? { ...user, ...patch } : user) };
}
export interface DefaultDealTeamPreview { dealIds: string[]; additions: DealTeamMemberInput[]; updates: Array<DealTeamMemberInput & { memberId: string }>; skippedUserIds: string[] }
export function previewDefaultDealTeam(state: CrmState, dealIds: string[], ownerUserId: string): DefaultDealTeamPreview {
  const defaults = getUserDefaultDealTeamMembers(state).filter((item) => item.ownerUserId === ownerUserId); const additions: DealTeamMemberInput[] = []; const updates: Array<DealTeamMemberInput & { memberId: string }> = []; const skipped = new Set<string>();
  for (const dealId of dealIds) {
    const deal = state.deals.find((item) => item.id === dealId); if (!deal || deal.ownerId !== ownerUserId || isTerminalDeal(deal)) continue;
    for (const item of defaults) {
      const user = state.users.find((candidate) => candidate.id === item.userId); const role = getSalesTeamRoles(state).find((candidate) => candidate.id === item.teamRoleId);
      if (!activeUser(user) || !role?.isActive || role.isSystem || user!.id === deal.ownerId || user!.distributorId !== deal.distributorId && user!.role !== "HQ_ADMIN") { skipped.add(item.userId); continue; }
      const existing = getDealTeamMembers(state).find((candidate) => candidate.dealId === deal.id && candidate.userId === item.userId);
      if (!existing) additions.push({ userId: item.userId, teamRoleId: item.teamRoleId, dealAccessLevel: item.dealAccessLevel });
      else if (existing.teamRoleId !== item.teamRoleId || existing.dealAccessLevel !== item.dealAccessLevel) updates.push({ memberId: existing.id, userId: item.userId, teamRoleId: item.teamRoleId, dealAccessLevel: item.dealAccessLevel });
    }
  }
  return { dealIds: dealIds.filter((id) => state.deals.some((deal) => deal.id === id && deal.ownerId === ownerUserId && !isTerminalDeal(deal))), additions, updates, skippedUserIds: [...skipped] };
}
function applyDefaultDealTeamUnchecked(state: CrmState, dealIds: string[], ownerUserId: string, context: MutationContext) {
  const preview = previewDefaultDealTeam(state, dealIds, ownerUserId); let members = getDealTeamMembers(state); let added = 0; let updated = 0;
  for (const dealId of preview.dealIds) {
    const defaults = getUserDefaultDealTeamMembers(state).filter((item) => item.ownerUserId === ownerUserId);
    for (const item of defaults) {
      const user = state.users.find((candidate) => candidate.id === item.userId); const role = getSalesTeamRoles(state).find((candidate) => candidate.id === item.teamRoleId); const deal = state.deals.find((candidate) => candidate.id === dealId)!;
      if (!activeUser(user) || !role?.isActive || role.isSystem || user!.id === deal.ownerId || user!.distributorId !== deal.distributorId && user!.role !== "HQ_ADMIN") continue;
      const existing = members.find((candidate) => candidate.dealId === dealId && candidate.userId === item.userId);
      if (existing) { if (existing.teamRoleId !== item.teamRoleId || existing.dealAccessLevel !== item.dealAccessLevel) { members = members.map((candidate) => candidate.id === existing.id ? { ...candidate, teamRoleId: item.teamRoleId, dealAccessLevel: item.dealAccessLevel, updatedAt: context.now } : candidate); updated += 1; } }
      else { members = [{ id: context.id("deal-team-member"), dealId, userId: item.userId, teamRoleId: item.teamRoleId, dealAccessLevel: item.dealAccessLevel, createdAt: context.now, updatedAt: context.now }, ...members]; added += 1; }
    }
  }
  const activityRows = preview.dealIds.map((dealId) => activityFor(state, context, "DEAL", dealId, "SYSTEM", "默认商机团队已应用", `新增 ${added} · 更新 ${updated}`));
  return { state: { ...state, dealTeamMembers: members, userDefaultDealTeamMembers: getUserDefaultDealTeamMembers(state), salesTeamRoles: getSalesTeamRoles(state), activities: [...activityRows, ...state.activities] }, preview };
}
export function applyDealOwnerDefaultTeamState(state: CrmState, dealId: string, context: MutationContext) {
  const deal = assertDealEditAccess(state, dealId); return applyDefaultDealTeamUnchecked(state, [deal.id], deal.ownerId, context);
}
export function applyMyDefaultTeamToOpenDealsState(state: CrmState, context: MutationContext) {
  const actor = resolveActor(state); const dealIds = state.deals.filter((deal) => deal.ownerId === actor.id && !isTerminalDeal(deal)).map((deal) => deal.id);
  return applyDefaultDealTeamUnchecked(state, dealIds, actor.id, context);
}
export function updateContactState(state: CrmState, contactId: string, patch: Partial<Contact>, context: MutationContext) {
  const contact = uniqueRecord(state.contacts, contactId, "CONTACT");
  assertWritableDistributor(state, contact.distributorId);
  assertImmutable(contact, patch, ["id", "distributorId", "lastActivityAt"]);
  const next = { ...contact, ...patch, lastActivityAt: context.now };
  assertName(next.name);
  if (!next.email.trim()) fail("EMAIL_REQUIRED", "Email 不能为空");
  assertOwner(state, next.ownerId, contact.distributorId);
  let relationships = getContactOrganizationRelationships(state);
  if (Object.prototype.hasOwnProperty.call(patch, "organizationId") && next.organizationId !== contact.organizationId) {
    if (!next.organizationId) {
      if (relationships.some((item) => item.contactId === contactId && item.status === "ACTIVE")) fail("RELATIONSHIP_PRIMARY_REQUIRED", "请在企业关联关系中结束或解除有效关联");
    } else {
      assertRelationshipManager(state, contactId, next.organizationId);
      const existing = relationships.find((item) => item.contactId === contactId && item.organizationId === next.organizationId && item.status === "ACTIVE");
      if (existing) relationships = relationships.map((item) => item.contactId === contactId ? { ...item, isPrimary: item.id === existing.id, updatedAt: context.now, ...(item.id === existing.id ? { jobTitle: next.jobTitle } : {}) } : item);
      else relationships = [{ id: context.id("contact-org"), contactId, organizationId: next.organizationId, relationshipType: "EMPLOYEE", jobTitle: next.jobTitle, department: "", isPrimary: true, startDate: context.now.slice(0, 10), status: "ACTIVE", notes: "", createdAt: context.now, updatedAt: context.now }, ...relationships.map((item) => item.contactId === contactId ? { ...item, isPrimary: false, updatedAt: context.now } : item)];
    }
  } else if (contact.organizationId) {
    relationships = relationships.map((item) => item.contactId === contactId && item.organizationId === contact.organizationId && item.status === "ACTIVE" && item.isPrimary ? { ...item, jobTitle: next.jobTitle, updatedAt: context.now } : item);
  }
  return {
    ...state,
    contacts: state.contacts.map((item) => item.id === contactId ? next : item), contactOrganizationRelationships: relationships,
    activities: [activityFor(state, context, "CONTACT", contactId, "SYSTEM", "Contact updated"), ...state.activities],
  };
}
export function addLeadState(state: CrmState, input: Omit<Lead, "id" | "createdAt" | "lastActivityAt">, context: MutationContext) {
  assertWritableDistributor(state, input.distributorId); assertOwner(state, input.ownerId, input.distributorId); assertName(input.name);
  assertRelations(state, input.organizationId, input.contactId, input.distributorId);
  if (!ordinaryLeadStatuses.includes(input.status) || input.convertedDealId) fail("CONVERT_ACTION_REQUIRED", "CONVERTED 只能通过 Convert to Deal 产生");
  const lead: Lead = { ...input, id: context.id("lead"), createdAt: context.now, lastActivityAt: context.now };
  return { state: { ...state, leads: [lead, ...state.leads], activities: [activityFor(state, context, "LEAD", lead.id, "SYSTEM", "线索已创建", `来源：${lead.source}`), ...state.activities] }, record: lead };
}
export function addLeadWithContactState(state: CrmState, input: Omit<Lead, "id" | "createdAt" | "lastActivityAt">, contactInput: Omit<Contact, "id" | "lastActivityAt">, context: MutationContext) {
  const email = contactInput.email.trim().toLowerCase();
  const phone = contactInput.phone.replace(/\D/gu, "");
  const duplicate = state.contacts.find((item) => item.distributorId === contactInput.distributorId && ((email && item.email.trim().toLowerCase() === email) || (phone && item.phone.replace(/\D/gu, "") === phone)));
  if (duplicate) fail("CONTACT_DUPLICATE", "已存在相同邮箱或手机号的客户联系人，请直接选择现有联系人");
  const contactResult = addContactState(state, contactInput, context);
  return addLeadState(contactResult.state, { ...input, contactId: contactResult.record.id }, context);
}
export function addLeadWithOrganizationAndContactState(state: CrmState, input: Omit<Lead, "id" | "createdAt" | "lastActivityAt">, organizationInput: Omit<Organization, "id" | "lastActivityAt">, contactInput: Omit<Contact, "id" | "lastActivityAt">, context: MutationContext) {
  const organizationResult = addOrganizationState(state, organizationInput, context);
  const organization = organizationResult.record;
  const contactResult = addContactState(organizationResult.state, { ...contactInput, organizationId: organization.id, distributorId: organization.distributorId }, context);
  return addLeadState(contactResult.state, { ...input, organizationId: organization.id, contactId: contactResult.record.id, distributorId: organization.distributorId }, context);
}
export function updateLeadState(state: CrmState, leadId: string, patch: Partial<Lead>, context: MutationContext) {
  const lead = uniqueRecord(state.leads, leadId, "LEAD");
  assertWritableDistributor(state, lead.distributorId);
  assertImmutable(lead, patch, ["id", "distributorId", "convertedDealId", "createdAt"]);
  if (Object.prototype.hasOwnProperty.call(patch, "status") && patch.status !== lead.status && (lead.status === "CONVERTED" || !ordinaryLeadStatuses.includes(patch.status as Lead["status"]))) fail("CONVERT_ACTION_REQUIRED", "已转换 Lead 状态已锁定；CONVERTED 只能通过 Convert to Deal 产生");
  const next = { ...lead, ...patch, lastActivityAt: context.now };
  assertName(next.name); assertOwner(state, next.ownerId, lead.distributorId); assertRelations(state, next.organizationId, next.contactId, lead.distributorId);
  const statusChanged = next.status !== lead.status;
  return { ...state, leads: state.leads.map((item) => item.id === leadId ? next : item), activities: statusChanged ? [activityFor(state, context, "LEAD", leadId, "STATUS_CHANGE", "线索状态已变更", `${lead.status} → ${next.status}`), ...state.activities] : state.activities };
}
export type ConvertLeadInput = Pick<Deal, "name" | "organizationId" | "ownerId" | "productId" | "capabilityIds" | "expectedClose" | "stage"> & { primaryContactId: string;
  priority: NonNullable<Deal["priority"]>;
  requirementSummary: string;
  requirementDetail: string;
  conversionNote: string;
};
export function convertLeadState(state: CrmState, leadId: string, input: ConvertLeadInput, context: MutationContext) {
  const lead = state.leads.find((item) => item.id === leadId) || fail("LEAD_MISSING", "Lead 不存在");
  assertWritableDistributor(state, lead.distributorId);
  if (state.leads.filter((item) => item.id === leadId).length !== 1) fail("CONVERT_LINK_CONFLICT", "Lead ID 存在冲突，请核对原始数据");
  const reverse = state.deals.filter((item) => item.sourceLeadId === lead.id);
  if (lead.status === "CONVERTED") {
    const existing = state.deals.find((item) => item.id === lead.convertedDealId);
    if (existing && state.deals.filter((item) => item.id === existing.id).length === 1 && existing.sourceLeadId === lead.id && existing.distributorId === lead.distributorId && reverse.length === 1 && reverse[0].id === existing.id && state.leads.filter((item) => item.convertedDealId === existing.id).length === 1) return { state, record: existing, alreadyConverted: true };
    fail("CONVERT_LINK_CONFLICT", "已转换 Lead 的关联存在冲突，请核对原始数据");
  }
  if (lead.status !== "QUALIFIED") fail("LEAD_NOT_QUALIFIED", "只有 QUALIFIED Lead 可以转换");
  if (lead.convertedDealId || reverse.length) fail("CONVERT_LINK_CONFLICT", "Lead 已存在转换关联，不能创建第二个 Deal");
  assertName(input.name); assertOwner(state, input.ownerId, lead.distributorId); assertRelations(state, input.organizationId, input.primaryContactId, lead.distributorId); if (input.productId) assertProduct(state, input.productId, input.capabilityIds);
  if (!["LOW", "MEDIUM", "HIGH"].includes(input.priority)) fail("DEAL_PRIORITY_INVALID", "请选择有效的商机优先级");
  if (!input.requirementSummary.trim()) fail("REQUIREMENT_SUMMARY_REQUIRED", "请填写项目需求简述");
  if (typeof input.requirementDetail !== "string" || typeof input.conversionNote !== "string") fail("CONVERSION_DETAIL_INVALID", "需求整理或转换备注格式无效");
  if (!["DISCOVERY", "SOLUTION"].includes(input.stage)) fail("INITIAL_STAGE_INVALID", "新 Deal 初始阶段只能是需求确认或方案阶段");
  if (!input.expectedClose || !Number.isFinite(Date.parse(input.expectedClose))) fail("CLOSE_DATE_INVALID", "请选择有效的预计结束日期");
  const deal: Deal = { ...input, id: context.id("deal"), distributorId: lead.distributorId, probability: stageProbability[input.stage], sourceLeadId: lead.id, createdAt: context.now, lastActivityAt: context.now };
  const exactInterestProducts = state.products.filter((product) => product.status === "ACTIVE" && lead.productInterest.some((interest) => interest === product.id || interest === product.name));
  const categoryProducts = (lead.standardProductIds || []).filter((id) => state.products.some((product) => product.id === id && product.status === "ACTIVE"));
  const relatedProductIds = [input.productId, ...categoryProducts, ...exactInterestProducts.map((product) => product.id)].filter(Boolean).filter((productId, index, values) => values.indexOf(productId) === index);
  const unmatchedProductInterests = lead.productInterest.filter((interest) => !state.products.some((product) => interest === product.id || interest === product.name));
  const actor = resolveActor(state);
  const convertedProducts: DealProduct[] = relatedProductIds.map((productId) => ({ id: context.id("deal-product"), dealId: deal.id, productId, planId: null, capabilityIds: productId === input.productId ? [...input.capabilityIds] : [], createdById: actor.id, createdAt: context.now, updatedById: actor.id, updatedAt: context.now }));
  const contactRole: DealContactRole = { id: context.id("deal-contact-role"), dealId: deal.id, contactId: input.primaryContactId, role: null, isPrimary: true, createdAt: context.now, updatedAt: context.now };
  const dealHistory = buildDealHistorySnapshot(state, deal, context, "CREATED", ["stage", "probability", "expectedClose"]);
  const creationFieldHistory: DealFieldHistory = { id: context.id("deal-field-history"), dealId: deal.id, field: "__created__", oldValue: null, newValue: deal.id, dataType: "EVENT", createdById: resolveActor(state).id, createdAt: context.now, changeSetId: dealHistory.changeSetId, recordType: "CREATED" };
  if (state.deals.some((item) => item.id === deal.id)) fail("CONVERT_LINK_CONFLICT", "新 Deal ID 存在冲突，未执行转换");
  let nextState: CrmState = { ...state, leads: state.leads.map((item) => item.id === lead.id ? { ...item, status: "CONVERTED" as const, convertedDealId: deal.id, lastActivityAt: context.now } : item), deals: [deal, ...state.deals], dealProducts: [...materializeLegacyDealProducts(state), ...convertedProducts], dealHistories: [dealHistory, ...getDealHistories(state)], dealFieldHistories: getDealHistoryTrackingSettings(state).enabled ? [creationFieldHistory, ...getDealFieldHistories(state)] : getDealFieldHistories(state), dealHistoryTrackingSettings: getDealHistoryTrackingSettings(state), dealContactRoles: [contactRole, ...getDealContactRoles(state)], dealContactRoleOptions: getDealContactRoleOptions(state), dealTeamMembers: getDealTeamMembers(state), userDefaultDealTeamMembers: getUserDefaultDealTeamMembers(state), salesTeamRoles: getSalesTeamRoles(state), activities: [activityFor(state, context, "LEAD", lead.id, "SYSTEM", "线索已转为商机", deal.name), activityFor(state, context, "DEAL", deal.id, "SYSTEM", "商机已创建", `由线索转换：${lead.name}`), ...convertedProducts.map((relation) => activityFor(state, context, "DEAL", deal.id, "SYSTEM", "商机产品已从线索带入", `${state.products.find((product) => product.id === relation.productId)?.name || relation.productId} / 待配置版本`)), ...state.activities] };
  if (state.users.find((user) => user.id === deal.ownerId)?.autoAddDefaultDealTeamOnCreate) nextState = applyDefaultDealTeamUnchecked(nextState, [deal.id], deal.ownerId, context).state;
  return { state: nextState, record: deal, alreadyConverted: false, unmatchedProductInterests };
}
export function updateDealState(state: CrmState, dealId: string, patch: Partial<Deal>, context: MutationContext, activityDetail?: string) {
  const deal = uniqueRecord(state.deals, dealId, "DEAL");
  assertDealEditAccess(state, dealId); assertImmutable(deal, patch, ["id", "distributorId", "sourceLeadId", "createdAt"]);
  const next = { ...deal, ...patch };
  const ownerChanged = next.ownerId !== deal.ownerId;
  if (ownerChanged && !canTransferDealOwner(state, deal)) fail("DEAL_OWNER_TRANSFER_DENIED", "当前用户无权转移商机负责人");
  if (!Object.prototype.hasOwnProperty.call(stageProbability, next.stage)) fail("STAGE_INVALID", "无效 Deal 阶段");
  if (next.priority && !["LOW", "MEDIUM", "HIGH"].includes(next.priority)) fail("DEAL_PRIORITY_INVALID", "请选择有效的商机优先级");
  if (next.requirementSummary !== undefined && !next.requirementSummary.trim()) fail("REQUIREMENT_SUMMARY_REQUIRED", "请填写项目需求简述");
  if (!next.expectedClose || !Number.isFinite(Date.parse(next.expectedClose))) fail("CLOSE_DATE_INVALID", "请选择有效的预计结束日期");
  if (isTerminalDeal(deal) && next.stage !== deal.stage) fail("DEAL_TERMINAL", "已结案 Deal 阶段已锁定；本轮不支持 Reopen");
  if (Object.prototype.hasOwnProperty.call(patch, "probability") && patch.probability !== stageProbability[next.stage]) fail("PROBABILITY_DERIVED", "Probability 由阶段计算，不能单独修改");
  assertName(next.name); assertOwner(state, next.ownerId, deal.distributorId); assertRelations(state, next.organizationId, next.primaryContactId, deal.distributorId); if (next.productId) assertProduct(state, next.productId, next.capabilityIds, next.productId !== deal.productId || JSON.stringify(next.capabilityIds) !== JSON.stringify(deal.capabilityIds));
  const changed = next.stage !== deal.stage;
  let roles = getDealContactRoles(state);
  if (Object.prototype.hasOwnProperty.call(patch, "primaryContactId") && next.primaryContactId !== deal.primaryContactId) {
    if (!next.primaryContactId) roles = roles.map((item) => item.dealId === dealId ? { ...item, isPrimary: false, updatedAt: context.now } : item);
    else {
      assertDealContactRoleAccess(state, dealId, next.primaryContactId, true);
      const existing = roles.find((item) => item.dealId === dealId && item.contactId === next.primaryContactId);
      roles = existing ? roles.map((item) => item.dealId === dealId ? { ...item, isPrimary: item.id === existing.id, updatedAt: context.now } : item) : [{ id: context.id("deal-contact-role"), dealId, contactId: next.primaryContactId, role: null, isPrimary: true, createdAt: context.now, updatedAt: context.now }, ...roles.map((item) => item.dealId === dealId ? { ...item, isPrimary: false, updatedAt: context.now } : item)];
    }
  }
  const finalDeal: Deal = { ...next, probability: stageProbability[next.stage], lastActivityAt: context.now };
  const coreChangedFields: DealHistoryCoreField[] = (["stage", "probability", "expectedClose"] as const).filter((field) => !Object.is(deal[field], finalDeal[field]));
  const dealHistory = coreChangedFields.length ? buildDealHistorySnapshot(state, finalDeal, context, "UPDATED", coreChangedFields, deal.expectedClose) : undefined;
  const changeSetId = dealHistory?.changeSetId || context.id("deal-change");
  const fieldHistories = buildDealFieldHistories(state, deal, finalDeal, context, changeSetId);
  let nextState: CrmState = { ...state, deals: state.deals.map((item) => item.id === dealId ? finalDeal : item), dealHistories: dealHistory ? [dealHistory, ...getDealHistories(state)] : getDealHistories(state), dealFieldHistories: [...fieldHistories, ...getDealFieldHistories(state)], dealHistoryTrackingSettings: getDealHistoryTrackingSettings(state), dealContactRoles: roles, dealContactRoleOptions: getDealContactRoleOptions(state), dealTeamMembers: getDealTeamMembers(state).filter((item) => !(ownerChanged && item.dealId === dealId && item.userId === next.ownerId)), activities: [
    ...(ownerChanged ? [activityFor(state, context, "DEAL", dealId, "SYSTEM", "商机负责人已变更", `${state.users.find((user) => user.id === deal.ownerId)?.name || deal.ownerId} → ${state.users.find((user) => user.id === next.ownerId)?.name || next.ownerId}`)] : []),
    ...(changed ? [activityFor(state, context, "DEAL", dealId, "STAGE_CHANGE", "商机阶段已变更", activityDetail || `${deal.stage} → ${next.stage}`)] : []),
    ...state.activities,
  ] };
  if (ownerChanged && !isTerminalDeal(next) && state.users.find((user) => user.id === next.ownerId)?.autoAddDefaultDealTeamOnTransfer) nextState = applyDefaultDealTeamUnchecked(nextState, [dealId], next.ownerId, context).state;
  return nextState;
}

export interface ActivityReferences {
  whoType: ActivityWhoType | null;
  whoId: string | null;
  whatType: ActivityWhatType | null;
  whatId: string | null;
}
export interface CrmTaskInput extends ActivityReferences {
  subject: string;
  taskSubtype: CrmTaskSubtype;
  status: CrmTaskStatus;
  priority: CrmTaskPriority;
  description: string;
  activityDate: string;
  ownerId: string;
  callDirection?: "INBOUND" | "OUTBOUND";
  callDurationMinutes?: number;
  callResult?: string;
}
export interface CrmEventInput extends ActivityReferences {
  subject: string;
  description: string;
  startDateTime: string;
  endDateTime: string;
  isAllDay: boolean;
  location: string;
  ownerId: string;
}
export interface SalesActivityTimelineSelection { tasks: CrmTask[]; events: CrmEvent[]; audit: Activity[] }
export function getCrmTasks(state: CrmState) { return state.crmTasks || []; }
export function getCrmEvents(state: CrmState) { return state.crmEvents || []; }
function activityReferenceRecords(state: CrmState, references: ActivityReferences) {
  if (Boolean(references.whoType) !== Boolean(references.whoId) || Boolean(references.whatType) !== Boolean(references.whatId)) fail("ACTIVITY_REFERENCE_INVALID", "活动关联类型和记录必须同时选择");
  if (!references.whoId && !references.whatId) fail("ACTIVITY_REFERENCE_REQUIRED", "活动必须关联 Lead、Contact、Organization 或 Deal");
  if (references.whoType === "LEAD" && references.whatId) fail("ACTIVITY_REFERENCE_INVALID", "Lead 活动不能再关联 Organization 或 Deal");
  const who = references.whoType && references.whoId ? entityRecord(state, references.whoType, references.whoId) : undefined;
  const what = references.whatType && references.whatId ? entityRecord(state, references.whatType, references.whatId) : undefined;
  if (who && what && who.distributorId !== what.distributorId) fail("ACTIVITY_REFERENCE_DISTRIBUTOR", "活动关联记录必须属于相同分销商");
  return { who, what, distributorId: (who || what)!.distributorId };
}
function assertActivityReferenceWrite(state: CrmState, references: ActivityReferences) {
  const records = activityReferenceRecords(state, references);
  if (references.whoType && references.whoId) assertEntityWrite(state, references.whoType, references.whoId);
  if (references.whatType && references.whatId) assertEntityWrite(state, references.whatType, references.whatId);
  return records;
}
function actorCanReadRecord(state: CrmState, entityType: Activity["entityType"], entityId: string) {
  const actor = resolveActor(state); const record = entityRecord(state, entityType, entityId);
  return activeUser(actor) && (actor.role === "HQ_ADMIN" || actor.distributorId === record.distributorId);
}
function actorCanReadReferences(state: CrmState, references: ActivityReferences) {
  try {
    activityReferenceRecords(state, references);
    return (!references.whoId || actorCanReadRecord(state, references.whoType!, references.whoId)) && (!references.whatId || actorCanReadRecord(state, references.whatType!, references.whatId));
  } catch { return false; }
}
function validateCrmTaskInput(state: CrmState, input: CrmTaskInput) {
  const { distributorId } = assertActivityReferenceWrite(state, input);
  if (!input.subject.trim()) fail("ACTIVITY_SUBJECT_REQUIRED", "活动主题不能为空");
  if (!Number.isFinite(Date.parse(input.activityDate))) fail("ACTIVITY_DATE_INVALID", "请选择有效的活动日期");
  if (!["TASK", "CALL", "EMAIL"].includes(input.taskSubtype) || !["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "WAITING", "DEFERRED"].includes(input.status) || !["HIGH", "NORMAL", "LOW"].includes(input.priority)) fail("ACTIVITY_TASK_INVALID", "任务类型、状态或优先级无效");
  if (input.taskSubtype === "CALL" && (!input.callDirection || !["INBOUND", "OUTBOUND"].includes(input.callDirection) || input.callDurationMinutes !== undefined && (!Number.isFinite(input.callDurationMinutes) || input.callDurationMinutes < 0))) fail("ACTIVITY_CALL_INVALID", "电话方向或时长无效");
  const owner = uniqueRecord(state.users, input.ownerId, "ACTIVITY_OWNER"); if (!activeUser(owner) || owner.role === "VIEWER" || owner.role !== "HQ_ADMIN" && owner.distributorId !== distributorId) fail("OWNER_DISTRIBUTOR", "活动负责人必须是当前分销商的有效用户或 HQ 管理员"); return distributorId;
}
function validateCrmEventInput(state: CrmState, input: CrmEventInput) {
  const { distributorId } = assertActivityReferenceWrite(state, input);
  if (!input.subject.trim()) fail("ACTIVITY_SUBJECT_REQUIRED", "活动主题不能为空");
  if (!Number.isFinite(Date.parse(input.startDateTime)) || !Number.isFinite(Date.parse(input.endDateTime)) || Date.parse(input.endDateTime) <= Date.parse(input.startDateTime)) fail("EVENT_DATE_INVALID", "结束时间必须晚于开始时间");
  const owner = uniqueRecord(state.users, input.ownerId, "ACTIVITY_OWNER"); if (!activeUser(owner) || owner.role === "VIEWER" || owner.role !== "HQ_ADMIN" && owner.distributorId !== distributorId) fail("OWNER_DISTRIBUTOR", "活动负责人必须是当前分销商的有效用户或 HQ 管理员"); return distributorId;
}
export function addCrmTaskState(state: CrmState, input: CrmTaskInput, context: MutationContext) {
  const distributorId = validateCrmTaskInput(state, input); const completedAt = input.status === "COMPLETED" ? context.now : null;
  const record: CrmTask = { id: context.id("crm-task"), title: input.subject.trim(), relationType: (input.whoType || input.whatType)!, relationId: (input.whoId || input.whatId)!, ownerId: input.ownerId, distributorId, dueAt: input.activityDate, priority: input.priority === "NORMAL" ? "MEDIUM" : input.priority, status: input.status === "COMPLETED" ? "DONE" : "OPEN", description: input.description, subject: input.subject.trim(), taskSubtype: input.taskSubtype, activityStatus: input.status, activityPriority: input.priority, activityDate: input.activityDate, completedAt, whoType: input.whoType, whoId: input.whoId, whatType: input.whatType, whatId: input.whatId, createdById: resolveActor(state).id, createdAt: context.now, updatedAt: context.now, callDirection: input.callDirection, callDurationMinutes: input.callDurationMinutes, callResult: input.callResult };
  return { state: { ...state, crmTasks: [record, ...getCrmTasks(state)], crmEvents: getCrmEvents(state) }, record };
}
export function updateCrmTaskState(state: CrmState, taskId: string, patch: Partial<CrmTaskInput>, context: MutationContext) {
  const current = uniqueRecord(getCrmTasks(state), taskId, "CRM_TASK");
  const input: CrmTaskInput = { subject: patch.subject ?? current.subject!, taskSubtype: patch.taskSubtype ?? current.taskSubtype!, status: patch.status ?? current.activityStatus!, priority: patch.priority ?? current.activityPriority!, description: patch.description ?? current.description, activityDate: patch.activityDate ?? current.activityDate!, ownerId: patch.ownerId ?? current.ownerId, whoType: patch.whoType === undefined ? current.whoType || null : patch.whoType, whoId: patch.whoId === undefined ? current.whoId || null : patch.whoId, whatType: patch.whatType === undefined ? current.whatType || null : patch.whatType, whatId: patch.whatId === undefined ? current.whatId || null : patch.whatId, callDirection: patch.callDirection ?? current.callDirection, callDurationMinutes: patch.callDurationMinutes ?? current.callDurationMinutes, callResult: patch.callResult ?? current.callResult };
  const distributorId = validateCrmTaskInput(state, input); const completedAt = input.status === "COMPLETED" ? current.completedAt || context.now : null;
  const next: CrmTask = { ...current, title: input.subject.trim(), relationType: (input.whoType || input.whatType)!, relationId: (input.whoId || input.whatId)!, ownerId: input.ownerId, distributorId, dueAt: input.activityDate, priority: input.priority === "NORMAL" ? "MEDIUM" : input.priority, status: input.status === "COMPLETED" ? "DONE" : "OPEN", description: input.description, subject: input.subject.trim(), taskSubtype: input.taskSubtype, activityStatus: input.status, activityPriority: input.priority, activityDate: input.activityDate, completedAt, whoType: input.whoType, whoId: input.whoId, whatType: input.whatType, whatId: input.whatId, updatedAt: context.now, callDirection: input.callDirection, callDurationMinutes: input.callDurationMinutes, callResult: input.callResult };
  return { ...state, crmTasks: getCrmTasks(state).map((item) => item.id === taskId ? next : item), crmEvents: getCrmEvents(state) };
}
export function deleteCrmTaskState(state: CrmState, taskId: string) {
  const current = uniqueRecord(getCrmTasks(state), taskId, "CRM_TASK"); assertActivityReferenceWrite(state, { whoType: current.whoType || null, whoId: current.whoId || null, whatType: current.whatType || null, whatId: current.whatId || null });
  return { ...state, crmTasks: getCrmTasks(state).filter((item) => item.id !== taskId), crmEvents: getCrmEvents(state) };
}
export function addCrmEventState(state: CrmState, input: CrmEventInput, context: MutationContext) {
  const distributorId = validateCrmEventInput(state, input); const actor = resolveActor(state);
  const record: CrmEvent = { ...input, subject: input.subject.trim(), id: context.id("crm-event"), distributorId, createdById: actor.id, createdAt: context.now, updatedAt: context.now };
  return { state: { ...state, crmEvents: [record, ...getCrmEvents(state)], crmTasks: getCrmTasks(state) }, record };
}
export function updateCrmEventState(state: CrmState, eventId: string, patch: Partial<CrmEventInput>, context: MutationContext) {
  const current = uniqueRecord(getCrmEvents(state), eventId, "CRM_EVENT"); const input: CrmEventInput = { subject: patch.subject ?? current.subject, description: patch.description ?? current.description, startDateTime: patch.startDateTime ?? current.startDateTime, endDateTime: patch.endDateTime ?? current.endDateTime, isAllDay: patch.isAllDay ?? current.isAllDay, location: patch.location ?? current.location, ownerId: patch.ownerId ?? current.ownerId, whoType: patch.whoType === undefined ? current.whoType : patch.whoType, whoId: patch.whoId === undefined ? current.whoId : patch.whoId, whatType: patch.whatType === undefined ? current.whatType : patch.whatType, whatId: patch.whatId === undefined ? current.whatId : patch.whatId };
  const distributorId = validateCrmEventInput(state, input); const next: CrmEvent = { ...current, ...input, subject: input.subject.trim(), distributorId, updatedAt: context.now };
  return { ...state, crmEvents: getCrmEvents(state).map((item) => item.id === eventId ? next : item), crmTasks: getCrmTasks(state) };
}
export function deleteCrmEventState(state: CrmState, eventId: string) {
  const current = uniqueRecord(getCrmEvents(state), eventId, "CRM_EVENT"); assertActivityReferenceWrite(state, current);
  return { ...state, crmEvents: getCrmEvents(state).filter((item) => item.id !== eventId), crmTasks: getCrmTasks(state) };
}
export function selectSalesActivityTimeline(state: CrmState, entityType: Activity["entityType"], entityId: string): SalesActivityTimelineSelection {
  actorCanReadRecord(state, entityType, entityId) || fail("OUT_OF_SCOPE", "无权查看当前记录的销售活动");
  const matches = (row: CrmTask | CrmEvent) => { const references: ActivityReferences = { whoType: row.whoType || null, whoId: row.whoId || null, whatType: row.whatType || null, whatId: row.whatId || null }; return (references.whoType === entityType && references.whoId === entityId || references.whatType === entityType && references.whatId === entityId) && actorCanReadReferences(state, references); };
  return { tasks: getCrmTasks(state).filter(matches), events: getCrmEvents(state).filter(matches), audit: state.activities.filter((item) => item.entityType === entityType && item.entityId === entityId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
}
function validateTask(state: CrmState, task: Omit<CrmTask, "id">) {
  assertWritableDistributor(state, task.distributorId); assertOwner(state, task.ownerId, task.distributorId); assertName(task.title);
  if (entityRecord(state, task.relationType, task.relationId).distributorId !== task.distributorId) fail("TASK_RELATION_DISTRIBUTOR", "任务关联记录与任务必须属于相同分销商");
  if (!["OPEN", "DONE", "CANCELED"].includes(task.status) || !["LOW", "MEDIUM", "HIGH"].includes(task.priority) || !Number.isFinite(Date.parse(task.dueAt))) fail("TASK_INVALID", "任务状态、优先级或截止时间无效");
}
export function addTaskState(state: CrmState, input: Omit<CrmTask, "id">, context: MutationContext) {
  validateTask(state, input); const task = { ...input, id: context.id("task") };
  return { ...state, tasks: [task, ...state.tasks], activities: [activityFor(state, context, task.relationType, task.relationId, "TASK", "任务已创建", task.title), ...state.activities] };
}
export function updateTaskState(state: CrmState, taskId: string, patch: Partial<CrmTask>, context: MutationContext) {
  const task = uniqueRecord(state.tasks, taskId, "TASK");
  assertWritableDistributor(state, task.distributorId); assertImmutable(task, patch, ["id", "distributorId"]);
  const next = { ...task, ...patch }; validateTask(state, next);
  return { ...state, tasks: state.tasks.map((item) => item.id === taskId ? next : item), activities: task.status !== next.status ? [activityFor(state, context, task.relationType, task.relationId, "TASK", next.status === "DONE" ? "任务已完成" : next.status === "CANCELED" ? "任务已取消" : "任务已重新打开", task.title), ...state.activities] : state.activities };
}
const subscriptionStatuses: CustomerSubscription["status"][] = ["DRAFT", "ACTIVE", "SUSPENDED", "EXPIRED", "CANCELED"];
const renewalStages: CustomerSubscription["renewalStage"][] = ["NOT_STARTED", "CONTACTED", "PROPOSAL", "RENEWED", "NOT_RENEWING"];
export function effectiveCustomerSubscriptionStatus(subscription: CustomerSubscription, now = new Date().toISOString()): CustomerSubscription["status"] {
  return subscription.status === "ACTIVE" && subscription.expiresAt && Date.parse(subscription.expiresAt) < Date.parse(now) ? "EXPIRED" : subscription.status;
}
export function suggestedSubscriptionEndDate(startDate: string, billingCycle: Product["plans"][number]["billingCycle"]): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(startDate) || !["MONTHLY", "ANNUAL"].includes(billingCycle)) return null;
  const [year, month, day] = startDate.split("-").map(Number); const targetMonthIndex = billingCycle === "MONTHLY" ? month : month - 1; const targetYear = billingCycle === "MONTHLY" ? year + Math.floor(targetMonthIndex / 12) : year + 1; const normalizedMonth = targetMonthIndex % 12; const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate(); const result = new Date(Date.UTC(targetYear, normalizedMonth, Math.min(day, lastDay)));
  return result.toISOString().slice(0, 10);
}
export function canManageCustomerSubscription(state: CrmState, subscription: Pick<CustomerSubscription, "distributorId" | "organizationId">, actor = resolveActor(state)) {
  if (!activeUser(actor) || actor.role === "VIEWER" || actor.role !== "HQ_ADMIN" && actor.distributorId !== subscription.distributorId) return false;
  if (actor.role === "HQ_ADMIN") return true;
  return subscription.organizationId ? getOrganizationEffectiveAccess(state, subscription.organizationId, actor.id).organization === "EDIT" : ["DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES"].includes(actor.role);
}
function assertCustomerSubscriptionManage(state: CrmState, subscription: Pick<CustomerSubscription, "distributorId" | "organizationId">) {
  assertWritableDistributor(state, subscription.distributorId);
  if (!canManageCustomerSubscription(state, subscription)) fail("SUBSCRIPTION_READ_ONLY", "当前用户只有客户订阅读取权限");
}
export function selectVisibleCustomerSubscriptions(state: CrmState) {
  const actor = resolveActor(state); if (!activeUser(actor)) return [];
  return (state.customerSubscriptions || []).filter((item) => actor.role === "HQ_ADMIN" || item.distributorId === actor.distributorId);
}
export const selectSubscriptionsByDealId = (state: CrmState, dealId: string) => selectVisibleCustomerSubscriptions(state).filter((item) => item.sourceDealId === dealId);
export const selectSubscriptionsByOrganizationId = (state: CrmState, organizationId: string) => selectVisibleCustomerSubscriptions(state).filter((item) => item.organizationId === organizationId);
export const selectSubscriptionsByProductId = (state: CrmState, productId: string) => selectVisibleCustomerSubscriptions(state).filter((item) => item.productId === productId);

function validateCustomerSubscription(state: CrmState, subscription: Omit<CustomerSubscription, "id" | "createdAt" | "lastActivityAt"> | CustomerSubscription, requireActiveCatalog = false, ignoreId?: string) {
  assertCustomerSubscriptionManage(state, subscription);
  assertOwner(state, subscription.ownerId, subscription.distributorId);
  assertRelations(state, subscription.organizationId, subscription.contactId, subscription.distributorId);
  const product = state.products.find((item) => item.id === subscription.productId) || fail("PRODUCT_INVALID", "请选择有效产品");
  const normalized = normalizeProduct(product); const plan = normalized.plans.find((item) => item.id === subscription.planId) || fail("PRODUCT_PLAN_INVALID", "请选择属于该产品的销售版本");
  if (requireActiveCatalog && (normalized.status !== "ACTIVE" || plan.status !== "ACTIVE")) fail("PRODUCT_INACTIVE", "只能使用启用产品的有效销售版本");
  const capabilities = subscription.capabilityIds || [];
  if (new Set(capabilities).size !== capabilities.length || capabilities.some((id) => !normalized.capabilities.some((item) => item.id === id))) fail("CAPABILITY_INVALID", "订阅 Add-on 必须属于所选产品");
  if (!subscriptionStatuses.includes(subscription.status) || !renewalStages.includes(subscription.renewalStage) || typeof subscription.autoRenew !== "boolean" || typeof subscription.notes !== "string") fail("SUBSCRIPTION_INVALID", "客户订阅状态或续费阶段无效");
  const startValid = Boolean(subscription.startedAt && Number.isFinite(Date.parse(subscription.startedAt)));
  const endValid = Boolean(subscription.expiresAt && Number.isFinite(Date.parse(subscription.expiresAt)));
  if (subscription.startedAt && !startValid || subscription.expiresAt && !endValid || startValid && endValid && Date.parse(subscription.expiresAt!) <= Date.parse(subscription.startedAt!)) fail("SUBSCRIPTION_DATE_INVALID", "到期日期必须晚于开始日期");
  if (["ACTIVE", "SUSPENDED", "EXPIRED"].includes(subscription.status) && !startValid) fail("SUBSCRIPTION_START_REQUIRED", "激活订阅前必须填写有效服务开始日期");
  if (["ACTIVE", "SUSPENDED", "EXPIRED"].includes(subscription.status) && !endValid && plan.billingCycle !== "ONE_TIME") fail("SUBSCRIPTION_END_REQUIRED", "当前销售版本必须填写有效服务结束日期");
  if (subscription.sourceDealProductId) {
    const deal = subscription.sourceDealId ? state.deals.find((item) => item.id === subscription.sourceDealId) : undefined;
    if (!deal || deal.distributorId !== subscription.distributorId || subscription.organizationId !== deal.organizationId || !selectDealProducts(state, deal.id).some((item) => item.id === subscription.sourceDealProductId)) fail("SUBSCRIPTION_SOURCE_PRODUCT_INVALID", "来源商机产品不存在或不属于来源商机");
    if ((state.customerSubscriptions || []).some((item) => item.id !== ignoreId && item.sourceDealProductId === subscription.sourceDealProductId)) fail("SUBSCRIPTION_SOURCE_DUPLICATE", "该商机产品已经生成客户订阅");
  }
}
function subscriptionAudit(state: CrmState, subscription: CustomerSubscription, context: MutationContext, title: string, detail: string) {
  const entityType = subscription.organizationId ? "ORGANIZATION" as const : "CONTACT" as const; const entityId = subscription.organizationId || subscription.contactId;
  return entityId ? [activityFor(state, context, entityType, entityId, "SYSTEM", title, detail), ...state.activities] : state.activities;
}
export function addCustomerSubscriptionState(state: CrmState, input: Omit<CustomerSubscription, "id" | "createdAt" | "lastActivityAt">, context: MutationContext) {
  const actor = resolveActor(state); const prepared = input.status === "ACTIVE" ? { ...input, activatedById: input.activatedById || actor.id, activatedAt: input.activatedAt || context.now } : input;
  validateCustomerSubscription(state, prepared, true);
  const subscription: CustomerSubscription = { ...prepared, capabilityIds: [...(prepared.capabilityIds || [])], id: context.id("subscription"), createdAt: context.now, lastActivityAt: context.now };
  return { state: { ...state, customerSubscriptions: [subscription, ...(state.customerSubscriptions || [])], activities: subscriptionAudit(state, subscription, context, "客户订阅已创建", `${subscription.status} · ${subscription.productNameSnapshot || subscription.productId}`) }, record: subscription };
}
export function updateCustomerSubscriptionState(state: CrmState, subscriptionId: string, patch: Partial<CustomerSubscription>, context: MutationContext) {
  const subscription = uniqueRecord(state.customerSubscriptions || [], subscriptionId, "SUBSCRIPTION"); assertCustomerSubscriptionManage(state, subscription);
  assertImmutable(subscription, patch, ["id", "distributorId", "contactId", "organizationId", "sourceDealId", "sourceDealProductId", "createdAt", "activatedById", "activatedAt"]);
  if (patch.status !== undefined && patch.status !== subscription.status) fail("SUBSCRIPTION_STATUS_ACTION_REQUIRED", "请使用明确的订阅生命周期操作修改状态");
  if (subscription.status !== "DRAFT") assertImmutable(subscription, patch, ["productId", "planId", "capabilityIds"]);
  const next = { ...subscription, ...patch, capabilityIds: [...(patch.capabilityIds ?? subscription.capabilityIds ?? [])], lastActivityAt: context.now };
  validateCustomerSubscription(state, next, next.status === "DRAFT", subscriptionId);
  const changed = Object.keys(patch).filter((key) => JSON.stringify(subscription[key as keyof CustomerSubscription]) !== JSON.stringify(next[key as keyof CustomerSubscription]));
  if (!changed.length) return state;
  const title = changed.includes("renewalStage") ? "客户订阅续费阶段已更新" : "客户订阅已更新";
  return { ...state, customerSubscriptions: (state.customerSubscriptions || []).map((item) => item.id === subscriptionId ? next : item), activities: subscriptionAudit(state, next, context, title, changed.map((key) => `${key}: ${String(subscription[key as keyof CustomerSubscription] ?? "—")} → ${String(next[key as keyof CustomerSubscription] ?? "—")}`).join("；")) };
}
export function activateCustomerSubscriptionState(state: CrmState, subscriptionId: string, context: MutationContext) {
  const subscription = uniqueRecord(state.customerSubscriptions || [], subscriptionId, "SUBSCRIPTION"); assertCustomerSubscriptionManage(state, subscription);
  if (subscription.status !== "DRAFT") fail("SUBSCRIPTION_STATUS_TRANSITION", "只有草稿订阅可以激活");
  const actor = resolveActor(state); const next: CustomerSubscription = { ...subscription, status: "ACTIVE", activatedById: actor.id, activatedAt: context.now, lastActivityAt: context.now };
  validateCustomerSubscription(state, next, true, subscriptionId);
  return { state: { ...state, customerSubscriptions: (state.customerSubscriptions || []).map((item) => item.id === subscriptionId ? next : item), activities: subscriptionAudit(state, next, context, "客户订阅已激活", `${next.startedAt?.slice(0, 10)} → ${next.expiresAt?.slice(0, 10) || "永久"}`) }, record: next };
}
export function suspendCustomerSubscriptionState(state: CrmState, subscriptionId: string, context: MutationContext) {
  const subscription = uniqueRecord(state.customerSubscriptions || [], subscriptionId, "SUBSCRIPTION"); assertCustomerSubscriptionManage(state, subscription);
  if (effectiveCustomerSubscriptionStatus(subscription, context.now) !== "ACTIVE") fail("SUBSCRIPTION_STATUS_TRANSITION", "只有有效订阅可以停用");
  const next: CustomerSubscription = { ...subscription, status: "SUSPENDED", lastActivityAt: context.now };
  validateCustomerSubscription(state, next, false, subscriptionId);
  return { state: { ...state, customerSubscriptions: (state.customerSubscriptions || []).map((item) => item.id === subscriptionId ? next : item), activities: subscriptionAudit(state, next, context, "客户订阅已停用", next.productNameSnapshot || next.productId) }, record: next };
}
export function cancelCustomerSubscriptionDraftState(state: CrmState, subscriptionId: string, context: MutationContext) {
  const subscription = uniqueRecord(state.customerSubscriptions || [], subscriptionId, "SUBSCRIPTION"); assertCustomerSubscriptionManage(state, subscription);
  if (subscription.status !== "DRAFT") fail("SUBSCRIPTION_STATUS_TRANSITION", "只有草稿订阅可以取消");
  const next = { ...subscription, status: "CANCELED" as const, lastActivityAt: context.now };
  return { ...state, customerSubscriptions: (state.customerSubscriptions || []).map((item) => item.id === subscriptionId ? next : item), activities: subscriptionAudit(state, next, context, "客户订阅草稿已取消", next.productNameSnapshot || next.productId) };
}

export type SubscriptionDraftPreviewStatus = "READY" | "ALREADY_CREATED" | "INVALID";
export interface SubscriptionDraftPreviewRow { relation: DealProduct; product?: Product; plan?: Product["plans"][number]; capabilities: Product["capabilities"]; status: SubscriptionDraftPreviewStatus; reason: string; existingSubscriptionId?: string }
export interface SubscriptionDraftPreview { deal: Deal; rows: SubscriptionDraftPreviewRow[]; total: number; ready: number; existing: number; invalid: number }
export function previewSubscriptionDraftsFromDeal(state: CrmState, dealId: string): SubscriptionDraftPreview {
  const deal = uniqueRecord(state.deals, dealId, "DEAL"); if (!actorCanReadRecord(state, "DEAL", dealId)) fail("OUT_OF_SCOPE", "无权查看来源商机");
  const rows = selectDealProducts(state, dealId).map((relation): SubscriptionDraftPreviewRow => {
    const productRaw = state.products.find((item) => item.id === relation.productId); const product = productRaw ? normalizeProduct(productRaw) : undefined; const plan = product?.plans.find((item) => item.id === relation.planId); const capabilities = product?.capabilities.filter((item) => relation.capabilityIds.includes(item.id)) || [];
    const existing = (state.customerSubscriptions || []).find((item) => item.sourceDealProductId === relation.id);
    if (existing) return { relation, product, plan, capabilities, status: "ALREADY_CREATED", reason: "已生成订阅", existingSubscriptionId: existing.id };
    if (!deal.organizationId) return { relation, product, plan, capabilities, status: "INVALID", reason: "商机未关联客户组织" };
    if (!product) return { relation, capabilities, status: "INVALID", reason: "产品不存在" };
    if (product.status !== "ACTIVE") return { relation, product, plan, capabilities, status: "INVALID", reason: "产品未启用" };
    if (!plan) return { relation, product, capabilities, status: "INVALID", reason: "未配置销售版本" };
    if (plan.status !== "ACTIVE") return { relation, product, plan, capabilities, status: "INVALID", reason: "销售版本未启用" };
    if (capabilities.length !== relation.capabilityIds.length) return { relation, product, plan, capabilities, status: "INVALID", reason: "包含无效 Add-on" };
    return { relation, product, plan, capabilities, status: "READY", reason: "待生成" };
  });
  return { deal, rows, total: rows.length, ready: rows.filter((item) => item.status === "READY").length, existing: rows.filter((item) => item.status === "ALREADY_CREATED").length, invalid: rows.filter((item) => item.status === "INVALID").length };
}
export function createSubscriptionDraftsFromDealState(state: CrmState, dealId: string, context: MutationContext) {
  const preview = previewSubscriptionDraftsFromDeal(state, dealId); const deal = preview.deal;
  if (deal.stage !== "WON") fail("DEAL_NOT_WON", "只有已赢单商机可以生成订阅草稿");
  if (!deal.organizationId) fail("SUBSCRIPTION_ORGANIZATION_REQUIRED", "商机必须关联客户组织");
  assertCustomerSubscriptionManage(state, { distributorId: deal.distributorId, organizationId: deal.organizationId });
  const ready = preview.rows.filter((item) => item.status === "READY");
  const subscriptions: CustomerSubscription[] = ready.map(({ relation, product, plan, capabilities }) => ({ id: context.id("subscription"), organizationId: deal.organizationId, contactId: deal.primaryContactId, productId: relation.productId, planId: relation.planId!, capabilityIds: [...relation.capabilityIds], sourceDealId: deal.id, sourceDealProductId: relation.id, productNameSnapshot: product!.name, planNameSnapshot: plan!.name, capabilityNameSnapshots: capabilities.map((item) => item.name), ownerId: deal.ownerId, distributorId: deal.distributorId, status: "DRAFT", renewalStage: "NOT_STARTED", autoRenew: false, notes: "", activatedById: null, activatedAt: null, createdAt: context.now, lastActivityAt: context.now }));
  const stagedState = { ...state, customerSubscriptions: [...subscriptions, ...(state.customerSubscriptions || [])] };
  subscriptions.forEach((subscription) => validateCustomerSubscription(stagedState, subscription, true, subscription.id));
  if (!subscriptions.length) return { state, record: subscriptions, preview };
  const next = { ...stagedState, activities: [activityFor(state, context, "DEAL", deal.id, "SYSTEM", "已生成客户订阅草稿", `为 ${subscriptions.length} 个商机产品创建订阅草稿`), ...state.activities] };
  return { state: next, record: subscriptions, preview };
}
export function createRenewalTaskState(state: CrmState, subscriptionId: string, context: MutationContext) {
  const subscription = uniqueRecord(state.customerSubscriptions || [], subscriptionId, "SUBSCRIPTION");
  assertCustomerSubscriptionManage(state, subscription);
  if (effectiveCustomerSubscriptionStatus(subscription, context.now) !== "ACTIVE") fail("SUBSCRIPTION_RENEWAL_INELIGIBLE", "只有存在到期日的有效订阅可以创建续费任务");
  const expiresAt = subscription.expiresAt || fail("SUBSCRIPTION_RENEWAL_INELIGIBLE", "只有存在到期日的有效订阅可以创建续费任务");
  const marker = `Renewal subscription: ${subscription.id}`;
  const existing = state.tasks.find((task) => task.status === "OPEN" && task.description.includes(marker));
  if (existing) return { state, record: existing, alreadyExists: true };
  const product = normalizeProduct(state.products.find((item) => item.id === subscription.productId) || fail("PRODUCT_INVALID", "产品不存在"));
  const plan = product.plans.find((item) => item.id === subscription.planId) || fail("PRODUCT_PLAN_INVALID", "销售版本不存在");
  const relationType = subscription.organizationId ? "ORGANIZATION" as const : "CONTACT" as const;
  const relationId = subscription.organizationId || subscription.contactId || fail("SUBSCRIPTION_CUSTOMER_REQUIRED", "客户订阅缺少客户关联");
  const reminderAt = Math.max(Date.parse(context.now), Date.parse(expiresAt) - 30 * 86_400_000);
  const task: CrmTask = { id: context.id("task"), title: `Renewal: ${product.name} ${plan.name}`, relationType, relationId, ownerId: subscription.ownerId, distributorId: subscription.distributorId, dueAt: new Date(reminderAt).toISOString(), priority: "HIGH", status: "OPEN", description: `${marker}\nFollow up before ${expiresAt.slice(0, 10)}.` };
  validateTask(state, task);
  return { state: { ...state, tasks: [task, ...state.tasks], activities: [activityFor(state, context, relationType, relationId, "TASK", "Renewal task created", task.title), ...state.activities] }, record: task, alreadyExists: false };
}
function actorReferencesValid(state: CrmState, source: Partial<ActivityReferences>) {
  const row: ActivityReferences = { whoType: source.whoType || null, whoId: source.whoId || null, whatType: source.whatType || null, whatId: source.whatId || null };
  if (Boolean(row.whoType) !== Boolean(row.whoId) || Boolean(row.whatType) !== Boolean(row.whatId) || !row.whoId && !row.whatId || row.whoType === "LEAD" && Boolean(row.whatId)) return false;
  const who = row.whoType === "LEAD" ? state.leads.find((item) => item.id === row.whoId) : row.whoType === "CONTACT" ? state.contacts.find((item) => item.id === row.whoId) : undefined;
  const what = row.whatType === "ORGANIZATION" ? state.organizations.find((item) => item.id === row.whatId) : row.whatType === "DEAL" ? state.deals.find((item) => item.id === row.whatId) : undefined;
  if (row.whoId && !who || row.whatId && !what || who && what && who.distributorId !== what.distributorId) return false;
  return true;
}
export function validCrmState(value: unknown): value is CrmState {
  if (!value || typeof value !== "object") return false;
  const state = value as Record<string, unknown>;
  const collections = ["distributors", "users", "products", "organizations", "contacts", "leads", "deals", "activities", "emails", "comments", "calls", "tasks", "notes", "attachments"];
  if (state.version !== 1 || typeof state.currentUserId !== "string") return false;
  if (!collections.every((key) => Array.isArray(state[key]) && (state[key] as unknown[]).every((item) => item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string"))) return false;
  if (!collections.every((key) => { const items = state[key] as { id: string }[]; return new Set(items.map((item) => item.id)).size === items.length; })) return false;
  const data = value as CrmState;
  const named = [...data.distributors, ...data.users, ...data.products, ...data.organizations, ...data.contacts, ...data.leads, ...data.deals];
  const organizationIds = new Set(data.organizations.map((organization) => organization.id));
  if (!data.organizations.every((organization) => typeof organization.industry === "string" && typeof organization.country === "string" && (organization.address === undefined || typeof organization.address === "string") && (organization.parentOrganizationId === undefined || (typeof organization.parentOrganizationId === "string" && organization.parentOrganizationId !== organization.id && organizationIds.has(organization.parentOrganizationId))))) return false;
  for (const organization of data.organizations) {
    const seen = new Set([organization.id]);
    let parentId = organization.parentOrganizationId;
    while (parentId) {
      if (seen.has(parentId)) return false;
      seen.add(parentId);
      parentId = data.organizations.find((item) => item.id === parentId)?.parentOrganizationId;
    }
  }
  if (!data.contacts.every((contact) => contact.organizationId === undefined || typeof contact.organizationId === "string")) return false;
  if (data.contactOrganizationRelationships !== undefined) {
    if (!Array.isArray(data.contactOrganizationRelationships) || new Set(data.contactOrganizationRelationships.map((item) => item.id)).size !== data.contactOrganizationRelationships.length) return false;
    if (!data.contactOrganizationRelationships.every((item) => typeof item.id === "string" && data.contacts.some((contact) => contact.id === item.contactId) && data.organizations.some((organization) => organization.id === item.organizationId) && ["EMPLOYEE", "CONSULTANT", "BOARD_MEMBER", "ADVISOR", "PARTNER", "OTHER"].includes(item.relationshipType) && ["ACTIVE", "FORMER"].includes(item.status) && typeof item.isPrimary === "boolean" && !(item.status === "FORMER" && item.isPrimary))) return false;
    for (const contact of data.contacts) {
      const active = data.contactOrganizationRelationships.filter((item) => item.contactId === contact.id && item.status === "ACTIVE");
      if (active.length && active.filter((item) => item.isPrimary).length !== 1) return false;
      const primary = active.find((item) => item.isPrimary);
      if (primary?.organizationId !== contact.organizationId) return false;
      if (new Set(active.map((item) => item.organizationId)).size !== active.length) return false;
    }
  }
  if (!data.leads.every((lead) => (lead.organizationId === undefined || typeof lead.organizationId === "string") && typeof lead.contactId === "string") || !data.deals.every((deal) => (deal.organizationId === undefined || typeof deal.organizationId === "string") && (deal.primaryContactId === undefined || typeof deal.primaryContactId === "string") && typeof deal.productId === "string")) return false;
  if (data.dealContactRoleOptions !== undefined && (!Array.isArray(data.dealContactRoleOptions) || new Set(data.dealContactRoleOptions.map((item) => item.id)).size !== data.dealContactRoleOptions.length || !data.dealContactRoleOptions.every((item) => typeof item.name === "string" && item.name.trim() && typeof item.active === "boolean" && Number.isFinite(item.sortOrder)))) return false;
  if (data.dealProducts !== undefined) {
    if (!Array.isArray(data.dealProducts) || new Set(data.dealProducts.map((item) => item.id)).size !== data.dealProducts.length || new Set(data.dealProducts.map((item) => `${item.dealId}:${item.productId}:${item.planId || ""}`)).size !== data.dealProducts.length) return false;
    if (!data.dealProducts.every((item) => {
      const product = data.products.find((candidate) => candidate.id === item.productId); const normalized = product ? normalizeProduct(product) : undefined;
      return data.deals.some((deal) => deal.id === item.dealId) && (item.planId === null || typeof item.planId === "string" && Boolean(normalized?.plans.some((plan) => plan.id === item.planId))) && Array.isArray(item.capabilityIds) && new Set(item.capabilityIds).size === item.capabilityIds.length && (!normalized || item.capabilityIds.every((id) => normalized.capabilities.some((capability) => capability.id === id))) && (item.createdById === null || data.users.some((user) => user.id === item.createdById)) && (item.updatedById === null || data.users.some((user) => user.id === item.updatedById)) && typeof item.createdAt === "string" && typeof item.updatedAt === "string";
    })) return false;
  }
  if (data.customerSubscriptions !== undefined) {
    if (!Array.isArray(data.customerSubscriptions) || new Set(data.customerSubscriptions.map((item) => item.id)).size !== data.customerSubscriptions.length) return false;
    const sourced = data.customerSubscriptions.filter((item) => item.sourceDealProductId !== undefined);
    if (new Set(sourced.map((item) => item.sourceDealProductId)).size !== sourced.length) return false;
    if (!data.customerSubscriptions.every((item) => {
      const product = data.products.find((candidate) => candidate.id === item.productId); const normalized = product ? normalizeProduct(product) : undefined;
      return typeof item.id === "string" && (!item.organizationId || data.organizations.some((organization) => organization.id === item.organizationId)) && (!item.contactId || data.contacts.some((contact) => contact.id === item.contactId)) && Boolean(normalized?.plans.some((plan) => plan.id === item.planId)) && (!item.capabilityIds || Array.isArray(item.capabilityIds) && new Set(item.capabilityIds).size === item.capabilityIds.length && item.capabilityIds.every((id) => normalized?.capabilities.some((capability) => capability.id === id))) && (!item.sourceDealId || typeof item.sourceDealId === "string") && (!item.sourceDealProductId || data.dealProducts?.some((relation) => relation.id === item.sourceDealProductId)) && data.users.some((user) => user.id === item.ownerId) && data.distributors.some((distributor) => distributor.id === item.distributorId) && subscriptionStatuses.includes(item.status) && renewalStages.includes(item.renewalStage) && (!item.startedAt || Number.isFinite(Date.parse(item.startedAt))) && (!item.expiresAt || Number.isFinite(Date.parse(item.expiresAt))) && typeof item.autoRenew === "boolean" && typeof item.notes === "string" && typeof item.createdAt === "string" && typeof item.lastActivityAt === "string";
    })) return false;
  }
  if (data.dealContactRoles !== undefined) {
    if (!Array.isArray(data.dealContactRoles) || new Set(data.dealContactRoles.map((item) => item.id)).size !== data.dealContactRoles.length) return false;
    if (!data.dealContactRoles.every((item) => data.deals.some((deal) => deal.id === item.dealId) && data.contacts.some((contact) => contact.id === item.contactId) && (item.role === null || typeof item.role === "string") && typeof item.isPrimary === "boolean")) return false;
    for (const deal of data.deals) {
      const roles = data.dealContactRoles.filter((item) => item.dealId === deal.id);
      if (roles.filter((item) => item.isPrimary).length > 1) return false;
      if (roles.find((item) => item.isPrimary)?.contactId !== deal.primaryContactId) return false;
    }
  }
  const salesTeamRoles = getSalesTeamRoles(data);
  if (data.salesTeamRoles !== undefined && (!Array.isArray(data.salesTeamRoles) || new Set(data.salesTeamRoles.map((item) => item.id)).size !== data.salesTeamRoles.length || !data.salesTeamRoles.every((item) => typeof item.name === "string" && item.name.trim() && Number.isFinite(item.sortOrder) && typeof item.isActive === "boolean" && typeof item.isSystem === "boolean") || data.salesTeamRoles.filter((item) => item.isSystem && item.name === "Opportunity Owner" && item.isActive).length !== 1)) return false;
  if (data.dealTeamMembers !== undefined) {
    if (!Array.isArray(data.dealTeamMembers) || new Set(data.dealTeamMembers.map((item) => item.id)).size !== data.dealTeamMembers.length || new Set(data.dealTeamMembers.map((item) => `${item.dealId}:${item.userId}`)).size !== data.dealTeamMembers.length) return false;
    if (!data.dealTeamMembers.every((item) => data.deals.some((deal) => deal.id === item.dealId && deal.ownerId !== item.userId) && data.users.some((user) => user.id === item.userId) && salesTeamRoles.some((role) => role.id === item.teamRoleId && !role.isSystem) && validDealAccessLevel(item.dealAccessLevel))) return false;
  }
  if (data.userDefaultDealTeamMembers !== undefined) {
    if (!Array.isArray(data.userDefaultDealTeamMembers) || new Set(data.userDefaultDealTeamMembers.map((item) => item.id)).size !== data.userDefaultDealTeamMembers.length || new Set(data.userDefaultDealTeamMembers.map((item) => `${item.ownerUserId}:${item.userId}`)).size !== data.userDefaultDealTeamMembers.length) return false;
    if (!data.userDefaultDealTeamMembers.every((item) => item.ownerUserId !== item.userId && data.users.some((user) => user.id === item.ownerUserId) && data.users.some((user) => user.id === item.userId) && salesTeamRoles.some((role) => role.id === item.teamRoleId && !role.isSystem) && validDealAccessLevel(item.dealAccessLevel))) return false;
  }
  if (data.organizationTeamMembers !== undefined) {
    if (!Array.isArray(data.organizationTeamMembers) || new Set(data.organizationTeamMembers.map((item) => item.id)).size !== data.organizationTeamMembers.length || new Set(data.organizationTeamMembers.map((item) => `${item.organizationId}:${item.userId}`)).size !== data.organizationTeamMembers.length) return false;
    if (!data.organizationTeamMembers.every((item) => data.organizations.some((organization) => organization.id === item.organizationId && organization.ownerId !== item.userId) && data.users.some((user) => user.id === item.userId) && salesTeamRoles.some((role) => role.id === item.teamRoleId && !role.isSystem) && validOrganizationAccessLevel(item.organizationAccessLevel) && validRelatedAccessLevel(item.contactAccessLevel) && validRelatedAccessLevel(item.dealAccessLevel))) return false;
  }
  if (data.userDefaultOrganizationTeamMembers !== undefined) {
    if (!Array.isArray(data.userDefaultOrganizationTeamMembers) || new Set(data.userDefaultOrganizationTeamMembers.map((item) => item.id)).size !== data.userDefaultOrganizationTeamMembers.length || new Set(data.userDefaultOrganizationTeamMembers.map((item) => `${item.ownerUserId}:${item.userId}`)).size !== data.userDefaultOrganizationTeamMembers.length) return false;
    if (!data.userDefaultOrganizationTeamMembers.every((item) => item.ownerUserId !== item.userId && data.users.some((user) => user.id === item.ownerUserId) && data.users.some((user) => user.id === item.userId) && salesTeamRoles.some((role) => role.id === item.teamRoleId && !role.isSystem) && validOrganizationAccessLevel(item.organizationAccessLevel) && validRelatedAccessLevel(item.contactAccessLevel) && validRelatedAccessLevel(item.dealAccessLevel))) return false;
  }
  if (data.crmTasks !== undefined) {
    if (!Array.isArray(data.crmTasks) || new Set(data.crmTasks.map((item) => item.id)).size !== data.crmTasks.length) return false;
    if (!data.crmTasks.every((item) => typeof item.subject === "string" && item.subject.trim() && ["TASK", "CALL", "EMAIL"].includes(item.taskSubtype || "") && ["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "WAITING", "DEFERRED"].includes(item.activityStatus || "") && ["HIGH", "NORMAL", "LOW"].includes(item.activityPriority || "") && Number.isFinite(Date.parse(item.activityDate || "")) && typeof item.createdById === "string" && typeof item.createdAt === "string" && typeof item.updatedAt === "string" && actorReferencesValid(data, item))) return false;
  }
  if (data.crmEvents !== undefined) {
    if (!Array.isArray(data.crmEvents) || new Set(data.crmEvents.map((item) => item.id)).size !== data.crmEvents.length) return false;
    if (!data.crmEvents.every((item) => typeof item.subject === "string" && item.subject.trim() && Number.isFinite(Date.parse(item.startDateTime)) && Number.isFinite(Date.parse(item.endDateTime)) && Date.parse(item.endDateTime) > Date.parse(item.startDateTime) && typeof item.isAllDay === "boolean" && typeof item.createdById === "string" && actorReferencesValid(data, item))) return false;
  }
  if (data.dealHistories !== undefined) {
    if (!Array.isArray(data.dealHistories) || new Set(data.dealHistories.map((item) => item.id)).size !== data.dealHistories.length) return false;
    if (!data.dealHistories.every((item) => data.deals.some((deal) => deal.id === item.dealId) && ["CREATED", "BASELINE", "UPDATED"].includes(item.recordType) && Object.prototype.hasOwnProperty.call(stageProbability, item.stage) && typeof item.probability === "number" && typeof item.closeDate === "string" && typeof item.createdAt === "string" && Number.isFinite(item.sequence) && Array.isArray(item.changedFields))) return false;
  }
  if (data.dealFieldHistories !== undefined) {
    const fields = new Set<DealFieldHistory["field"]>(["__created__", ...dealTrackableFields.map((item) => item.id)]);
    if (!Array.isArray(data.dealFieldHistories) || new Set(data.dealFieldHistories.map((item) => item.id)).size !== data.dealFieldHistories.length) return false;
    if (!data.dealFieldHistories.every((item) => data.deals.some((deal) => deal.id === item.dealId) && fields.has(item.field) && ["CREATED", "UPDATED"].includes(item.recordType) && typeof item.createdAt === "string" && typeof item.changeSetId === "string")) return false;
  }
  if (data.dealHistoryTrackingSettings !== undefined) {
    const fields = new Set(dealTrackableFields.map((item) => item.id));
    if (typeof data.dealHistoryTrackingSettings.enabled !== "boolean" || !Array.isArray(data.dealHistoryTrackingSettings.trackedFields) || data.dealHistoryTrackingSettings.trackedFields.length > 20 || new Set(data.dealHistoryTrackingSettings.trackedFields).size !== data.dealHistoryTrackingSettings.trackedFields.length || data.dealHistoryTrackingSettings.trackedFields.some((field) => !fields.has(field))) return false;
  }
  if (data.productAudits !== undefined) {
    if (!Array.isArray(data.productAudits) || new Set(data.productAudits.map((item) => item.id)).size !== data.productAudits.length) return false;
    if (!data.productAudits.every((item) => data.products.some((product) => product.id === item.productId) && data.users.some((user) => user.id === item.actorId) && ["CREATED", "UPDATED", "PLAN_ADDED", "PLAN_UPDATED", "PLAN_DISABLED", "PLAN_DELETED", "PUBLISHED", "DISABLED", "REENABLED"].includes(item.action) && typeof item.detail === "string" && typeof item.createdAt === "string")) return false;
  }
  return data.users.length > 0 && data.users.some((user) => user.id === data.currentUserId && user.status !== "INACTIVE") && named.every((item) => typeof item.name === "string") && data.users.every((user) => typeof user.email === "string" && typeof user.role === "string" && typeof user.distributorId === "string" && (user.status === undefined || ["ACTIVE", "INACTIVE"].includes(user.status))) && data.products.every((product) => ["DRAFT", "ACTIVE", "DISABLED"].includes(product.status) && Array.isArray(product.capabilities) && product.capabilities.every((capability) => capability && typeof capability.id === "string" && typeof capability.name === "string") && (product.plans === undefined || Array.isArray(product.plans)) && (product.customFields === undefined || Array.isArray(product.customFields))) && [...data.organizations, ...data.contacts, ...data.leads, ...data.deals, ...data.tasks].every((item) => typeof item.distributorId === "string" && typeof item.ownerId === "string") && data.leads.every((lead) => typeof lead.status === "string" && Array.isArray(lead.productInterest) && lead.productInterest.every((item) => typeof item === "string")) && data.deals.every((deal) => typeof deal.stage === "string" && Array.isArray(deal.capabilityIds) && deal.capabilityIds.every((item) => typeof item === "string")) && data.tasks.every((task) => typeof task.title === "string" && typeof task.status === "string" && typeof task.dueAt === "string" && typeof task.relationType === "string" && typeof task.relationId === "string") && data.emails.every((email) => typeof email.from === "string" && typeof email.sentAt === "string" && Array.isArray(email.to) && Array.isArray(email.cc) && Array.isArray(email.bcc) && Array.isArray(email.attachmentNames));
}
