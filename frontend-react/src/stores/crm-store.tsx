import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Toast } from "@/components/crm/ui";
import { createCleanSalesState } from "@/mock/demo-data";
import { useWorkspaceState } from "@/stores/use-workspace-state";
import { activityFor, addContactOrganizationRelationshipState, addContactState, addCrmEventState, addCrmTaskState, addCustomerSubscriptionState, addDealContactRoleOptionState, addDealContactRolesState, addDealTeamMembersState, addDistributorState, addLeadState, addLeadWithContactState, addOrganizationState, addOrganizationTeamMembersState, addProductState, addSalesTeamRoleState, addTaskState, addUserDefaultDealTeamMemberState, addUserDefaultOrganizationTeamMemberState, addUserState, applyDealOwnerDefaultTeamState, applyMyDefaultTeamToOpenDealsState, applyMyDefaultTeamToOrganizationsState, applyOrganizationOwnerDefaultTeamState, assertEntityWrite, assertHq, assertProductConfiguration, canEditDeal, canEditOrganization, convertLeadState, createRenewalTaskState, CrmBusinessError, deleteContactOrganizationRelationshipState, deleteCrmEventState, deleteCrmTaskState, deleteDealContactRoleState, deleteDealTeamMemberState, deleteDistributorState, deleteOrganizationTeamMemberState, deleteUserDefaultDealTeamMemberState, deleteUserDefaultOrganizationTeamMemberState, deleteUserState, ensureDealHistoryBaselineState, getContactOrganizationRelationships, getDealContactRoleOptions, getDealContactRoles, getDealFieldHistories as getDealFieldHistoriesState, getDealHistories as getDealHistoriesState, getDealHistoryTrackingSettings as getDealHistoryTrackingSettingsState, getDealTeamMembers, getEligibleDealTeamUsers, getEligibleOrganizationTeamUsers, getOrganizationAncestors, getOrganizationChildren, getOrganizationEffectiveAccess, getOrganizationHierarchy, getOrganizationTeamMembers, getProductAudits as getProductAuditsState, getSalesTeamRoles, getUserDefaultDealTeamMembers, getUserDefaultOrganizationTeamMembers, normalizeProduct, previewDefaultDealTeam, previewDefaultOrganizationTeam, resolveActor, selectOrganizationCustomer360 as selectOrganizationCustomer360State, selectSalesActivityTimeline, updateContactOrganizationRelationshipState, updateContactState, updateCrmEventState, updateCrmTaskState, updateCustomerSubscriptionState, updateDealContactRoleOptionState, updateDealContactRoleState, updateDealHistoryTrackingSettingsState, updateDealState, updateDealTeamMemberState, updateDistributorState, updateLeadState, updateMyDefaultDealTeamSettingsState, updateMyDefaultOrganizationTeamSettingsState, updateOrganizationState, updateOrganizationTeamMemberState, updateProductState, updateSalesTeamRoleState, updateTaskState, updateUserDefaultDealTeamMemberState, updateUserDefaultOrganizationTeamMemberState, updateUserState, validCrmState, type ContactOrganizationRelationshipInput, type ConvertLeadInput, type CrmEventInput, type CrmTaskInput, type DealContactRoleInput, type DealTeamMemberInput, type DefaultDealTeamMemberInput, type DefaultDealTeamPreview, type DefaultOrganizationTeamMemberInput, type DefaultOrganizationTeamPreview, type MutationContext, type OrganizationCustomer360Selection, type OrganizationEffectiveAccess, type OrganizationHierarchyNode, type OrganizationScopeMode, type OrganizationTeamMemberInput, type ProductCreateInput, type SalesActivityTimelineSelection } from "@/stores/crm-model";
import { addDealProductsState, removeDealProductState, selectDealProductDetails, selectDealProducts, updateDealProductState, type DealProductDetail, type DealProductInput } from "@/stores/crm-model";
import { addLeadWithOrganizationAndContactState } from "@/stores/crm-model";
import { addLeadCategoryState, getLeadCategories, updateLeadCategoryState } from "@/stores/lead-categories";
import { activateCustomerSubscriptionState, canManageCustomerSubscription, cancelCustomerSubscriptionDraftState, createSubscriptionDraftsFromDealState, previewSubscriptionDraftsFromDeal, selectSubscriptionsByDealId as selectSubscriptionsByDealIdState, selectSubscriptionsByOrganizationId as selectSubscriptionsByOrganizationIdState, selectSubscriptionsByProductId as selectSubscriptionsByProductIdState, selectVisibleCustomerSubscriptions, suspendCustomerSubscriptionState, type SubscriptionDraftPreview } from "@/stores/crm-model";
import type { Activity, Attachment, CallLog, Contact, ContactOrganizationRelationship, CrmEvent, CrmState, CrmTask, CustomerSubscription, Deal, DealContactRole, DealContactRoleOption, DealFieldHistory, DealHistory, DealHistoryTrackingSettings, DealProduct, DealStage, DealTeamMember, DealTrackableField, DemoUser, Distributor, EmailMessage, InternalComment, Lead, LeadCategory, Note, Organization, OrganizationTeamMember, Product, ProductAuditEntry, SalesTeamRole, UserDefaultDealTeamMember, UserDefaultOrganizationTeamMember } from "@/types/crm";

export const SALES_STORAGE_KEY = "kivisense-crm-standalone-sales-v2";
export const CLEAN_SALES_BASELINE_KEY = "kivisense-crm-clean-sales-2026-12-03-v1";
const id = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
type Scoped = { distributorId: string };
export interface CrmStore {
  state: CrmState;
  currentUser: DemoUser;
  getCurrentActor: () => DemoUser;
  isHq: boolean;
  canWrite: boolean;
  loading: boolean;
  recoveryIssue: string;
  setCurrentUser: (userId: string) => void;
  scoped: <T extends Scoped>(items: T[], distributorId?: string) => T[];
  addOrganization: (organization: Omit<Organization, "id" | "lastActivityAt">) => Organization;
  updateOrganization: (organizationId: string, patch: Partial<Organization>) => boolean;
  updateOrganizationParent: (organizationId: string, parentOrganizationId?: string) => boolean;
  getOrganizationAncestors: (organizationId: string) => Organization[];
  getOrganizationChildren: (organizationId: string) => Organization[];
  getOrganizationHierarchy: () => OrganizationHierarchyNode[];
  selectOrganizationCustomer360: (organizationId: string, mode: OrganizationScopeMode) => OrganizationCustomer360Selection;
  canEditOrganization: (organizationId: string) => boolean;
  getOrganizationEffectiveAccess: (organizationId: string, userId?: string) => OrganizationEffectiveAccess;
  getOrganizationTeamMembers: (organizationId?: string, userId?: string) => OrganizationTeamMember[];
  getEligibleOrganizationTeamUsers: (organizationId: string) => DemoUser[];
  addOrganizationTeamMembers: (organizationId: string, inputs: OrganizationTeamMemberInput[]) => OrganizationTeamMember[];
  updateOrganizationTeamMember: (memberId: string, patch: Partial<Omit<OrganizationTeamMemberInput, "userId">>) => boolean;
  deleteOrganizationTeamMember: (memberId: string) => boolean;
  getUserDefaultOrganizationTeamMembers: (ownerUserId?: string) => UserDefaultOrganizationTeamMember[];
  addUserDefaultOrganizationTeamMember: (input: DefaultOrganizationTeamMemberInput) => UserDefaultOrganizationTeamMember;
  updateUserDefaultOrganizationTeamMember: (memberId: string, patch: Partial<Omit<DefaultOrganizationTeamMemberInput, "userId">>) => boolean;
  deleteUserDefaultOrganizationTeamMember: (memberId: string) => boolean;
  updateMyDefaultOrganizationTeamSettings: (enabled: boolean) => boolean;
  previewOrganizationOwnerDefaultTeam: (organizationId: string) => DefaultOrganizationTeamPreview;
  applyOrganizationOwnerDefaultTeam: (organizationId: string) => DefaultOrganizationTeamPreview;
  previewMyDefaultTeamForOrganizations: () => DefaultOrganizationTeamPreview;
  applyMyDefaultTeamToOrganizations: () => DefaultOrganizationTeamPreview;
  addContact: (contact: Omit<Contact, "id" | "lastActivityAt">) => Contact;
  updateContact: (contactId: string, patch: Partial<Contact>) => boolean;
  getContactOrganizationRelationships: (contactId?: string, organizationId?: string) => ContactOrganizationRelationship[];
  addContactOrganizationRelationship: (contactId: string, input: ContactOrganizationRelationshipInput) => ContactOrganizationRelationship;
  updateContactOrganizationRelationship: (relationshipId: string, patch: Partial<ContactOrganizationRelationshipInput>, replacementPrimaryRelationshipId?: string) => boolean;
  deleteContactOrganizationRelationship: (relationshipId: string, replacementPrimaryRelationshipId?: string) => boolean;
  addLead: (lead: Omit<Lead, "id" | "createdAt" | "lastActivityAt">) => Lead;
  addLeadWithContact: (lead: Omit<Lead, "id" | "createdAt" | "lastActivityAt">, contact: Omit<Contact, "id" | "lastActivityAt">) => Lead;
  addLeadWithOrganizationAndContact: (lead: Omit<Lead, "id" | "createdAt" | "lastActivityAt">, organization: Omit<Organization, "id" | "lastActivityAt">, contact: Omit<Contact, "id" | "lastActivityAt">) => Lead;
  updateLead: (leadId: string, patch: Partial<Lead>) => boolean;
  getLeadCategories: () => LeadCategory[];
  addLeadCategory: (input: Pick<LeadCategory, "name" | "nameEn" | "description" | "sortOrder">) => LeadCategory;
  updateLeadCategory: (id: string, patch: Partial<Pick<LeadCategory, "name" | "nameEn" | "description" | "sortOrder" | "status">>) => boolean;
  convertLead: (leadId: string, input: ConvertLeadInput) => Deal;
  updateDeal: (dealId: string, patch: Partial<Deal>, activityDetail?: string) => boolean;
  getDealProducts: (dealId?: string) => DealProduct[];
  getDealProductDetails: (dealId: string) => DealProductDetail[];
  addDealProducts: (dealId: string, inputs: DealProductInput[]) => DealProduct[];
  updateDealProduct: (relationId: string, patch: Pick<DealProduct, "planId" | "capabilityIds">) => boolean;
  removeDealProduct: (relationId: string) => boolean;
  ensureDealHistoryBaseline: (dealId: string) => boolean;
  getDealHistories: (dealId: string) => DealHistory[];
  getDealFieldHistories: (dealId: string) => DealFieldHistory[];
  getDealHistoryTrackingSettings: () => DealHistoryTrackingSettings;
  updateDealHistoryTrackingSettings: (enabled: boolean, trackedFields: DealTrackableField[]) => boolean;
  getDealContactRoles: (dealId?: string, contactId?: string) => DealContactRole[];
  getDealContactRoleOptions: () => DealContactRoleOption[];
  addDealContactRoles: (dealId: string, inputs: DealContactRoleInput[], allowDuplicate?: boolean) => DealContactRole[];
  updateDealContactRole: (roleId: string, patch: Partial<DealContactRoleInput>, allowDuplicate?: boolean) => boolean;
  deleteDealContactRole: (roleId: string) => boolean;
  addDealContactRoleOption: (name: string) => DealContactRoleOption;
  updateDealContactRoleOption: (optionId: string, patch: Partial<Pick<DealContactRoleOption, "name" | "active" | "sortOrder">>) => boolean;
  canEditDeal: (dealId: string) => boolean;
  getDealTeamMembers: (dealId?: string, userId?: string) => DealTeamMember[];
  getEligibleDealTeamUsers: (dealId: string) => DemoUser[];
  addDealTeamMembers: (dealId: string, inputs: DealTeamMemberInput[]) => DealTeamMember[];
  updateDealTeamMember: (memberId: string, patch: Partial<Pick<DealTeamMember, "teamRoleId" | "dealAccessLevel">>) => boolean;
  deleteDealTeamMember: (memberId: string) => boolean;
  getSalesTeamRoles: () => SalesTeamRole[];
  addSalesTeamRole: (name: string) => SalesTeamRole;
  updateSalesTeamRole: (roleId: string, patch: Partial<Pick<SalesTeamRole, "name" | "sortOrder" | "isActive">>) => boolean;
  getUserDefaultDealTeamMembers: (ownerUserId?: string) => UserDefaultDealTeamMember[];
  addUserDefaultDealTeamMember: (input: DefaultDealTeamMemberInput) => UserDefaultDealTeamMember;
  updateUserDefaultDealTeamMember: (memberId: string, patch: Partial<Pick<UserDefaultDealTeamMember, "teamRoleId" | "dealAccessLevel">>) => boolean;
  deleteUserDefaultDealTeamMember: (memberId: string) => boolean;
  updateMyDefaultDealTeamSettings: (patch: Pick<DemoUser, "autoAddDefaultDealTeamOnCreate" | "autoAddDefaultDealTeamOnTransfer">) => boolean;
  previewDealOwnerDefaultTeam: (dealId: string) => DefaultDealTeamPreview;
  applyDealOwnerDefaultTeam: (dealId: string) => DefaultDealTeamPreview;
  previewMyDefaultTeamForOpenDeals: () => DefaultDealTeamPreview;
  applyMyDefaultTeamToOpenDeals: () => DefaultDealTeamPreview;
  selectSalesActivityTimeline: (entityType: Activity["entityType"], entityId: string) => SalesActivityTimelineSelection;
  addCrmTask: (input: CrmTaskInput) => CrmTask;
  updateCrmTask: (taskId: string, patch: Partial<CrmTaskInput>) => boolean;
  deleteCrmTask: (taskId: string) => boolean;
  addCrmEvent: (input: CrmEventInput) => CrmEvent;
  updateCrmEvent: (eventId: string, patch: Partial<CrmEventInput>) => boolean;
  deleteCrmEvent: (eventId: string) => boolean;
  sendEmail: (message: Omit<EmailMessage, "id" | "sentAt" | "from">) => boolean;
  addComment: (comment: Omit<InternalComment, "id" | "createdAt" | "authorId">) => boolean;
  updateComment: (commentId: string, body: string) => boolean;
  deleteComment: (commentId: string) => boolean;
  addCall: (call: Omit<CallLog, "id" | "actorId">) => boolean;
  addTask: (task: Omit<CrmTask, "id">) => boolean;
  updateTask: (taskId: string, patch: Partial<CrmTask>) => boolean;
  addNote: (note: Omit<Note, "id" | "createdAt" | "authorId">) => boolean;
  updateNote: (noteId: string, patch: Pick<Note, "title" | "body">) => boolean;
  deleteNote: (noteId: string) => boolean;
  addAttachment: (attachment: Omit<Attachment, "id" | "createdAt" | "uploadedBy">) => boolean;
  deleteAttachment: (attachmentId: string) => boolean;
  addProduct: (product: ProductCreateInput) => Product | false;
  updateProduct: (productId: string, patch: Partial<Product>) => boolean;
  getProductAudits: (productId?: string) => ProductAuditEntry[];
  addCustomerSubscription: (subscription: Omit<CustomerSubscription, "id" | "createdAt" | "lastActivityAt">) => CustomerSubscription;
  updateCustomerSubscription: (subscriptionId: string, patch: Partial<CustomerSubscription>) => boolean;
  activateCustomerSubscription: (subscriptionId: string) => CustomerSubscription;
  suspendCustomerSubscription: (subscriptionId: string) => CustomerSubscription;
  cancelCustomerSubscriptionDraft: (subscriptionId: string) => boolean;
  canManageCustomerSubscription: (subscriptionId: string) => boolean;
  getCustomerSubscriptions: () => CustomerSubscription[];
  selectSubscriptionsByDealId: (dealId: string) => CustomerSubscription[];
  selectSubscriptionsByOrganizationId: (organizationId: string) => CustomerSubscription[];
  selectSubscriptionsByProductId: (productId: string) => CustomerSubscription[];
  previewSubscriptionDraftsFromDeal: (dealId: string) => SubscriptionDraftPreview;
  createSubscriptionDraftsFromDeal: (dealId: string) => CustomerSubscription[];
  createRenewalTask: (subscriptionId: string) => CrmTask;
  addUser: (user: Omit<DemoUser, "id">) => DemoUser;
  addDistributor: (distributor: Omit<Distributor, "id">) => Distributor;
  updateDistributor: (distributorId: string, patch: Partial<Distributor>) => boolean;
  deleteDistributor: (distributorId: string) => boolean;
  updateUser: (userId: string, patch: Partial<DemoUser>) => boolean;
  deleteUser: (userId: string) => boolean;
  reset: () => boolean;
}
const Context = createContext<CrmStore | null>(null);
function emptyState(): CrmState {
  const demo = createCleanSalesState();
  return { ...demo, productAudits: [], customerSubscriptions: [], organizations: [], contacts: [], contactOrganizationRelationships: [], leads: [], deals: [], dealProducts: [], dealHistories: [], dealFieldHistories: [], dealContactRoles: [], dealTeamMembers: [], userDefaultDealTeamMembers: [], organizationTeamMembers: [], userDefaultOrganizationTeamMembers: [], activities: [], emails: [], comments: [], calls: [], tasks: [], crmTasks: [], crmEvents: [], notes: [], attachments: [] };
}
const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Sales 操作失败，数据未修改";

export function CrmProvider({ children }: { children: ReactNode }) {
  const { state, stateRef, issue, commit } = useWorkspaceState<CrmState>(SALES_STORAGE_KEY, { version: 1, label: "Sales", initial: createCleanSalesState, empty: emptyState, valid: validCrmState });
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.userAgent.includes("jsdom")) return;
    if (issue) return;
    if (localStorage.getItem(CLEAN_SALES_BASELINE_KEY) === "done") return;
    const saved = commit(createCleanSalesState(), true);
    if (saved.ok) localStorage.setItem(CLEAN_SALES_BASELINE_KEY, "done");
  }, [commit, issue, stateRef]);
  useEffect(() => { const timer = window.setTimeout(() => setLoading(false), 320); return () => window.clearTimeout(timer); }, []);
  const currentUser = state.users.find((user) => user.id === state.currentUserId) || state.users[0];
  const isHq = currentUser.role === "HQ_ADMIN";
  const canWrite = !issue && ["HQ_ADMIN", "DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES"].includes(currentUser.role);
  // Persist first and read the live ref on every action: stale UI callbacks cannot
  // bypass an actor change or duplicate the first Convert before a React render.
  const apply = <T,>(mutation: (current: CrmState, context: MutationContext) => { state: CrmState; record: T }, reset = false): T => {
    const current = stateRef.current;
    const result = mutation(current, { now: new Date().toISOString(), id });
    if (result.state !== current || reset) { const saved = commit(result.state, reset); if (!saved.ok) throw new CrmBusinessError("STORAGE_BLOCKED", saved.error); }
    return result.record;
  };
  const write = (mutation: (current: CrmState, context: MutationContext) => CrmState, reset = false) => {
    try { apply((current, context) => ({ state: mutation(current, context), record: true }), reset); return true; }
    catch (error) { Toast.error(errorMessage(error)); return false; }
  };
  const create = <T,>(mutation: (current: CrmState, context: MutationContext) => { state: CrmState; record: T }, message: string): T => {
    try { const record = apply(mutation); Toast.success(message); return record; }
    catch (error) { Toast.error(errorMessage(error)); throw error; }
  };
  const scoped = <T extends Scoped>(items: T[], distributorId?: string) => {
    const actor = stateRef.current.users.find((user) => user.id === stateRef.current.currentUserId);
    if (!actor || !["HQ_ADMIN", "DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES", "VIEWER"].includes(actor.role)) return [];
    return actor.role === "HQ_ADMIN" ? (distributorId && distributorId !== "all" ? items.filter((item) => item.distributorId === distributorId) : items) : items.filter((item) => item.distributorId === actor.distributorId);
  };
  const value = useMemo<CrmStore>(() => ({
    state, currentUser, getCurrentActor: () => resolveActor(stateRef.current), isHq, canWrite, loading, recoveryIssue: issue, scoped,
    setCurrentUser: (userId) => { write((current) => { if (!current.users.some((user) => user.id === userId && user.status !== "INACTIVE")) throw new CrmBusinessError("ACTOR_MISSING", "演示用户不存在或已停用"); return { ...current, currentUserId: userId }; }); },
    addOrganization: (input) => create((current, context) => addOrganizationState(current, input, context), "组织已创建"),
    updateOrganization: (organizationId, patch) => write((current, context) => updateOrganizationState(current, organizationId, patch, context)),
    updateOrganizationParent: (organizationId, parentOrganizationId) => write((current, context) => updateOrganizationState(current, organizationId, { parentOrganizationId }, context)),
    getOrganizationAncestors: (organizationId) => getOrganizationAncestors(scoped(stateRef.current.organizations), organizationId),
    getOrganizationChildren: (organizationId) => getOrganizationChildren(scoped(stateRef.current.organizations), organizationId),
    getOrganizationHierarchy: () => getOrganizationHierarchy(scoped(stateRef.current.organizations)),
    selectOrganizationCustomer360: (organizationId, mode) => selectOrganizationCustomer360State(stateRef.current, scoped(stateRef.current.organizations), organizationId, mode),
    canEditOrganization: (organizationId) => { const organization = stateRef.current.organizations.find((item) => item.id === organizationId); return Boolean(organization && canEditOrganization(stateRef.current, organization)); },
    getOrganizationEffectiveAccess: (organizationId, userId) => getOrganizationEffectiveAccess(stateRef.current, organizationId, userId),
    getOrganizationTeamMembers: (organizationId, userId) => {
      const visibleOrganizations = new Set(scoped(stateRef.current.organizations).map((item) => item.id));
      return getOrganizationTeamMembers(stateRef.current).filter((item) => visibleOrganizations.has(item.organizationId) && (!organizationId || item.organizationId === organizationId) && (!userId || item.userId === userId));
    },
    getEligibleOrganizationTeamUsers: (organizationId) => { const organization = stateRef.current.organizations.find((item) => item.id === organizationId); return organization ? getEligibleOrganizationTeamUsers(stateRef.current, organization) : []; },
    addOrganizationTeamMembers: (organizationId, inputs) => create((current, context) => { const result = addOrganizationTeamMembersState(current, organizationId, inputs, context); return { state: result.state, record: result.records }; }, "企业客户团队成员已添加"),
    updateOrganizationTeamMember: (memberId, patch) => write((current, context) => updateOrganizationTeamMemberState(current, memberId, patch, context)),
    deleteOrganizationTeamMember: (memberId) => write((current, context) => deleteOrganizationTeamMemberState(current, memberId, context)),
    getUserDefaultOrganizationTeamMembers: (ownerUserId) => getUserDefaultOrganizationTeamMembers(stateRef.current).filter((item) => !ownerUserId || item.ownerUserId === ownerUserId),
    addUserDefaultOrganizationTeamMember: (input) => create((current, context) => addUserDefaultOrganizationTeamMemberState(current, resolveActor(current).id, input, context), "默认企业客户团队成员已添加"),
    updateUserDefaultOrganizationTeamMember: (memberId, patch) => write((current, context) => updateUserDefaultOrganizationTeamMemberState(current, memberId, patch, context)),
    deleteUserDefaultOrganizationTeamMember: (memberId) => write((current) => deleteUserDefaultOrganizationTeamMemberState(current, memberId)),
    updateMyDefaultOrganizationTeamSettings: (enabled) => write((current) => updateMyDefaultOrganizationTeamSettingsState(current, enabled)),
    previewOrganizationOwnerDefaultTeam: (organizationId) => { const organization = stateRef.current.organizations.find((item) => item.id === organizationId); return previewDefaultOrganizationTeam(stateRef.current, organization ? [organization.id] : [], organization?.ownerId || ""); },
    applyOrganizationOwnerDefaultTeam: (organizationId) => create((current, context) => { const result = applyOrganizationOwnerDefaultTeamState(current, organizationId, context); return { state: result.state, record: result.preview }; }, "默认企业客户团队已应用"),
    previewMyDefaultTeamForOrganizations: () => { const actor = resolveActor(stateRef.current); return previewDefaultOrganizationTeam(stateRef.current, stateRef.current.organizations.filter((item) => item.ownerId === actor.id).map((item) => item.id), actor.id); },
    applyMyDefaultTeamToOrganizations: () => create((current, context) => { const result = applyMyDefaultTeamToOrganizationsState(current, context); return { state: result.state, record: result.preview }; }, "默认团队已应用到现有企业"),
    addContact: (input) => create((current, context) => addContactState(current, input, context), "联系人已创建"),
    updateContact: (contactId, patch) => write((current, context) => updateContactState(current, contactId, patch, context)),
    getContactOrganizationRelationships: (contactId, organizationId) => {
      const accessibleOrganizationIds = new Set(scoped(stateRef.current.organizations).map((item) => item.id));
      return getContactOrganizationRelationships(stateRef.current).filter((item) => (!contactId || item.contactId === contactId) && (!organizationId || item.organizationId === organizationId) && accessibleOrganizationIds.has(item.organizationId));
    },
    addContactOrganizationRelationship: (contactId, input) => create((current, context) => addContactOrganizationRelationshipState(current, contactId, input, context), "企业关联已添加"),
    updateContactOrganizationRelationship: (relationshipId, patch, replacementPrimaryRelationshipId) => write((current, context) => updateContactOrganizationRelationshipState(current, relationshipId, patch, context, replacementPrimaryRelationshipId)),
    deleteContactOrganizationRelationship: (relationshipId, replacementPrimaryRelationshipId) => write((current, context) => deleteContactOrganizationRelationshipState(current, relationshipId, context, replacementPrimaryRelationshipId)),
    addLead: (input) => create((current, context) => addLeadState(current, input, context), "线索已创建"),
    addLeadWithContact: (input, contact) => create((current, context) => addLeadWithContactState(current, input, contact, context), "联系人和线索已创建"),
    addLeadWithOrganizationAndContact: (input, organization, contact) => create((current, context) => addLeadWithOrganizationAndContactState(current, input, organization, contact, context), "组织、联系人和线索已创建"),
    updateLead: (leadId, patch) => write((current, context) => updateLeadState(current, leadId, patch, context)),
    getLeadCategories: () => [...getLeadCategories(stateRef.current)].sort((a, b) => a.sortOrder - b.sortOrder),
    addLeadCategory: (input) => create((current, context) => addLeadCategoryState(current, input, context.now), "线索分类已创建"),
    updateLeadCategory: (categoryId, patch) => write((current, context) => updateLeadCategoryState(current, categoryId, patch, context.now)),
    convertLead: (leadId, input) => {
      const current = stateRef.current; const lead = current.leads.find((item) => item.id === leadId);
      const unmatched = lead?.productInterest.filter((interest) => !current.products.some((product) => interest === product.id || interest === product.name)).length || 0;
      const record = apply((next, context) => convertLeadState(next, leadId, input, context));
      Toast.success(unmatched ? `线索已转为商机；${unmatched} 项历史产品意向尚未自动关联` : "线索已转为商机"); return record;
    },
    updateDeal: (dealId, patch, detail) => write((current, context) => updateDealState(current, dealId, patch, context, detail)),
    getDealProducts: (dealId) => selectDealProducts(stateRef.current, dealId),
    getDealProductDetails: (dealId) => selectDealProductDetails(stateRef.current, dealId),
    addDealProducts: (dealId, inputs) => create((current, context) => { const result = addDealProductsState(current, dealId, inputs, context); return { state: result.state, record: result.records }; }, "商机产品已添加"),
    updateDealProduct: (relationId, patch) => write((current, context) => updateDealProductState(current, relationId, patch, context)),
    removeDealProduct: (relationId) => write((current, context) => removeDealProductState(current, relationId, context)),
    ensureDealHistoryBaseline: (dealId) => write((current, context) => ensureDealHistoryBaselineState(current, dealId, context)),
    getDealHistories: (dealId) => {
      const visibleDeals = new Set(scoped(stateRef.current.deals).map((item) => item.id));
      return visibleDeals.has(dealId) ? getDealHistoriesState(stateRef.current).filter((item) => item.dealId === dealId).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.sequence - a.sequence) : [];
    },
    getDealFieldHistories: (dealId) => {
      const visibleDeals = new Set(scoped(stateRef.current.deals).map((item) => item.id));
      return visibleDeals.has(dealId) ? getDealFieldHistoriesState(stateRef.current).filter((item) => item.dealId === dealId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];
    },
    getDealHistoryTrackingSettings: () => getDealHistoryTrackingSettingsState(stateRef.current),
    updateDealHistoryTrackingSettings: (enabled, fields) => write((current, context) => updateDealHistoryTrackingSettingsState(current, enabled, fields, context)),
    getDealContactRoles: (dealId, contactId) => {
      const actor = resolveActor(stateRef.current);
      const visibleDeals = new Set(scoped(stateRef.current.deals).map((item) => item.id));
      const visibleContacts = new Set(scoped(stateRef.current.contacts).map((item) => item.id));
      return getDealContactRoles(stateRef.current).filter((item) => (!dealId || item.dealId === dealId) && (!contactId || item.contactId === contactId) && visibleDeals.has(item.dealId) && (actor.role === "HQ_ADMIN" || visibleContacts.has(item.contactId)));
    },
    getDealContactRoleOptions: () => getDealContactRoleOptions(stateRef.current),
    addDealContactRoles: (dealId, inputs, allowDuplicate) => create((current, context) => { const result = addDealContactRolesState(current, dealId, inputs, context, allowDuplicate); return { state: result.state, record: result.records }; }, "商机联系人角色已添加"),
    updateDealContactRole: (roleId, patch, allowDuplicate) => write((current, context) => updateDealContactRoleState(current, roleId, patch, context, allowDuplicate)),
    deleteDealContactRole: (roleId) => write((current, context) => deleteDealContactRoleState(current, roleId, context)),
    addDealContactRoleOption: (name) => create((current, context) => addDealContactRoleOptionState(current, name, context), "角色选项已添加"),
    updateDealContactRoleOption: (optionId, patch) => write((current) => updateDealContactRoleOptionState(current, optionId, patch)),
    canEditDeal: (dealId) => { const deal = stateRef.current.deals.find((item) => item.id === dealId); return Boolean(deal && canEditDeal(stateRef.current, deal)); },
    getDealTeamMembers: (dealId, userId) => {
      const visibleDeals = new Set(scoped(stateRef.current.deals).map((item) => item.id));
      return getDealTeamMembers(stateRef.current).filter((item) => visibleDeals.has(item.dealId) && (!dealId || item.dealId === dealId) && (!userId || item.userId === userId));
    },
    getEligibleDealTeamUsers: (dealId) => { const deal = stateRef.current.deals.find((item) => item.id === dealId); return deal ? getEligibleDealTeamUsers(stateRef.current, deal) : []; },
    addDealTeamMembers: (dealId, inputs) => create((current, context) => { const result = addDealTeamMembersState(current, dealId, inputs, context); return { state: result.state, record: result.records }; }, "商机团队成员已添加"),
    updateDealTeamMember: (memberId, patch) => write((current, context) => updateDealTeamMemberState(current, memberId, patch, context)),
    deleteDealTeamMember: (memberId) => write((current, context) => deleteDealTeamMemberState(current, memberId, context)),
    getSalesTeamRoles: () => getSalesTeamRoles(stateRef.current),
    addSalesTeamRole: (name) => create((current, context) => addSalesTeamRoleState(current, name, context), "销售团队角色已添加"),
    updateSalesTeamRole: (roleId, patch) => write((current) => updateSalesTeamRoleState(current, roleId, patch)),
    getUserDefaultDealTeamMembers: (ownerUserId) => getUserDefaultDealTeamMembers(stateRef.current).filter((item) => !ownerUserId || item.ownerUserId === ownerUserId),
    addUserDefaultDealTeamMember: (input) => create((current, context) => addUserDefaultDealTeamMemberState(current, resolveActor(current).id, input, context), "默认商机团队成员已添加"),
    updateUserDefaultDealTeamMember: (memberId, patch) => write((current, context) => updateUserDefaultDealTeamMemberState(current, memberId, patch, context)),
    deleteUserDefaultDealTeamMember: (memberId) => write((current) => deleteUserDefaultDealTeamMemberState(current, memberId)),
    updateMyDefaultDealTeamSettings: (patch) => write((current) => updateMyDefaultDealTeamSettingsState(current, patch)),
    previewDealOwnerDefaultTeam: (dealId) => { const deal = stateRef.current.deals.find((item) => item.id === dealId); return previewDefaultDealTeam(stateRef.current, deal ? [deal.id] : [], deal?.ownerId || ""); },
    applyDealOwnerDefaultTeam: (dealId) => create((current, context) => { const result = applyDealOwnerDefaultTeamState(current, dealId, context); return { state: result.state, record: result.preview }; }, "默认商机团队已应用"),
    previewMyDefaultTeamForOpenDeals: () => { const actor = resolveActor(stateRef.current); return previewDefaultDealTeam(stateRef.current, stateRef.current.deals.filter((deal) => deal.ownerId === actor.id && !["WON", "LOST"].includes(deal.stage)).map((deal) => deal.id), actor.id); },
    applyMyDefaultTeamToOpenDeals: () => create((current, context) => { const result = applyMyDefaultTeamToOpenDealsState(current, context); return { state: result.state, record: result.preview }; }, "默认商机团队已应用到未关闭商机"),
    selectSalesActivityTimeline: (entityType, entityId) => selectSalesActivityTimeline(stateRef.current, entityType, entityId),
    addCrmTask: (input) => create((current, context) => addCrmTaskState(current, input, context), input.taskSubtype === "CALL" ? "电话已记录" : "任务已创建"),
    updateCrmTask: (taskId, patch) => write((current, context) => updateCrmTaskState(current, taskId, patch, context)),
    deleteCrmTask: (taskId) => write((current) => deleteCrmTaskState(current, taskId)),
    addCrmEvent: (input) => create((current, context) => addCrmEventState(current, input, context), "会议已创建"),
    updateCrmEvent: (eventId, patch) => write((current, context) => updateCrmEventState(current, eventId, patch, context)),
    deleteCrmEvent: (eventId) => write((current) => deleteCrmEventState(current, eventId)),
    sendEmail: (input) => write((current, context) => { assertEntityWrite(current, input.entityType, input.entityId); const actor = resolveActor(current); return { ...current, emails: [{ ...input, id: id("email"), sentAt: context.now, from: actor.email }, ...current.emails], activities: [activityFor(current, context, input.entityType, input.entityId, "EMAIL", `${actor.name} 发送了邮件`, input.subject), ...current.activities] }; }),
    addComment: (input) => write((current, context) => { assertEntityWrite(current, input.entityType, input.entityId); return { ...current, comments: [{ ...input, id: id("comment"), createdAt: context.now, authorId: resolveActor(current).id }, ...current.comments], activities: [activityFor(current, context, input.entityType, input.entityId, "COMMENT", "评论已添加", input.body), ...current.activities] }; }),
    updateComment: (commentId, body) => write((current) => { const record = current.comments.find((item) => item.id === commentId); if (!record) throw new CrmBusinessError("COMMENT_MISSING", "评论不存在"); assertEntityWrite(current, record.entityType, record.entityId); return { ...current, comments: current.comments.map((item) => item.id === commentId ? { ...item, body } : item) }; }),
    deleteComment: (commentId) => write((current) => { const record = current.comments.find((item) => item.id === commentId); if (!record) throw new CrmBusinessError("COMMENT_MISSING", "评论不存在"); assertEntityWrite(current, record.entityType, record.entityId); return { ...current, comments: current.comments.filter((item) => item.id !== commentId) }; }),
    addCall: (input) => write((current, context) => { const record = assertEntityWrite(current, input.entityType, input.entityId); if (!current.contacts.some((contact) => contact.id === input.contactId && contact.distributorId === record.distributorId)) throw new CrmBusinessError("CONTACT_ORGANIZATION", "通话联系人必须属于记录的分销商"); return { ...current, calls: [{ ...input, id: id("call"), actorId: resolveActor(current).id }, ...current.calls], activities: [activityFor(current, context, input.entityType, input.entityId, "CALL", "电话记录已添加", `${input.direction === "INBOUND" ? "来电" : "去电"} · ${input.durationMinutes} 分钟 · ${input.summary}`), ...current.activities] }; }),
    addTask: (input) => write((current, context) => addTaskState(current, input, context)),
    updateTask: (taskId, patch) => write((current, context) => updateTaskState(current, taskId, patch, context)),
    addNote: (input) => write((current, context) => { assertEntityWrite(current, input.entityType, input.entityId); return { ...current, notes: [{ ...input, id: id("note"), createdAt: context.now, authorId: resolveActor(current).id }, ...current.notes], activities: [activityFor(current, context, input.entityType, input.entityId, "NOTE", "笔记已添加", input.title), ...current.activities] }; }),
    updateNote: (noteId, patch) => write((current, context) => { const record = current.notes.find((item) => item.id === noteId); if (!record) throw new CrmBusinessError("NOTE_MISSING", "笔记不存在"); assertEntityWrite(current, record.entityType, record.entityId); return { ...current, notes: current.notes.map((item) => item.id === noteId ? { ...item, title: patch.title, body: patch.body } : item), activities: [activityFor(current, context, record.entityType, record.entityId, "NOTE", "笔记已更新", patch.title), ...current.activities] }; }),
    deleteNote: (noteId) => write((current) => { const record = current.notes.find((item) => item.id === noteId); if (!record) throw new CrmBusinessError("NOTE_MISSING", "笔记不存在"); assertEntityWrite(current, record.entityType, record.entityId); return { ...current, notes: current.notes.filter((item) => item.id !== noteId) }; }),
    addAttachment: (input) => write((current, context) => { assertEntityWrite(current, input.entityType, input.entityId); return { ...current, attachments: [{ ...input, id: id("attachment"), createdAt: context.now, uploadedBy: resolveActor(current).id }, ...current.attachments], activities: [activityFor(current, context, input.entityType, input.entityId, "ATTACHMENT", "附件已上传", input.name), ...current.activities] }; }),
    deleteAttachment: (attachmentId) => write((current) => { const record = current.attachments.find((item) => item.id === attachmentId); if (!record) throw new CrmBusinessError("ATTACHMENT_MISSING", "附件不存在"); assertEntityWrite(current, record.entityType, record.entityId); return { ...current, attachments: current.attachments.filter((item) => item.id !== attachmentId) }; }),
    addProduct: (input) => { try { const record = apply((current, context) => addProductState(current, input, context)); Toast.success(record.status === "DRAFT" ? "产品草稿已保存" : "产品已发布"); return record; } catch (error) { Toast.error(errorMessage(error)); return false; } },
    updateProduct: (productId, patch) => write((current, context) => updateProductState(current, productId, patch, context)),
    getProductAudits: (productId) => getProductAuditsState(stateRef.current).filter((item) => !productId || item.productId === productId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    addCustomerSubscription: (input) => create((current, context) => addCustomerSubscriptionState(current, input, context), "客户订阅已记录"),
    updateCustomerSubscription: (subscriptionId, patch) => write((current, context) => updateCustomerSubscriptionState(current, subscriptionId, patch, context)),
    activateCustomerSubscription: (subscriptionId) => create((current, context) => activateCustomerSubscriptionState(current, subscriptionId, context), "客户订阅已激活"),
    suspendCustomerSubscription: (subscriptionId) => create((current, context) => suspendCustomerSubscriptionState(current, subscriptionId, context), "客户订阅已停用"),
    cancelCustomerSubscriptionDraft: (subscriptionId) => write((current, context) => cancelCustomerSubscriptionDraftState(current, subscriptionId, context)),
    canManageCustomerSubscription: (subscriptionId) => { const subscription = (stateRef.current.customerSubscriptions || []).find((item) => item.id === subscriptionId); return Boolean(subscription && canManageCustomerSubscription(stateRef.current, subscription)); },
    getCustomerSubscriptions: () => selectVisibleCustomerSubscriptions(stateRef.current),
    selectSubscriptionsByDealId: (dealId) => selectSubscriptionsByDealIdState(stateRef.current, dealId),
    selectSubscriptionsByOrganizationId: (organizationId) => selectSubscriptionsByOrganizationIdState(stateRef.current, organizationId),
    selectSubscriptionsByProductId: (productId) => selectSubscriptionsByProductIdState(stateRef.current, productId),
    previewSubscriptionDraftsFromDeal: (dealId) => previewSubscriptionDraftsFromDeal(stateRef.current, dealId),
    createSubscriptionDraftsFromDeal: (dealId) => create((current, context) => createSubscriptionDraftsFromDealState(current, dealId, context), "客户订阅草稿已生成"),
    createRenewalTask: (subscriptionId) => create((current, context) => createRenewalTaskState(current, subscriptionId, context), "续费跟进任务已创建"),
    addUser: (input) => create((current, context) => addUserState(current, input, context), "用户已创建"),
    addDistributor: (input) => create((current, context) => addDistributorState(current, input, context), "分销商已创建"),
    updateDistributor: (distributorId, patch) => write((current) => updateDistributorState(current, distributorId, patch)),
    deleteDistributor: (distributorId) => write((current) => deleteDistributorState(current, distributorId)),
    updateUser: (userId, patch) => write((current) => updateUserState(current, userId, patch)),
    deleteUser: (userId) => write((current) => deleteUserState(current, userId)),
    reset: () => { const ok = write((current) => { assertHq(current); return createCleanSalesState(); }, true); if (ok) Toast.success("Sales 数据已清空"); return ok; },
  // Actions intentionally use stateRef; the rendered role only controls presentation.
  }), [state, currentUser, isHq, canWrite, loading, issue]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useCrm() { const value = useContext(Context); if (!value) throw new Error("useCrm must be used inside CrmProvider"); return value; }
export const leadStatusLabels: Record<Lead["status"], string> = { NEW: "新线索", CONTACTED: "已联系", NURTURING: "培育中", QUALIFIED: "已确认", CONVERTED: "已转换", UNQUALIFIED: "不合格" };
export const dealStageLabels: Record<DealStage, string> = { DISCOVERY: "需求确认", SOLUTION: "方案阶段", QUOTATION: "报价阶段", NEGOTIATION: "商务推进", WON: "成交", LOST: "丢单" };
