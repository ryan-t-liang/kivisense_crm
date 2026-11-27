import type { Activity, Contact, CrmState, CrmTask, CustomerSubscription, Deal, DealStage, DemoUser, Distributor, Lead, Organization, Product } from "@/types/crm";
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
export function getAssignableOwnersForDistributor(users: DemoUser[], distributorId: string) {
  return users.filter((user) => user.distributorId === distributorId && users.filter((candidate) => candidate.id === user.id).length === 1 && ["HQ_ADMIN", "DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES"].includes(user.role));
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
    + state.attachments.filter((item) => item.uploadedBy === userId).length;
}
export function addUserState(state: CrmState, input: Omit<DemoUser, "id">, context: MutationContext) {
  const user = { ...input, name: input.name.trim(), email: input.email.trim().toLowerCase(), title: input.title.trim() };
  validateUser(state, user);
  const record: DemoUser = { ...user, id: context.id("user") };
  return { state: { ...state, users: [record, ...state.users] }, record };
}
export function updateUserState(state: CrmState, userId: string, patch: Partial<DemoUser>) {
  const current = uniqueRecord(state.users, userId, "USER");
  assertUserManager(state, current.distributorId, current.role);
  if (Object.prototype.hasOwnProperty.call(patch, "id") && patch.id !== current.id) fail("IMMUTABLE_LINK", "不能修改用户 ID");
  const next = { ...current, ...patch, name: (patch.name ?? current.name).trim(), email: (patch.email ?? current.email).trim().toLowerCase(), title: (patch.title ?? current.title).trim() };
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
    plans: Array.isArray(legacy.plans) ? legacy.plans : [],
    customFields: Array.isArray(legacy.customFields) ? legacy.customFields : [],
  };
}
export function assertProductConfiguration(product: Omit<Product, "id">) {
  assertName(product.name);
  const strings = [product.brand, product.code, product.category, product.market, product.description];
  const deliveryModels = ["SAAS", "LICENSE", "SERVICE", "HYBRID"];
  const billingCycles = ["FREE", "MONTHLY", "ANNUAL", "ONE_TIME", "CUSTOM"];
  const pricingModes = ["FIXED", "CONTACT"];
  const customTypes = ["TEXT", "NUMBER", "BOOLEAN", "SELECT"];
  const customFields = Array.isArray(product.customFields) ? product.customFields : [];
  const plans = Array.isArray(product.plans) ? product.plans : [];
  const invalidCapabilities = !Array.isArray(product.capabilities) || product.capabilities.some((item) => !item || typeof item.id !== "string" || !item.id || typeof item.name !== "string" || !item.name.trim() || typeof item.description !== "string" || typeof item.enabled !== "boolean") || new Set(product.capabilities.map((item) => item.id)).size !== product.capabilities.length;
  const invalidFields = !Array.isArray(product.customFields) || customFields.some((field) => !field || typeof field.id !== "string" || !field.id || typeof field.key !== "string" || !field.key.trim() || typeof field.label !== "string" || !field.label.trim() || typeof field.group !== "string" || !field.group.trim() || !customTypes.includes(field.type) || typeof field.unit !== "string" || typeof field.required !== "boolean" || !Array.isArray(field.options) || field.options.some((option) => typeof option !== "string" || !option.trim()) || (field.type === "SELECT" && field.options.length === 0)) || new Set(customFields.map((field) => field.id)).size !== customFields.length || new Set(customFields.map((field) => field.key)).size !== customFields.length;
  const fieldByKey = new Map(customFields.map((field) => [field.key, field]));
  const invalidPlans = !Array.isArray(product.plans) || plans.some((plan) => {
    if (!plan || typeof plan.id !== "string" || !plan.id || typeof plan.name !== "string" || !plan.name.trim() || typeof plan.code !== "string" || !plan.code.trim() || !["ACTIVE", "DISABLED"].includes(plan.status) || typeof plan.audience !== "string" || !plan.audience.trim() || !billingCycles.includes(plan.billingCycle) || !pricingModes.includes(plan.pricingMode) || typeof plan.currency !== "string" || !plan.currency.trim() || (plan.pricingMode === "FIXED" && (typeof plan.unitPrice !== "number" || !Number.isFinite(plan.unitPrice) || plan.unitPrice < 0)) || !plan.customValues || Array.isArray(plan.customValues) || typeof plan.customValues !== "object") return true;
    return Object.entries(plan.customValues).some(([key, value]) => {
      const field = fieldByKey.get(key);
      if (!field || value === null) return !field || field.required;
      if (field.type === "NUMBER") return typeof value !== "number" || !Number.isFinite(value);
      if (field.type === "BOOLEAN") return typeof value !== "boolean";
      if (field.type === "SELECT") return typeof value !== "string" || !field.options.includes(value);
      return typeof value !== "string";
    }) || customFields.some((field) => field.required && (plan.customValues[field.key] === undefined || plan.customValues[field.key] === null || plan.customValues[field.key] === ""));
  }) || new Set(plans.map((plan) => plan.id)).size !== plans.length || new Set(plans.map((plan) => plan.code)).size !== plans.length;
  if (strings.some((value) => typeof value !== "string" || !value.trim()) || !deliveryModels.includes(product.deliveryModel) || !["ACTIVE", "DISABLED"].includes(product.status) || invalidCapabilities || invalidFields || invalidPlans) fail("PRODUCT_CONFIGURATION", "产品配置无效；通用字段、销售版本、自定义字段与 Add-on 必须完整且一致");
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
  assertWritableDistributor(state, record.distributorId);
  return record;
}
function assertRelations(state: CrmState, organizationId: string | undefined, contactId: string, distributorId: string) {
  const contact = state.contacts.find((item) => item.id === contactId) || fail("CONTACT_DISTRIBUTOR", "客户联系人必须属于记录的分销商");
  if (contact.distributorId !== distributorId) fail("CONTACT_DISTRIBUTOR", "客户联系人必须属于记录的分销商");
  if (!organizationId) return;
  const organization = state.organizations.find((item) => item.id === organizationId);
  if (!organization || organization.distributorId !== distributorId) fail("ORGANIZATION_DISTRIBUTOR", "组织必须属于记录的分销商");
  if (contact.organizationId !== organizationId) fail("CONTACT_ORGANIZATION", "客户联系人必须属于所选组织");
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
export function activityFor(state: CrmState, context: MutationContext, entityType: Activity["entityType"], entityId: string, type: Activity["type"], title: string, detail?: string): Activity {
  return { id: context.id("activity"), entityType, entityId, type, title, detail, actorId: resolveActor(state).id, createdAt: context.now };
}
export function addOrganizationState(state: CrmState, input: Omit<Organization, "id" | "lastActivityAt">, context: MutationContext) {
  assertWritableDistributor(state, input.distributorId); assertOwner(state, input.ownerId, input.distributorId); assertName(input.name);
  const organization: Organization = { ...input, id: context.id("org"), lastActivityAt: context.now };
  return { state: { ...state, organizations: [organization, ...state.organizations] }, record: organization };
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
  return {
    ...state,
    organizations: state.organizations.map((item) => item.id === organizationId ? next : item),
    activities: [activityFor(state, context, "ORGANIZATION", organizationId, "SYSTEM", "Organization updated"), ...state.activities],
  };
}
export function addContactState(state: CrmState, input: Omit<Contact, "id" | "lastActivityAt">, context: MutationContext) {
  assertWritableDistributor(state, input.distributorId); assertOwner(state, input.ownerId, input.distributorId); assertName(input.name);
  if (!input.email.trim()) fail("EMAIL_REQUIRED", "Email 不能为空");
  if (input.organizationId && !state.organizations.some((item) => item.id === input.organizationId && item.distributorId === input.distributorId)) fail("ORGANIZATION_DISTRIBUTOR", "联系人组织必须属于相同分销商");
  const contact: Contact = { ...input, id: context.id("contact"), lastActivityAt: context.now };
  return { state: { ...state, contacts: [contact, ...state.contacts] }, record: contact };
}
export function updateContactState(state: CrmState, contactId: string, patch: Partial<Contact>, context: MutationContext) {
  const contact = uniqueRecord(state.contacts, contactId, "CONTACT");
  assertWritableDistributor(state, contact.distributorId);
  assertImmutable(contact, patch, ["id", "distributorId", "lastActivityAt"]);
  const next = { ...contact, ...patch, lastActivityAt: context.now };
  assertName(next.name);
  if (!next.email.trim()) fail("EMAIL_REQUIRED", "Email 不能为空");
  if (next.organizationId && !state.organizations.some((item) => item.id === next.organizationId && item.distributorId === contact.distributorId)) fail("ORGANIZATION_DISTRIBUTOR", "联系人组织必须属于相同分销商");
  assertOwner(state, next.ownerId, contact.distributorId);
  return {
    ...state,
    contacts: state.contacts.map((item) => item.id === contactId ? next : item),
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
export type ConvertLeadInput = Pick<Deal, "name" | "organizationId" | "primaryContactId" | "ownerId" | "productId" | "capabilityIds" | "expectedClose" | "stage"> & {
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
  assertName(input.name); assertOwner(state, input.ownerId, lead.distributorId); assertRelations(state, input.organizationId, input.primaryContactId, lead.distributorId); assertProduct(state, input.productId, input.capabilityIds);
  if (!["LOW", "MEDIUM", "HIGH"].includes(input.priority)) fail("DEAL_PRIORITY_INVALID", "请选择有效的商机优先级");
  if (!input.requirementSummary.trim()) fail("REQUIREMENT_SUMMARY_REQUIRED", "请填写项目需求简述");
  if (typeof input.requirementDetail !== "string" || typeof input.conversionNote !== "string") fail("CONVERSION_DETAIL_INVALID", "需求整理或转换备注格式无效");
  if (!["DISCOVERY", "SOLUTION"].includes(input.stage)) fail("INITIAL_STAGE_INVALID", "新 Deal 初始阶段只能是需求确认或方案阶段");
  if (!input.expectedClose || !Number.isFinite(Date.parse(input.expectedClose))) fail("CLOSE_DATE_INVALID", "请选择有效的预计结束日期");
  const deal: Deal = { ...input, id: context.id("deal"), distributorId: lead.distributorId, probability: stageProbability[input.stage], sourceLeadId: lead.id, createdAt: context.now, lastActivityAt: context.now };
  if (state.deals.some((item) => item.id === deal.id)) fail("CONVERT_LINK_CONFLICT", "新 Deal ID 存在冲突，未执行转换");
  return { state: { ...state, leads: state.leads.map((item) => item.id === lead.id ? { ...item, status: "CONVERTED" as const, convertedDealId: deal.id, lastActivityAt: context.now } : item), deals: [deal, ...state.deals], activities: [activityFor(state, context, "LEAD", lead.id, "SYSTEM", "线索已转为商机", deal.name), activityFor(state, context, "DEAL", deal.id, "SYSTEM", "商机已创建", `由线索转换：${lead.name}`), ...state.activities] }, record: deal, alreadyConverted: false };
}
export function updateDealState(state: CrmState, dealId: string, patch: Partial<Deal>, context: MutationContext, activityDetail?: string) {
  const deal = uniqueRecord(state.deals, dealId, "DEAL");
  assertWritableDistributor(state, deal.distributorId); assertImmutable(deal, patch, ["id", "distributorId", "sourceLeadId", "createdAt"]);
  const next = { ...deal, ...patch };
  if (!Object.prototype.hasOwnProperty.call(stageProbability, next.stage)) fail("STAGE_INVALID", "无效 Deal 阶段");
  if (next.priority && !["LOW", "MEDIUM", "HIGH"].includes(next.priority)) fail("DEAL_PRIORITY_INVALID", "请选择有效的商机优先级");
  if (next.requirementSummary !== undefined && !next.requirementSummary.trim()) fail("REQUIREMENT_SUMMARY_REQUIRED", "请填写项目需求简述");
  if (isTerminalDeal(deal) && next.stage !== deal.stage) fail("DEAL_TERMINAL", "已结案 Deal 阶段已锁定；本轮不支持 Reopen");
  if (Object.prototype.hasOwnProperty.call(patch, "probability") && patch.probability !== stageProbability[next.stage]) fail("PROBABILITY_DERIVED", "Probability 由阶段计算，不能单独修改");
  assertName(next.name); assertOwner(state, next.ownerId, deal.distributorId); assertRelations(state, next.organizationId, next.primaryContactId, deal.distributorId); assertProduct(state, next.productId, next.capabilityIds, next.productId !== deal.productId || JSON.stringify(next.capabilityIds) !== JSON.stringify(deal.capabilityIds));
  const changed = next.stage !== deal.stage;
  return { ...state, deals: state.deals.map((item) => item.id === dealId ? { ...next, probability: stageProbability[next.stage], lastActivityAt: context.now } : item), activities: changed ? [activityFor(state, context, "DEAL", dealId, "STAGE_CHANGE", "商机阶段已变更", activityDetail || `${deal.stage} → ${next.stage}`), ...state.activities] : state.activities };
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
function validateCustomerSubscription(state: CrmState, subscription: Omit<CustomerSubscription, "id" | "createdAt" | "lastActivityAt">) {
  assertWritableDistributor(state, subscription.distributorId);
  assertOwner(state, subscription.ownerId, subscription.distributorId);
  assertRelations(state, subscription.organizationId, subscription.contactId, subscription.distributorId);
  const product = state.products.find((item) => item.id === subscription.productId) || fail("PRODUCT_INVALID", "请选择有效产品");
  const normalized = normalizeProduct(product);
  if (!normalized.plans.some((plan) => plan.id === subscription.planId)) fail("PRODUCT_PLAN_INVALID", "请选择属于该产品的销售版本");
  if (!Number.isFinite(Date.parse(subscription.startedAt)) || !Number.isFinite(Date.parse(subscription.expiresAt)) || Date.parse(subscription.expiresAt) <= Date.parse(subscription.startedAt)) fail("SUBSCRIPTION_DATE_INVALID", "到期日期必须晚于开始日期");
  if (!["ACTIVE", "SUSPENDED", "CANCELED"].includes(subscription.status) || !["NOT_STARTED", "CONTACTED", "PROPOSAL", "RENEWED", "NOT_RENEWING"].includes(subscription.renewalStage) || typeof subscription.autoRenew !== "boolean" || typeof subscription.notes !== "string") fail("SUBSCRIPTION_INVALID", "客户订阅状态或续费阶段无效");
}
export function addCustomerSubscriptionState(state: CrmState, input: Omit<CustomerSubscription, "id" | "createdAt" | "lastActivityAt">, context: MutationContext) {
  validateCustomerSubscription(state, input);
  const subscription: CustomerSubscription = { ...input, id: context.id("subscription"), createdAt: context.now, lastActivityAt: context.now };
  return { state: { ...state, customerSubscriptions: [subscription, ...(state.customerSubscriptions || [])] }, record: subscription };
}
export function updateCustomerSubscriptionState(state: CrmState, subscriptionId: string, patch: Partial<CustomerSubscription>, context: MutationContext) {
  const subscription = uniqueRecord(state.customerSubscriptions || [], subscriptionId, "SUBSCRIPTION");
  assertWritableDistributor(state, subscription.distributorId);
  assertImmutable(subscription, patch, ["id", "distributorId", "productId", "planId", "contactId", "organizationId", "sourceDealId", "createdAt"]);
  const next = { ...subscription, ...patch, lastActivityAt: context.now };
  validateCustomerSubscription(state, next);
  return { ...state, customerSubscriptions: (state.customerSubscriptions || []).map((item) => item.id === subscriptionId ? next : item) };
}
export function createRenewalTaskState(state: CrmState, subscriptionId: string, context: MutationContext) {
  const subscription = uniqueRecord(state.customerSubscriptions || [], subscriptionId, "SUBSCRIPTION");
  assertWritableDistributor(state, subscription.distributorId);
  const marker = `Renewal subscription: ${subscription.id}`;
  const existing = state.tasks.find((task) => task.status === "OPEN" && task.description.includes(marker));
  if (existing) return { state, record: existing, alreadyExists: true };
  const product = normalizeProduct(state.products.find((item) => item.id === subscription.productId) || fail("PRODUCT_INVALID", "产品不存在"));
  const plan = product.plans.find((item) => item.id === subscription.planId) || fail("PRODUCT_PLAN_INVALID", "销售版本不存在");
  const relationType = subscription.organizationId ? "ORGANIZATION" as const : "CONTACT" as const;
  const relationId = subscription.organizationId || subscription.contactId;
  const reminderAt = Math.max(Date.parse(context.now), Date.parse(subscription.expiresAt) - 30 * 86_400_000);
  const task: CrmTask = { id: context.id("task"), title: `Renewal: ${product.name} ${plan.name}`, relationType, relationId, ownerId: subscription.ownerId, distributorId: subscription.distributorId, dueAt: new Date(reminderAt).toISOString(), priority: "HIGH", status: "OPEN", description: `${marker}\nFollow up before ${subscription.expiresAt.slice(0, 10)}.` };
  validateTask(state, task);
  return { state: { ...state, tasks: [task, ...state.tasks], activities: [activityFor(state, context, relationType, relationId, "TASK", "Renewal task created", task.title), ...state.activities] }, record: task, alreadyExists: false };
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
  if (!data.organizations.every((organization) => typeof organization.industry === "string" && typeof organization.country === "string") || !data.contacts.every((contact) => contact.organizationId === undefined || typeof contact.organizationId === "string")) return false;
  if (!data.leads.every((lead) => (lead.organizationId === undefined || typeof lead.organizationId === "string") && typeof lead.contactId === "string") || !data.deals.every((deal) => (deal.organizationId === undefined || typeof deal.organizationId === "string") && typeof deal.primaryContactId === "string" && typeof deal.productId === "string")) return false;
  return data.users.length > 0 && data.users.some((user) => user.id === data.currentUserId) && named.every((item) => typeof item.name === "string") && data.users.every((user) => typeof user.email === "string" && typeof user.role === "string" && typeof user.distributorId === "string") && data.products.every((product) => Array.isArray(product.capabilities) && product.capabilities.every((capability) => capability && typeof capability.id === "string" && typeof capability.name === "string") && (product.plans === undefined || Array.isArray(product.plans)) && (product.customFields === undefined || Array.isArray(product.customFields))) && [...data.organizations, ...data.contacts, ...data.leads, ...data.deals, ...data.tasks].every((item) => typeof item.distributorId === "string" && typeof item.ownerId === "string") && data.leads.every((lead) => typeof lead.status === "string" && Array.isArray(lead.productInterest) && lead.productInterest.every((item) => typeof item === "string")) && data.deals.every((deal) => typeof deal.stage === "string" && Array.isArray(deal.capabilityIds) && deal.capabilityIds.every((item) => typeof item === "string")) && data.tasks.every((task) => typeof task.title === "string" && typeof task.status === "string" && typeof task.dueAt === "string" && typeof task.relationType === "string" && typeof task.relationId === "string") && data.emails.every((email) => typeof email.from === "string" && typeof email.sentAt === "string" && Array.isArray(email.to) && Array.isArray(email.cc) && Array.isArray(email.bcc) && Array.isArray(email.attachmentNames));
}
