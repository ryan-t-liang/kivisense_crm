import { describe, expect, it } from "vitest";
import { createDemoState } from "@/mock/demo-data";
import { addContactOrganizationRelationshipState, addContactState, addCustomerSubscriptionState, addDealContactRoleOptionState, addDealContactRolesState, addDistributorState, addLeadState, addLeadWithContactState, addOrganizationState, addTaskState, addUserState, assertEntityWrite, assertHq, assertProductConfiguration, assertWritableDistributor, contactHasActiveOrganization, convertLeadState, createRenewalTaskState, CrmBusinessError, deleteContactOrganizationRelationshipState, deleteDealContactRoleState, deleteDistributorState, deleteUserState, getAssignableOwnersForDistributor, getContactOrganizationRelationships, getDealContactRoleOptions, getDealContactRoles, getOrganizationAncestors, getOrganizationChildren, getOrganizationHierarchy, normalizeProduct, ordinaryLeadStatuses, resolveOrganizationScope, selectOrganizationCustomer360, stageProbability, updateContactOrganizationRelationshipState, updateContactState, updateCustomerSubscriptionState, updateDealContactRoleOptionState, updateDealContactRoleState, updateDealState, updateDistributorState, updateLeadState, updateOrganizationState, updateTaskState, updateUserState, validCrmState, type ContactOrganizationRelationshipInput, type ConvertLeadInput, type MutationContext } from "./crm-model";
import { addDealTeamMembersState, addSalesTeamRoleState, addUserDefaultDealTeamMemberState, applyDealOwnerDefaultTeamState, canEditDeal, deleteDealTeamMemberState, getDealTeamMembers, getSalesTeamRoles, isTerminalDeal, previewDefaultDealTeam, updateDealTeamMemberState, updateMyDefaultDealTeamSettingsState, updateSalesTeamRoleState, updateUserDefaultDealTeamMemberState } from "./crm-model";
import { addOrganizationTeamMembersState, addUserDefaultOrganizationTeamMemberState, applyOrganizationOwnerDefaultTeamState, deleteOrganizationTeamMemberState, getOrganizationEffectiveAccess, getOrganizationTeamMembers, hasContactAccessThroughOrganizationTeam, previewDefaultOrganizationTeam, updateMyDefaultOrganizationTeamSettingsState, updateOrganizationTeamMemberState, updateUserDefaultOrganizationTeamMemberState } from "./crm-model";
import { addCrmEventState, addCrmTaskState, deleteCrmEventState, deleteCrmTaskState, getCrmEvents, getCrmTasks, selectSalesActivityTimeline, updateCrmEventState, updateCrmTaskState } from "./crm-model";
import { calculateDealStageDuration, ensureDealHistoryBaselineState, getDealFieldHistories, getDealHistories, updateDealHistoryTrackingSettingsState } from "./crm-model";
import { addProductState, getProductAudits, updateProductState } from "./crm-model";
import { addDealProductsState, removeDealProductState, selectDealProductDetails, selectDealProducts, updateDealProductState } from "./crm-model";
import { activateCustomerSubscriptionState, cancelCustomerSubscriptionDraftState, createSubscriptionDraftsFromDealState, effectiveCustomerSubscriptionStatus, previewSubscriptionDraftsFromDeal, selectSubscriptionsByDealId, selectSubscriptionsByOrganizationId, selectSubscriptionsByProductId, suggestedSubscriptionEndDate, suspendCustomerSubscriptionState } from "./crm-model";
import { addLeadWithOrganizationAndContactState } from "./crm-model";
import type { CrmState, CrmTask, DealStage, Lead, LeadStatus } from "@/types/crm";

function fixture() {
  const state = createDemoState();
  const lead: Lead = { ...state.leads[0], id: "integrity-lead", status: "QUALIFIED", convertedDealId: undefined };
  state.leads = [lead]; state.deals = []; state.dealContactRoles = []; state.tasks = [];
  let sequence = 0;
  const context: MutationContext = { now: "2026-09-18T02:00:00.000Z", id: (prefix) => `test-${prefix}-${++sequence}` };
  const input: ConvertLeadInput = { name: "Integrity Deal", organizationId: lead.organizationId, primaryContactId: lead.contactId, ownerId: lead.ownerId, productId: state.products[0].id, capabilityIds: [], expectedClose: "2026-10-18T00:00:00.000Z", stage: "DISCOVERY", priority: "HIGH", requirementSummary: "Enterprise WebAR campaign", requirementDetail: "Confirm scope and launch date.", conversionNote: "Qualified by sales." };
  const task: Omit<CrmTask, "id"> = { title: "Integrity follow-up", relationType: "LEAD", relationId: lead.id, ownerId: lead.ownerId, distributorId: lead.distributorId, dueAt: "2026-09-20T00:00:00.000Z", priority: "MEDIUM", status: "OPEN", description: "Follow-up" };
  return { state, lead, context, input, task };
}
function expectCode(action: () => unknown, code: string) { try { action(); throw new Error("Action unexpectedly succeeded"); } catch (error) { expect(error).toBeInstanceOf(CrmBusinessError); expect((error as CrmBusinessError).code).toBe(code); } }
function converted() { const f = fixture(); return { ...f, ...convertLeadState(f.state, f.lead.id, f.input, f.context) }; }

describe("Sales core integrity: model actions", () => {
  it("atomically creates an Organization with address, its first Contact, and Lead", () => {
    const state = createDemoState(); const context = fixture().context; state.currentUserId = "user-kivisense-sales";
    const result = addLeadWithOrganizationAndContactState(state, { name: "New HQ account", description: "New HQ account", contactId: "", productInterest: [state.products[0].name], status: "NEW", ownerId: "user-kivisense-sales", distributorId: "dist-hq", source: "Website" }, { name: "Acme Global", industry: "Technology", country: "China", address: "100 Century Avenue, Shanghai", ownerId: "user-kivisense-sales", distributorId: "dist-hq" }, { name: "Alex Chen", jobTitle: "Director", email: "alex@example.com", phone: "13800138000", linkedin: "", whatsapp: "", wechat: "", country: "China", notes: "", ownerId: "user-kivisense-sales", distributorId: "dist-hq" }, context);
    const organization = result.state.organizations.find((item) => item.name === "Acme Global")!;
    const contact = result.state.contacts.find((item) => item.email === "alex@example.com")!;
    expect(organization.address).toBe("100 Century Avenue, Shanghai");
    expect(contact.organizationId).toBe(organization.id);
    expect(result.record).toMatchObject({ organizationId: organization.id, contactId: contact.id, ownerId: "user-kivisense-sales", distributorId: "dist-hq" });
    expect(validCrmState(result.state)).toBe(true);
  });
  it("keeps the canonical demo state structurally valid", () => { const state = createDemoState(); expect(state.dealContactRoles?.every((role) => state.deals.some((deal) => deal.id === role.dealId))).toBe(true); expect(state.dealContactRoles?.every((role) => state.contacts.some((contact) => contact.id === role.contactId))).toBe(true); expect(state.deals.every((deal) => state.dealContactRoles?.find((role) => role.dealId === deal.id && role.isPrimary)?.contactId === deal.primaryContactId)).toBe(true); expect(validCrmState(state)).toBe(true); });
  it("converts QUALIFIED with all four invariants and one activity for each side", () => {
    const f = fixture(); const result = convertLeadState(f.state, f.lead.id, f.input, f.context);
    expect(result.state.leads[0]).toMatchObject({ status: "CONVERTED", convertedDealId: result.record.id, distributorId: result.record.distributorId });
    expect(result.record.sourceLeadId).toBe(f.lead.id); expect(result.state.deals).toHaveLength(1);
    expect(result.state.activities.slice(0, 2).map((item) => item.entityType)).toEqual(["LEAD", "DEAL"]);
    expect(f.state.deals).toHaveLength(0); expect(f.state.leads[0].status).toBe("QUALIFIED");
    expect(result.record).toMatchObject({ priority: "HIGH", requirementSummary: "Enterprise WebAR campaign", requirementDetail: "Confirm scope and launch date.", conversionNote: "Qualified by sales." });
  });
  it("requires the conversion-contract opportunity fields", () => {
    const f = fixture();
    expectCode(() => convertLeadState(f.state, f.lead.id, { ...f.input, requirementSummary: "" }, f.context), "REQUIREMENT_SUMMARY_REQUIRED");
    expectCode(() => convertLeadState(f.state, f.lead.id, { ...f.input, priority: "URGENT" as ConvertLeadInput["priority"] }, f.context), "DEAL_PRIORITY_INVALID");
  });
  it.each(["NEW", "CONTACTED", "NURTURING", "UNQUALIFIED"] as LeadStatus[])("rejects Convert for %s", (status) => {
    const f = fixture(); f.lead.status = status;
    expectCode(() => convertLeadState(f.state, f.lead.id, f.input, f.context), "LEAD_NOT_QUALIFIED"); expect(f.state.deals).toHaveLength(0);
  });
  it("rejects a missing Lead", () => { const f = fixture(); expectCode(() => convertLeadState(f.state, "missing", f.input, f.context), "LEAD_MISSING"); });
  it("returns the original Deal on repeat without a state write", () => {
    const f = converted(); const second = convertLeadState(f.state, f.lead.id, f.input, f.context);
    expect(second.record).toBe(f.record); expect(second.state).toBe(f.state); expect(second.alreadyConverted).toBe(true); expect(second.state.deals).toHaveLength(1);
  });
  it("rejects a preexisting convertedDealId on QUALIFIED", () => { const f = fixture(); f.lead.convertedDealId = "existing"; expectCode(() => convertLeadState(f.state, f.lead.id, f.input, f.context), "CONVERT_LINK_CONFLICT"); });
  it("rejects a preexisting reverse sourceLeadId", () => {
    const f = fixture(); f.state.deals = [{ ...f.input, id: "reverse", distributorId: f.lead.distributorId, sourceLeadId: f.lead.id, probability: 20, createdAt: f.context.now, lastActivityAt: f.context.now }];
    expectCode(() => convertLeadState(f.state, f.lead.id, f.input, f.context), "CONVERT_LINK_CONFLICT");
  });
  it.each(["missing", "wrong-source", "wrong-distributor", "duplicate-source", "duplicate-deal-id", "duplicate-lead-id", "shared-target"])("rejects repeat with %s conflict", (scenario) => {
    const f = converted();
    if (scenario === "missing") f.state.deals = [];
    if (scenario === "wrong-source") f.record.sourceLeadId = "other";
    if (scenario === "wrong-distributor") f.record.distributorId = "dist-sg";
    if (scenario === "duplicate-source") f.state.deals.push({ ...f.record, id: "duplicate" });
    if (scenario === "duplicate-deal-id") f.state.deals.push({ ...f.record, sourceLeadId: "other" });
    if (scenario === "duplicate-lead-id") f.state.leads.push({ ...f.state.leads[0] });
    if (scenario === "shared-target") f.state.leads.push({ ...f.state.leads[0], id: "other" });
    expectCode(() => convertLeadState(f.state, f.lead.id, f.input, f.context), "CONVERT_LINK_CONFLICT");
  });
  it("does not expose CONVERTED in the shared ordinary status options", () => { expect(ordinaryLeadStatuses).not.toContain("CONVERTED"); expect(ordinaryLeadStatuses).toHaveLength(5); });
  it("cannot manually enter CONVERTED", () => { const f = fixture(); expectCode(() => updateLeadState(f.state, f.lead.id, { status: "CONVERTED" }, f.context), "CONVERT_ACTION_REQUIRED"); });
  it("cannot create an already-CONVERTED Lead", () => { const f = fixture(); expectCode(() => addLeadState(f.state, { ...f.lead, status: "CONVERTED" }, f.context), "CONVERT_ACTION_REQUIRED"); });
  it("cannot revert a converted Lead to QUALIFIED", () => { const f = converted(); expectCode(() => updateLeadState(f.state, f.lead.id, { status: "QUALIFIED" }, f.context), "CONVERT_ACTION_REQUIRED"); });
  it.each([undefined, null, ""])("cannot clear a converted Lead status with %s", (status) => { const f = converted(); expectCode(() => updateLeadState(f.state, f.lead.id, { status } as Partial<Lead>, f.context), "CONVERT_ACTION_REQUIRED"); });
  it.each([undefined, null, ""])("cannot clear an ordinary Lead status with %s", (status) => { const f = fixture(); expectCode(() => updateLeadState(f.state, f.lead.id, { status } as Partial<Lead>, f.context), "CONVERT_ACTION_REQUIRED"); });
  it("permits ordinary status changes", () => { const f = fixture(); expect(updateLeadState(f.state, f.lead.id, { status: "CONTACTED" }, f.context).leads[0].status).toBe("CONTACTED"); });
  it("protects immutable Lead conversion links", () => { const f = converted(); expectCode(() => updateLeadState(f.state, f.lead.id, { convertedDealId: undefined }, f.context), "IMMUTABLE_LINK"); });
  it.each(["update", "convert", "add", "task", "contact", "organization"])("rejects %s in another Distributor", (operation) => {
    const f = fixture(); f.state.currentUserId = "user-noah";
    const actions: Record<string, () => unknown> = { update: () => updateLeadState(f.state, f.lead.id, { name: "Changed" }, f.context), convert: () => convertLeadState(f.state, f.lead.id, f.input, f.context), add: () => addLeadState(f.state, f.lead, f.context), task: () => addTaskState(f.state, f.task, f.context), contact: () => addContactState(f.state, f.state.contacts[0], f.context), organization: () => addOrganizationState(f.state, f.state.organizations[0], f.context) };
    expectCode(actions[operation], "OUT_OF_SCOPE");
  });
  it("allows Distributor writes inside its own scope", () => { const f = fixture(); f.state.currentUserId = "user-jason"; expect(updateLeadState(f.state, f.lead.id, { status: "CONTACTED" }, f.context).leads[0].status).toBe("CONTACTED"); });
  it.each(["VIEWER", "UNKNOWN"])("fails closed for %s writes", (role) => {
    const f = fixture(); const actor = f.state.users.find((user) => user.id === "user-jason")!; actor.role = role as typeof actor.role; f.state.currentUserId = actor.id;
    expectCode(() => updateLeadState(f.state, f.lead.id, { name: "Changed" }, f.context), "READ_ONLY");
  });
  it("rejects a stale or missing actor id", () => { const f = fixture(); f.state.currentUserId = "missing"; expectCode(() => assertWritableDistributor(f.state, f.lead.distributorId), "ACTOR_MISSING"); });
  it("allows only HQ to reset", () => { const f = fixture(); expect(assertHq(f.state).role).toBe("HQ_ADMIN"); f.state.currentUserId = "user-jason"; expectCode(() => assertHq(f.state), "ADMIN_REQUIRED"); });
  it("lets HQ create a unique Distributor and denies Distributor Managers", () => {
    const f = fixture();
    const created = addDistributorState(f.state, { name: "  France Partner  ", code: " fr ", country: "France", region: "Île-de-France", status: "ACTIVE" }, f.context);
    expect(created.record).toMatchObject({ name: "France Partner", code: "FR", country: "France", region: "Île-de-France", status: "ACTIVE" });
    expect(created.state.distributors[0]).toBe(created.record);
    expectCode(() => addDistributorState(f.state, { name: "Invalid Geography", code: "XX", country: "France", region: "Tokyo", status: "ACTIVE" }, f.context), "DISTRIBUTOR_GEOGRAPHY_INVALID");
    f.state.currentUserId = "user-jason";
    expectCode(() => addDistributorState(f.state, { name: "Australia Partner", code: "AU", country: "Australia", region: "New South Wales", status: "ACTIVE" }, f.context), "ADMIN_REQUIRED");
  });
  it("lets HQ edit and delete an unreferenced Distributor with linked geography", () => {
    const f = fixture();
    const created = addDistributorState(f.state, { name: "France Partner", code: "FR", country: "France", region: "Île-de-France", status: "ACTIVE" }, f.context);
    const updated = updateDistributorState(created.state, created.record.id, { name: "Australia Partner", code: "AU", country: "Australia", region: "Victoria", status: "INACTIVE" });
    expect(updated.distributors.find((item) => item.id === created.record.id)).toMatchObject({ name: "Australia Partner", code: "AU", country: "Australia", region: "Victoria", status: "INACTIVE" });
    expectCode(() => updateDistributorState(updated, created.record.id, { country: "France", region: "Tokyo" }), "DISTRIBUTOR_GEOGRAPHY_INVALID");
    expectCode(() => updateDistributorState(updated, created.record.id, { name: updated.distributors.find((item) => item.id === "dist-cn")!.name }), "DISTRIBUTOR_NAME_CONFLICT");
    expect(deleteDistributorState(updated, created.record.id).distributors.some((item) => item.id === created.record.id)).toBe(false);
    expectCode(() => deleteDistributorState(f.state, "dist-hq"), "HQ_DISTRIBUTOR");
    expectCode(() => deleteDistributorState(f.state, "dist-cn"), "DISTRIBUTOR_REFERENCED");
    f.state.currentUserId = "user-jason";
    expectCode(() => updateDistributorState(f.state, "dist-cn", { status: "INACTIVE" }), "ADMIN_REQUIRED");
    expectCode(() => deleteDistributorState(f.state, "dist-cn"), "ADMIN_REQUIRED");
  });
  it("lets a Distributor Manager create, edit and delete an unreferenced user in the same Distributor", () => {
    const f = fixture(); f.state.currentUserId = "user-jason";
    const created = addUserState(f.state, { name: "Test Seller", email: "TEST.SELLER@example.com", role: "DISTRIBUTOR_SALES", distributorId: "dist-cn", title: "Sales", avatarColor: "green" }, f.context);
    expect(created.record.email).toBe("test.seller@example.com");
    const updated = updateUserState(created.state, created.record.id, { title: "Senior Sales" });
    expect(updated.users.find((item) => item.id === created.record.id)?.title).toBe("Senior Sales");
    expect(deleteUserState(updated, created.record.id).users.some((item) => item.id === created.record.id)).toBe(false);
  });
  it("prevents a Distributor Manager from managing another Distributor or HQ admins", () => {
    const f = fixture(); f.state.currentUserId = "user-jason";
    expectCode(() => addUserState(f.state, { name: "Other", email: "other@example.com", role: "DISTRIBUTOR_SALES", distributorId: "dist-sg", title: "Sales", avatarColor: "green" }, f.context), "OUT_OF_SCOPE");
    expectCode(() => updateUserState(f.state, "user-ryan", { title: "Changed" }), "OUT_OF_SCOPE");
  });
  it("lets HQ manage users across Distributors while protecting current and referenced users", () => {
    const f = fixture();
    const created = addUserState(f.state, { name: "Singapore Test", email: "sg.test@example.com", role: "VIEWER", distributorId: "dist-sg", title: "Viewer", avatarColor: "blue" }, f.context);
    expect(updateUserState(created.state, created.record.id, { role: "DISTRIBUTOR_SALES" }).users.find((item) => item.id === created.record.id)?.role).toBe("DISTRIBUTOR_SALES");
    expectCode(() => deleteUserState(created.state, "user-ryan"), "CURRENT_USER");
    created.state.leads[0].ownerId = "user-lina";
    expectCode(() => deleteUserState(created.state, "user-lina"), "USER_REFERENCED");
  });
  it("assignable Shanghai owners exclude Singapore and Viewer", () => { const f = fixture(); f.state.users.find((item) => item.id === "user-lina")!.role = "VIEWER"; expect(getAssignableOwnersForDistributor(f.state.users, "dist-cn").map((item) => item.id)).toEqual(["user-jason"]); });
  it("HQ cannot assign a Singapore owner to a Shanghai Lead", () => { const f = fixture(); expectCode(() => updateLeadState(f.state, f.lead.id, { ownerId: "user-noah" }, f.context), "OWNER_DISTRIBUTOR"); });
  it("Convert rejects a cross-Distributor owner", () => { const f = fixture(); expectCode(() => convertLeadState(f.state, f.lead.id, { ...f.input, ownerId: "user-noah" }, f.context), "OWNER_DISTRIBUTOR"); });
  it("Lead contact must belong to its Organization", () => { const f = fixture(); expectCode(() => updateLeadState(f.state, f.lead.id, { contactId: "contact-4" }, f.context), "CONTACT_ORGANIZATION"); });
  it("allows a standalone customer Contact without an Organization", () => {
    const f = fixture();
    const created = addContactState(f.state, { name: "Amina Noor", organizationId: undefined, jobTitle: "", email: "amina.noor@example.com", phone: "+971 50 123 4567", linkedin: "", whatsapp: "+971 50 123 4567", wechat: "", country: "UAE", ownerId: "user-ryan", distributorId: "dist-hq" }, f.context);
    expect(created.record.organizationId).toBeUndefined();
    expect(created.state.contacts[0].id).toBe(created.record.id);
  });
  it("creates a personal Lead for an existing customer Contact", () => {
    const f = fixture();
    const result = addLeadState(f.state, { ...f.lead, id: undefined, organizationId: undefined, status: "NEW", convertedDealId: undefined } as unknown as Omit<Lead, "id" | "createdAt" | "lastActivityAt">, f.context);
    expect(result.record.organizationId).toBeUndefined();
    expect(result.record.contactId).toBe(f.lead.contactId);
  });
  it("atomically creates a new standalone Contact with a personal Lead", () => {
    const f = fixture();
    const contact = { name: "Layla Haddad", organizationId: undefined, jobTitle: "", email: "layla.haddad@example.com", phone: "+971 55 000 1000", linkedin: "", whatsapp: "", wechat: "", country: "UAE", ownerId: "user-ryan", distributorId: "dist-hq" };
    const lead = { name: "Layla personal Kivicube inquiry", organizationId: undefined, contactId: "", productInterest: ["Kivicube"], status: "NEW" as const, ownerId: "user-ryan", distributorId: "dist-hq", source: "Customer Referral" };
    const result = addLeadWithContactState(f.state, lead, contact, f.context);
    const createdContact = result.state.contacts.find((item) => item.email === contact.email)!;
    expect(result.record.contactId).toBe(createdContact.id);
    expect(result.record.organizationId).toBeUndefined();
    expect(result.state.leads[0].id).toBe(result.record.id);
  });
  it("rejects quick-create when email already belongs to a customer Contact", () => {
    const f = fixture();
    const existing = f.state.contacts[0];
    const lead = { name: "Duplicate contact lead", organizationId: undefined, contactId: "", productInterest: ["Kivicube"], status: "NEW" as const, ownerId: existing.ownerId, distributorId: existing.distributorId, source: "Website" };
    const contact = { name: "Duplicate Name", organizationId: undefined, jobTitle: "", email: existing.email.toUpperCase(), phone: "", linkedin: "", whatsapp: "", wechat: "", country: existing.country, ownerId: existing.ownerId, distributorId: existing.distributorId };
    expectCode(() => addLeadWithContactState(f.state, lead, contact, f.context), "CONTACT_DUPLICATE");
  });
  it("converts a personal Lead into a personal Deal", () => {
    const f = fixture();
    f.lead.organizationId = undefined;
    f.input.organizationId = undefined;
    const result = convertLeadState(f.state, f.lead.id, f.input, f.context);
    expect(result.record.organizationId).toBeUndefined();
    expect(result.record.primaryContactId).toBe(f.lead.contactId);
  });
  it("updates Organization fields without changing immutable scope", () => {
    const f = fixture(); const organization = f.state.organizations.find((item) => item.id === f.lead.organizationId)!;
    const state = updateOrganizationState(f.state, organization.id, { name: "Nike Greater China", industry: "Retail" }, f.context);
    expect(state.organizations.find((item) => item.id === organization.id)).toMatchObject({ name: "Nike Greater China", industry: "Retail", distributorId: organization.distributorId, lastActivityAt: f.context.now });
    expect(state.activities[0]).toMatchObject({ entityType: "ORGANIZATION", entityId: organization.id, title: "Organization updated" });
    expect(f.state.organizations.find((item) => item.id === organization.id)?.name).toBe(organization.name);
  });
  it("creates and queries an unlimited Organization hierarchy", () => {
    const f = fixture();
    const root = addOrganizationState(f.state, { name: "Atlas Group", industry: "Technology", country: "United States", ownerId: "user-jason", distributorId: "dist-cn" }, f.context);
    const child = addOrganizationState(root.state, { name: "Atlas APAC", industry: "Technology", country: "Singapore", parentOrganizationId: root.record.id, ownerId: "user-noah", distributorId: "dist-sg" }, f.context);
    const grandchild = addOrganizationState(child.state, { name: "Atlas China", industry: "Technology", country: "China", parentOrganizationId: child.record.id, ownerId: "user-jason", distributorId: "dist-cn" }, f.context);
    expect(getOrganizationAncestors(grandchild.state.organizations, grandchild.record.id).map((item) => item.id)).toEqual([root.record.id, child.record.id]);
    expect(getOrganizationChildren(grandchild.state.organizations, root.record.id).map((item) => item.id)).toEqual([child.record.id]);
    const treeRoot = getOrganizationHierarchy(grandchild.state.organizations).find((node) => node.organization.id === root.record.id)!;
    expect(treeRoot.children[0].children[0].organization.id).toBe(grandchild.record.id);
  });
  it("updates a parent, records the relationship activity and rejects invalid hierarchy links", () => {
    const f = fixture();
    const root = f.state.organizations[0], child = f.state.organizations[1], grandchild = f.state.organizations[2];
    let state = updateOrganizationState(f.state, child.id, { parentOrganizationId: root.id }, f.context);
    state = updateOrganizationState(state, grandchild.id, { parentOrganizationId: child.id }, f.context);
    expect(state.activities[0]).toMatchObject({ entityType: "ORGANIZATION", entityId: grandchild.id, title: "组织关系已变更", detail: "上级组织关系已更新" });
    expectCode(() => updateOrganizationState(state, root.id, { parentOrganizationId: root.id }, f.context), "ORGANIZATION_SELF_PARENT");
    expectCode(() => updateOrganizationState(state, root.id, { parentOrganizationId: grandchild.id }, f.context), "ORGANIZATION_HIERARCHY_CYCLE");
    expectCode(() => updateOrganizationState(state, root.id, { parentOrganizationId: "missing" }, f.context), "PARENT_ORGANIZATION_MISSING");
  });
  it("allows HQ cross-Distributor parents but blocks Distributor users", () => {
    const f = fixture();
    const china = f.state.organizations.find((item) => item.distributorId === "dist-cn")!;
    const singapore = f.state.organizations.find((item) => item.distributorId === "dist-sg")!;
    expect(updateOrganizationState(f.state, china.id, { parentOrganizationId: singapore.id }, f.context).organizations.find((item) => item.id === china.id)?.parentOrganizationId).toBe(singapore.id);
    f.state.currentUserId = "user-jason";
    expectCode(() => updateOrganizationState(f.state, china.id, { parentOrganizationId: singapore.id }, f.context), "ORGANIZATION_PARENT_SCOPE");
  });
  it("keeps legacy Organization storage valid and rejects broken or cyclic parents", () => {
    const f = fixture();
    expect(validCrmState(f.state)).toBe(true);
    f.state.organizations[0].parentOrganizationId = "missing";
    expect(validCrmState(f.state)).toBe(false);
    f.state.organizations[0].parentOrganizationId = f.state.organizations[1].id;
    f.state.organizations[1].parentOrganizationId = f.state.organizations[0].id;
    expect(validCrmState(f.state)).toBe(false);
  });
  it("updates Contact fields and preserves its Organization relationship", () => {
    const f = fixture(); const contact = f.state.contacts.find((item) => item.id === f.lead.contactId)!;
    const state = updateContactState(f.state, contact.id, { name: "Bob Martinez Updated", jobTitle: "Regional Director" }, f.context);
    expect(state.contacts.find((item) => item.id === contact.id)).toMatchObject({ name: "Bob Martinez Updated", jobTitle: "Regional Director", organizationId: contact.organizationId, distributorId: contact.distributorId, lastActivityAt: f.context.now });
    expect(state.activities[0]).toMatchObject({ entityType: "CONTACT", entityId: contact.id, title: "Contact updated" });
    expect(f.state.contacts.find((item) => item.id === contact.id)?.name).toBe(contact.name);
  });
  it.each(["organization", "contact"])("rejects %s edits outside the record Distributor", (kind) => {
    const f = fixture(); f.state.currentUserId = "user-noah";
    const action = kind === "organization"
      ? () => updateOrganizationState(f.state, f.lead.organizationId!, { name: "Blocked" }, f.context)
      : () => updateContactState(f.state, f.lead.contactId, { name: "Blocked" }, f.context);
    expectCode(action, "OUT_OF_SCOPE");
  });
  it("task Distributor follows the relation and cannot change with owner", () => {
    const f = fixture(); const state = addTaskState(f.state, f.task, f.context);
    expect(state.tasks[0].distributorId).toBe(f.lead.distributorId);
    expectCode(() => updateTaskState(state, state.tasks[0].id, { ownerId: "user-noah" }, f.context), "OWNER_DISTRIBUTOR");
    expectCode(() => updateTaskState(state, state.tasks[0].id, { distributorId: "dist-sg" }, f.context), "IMMUTABLE_LINK");
  });
  it("rejects new task cross-Distributor owner", () => { const f = fixture(); expectCode(() => addTaskState(f.state, { ...f.task, ownerId: "user-noah" }, f.context), "OWNER_DISTRIBUTOR"); });
  it("rejects new task cross-Distributor relation", () => { const f = fixture(); expectCode(() => addTaskState(f.state, { ...f.task, relationType: "ORGANIZATION", relationId: "org-3" }, f.context), "TASK_RELATION_DISTRIBUTOR"); });
  it("rejects cross-Distributor task edit", () => { const f = fixture(); const state = addTaskState(f.state, f.task, f.context); state.currentUserId = "user-noah"; expectCode(() => updateTaskState(state, state.tasks[0].id, { status: "DONE" }, f.context), "OUT_OF_SCOPE"); });
  it("supports same-Distributor task reassignment", () => { const f = fixture(); const state = addTaskState(f.state, f.task, f.context); expect(updateTaskState(state, state.tasks[0].id, { ownerId: "user-lina" }, f.context).tasks[0].ownerId).toBe("user-lina"); });
  it("validates the shared product model and preserves product-specific field schemas", () => {
    const f = fixture();
    const product = normalizeProduct(f.state.products[0]);
    expect(() => assertProductConfiguration(product)).not.toThrow();
    expect(product.plans).toHaveLength(4);
    expect(product.customFields.map((field) => field.key)).toContain("sceneQuota");
    expect(product.plans.find((plan) => plan.code === "KVC-ENTERPRISE-Y")?.customValues.recognitionQuota).toBe("1,000,000");
  });
  it("records a personal customer subscription and creates one renewal task", () => {
    const f = fixture();
    const contact = { ...f.state.contacts[0], organizationId: undefined, distributorId: "dist-hq", ownerId: "user-ryan" };
    f.state.contacts = [contact, ...f.state.contacts.slice(1)];
    const input = { organizationId: undefined, contactId: contact.id, productId: "product-kivicube", planId: "plan-kvc-personal", ownerId: "user-ryan", distributorId: "dist-hq", startedAt: "2026-01-01T00:00:00.000Z", expiresAt: "2026-10-01T00:00:00.000Z", status: "ACTIVE" as const, renewalStage: "NOT_STARTED" as const, autoRenew: false, notes: "Personal renewal" };
    const created = addCustomerSubscriptionState({ ...f.state, customerSubscriptions: [] }, input, f.context);
    expect(created.record.organizationId).toBeUndefined();
    const first = createRenewalTaskState(created.state, created.record.id, f.context);
    const second = createRenewalTaskState(first.state, created.record.id, f.context);
    expect(first.record.relationType).toBe("CONTACT");
    expect(second.record.id).toBe(first.record.id);
    expect(second.state.tasks.filter((task) => task.description.includes(`Renewal subscription: ${created.record.id}`))).toHaveLength(1);
  });
  it("updates only the renewal workflow fields and rejects a mismatched plan", () => {
    const f = fixture();
    const subscription = f.state.customerSubscriptions![0];
    const updated = updateCustomerSubscriptionState(f.state, subscription.id, { renewalStage: "PROPOSAL" }, f.context);
    expect(updated.customerSubscriptions?.find((item) => item.id === subscription.id)?.renewalStage).toBe("PROPOSAL");
    expectCode(() => addCustomerSubscriptionState(f.state, { ...subscription, id: undefined, createdAt: undefined, lastActivityAt: undefined, planId: "plan-kvv-enterprise" } as unknown as Parameters<typeof addCustomerSubscriptionState>[1], f.context), "PRODUCT_PLAN_INVALID");
  });
  it.each(Object.keys(stageProbability) as DealStage[])("derives %s probability", (stage) => { const f = converted(); expect(updateDealState(f.state, f.record.id, { stage }, f.context).deals[0].probability).toBe(stageProbability[stage]); });
  it.each(["WON", "LOST"] as DealStage[])("locks %s against reopening or switching outcome", (stage) => { const f = converted(); const state = updateDealState(f.state, f.record.id, { stage }, f.context); expectCode(() => updateDealState(state, f.record.id, { stage: "DISCOVERY" }, f.context), "DEAL_TERMINAL"); expectCode(() => updateDealState(state, f.record.id, { stage: stage === "WON" ? "LOST" : "WON" }, f.context), "DEAL_TERMINAL"); });
  it("rejects manual terminal probability on an open Deal", () => { const f = converted(); expectCode(() => updateDealState(f.state, f.record.id, { probability: 100 }, f.context), "PROBABILITY_DERIVED"); });
  it("rejects inherited-object keys as Stage values", () => { const f = converted(); expectCode(() => updateDealState(f.state, f.record.id, { stage: "constructor" as DealStage }, f.context), "STAGE_INVALID"); });
  it("does not block stage writes when an existing referenced catalog item becomes disabled", () => { const f = converted(); f.state.products[0].status = "DISABLED"; expect(updateDealState(f.state, f.record.id, { stage: "SOLUTION" }, f.context).deals[0].probability).toBe(40); });
  it("still rejects newly selected disabled catalog items", () => { const f = converted(); f.state.products[1].status = "DISABLED"; expectCode(() => updateDealState(f.state, f.record.id, { productId: f.state.products[1].id }, f.context), "PRODUCT_INVALID"); });
  it("protects Deal source link against ordinary editing", () => { const f = converted(); expectCode(() => updateDealState(f.state, f.record.id, { sourceLeadId: "other" }, f.context), "IMMUTABLE_LINK"); });
  it("protects auxiliary writes through their target record", () => { const f = fixture(); f.state.currentUserId = "user-noah"; expectCode(() => assertEntityWrite(f.state, "LEAD", f.lead.id), "OUT_OF_SCOPE"); });
  it("does not update duplicate Lead ids across Distributor boundaries", () => { const f = fixture(); f.state.currentUserId = "user-jason"; f.state.leads.push({ ...f.lead, distributorId: "dist-sg" }); const raw = JSON.stringify(f.state); expectCode(() => updateLeadState(f.state, f.lead.id, { name: "Invalid" }, f.context), "LEAD_ID_CONFLICT"); expectCode(() => assertEntityWrite(f.state, "LEAD", f.lead.id), "RECORD_ID_CONFLICT"); expect(JSON.stringify(f.state)).toBe(raw); });
  it("does not update duplicate Deal ids across Distributor boundaries", () => { const f = converted(); f.state.currentUserId = "user-jason"; f.state.deals.push({ ...f.record, distributorId: "dist-sg" }); const raw = JSON.stringify(f.state); expectCode(() => updateDealState(f.state, f.record.id, { stage: "WON" }, f.context), "DEAL_ID_CONFLICT"); expect(JSON.stringify(f.state)).toBe(raw); });
  it("does not update duplicate Task ids across Distributor boundaries", () => { const f = fixture(); const state = addTaskState(f.state, f.task, f.context); state.currentUserId = "user-jason"; state.tasks.push({ ...state.tasks[0], distributorId: "dist-sg" }); const raw = JSON.stringify(state); expectCode(() => updateTaskState(state, state.tasks[0].id, { status: "DONE" }, f.context), "TASK_ID_CONFLICT"); expect(JSON.stringify(state)).toBe(raw); });
  it("loader rejects duplicate primary ids without deduplicating or mutating", () => { const f = fixture(); f.state.contacts.push({ ...f.state.contacts[0] }); const raw = JSON.stringify(f.state); expect(validCrmState(f.state)).toBe(false); expect(JSON.stringify(f.state)).toBe(raw); });
  it("accepts legacy missing creation dates without mutation", () => { const f = fixture(); delete (f.lead as Partial<Lead>).createdAt; expect(validCrmState(f.state)).toBe(true); expect(f.lead.createdAt).toBeUndefined(); });
  it("aggregates the current organization and recursive accessible descendants without siblings or ancestors", () => {
    const state = createDemoState();
    const [root, child, grandchild, sibling] = state.organizations;
    child.parentOrganizationId = root.id;
    grandchild.parentOrganizationId = child.id;
    sibling.parentOrganizationId = root.id;
    const middle = selectOrganizationCustomer360(state, state.organizations, child.id, "DESCENDANTS");
    expect(middle.organizations.map((item) => item.id)).toEqual([child.id, grandchild.id]);
    expect(middle.organizations.map((item) => item.id)).not.toContain(root.id);
    expect(middle.organizations.map((item) => item.id)).not.toContain(sibling.id);
    expect(middle.contacts.every((item) => [child.id, grandchild.id].includes(item.organizationId || ""))).toBe(true);
    expect(middle.leads.every((item) => [child.id, grandchild.id].includes(item.organizationId || ""))).toBe(true);
    expect(middle.deals.every((item) => [child.id, grandchild.id].includes(item.organizationId || ""))).toBe(true);
  });
  it("intersects group aggregation with accessible organizations and excludes mismatched or personal records", () => {
    const state = createDemoState();
    const root = state.organizations[0];
    const sameDistributor = state.organizations.find((item) => item.id !== root.id && item.distributorId === root.distributorId)!;
    const otherDistributor = state.organizations.find((item) => item.distributorId !== root.distributorId)!;
    sameDistributor.parentOrganizationId = root.id;
    otherDistributor.parentOrganizationId = root.id;
    state.contacts.push({ ...state.contacts[0], id: "personal-contact", organizationId: undefined });
    state.leads.push({ ...state.leads[0], id: "mismatched-lead", organizationId: root.id, distributorId: otherDistributor.distributorId });
    const accessible = state.organizations.filter((item) => item.distributorId === root.distributorId);
    const selection = selectOrganizationCustomer360(state, accessible, root.id, "DESCENDANTS");
    expect(selection.organizations.map((item) => item.id)).toEqual([root.id, sameDistributor.id]);
    expect(selection.contacts.map((item) => item.id)).not.toContain("personal-contact");
    expect(selection.leads.map((item) => item.id)).not.toContain("mismatched-lead");
  });
  it("deduplicates grouped activities and attachments by id and keeps direct breakdown counts", () => {
    const state = createDemoState();
    const root = state.organizations[0], child = state.organizations[1];
    child.parentOrganizationId = root.id;
    const activity = state.activities.find((item) => item.entityId === root.id || state.contacts.find((contact) => contact.id === item.entityId)?.organizationId === root.id);
    const attachment = state.attachments.find((item) => item.entityId === root.id || state.contacts.find((contact) => contact.id === item.entityId)?.organizationId === root.id);
    if (activity) state.activities.push({ ...activity });
    if (attachment) state.attachments.push({ ...attachment });
    const selection = selectOrganizationCustomer360(state, state.organizations, root.id, "DESCENDANTS");
    expect(new Set(selection.activities.map((item) => item.id)).size).toBe(selection.activities.length);
    expect(new Set(selection.attachments.map((item) => item.id)).size).toBe(selection.attachments.length);
    expect(selection.breakdown.find((item) => item.organization.id === root.id)?.contacts.every((item) => item.organizationId === root.id)).toBe(true);
    expect(selectOrganizationCustomer360(state, state.organizations, root.id, "CURRENT").organizations).toEqual([root]);
  });
  it("terminates safely when legacy hierarchy data contains a cycle", () => {
    const state = createDemoState();
    const [first, second] = state.organizations;
    first.parentOrganizationId = second.id;
    second.parentOrganizationId = first.id;
    expect(resolveOrganizationScope(state.organizations, first.id, "DESCENDANTS").map((item) => item.id)).toEqual([first.id, second.id]);
  });
  it("materializes legacy Contact.organizationId as one active primary relationship without changing the Contact id", () => {
    const state = createDemoState();
    delete state.contactOrganizationRelationships;
    const contact = state.contacts[0];
    expect(getContactOrganizationRelationships(state)).toContainEqual(expect.objectContaining({ contactId: contact.id, organizationId: contact.organizationId, status: "ACTIVE", isPrimary: true }));
    expect(validCrmState(state)).toBe(true);
  });
  it("adds multiple organization relationships, prevents active duplicates and keeps one primary", () => {
    const f = fixture(); const contact = f.state.contacts.find((item) => item.distributorId === "dist-cn")!;
    const secondary = f.state.organizations.find((item) => item.distributorId === contact.distributorId && item.id !== contact.organizationId)!;
    const input: ContactOrganizationRelationshipInput = { organizationId: secondary.id, relationshipType: "CONSULTANT", jobTitle: "Advisor", department: "Strategy", startDate: "2026-01-01", status: "ACTIVE", notes: "Board program" };
    const result = addContactOrganizationRelationshipState(f.state, contact.id, input, f.context);
    expect(result.state.contacts).toHaveLength(f.state.contacts.length);
    expect(result.record.isPrimary).toBe(false);
    expect(result.state.contactOrganizationRelationships?.filter((item) => item.contactId === contact.id && item.isPrimary)).toHaveLength(1);
    expectCode(() => addContactOrganizationRelationshipState(result.state, contact.id, input, f.context), "RELATIONSHIP_DUPLICATE");
  });
  it("sets another active relationship primary and synchronizes only the compatibility projection", () => {
    const f = fixture(); const contact = f.state.contacts.find((item) => item.distributorId === "dist-cn")!;
    const secondary = f.state.organizations.find((item) => item.distributorId === contact.distributorId && item.id !== contact.organizationId)!;
    const added = addContactOrganizationRelationshipState(f.state, contact.id, { organizationId: secondary.id, relationshipType: "EMPLOYEE", jobTitle: "Regional Director", department: "Sales", startDate: "2026-01-01", status: "ACTIVE", notes: "" }, f.context);
    const historicLead = added.state.leads.find((item) => item.contactId === contact.id);
    const historicDeal = added.state.deals.find((item) => item.primaryContactId === contact.id);
    const updated = updateContactOrganizationRelationshipState(added.state, added.record.id, { isPrimary: true }, f.context);
    expect(updated.contacts.find((item) => item.id === contact.id)).toMatchObject({ organizationId: secondary.id, jobTitle: "Regional Director" });
    expect(updated.contactOrganizationRelationships?.filter((item) => item.contactId === contact.id && item.isPrimary)).toEqual([expect.objectContaining({ id: added.record.id })]);
    expect(updated.leads.find((item) => item.id === historicLead?.id)?.organizationId).toBe(historicLead?.organizationId);
    expect(updated.deals.find((item) => item.id === historicDeal?.id)?.organizationId).toBe(historicDeal?.organizationId);
  });
  it("requires a replacement when ending or removing a primary relationship with another active relationship", () => {
    const f = fixture(); const contact = f.state.contacts.find((item) => item.distributorId === "dist-cn")!;
    const secondary = f.state.organizations.find((item) => item.distributorId === contact.distributorId && item.id !== contact.organizationId)!;
    const added = addContactOrganizationRelationshipState(f.state, contact.id, { organizationId: secondary.id, relationshipType: "PARTNER", jobTitle: "Partner", department: "", startDate: "2026-01-01", status: "ACTIVE", notes: "" }, f.context);
    const primary = added.state.contactOrganizationRelationships!.find((item) => item.contactId === contact.id && item.isPrimary)!;
    expectCode(() => updateContactOrganizationRelationshipState(added.state, primary.id, { status: "FORMER", endDate: "2026-09-01" }, f.context), "RELATIONSHIP_PRIMARY_REQUIRED");
    const ended = updateContactOrganizationRelationshipState(added.state, primary.id, { status: "FORMER", endDate: "2026-09-01" }, f.context, added.record.id);
    expect(ended.contactOrganizationRelationships?.find((item) => item.id === primary.id)).toMatchObject({ status: "FORMER", isPrimary: false });
    expect(ended.contactOrganizationRelationships?.find((item) => item.id === added.record.id)?.isPrimary).toBe(true);
    expectCode(() => updateContactOrganizationRelationshipState(ended, primary.id, { isPrimary: true }, f.context), "RELATIONSHIP_PRIMARY_FORMER");
    expect(deleteContactOrganizationRelationshipState(ended, primary.id, f.context).contactOrganizationRelationships?.some((item) => item.id === primary.id)).toBe(false);
  });
  it("permits Lead and Deal relations through a non-primary active organization relationship", () => {
    const f = fixture(); const contact = f.state.contacts.find((item) => item.distributorId === "dist-cn")!;
    const secondary = f.state.organizations.find((item) => item.distributorId === contact.distributorId && item.id !== contact.organizationId)!;
    const added = addContactOrganizationRelationshipState(f.state, contact.id, { organizationId: secondary.id, relationshipType: "ADVISOR", jobTitle: "Advisor", department: "", startDate: "2026-01-01", status: "ACTIVE", notes: "" }, f.context);
    const input = { ...f.lead, id: undefined, organizationId: secondary.id, contactId: contact.id, ownerId: secondary.ownerId, distributorId: secondary.distributorId, status: "QUALIFIED" as const, convertedDealId: undefined } as unknown as Parameters<typeof addLeadState>[1];
    const lead = addLeadState(added.state, input, f.context);
    expect(contactHasActiveOrganization(lead.state, contact.id, secondary.id)).toBe(true);
    const deal = convertLeadState(lead.state, lead.record.id, { ...f.input, organizationId: secondary.id, primaryContactId: contact.id, ownerId: secondary.ownerId }, f.context);
    expect(deal.record).toMatchObject({ organizationId: secondary.id, primaryContactId: contact.id, sourceLeadId: lead.record.id });
  });
  it("rejects an unrelated Contact for an Organization and blocks cross-distributor relationship writes for Distributor users", () => {
    const f = fixture(); const contact = f.state.contacts.find((item) => item.distributorId === "dist-cn")!;
    const unrelated = f.state.organizations.find((item) => item.distributorId === contact.distributorId && item.id !== contact.organizationId)!;
    expectCode(() => addLeadState(f.state, { ...f.lead, organizationId: unrelated.id, contactId: contact.id, ownerId: unrelated.ownerId, distributorId: unrelated.distributorId }, f.context), "CONTACT_ORGANIZATION");
    const foreign = f.state.organizations.find((item) => item.distributorId !== contact.distributorId)!;
    f.state.currentUserId = "user-jason";
    expectCode(() => addContactOrganizationRelationshipState(f.state, contact.id, { organizationId: foreign.id, relationshipType: "OTHER", jobTitle: "", department: "", startDate: "", status: "ACTIVE", notes: "" }, f.context), "OUT_OF_SCOPE");
  });
  it("deduplicates a multi-organization Contact in group totals while breakdown counts each active relationship", () => {
    const f = fixture(); const contact = f.state.contacts.find((item) => item.distributorId === "dist-cn")!;
    const primary = f.state.organizations.find((item) => item.id === contact.organizationId)!;
    const child = f.state.organizations.find((item) => item.distributorId === primary.distributorId && item.id !== primary.id)!;
    child.parentOrganizationId = primary.id;
    const added = addContactOrganizationRelationshipState(f.state, contact.id, { organizationId: child.id, relationshipType: "BOARD_MEMBER", jobTitle: "Director", department: "Board", startDate: "2026-01-01", status: "ACTIVE", notes: "" }, f.context);
    const selection = selectOrganizationCustomer360(added.state, added.state.organizations, primary.id, "DESCENDANTS");
    expect(selection.contacts.filter((item) => item.id === contact.id)).toHaveLength(1);
    expect(selection.breakdown.find((item) => item.organization.id === primary.id)?.contacts).toContainEqual(expect.objectContaining({ id: contact.id }));
    expect(selection.breakdown.find((item) => item.organization.id === child.id)?.contacts).toContainEqual(expect.objectContaining({ id: contact.id }));
  });
  it("materializes legacy Deal.primaryContactId as one primary DealContactRole", () => {
    const state = createDemoState(); const deal = state.deals[0]; delete state.dealContactRoles; delete state.dealContactRoleOptions;
    expect(getDealContactRoles(state)).toContainEqual(expect.objectContaining({ dealId: deal.id, contactId: deal.primaryContactId, role: null, isPrimary: true }));
    expect(getDealContactRoleOptions(state)).toHaveLength(7);
    expect(validCrmState(state)).toBe(true);
  });
  it("adds multiple Deal contacts with optional roles and enforces at most one Primary", () => {
    const state = createDemoState(); const deal = state.deals[0]; const contacts = state.contacts.filter((contact) => contact.distributorId === deal.distributorId).slice(1, 3);
    const added = addDealContactRolesState(state, deal.id, [{ contactId: contacts[0].id, role: null, isPrimary: false }, { contactId: contacts[1].id, role: "Evaluator", isPrimary: true }], fixture().context);
    expect(added.records).toHaveLength(2);
    expect(added.state.dealContactRoles?.filter((item) => item.dealId === deal.id && item.isPrimary)).toEqual([expect.objectContaining({ contactId: contacts[1].id })]);
    expect(added.state.deals.find((item) => item.id === deal.id)?.primaryContactId).toBe(contacts[1].id);
    expectCode(() => addDealContactRolesState(state, deal.id, contacts.map((contact) => ({ contactId: contact.id, role: null, isPrimary: true })), fixture().context), "DEAL_CONTACT_ROLE_PRIMARY_CONFLICT");
  });
  it("warns on duplicate Deal contacts but supports explicit confirmed duplicates", () => {
    const state = createDemoState(); const deal = state.deals[0]; const contactId = deal.primaryContactId!; const input = [{ contactId, role: "Decision Maker", isPrimary: false }];
    expectCode(() => addDealContactRolesState(state, deal.id, input, fixture().context), "DEAL_CONTACT_ROLE_DUPLICATE");
    expect(addDealContactRolesState(state, deal.id, input, fixture().context, true).records).toHaveLength(1);
  });
  it("switches and clears Primary atomically without promoting another role", () => {
    const state = createDemoState(); const deal = state.deals[0]; const contact = state.contacts.find((item) => item.distributorId === deal.distributorId && item.id !== deal.primaryContactId)!;
    const added = addDealContactRolesState(state, deal.id, [{ contactId: contact.id, role: "Evaluator", isPrimary: false }], fixture().context);
    const switched = updateDealContactRoleState(added.state, added.records[0].id, { isPrimary: true }, fixture().context);
    expect(switched.dealContactRoles?.filter((item) => item.dealId === deal.id && item.isPrimary)).toEqual([expect.objectContaining({ id: added.records[0].id })]);
    const cleared = updateDealContactRoleState(switched, added.records[0].id, { isPrimary: false }, fixture().context);
    expect(cleared.dealContactRoles?.filter((item) => item.dealId === deal.id && item.isPrimary)).toHaveLength(0);
    expect(cleared.deals.find((item) => item.id === deal.id)?.primaryContactId).toBeUndefined();
    const removed = deleteDealContactRoleState(switched, added.records[0].id, fixture().context);
    expect(removed.deals.find((item) => item.id === deal.id)?.primaryContactId).toBeUndefined();
  });
  it("keeps Deal roles independent from Contact organization relationships", () => {
    const state = createDemoState(); const deal = state.deals[0]; const unrelated = state.contacts.find((contact) => contact.distributorId === deal.distributorId && !contactHasActiveOrganization(state, contact.id, deal.organizationId!))!;
    const beforeRelationships = JSON.stringify(getContactOrganizationRelationships(state));
    const added = addDealContactRolesState(state, deal.id, [{ contactId: unrelated.id, role: "Business User", isPrimary: false }], fixture().context);
    expect(JSON.stringify(getContactOrganizationRelationships(added.state))).toBe(beforeRelationships);
    expect(added.state.dealContactRoles).toContainEqual(expect.objectContaining({ contactId: unrelated.id, dealId: deal.id }));
  });
  it("configures role options, preserves use on deactivate and renames existing values", () => {
    const state = createDemoState(); const context = fixture().context;
    const custom = addDealContactRoleOptionState(state, "Legal Reviewer", context);
    const deal = state.deals[0], contact = state.contacts.find((item) => item.distributorId === deal.distributorId && item.id !== deal.primaryContactId)!;
    const used = addDealContactRolesState(custom.state, deal.id, [{ contactId: contact.id, role: custom.record.name, isPrimary: false }], context);
    const renamed = updateDealContactRoleOptionState(used.state, custom.record.id, { name: "Legal Approver", active: false, sortOrder: 2 });
    expect(renamed.dealContactRoles?.find((item) => item.contactId === contact.id)?.role).toBe("Legal Approver");
    expect(renamed.dealContactRoleOptions?.find((item) => item.id === custom.record.id)).toMatchObject({ active: false, sortOrder: 2 });
    expectCode(() => addDealContactRolesState(renamed, deal.id, [{ contactId: state.contacts.find((item) => item.distributorId === deal.distributorId && item.id !== contact.id && item.id !== deal.primaryContactId)!.id, role: "Legal Approver", isPrimary: false }], context), "DEAL_CONTACT_ROLE_INVALID");
  });
  it("creates one primary role during Lead conversion without changing source links", () => {
    const f = fixture(); const result = convertLeadState(f.state, f.lead.id, f.input, f.context);
    expect(result.state.dealContactRoles?.filter((item) => item.dealId === result.record.id)).toEqual([expect.objectContaining({ contactId: f.input.primaryContactId, role: null, isPrimary: true })]);
    expect(result.record.sourceLeadId).toBe(f.lead.id);
    expect(result.state.leads[0]).toMatchObject({ organizationId: f.lead.organizationId, contactId: f.lead.contactId });
  });
  it("does not expose cross-distributor contacts through Deal roles", () => {
    const state = createDemoState(); const deal = state.deals.find((item) => item.distributorId === "dist-cn")!; const foreign = state.contacts.find((item) => item.distributorId !== deal.distributorId)!; state.currentUserId = "user-jason";
    expectCode(() => addDealContactRolesState(state, deal.id, [{ contactId: foreign.id, role: null, isPrimary: false }], fixture().context), "OUT_OF_SCOPE");
  });
  it.each(["missing-array", "null-record", "missing-name"])("rejects render-unsafe %s data while leaving it unchanged", (scenario) => { const f = fixture(); if (scenario === "missing-array") delete (f.state as Partial<CrmState>).contacts; if (scenario === "null-record") (f.state.organizations as unknown[])[0] = null; if (scenario === "missing-name") delete (f.state.organizations[0] as Partial<typeof f.state.organizations[0]>).name; const raw = JSON.stringify(f.state); expect(validCrmState(f.state)).toBe(false); expect(JSON.stringify(f.state)).toBe(raw); });
});

describe("Opportunity Team model", () => {
  it("adds multiple unique internal users while deriving the protected Owner row from Deal.ownerId", () => {
    const state = createDemoState(); const context = fixture().context; const deal = state.deals.find((item) => item.distributorId === "dist-cn")!; const role = getSalesTeamRoles(state).find((item) => !item.isSystem)!;
    const result = addDealTeamMembersState(state, deal.id, [{ userId: "user-lina", teamRoleId: role.id, dealAccessLevel: "READ" }], context);
    expect(result.records).toEqual([expect.objectContaining({ dealId: deal.id, userId: "user-lina", dealAccessLevel: "READ" })]);
    expectCode(() => addDealTeamMembersState(result.state, deal.id, [{ userId: "user-lina", teamRoleId: role.id, dealAccessLevel: "EDIT" }], context), "DEAL_TEAM_DUPLICATE");
    expectCode(() => addDealTeamMembersState(state, deal.id, [{ userId: deal.ownerId, teamRoleId: role.id, dealAccessLevel: "READ" }], context), "DEAL_TEAM_OWNER_DUPLICATE");
  });
  it("enforces Read Only versus Read/Write without widening Distributor scope", () => {
    const state = createDemoState(); const context = fixture().context; const deal = state.deals.find((item) => item.distributorId === "dist-cn" && item.ownerId === "user-jason" && !isTerminalDeal(item))!; const role = getSalesTeamRoles(state).find((item) => !item.isSystem)!;
    const added = addDealTeamMembersState(state, deal.id, [{ userId: "user-lina", teamRoleId: role.id, dealAccessLevel: "READ" }], context); added.state.currentUserId = "user-lina";
    expect(canEditDeal(added.state, deal)).toBe(false); expectCode(() => updateDealState(added.state, deal.id, { stage: "SOLUTION" }, context), "DEAL_READ_ONLY");
    added.state.currentUserId = "user-ryan"; const writable = updateDealTeamMemberState(added.state, added.records[0].id, { dealAccessLevel: "EDIT" }, context); writable.currentUserId = "user-lina";
    expect(canEditDeal(writable, deal)).toBe(true); expect(updateDealState(writable, deal.id, { stage: "SOLUTION" }, context).deals.find((item) => item.id === deal.id)?.stage).toBe("SOLUTION");
    const foreign = state.deals.find((item) => item.distributorId === "dist-sg")!; expect(canEditDeal(writable, foreign)).toBe(false);
  });
  it("edits and removes ordinary members without touching users or contact roles", () => {
    const state = createDemoState(); const context = fixture().context; const deal = state.deals.find((item) => item.distributorId === "dist-cn")!; const roles = getSalesTeamRoles(state).filter((item) => !item.isSystem); const beforeContacts = JSON.stringify(state.dealContactRoles); const beforeUsers = JSON.stringify(state.users);
    const added = addDealTeamMembersState(state, deal.id, [{ userId: "user-lina", teamRoleId: roles[0].id, dealAccessLevel: "READ" }], context);
    const edited = updateDealTeamMemberState(added.state, added.records[0].id, { teamRoleId: roles[1].id, dealAccessLevel: "EDIT" }, context);
    expect(edited.dealTeamMembers?.[0]).toMatchObject({ teamRoleId: roles[1].id, dealAccessLevel: "EDIT" });
    expectCode(() => updateDealTeamMemberState(added.state, added.records[0].id, { userId: "user-aoi" } as never, context), "IMMUTABLE_LINK");
    const removed = deleteDealTeamMemberState(edited, added.records[0].id, context); expect(getDealTeamMembers(removed)).toHaveLength(0); expect(JSON.stringify(removed.dealContactRoles)).toBe(beforeContacts); expect(JSON.stringify(removed.users)).toBe(beforeUsers);
  });
  it("protects the system Owner role and preserves historical uses of deactivated roles", () => {
    const state = createDemoState(); const context = fixture().context; const ownerRole = getSalesTeamRoles(state).find((item) => item.isSystem)!;
    expectCode(() => updateSalesTeamRoleState(state, ownerRole.id, { isActive: false }), "SALES_TEAM_ROLE_SYSTEM");
    const custom = addSalesTeamRoleState(state, "Channel Specialist", context); const deal = state.deals.find((item) => item.distributorId === "dist-cn")!;
    const used = addDealTeamMembersState(custom.state, deal.id, [{ userId: "user-lina", teamRoleId: custom.record.id, dealAccessLevel: "READ" }], context); const disabled = updateSalesTeamRoleState(used.state, custom.record.id, { name: "Partner Specialist", isActive: false, sortOrder: 2 });
    expect(disabled.salesTeamRoles?.find((item) => item.id === custom.record.id)).toMatchObject({ name: "Partner Specialist", isActive: false }); expect(disabled.dealTeamMembers?.[0].teamRoleId).toBe(custom.record.id);
  });
  it("maintains a personal default team and applies it by upsert only after confirmation actions", () => {
    let state = createDemoState(); const context = fixture().context; state.currentUserId = "user-jason"; const role = getSalesTeamRoles(state).find((item) => !item.isSystem)!;
    const defaultMember = addUserDefaultDealTeamMemberState(state, "user-jason", { userId: "user-lina", teamRoleId: role.id, dealAccessLevel: "READ" }, context); const deal = state.deals.find((item) => item.ownerId === "user-jason" && !isTerminalDeal(item))!;
    expect(previewDefaultDealTeam(defaultMember.state, [deal.id], "user-jason").additions).toHaveLength(1);
    const applied = applyDealOwnerDefaultTeamState(defaultMember.state, deal.id, context); expect(getDealTeamMembers(applied.state).filter((item) => item.dealId === deal.id && item.userId === "user-lina")).toHaveLength(1);
    const changed = updateUserDefaultDealTeamMemberState(applied.state, defaultMember.record.id, { dealAccessLevel: "EDIT" }, context); expect(previewDefaultDealTeam(changed, [deal.id], "user-jason").updates).toHaveLength(1);
    const reapplied = applyDealOwnerDefaultTeamState(changed, deal.id, context); expect(getDealTeamMembers(reapplied.state).filter((item) => item.dealId === deal.id && item.userId === "user-lina")).toEqual([expect.objectContaining({ dealAccessLevel: "EDIT" })]);
  });
  it("auto-applies the owner's default team on Lead conversion when enabled and rejects inactive users", () => {
    const f = fixture(); f.state.currentUserId = "user-jason"; const role = getSalesTeamRoles(f.state).find((item) => !item.isSystem)!;
    let state: CrmState = addUserDefaultDealTeamMemberState(f.state, "user-jason", { userId: "user-lina", teamRoleId: role.id, dealAccessLevel: "READ" }, f.context).state;
    state = updateMyDefaultDealTeamSettingsState(state, { autoAddDefaultDealTeamOnCreate: true, autoAddDefaultDealTeamOnTransfer: false });
    const converted = convertLeadState(state, f.lead.id, f.input, f.context); expect(getDealTeamMembers(converted.state)).toEqual([expect.objectContaining({ dealId: converted.record.id, userId: "user-lina" })]);
    const inactive = createDemoState(); inactive.users.find((user) => user.id === "user-lina")!.status = "INACTIVE"; const deal = inactive.deals.find((item) => item.distributorId === "dist-cn")!;
    expectCode(() => addDealTeamMembersState(inactive, deal.id, [{ userId: "user-lina", teamRoleId: role.id, dealAccessLevel: "READ" }], f.context), "DEAL_TEAM_USER_INACTIVE");
  });
  it("merges a transferred owner and auto-applies that owner's defaults only for open Deals", () => {
    const state = createDemoState(); const context = fixture().context; const deal = state.deals.find((item) => item.distributorId === "dist-cn" && item.ownerId === "user-jason" && !isTerminalDeal(item))!; const role = getSalesTeamRoles(state).find((item) => !item.isSystem)!;
    let prepared: CrmState = addDealTeamMembersState(state, deal.id, [{ userId: "user-lina", teamRoleId: role.id, dealAccessLevel: "EDIT" }], context).state;
    prepared.currentUserId = "user-lina"; prepared = addUserDefaultDealTeamMemberState(prepared, "user-lina", { userId: "user-mia", teamRoleId: role.id, dealAccessLevel: "READ" }, context).state;
    prepared = updateMyDefaultDealTeamSettingsState(prepared, { autoAddDefaultDealTeamOnCreate: false, autoAddDefaultDealTeamOnTransfer: true }); prepared.currentUserId = "user-jason";
    const transferred = updateDealState(prepared, deal.id, { ownerId: "user-lina" }, context);
    expect(getDealTeamMembers(transferred).some((item) => item.dealId === deal.id && item.userId === "user-lina")).toBe(false);
    expect(getDealTeamMembers(transferred)).toContainEqual(expect.objectContaining({ dealId: deal.id, userId: "user-mia", dealAccessLevel: "READ" }));
    expect(transferred.activities[0].title).toBe("默认商机团队已应用");
    expect(transferred.activities.some((item) => item.title === "商机负责人已变更")).toBe(true);
  });
  it("keeps legacy state valid when all three new collections and user preferences are absent", () => {
    const state = createDemoState(); delete state.dealTeamMembers; delete state.userDefaultDealTeamMembers; delete state.salesTeamRoles; state.users.forEach((user) => { delete user.status; delete user.autoAddDefaultDealTeamOnCreate; delete user.autoAddDefaultDealTeamOnTransfer; });
    expect(validCrmState(state)).toBe(true); expect(getDealTeamMembers(state)).toEqual([]); expect(getSalesTeamRoles(state).find((item) => item.isSystem)?.name).toBe("Opportunity Owner");
  });
});

describe("Account Team model", () => {
  it("stores direct unique members, derives the owner and keeps user and organization immutable", () => {
    const state = createDemoState(); const context = fixture().context; const organization = state.organizations.find((item) => item.distributorId === "dist-cn" && item.ownerId === "user-jason")!; const role = getSalesTeamRoles(state).find((item) => !item.isSystem)!;
    const result = addOrganizationTeamMembersState(state, organization.id, [{ userId: "user-lina", teamRoleId: role.id, organizationAccessLevel: "READ", contactAccessLevel: "NONE", dealAccessLevel: "EDIT" }], context);
    expect(result.records).toEqual([expect.objectContaining({ organizationId: organization.id, userId: "user-lina", organizationAccessLevel: "READ", dealAccessLevel: "EDIT" })]);
    expectCode(() => addOrganizationTeamMembersState(result.state, organization.id, [{ userId: "user-lina", teamRoleId: role.id, organizationAccessLevel: "EDIT", contactAccessLevel: "READ", dealAccessLevel: "READ" }], context), "ACCOUNT_TEAM_DUPLICATE");
    expectCode(() => addOrganizationTeamMembersState(state, organization.id, [{ userId: organization.ownerId, teamRoleId: role.id, organizationAccessLevel: "READ", contactAccessLevel: "NONE", dealAccessLevel: "NONE" }], context), "ACCOUNT_TEAM_OWNER_DUPLICATE");
    expectCode(() => updateOrganizationTeamMemberState(result.state, result.records[0].id, { userId: "user-aoi" } as never, context), "IMMUTABLE_LINK");
    expect(getOrganizationTeamMembers(deleteOrganizationTeamMemberState(result.state, result.records[0].id, context))).toEqual([]);
  });
  it("keeps direct permissions separate, bounded by RBAC and exact organization relationships", () => {
    const state = createDemoState(); const context = fixture().context; const organization = state.organizations.find((item) => item.distributorId === "dist-cn" && item.ownerId === "user-jason")!; const role = getSalesTeamRoles(state).find((item) => !item.isSystem)!;
    let next = addOrganizationTeamMembersState(state, organization.id, [{ userId: "user-lina", teamRoleId: role.id, organizationAccessLevel: "EDIT", contactAccessLevel: "EDIT", dealAccessLevel: "EDIT" }], context).state;
    next.users.find((user) => user.id === "user-lina")!.role = "VIEWER"; next.currentUserId = "user-lina";
    expect(getOrganizationEffectiveAccess(next, organization.id)).toMatchObject({ organization: "READ", contacts: "READ", deals: "READ", direct: { organizationAccessLevel: "EDIT", contactAccessLevel: "EDIT", dealAccessLevel: "EDIT" } });
    const relationship = getContactOrganizationRelationships(next).find((item) => item.organizationId === organization.id && item.status === "ACTIVE")!;
    expect(hasContactAccessThroughOrganizationTeam(next, relationship.contactId, organization.id, "READ")).toBe(true);
    expect(hasContactAccessThroughOrganizationTeam(next, relationship.contactId, state.organizations.find((item) => item.id !== organization.id)!.id, "READ")).toBe(false);
    expect(getOrganizationEffectiveAccess(next, state.organizations.find((item) => item.distributorId !== "dist-cn")!.id).organization).toBe("NONE");
  });
  it("adds Account Team Deal Edit access without creating Opportunity Team rows or inheriting to children", () => {
    const state = createDemoState(); const context = fixture().context; const deal = state.deals.find((item) => item.distributorId === "dist-cn" && item.ownerId === "user-jason")!; const organization = state.organizations.find((item) => item.id === deal.organizationId)!; const role = getSalesTeamRoles(state).find((item) => !item.isSystem)!;
    const added = addOrganizationTeamMembersState(state, organization.id, [{ userId: "user-lina", teamRoleId: role.id, organizationAccessLevel: "READ", contactAccessLevel: "NONE", dealAccessLevel: "EDIT" }], context); added.state.currentUserId = "user-lina";
    expect(canEditDeal(added.state, deal)).toBe(true); expect(getDealTeamMembers(added.state)).toEqual([]);
    added.state.currentUserId = "user-ryan"; const child = addOrganizationState(added.state, { name: "Direct Child", industry: "Retail", country: "China", parentOrganizationId: organization.id, ownerId: "user-jason", distributorId: "dist-cn" }, context).record;
    expect(getOrganizationTeamMembers(added.state).filter((item) => item.organizationId === child.id)).toEqual([]);
  });
  it("previews and upserts the owner's independent default Account Team", () => {
    let state = createDemoState(); const context = fixture().context; state.currentUserId = "user-jason"; const organization = state.organizations.find((item) => item.ownerId === "user-jason")!; const role = getSalesTeamRoles(state).find((item) => !item.isSystem)!;
    const defaults = addUserDefaultOrganizationTeamMemberState(state, "user-jason", { userId: "user-lina", teamRoleId: role.id, organizationAccessLevel: "READ", contactAccessLevel: "READ", dealAccessLevel: "NONE" }, context);
    expect(previewDefaultOrganizationTeam(defaults.state, [organization.id], "user-jason").additions).toHaveLength(1);
    const applied = applyOrganizationOwnerDefaultTeamState(defaults.state, organization.id, context); expect(getOrganizationTeamMembers(applied.state)).toContainEqual(expect.objectContaining({ organizationId: organization.id, userId: "user-lina", contactAccessLevel: "READ" }));
    const changed = updateUserDefaultOrganizationTeamMemberState(applied.state, defaults.record.id, { dealAccessLevel: "EDIT" }, context); expect(previewDefaultOrganizationTeam(changed, [organization.id], "user-jason").updates).toHaveLength(1);
  });
  it("does not auto-apply legacy default teams on organization creation and keeps legacy storage valid", () => {
    let state = createDemoState(); const context = fixture().context; state.currentUserId = "user-jason"; const role = getSalesTeamRoles(state).find((item) => !item.isSystem)!;
    state = addUserDefaultOrganizationTeamMemberState(state, "user-jason", { userId: "user-lina", teamRoleId: role.id, organizationAccessLevel: "READ", contactAccessLevel: "NONE", dealAccessLevel: "EDIT" }, context).state;
    state = updateMyDefaultOrganizationTeamSettingsState(state, true); state.currentUserId = "user-ryan";
    const created = addOrganizationState(state, { name: "Auto Team Account", industry: "Technology", country: "China", ownerId: "user-jason", distributorId: "dist-cn" }, context);
    expect(getOrganizationTeamMembers(created.state).filter((item) => item.organizationId === created.record.id)).toEqual([]);
    delete created.state.organizationTeamMembers; delete created.state.userDefaultOrganizationTeamMembers; created.state.users.forEach((user) => { delete user.autoAddDefaultOrganizationTeam; });
    expect(validCrmState(created.state)).toBe(true);
  });
  it("removes the new owner from ordinary members without auto-applying a default team", () => {
    let state = createDemoState(); const context = fixture().context; const organization = state.organizations.find((item) => item.distributorId === "dist-cn" && item.ownerId === "user-jason")!; const role = getSalesTeamRoles(state).find((item) => !item.isSystem)!;
    state = addOrganizationTeamMembersState(state, organization.id, [{ userId: "user-lina", teamRoleId: role.id, organizationAccessLevel: "READ", contactAccessLevel: "NONE", dealAccessLevel: "READ" }], context).state;
    state.currentUserId = "user-lina"; state = addUserDefaultOrganizationTeamMemberState(state, "user-lina", { userId: "user-ryan", teamRoleId: role.id, organizationAccessLevel: "READ", contactAccessLevel: "EDIT", dealAccessLevel: "EDIT" }, context).state; state = updateMyDefaultOrganizationTeamSettingsState(state, true); state.currentUserId = "user-ryan";
    const transferred = updateOrganizationState(state, organization.id, { ownerId: "user-lina" }, context);
    expect(getOrganizationTeamMembers(transferred).some((item) => item.organizationId === organization.id && item.userId === "user-ryan")).toBe(false);
    expect(getOrganizationTeamMembers(transferred).some((item) => item.organizationId === organization.id && item.userId === "user-lina")).toBe(false);
    expect(transferred.activities.some((item) => item.title === "企业负责人已变更")).toBe(true);
    expect(transferred.activities.some((item) => item.title === "默认企业客户团队已应用")).toBe(false);
  });
});

describe("Sales Activity Management model", () => {
  it("logs a completed Call against one Lead and shows it only on that timeline", () => {
    const f = fixture(); const other = { ...f.lead, id: "other-lead" }; f.state.leads.push(other); const result = addCrmTaskState(f.state, { subject: "Qualification call", taskSubtype: "CALL", status: "COMPLETED", priority: "NORMAL", description: "Discussed next steps", activityDate: f.context.now, ownerId: "user-jason", whoType: "LEAD", whoId: f.lead.id, whatType: null, whatId: null, callDirection: "OUTBOUND", callDurationMinutes: 18, callResult: "Connected" }, f.context);
    expect(result.record).toMatchObject({ taskSubtype: "CALL", activityStatus: "COMPLETED", completedAt: f.context.now, whoId: f.lead.id });
    expect(selectSalesActivityTimeline(result.state, "LEAD", f.lead.id).tasks).toHaveLength(1);
    expect(selectSalesActivityTimeline(result.state, "LEAD", other.id).tasks).toHaveLength(0);
  });
  it("creates, completes, reopens, edits and deletes a Task without changing audit Activity", () => {
    const f = fixture(); const audit = JSON.stringify(f.state.activities); const created = addCrmTaskState(f.state, { subject: "Prepare demo", taskSubtype: "TASK", status: "NOT_STARTED", priority: "HIGH", description: "Prepare assets", activityDate: "2026-09-19T02:00:00.000Z", ownerId: "user-jason", whoType: "LEAD", whoId: f.lead.id, whatType: null, whatId: null }, f.context);
    const completed = updateCrmTaskState(created.state, created.record.id, { status: "COMPLETED", subject: "Prepare final demo" }, f.context); expect(getCrmTasks(completed)[0]).toMatchObject({ activityStatus: "COMPLETED", completedAt: f.context.now, subject: "Prepare final demo" });
    const reopened = updateCrmTaskState(completed, created.record.id, { status: "IN_PROGRESS" }, f.context); expect(getCrmTasks(reopened)[0].completedAt).toBeNull();
    expect(getCrmTasks(deleteCrmTaskState(reopened, created.record.id))).toHaveLength(0); expect(JSON.stringify(reopened.activities)).toBe(audit);
  });
  it("validates Event dates, supports all-day, dual Contact/Organization visibility and one stored record", () => {
    const state = createDemoState(); const context = fixture().context; state.currentUserId = "user-jason"; const organization = state.organizations.find((item) => item.distributorId === "dist-cn")!; const contact = state.contacts.find((item) => item.distributorId === "dist-cn")!;
    expectCode(() => addCrmEventState(state, { subject: "Invalid", description: "", startDateTime: context.now, endDateTime: context.now, isAllDay: false, location: "", ownerId: "user-jason", whoType: "CONTACT", whoId: contact.id, whatType: "ORGANIZATION", whatId: organization.id }, context), "EVENT_DATE_INVALID");
    const created = addCrmEventState(state, { subject: "Customer workshop", description: "Onsite", startDateTime: "2026-09-20T02:00:00.000Z", endDateTime: "2026-09-20T10:00:00.000Z", isAllDay: true, location: "Shanghai", ownerId: "user-jason", whoType: "CONTACT", whoId: contact.id, whatType: "ORGANIZATION", whatId: organization.id }, context);
    expect(getCrmEvents(created.state)).toHaveLength(1); expect(selectSalesActivityTimeline(created.state, "CONTACT", contact.id).events[0].id).toBe(created.record.id); expect(selectSalesActivityTimeline(created.state, "ORGANIZATION", organization.id).events[0].id).toBe(created.record.id);
    const edited = updateCrmEventState(created.state, created.record.id, { location: "Suzhou" }, context); expect(getCrmEvents(edited)[0].location).toBe("Suzhou"); expect(getCrmEvents(deleteCrmEventState(edited, created.record.id))).toHaveLength(0);
  });
  it("enforces Who/What rules, distributor scope and preserves Lead activities through conversion", () => {
    const f = fixture(); expectCode(() => addCrmTaskState(f.state, { subject: "Invalid", taskSubtype: "TASK", status: "NOT_STARTED", priority: "NORMAL", description: "", activityDate: f.context.now, ownerId: "user-jason", whoType: "LEAD", whoId: f.lead.id, whatType: "ORGANIZATION", whatId: f.lead.organizationId! }, f.context), "ACTIVITY_REFERENCE_INVALID");
    const created = addCrmTaskState(f.state, { subject: "Pre-conversion task", taskSubtype: "TASK", status: "NOT_STARTED", priority: "NORMAL", description: "", activityDate: f.context.now, ownerId: "user-jason", whoType: "LEAD", whoId: f.lead.id, whatType: null, whatId: null }, f.context);
    const converted = convertLeadState(created.state, f.lead.id, f.input, f.context); expect(getCrmTasks(converted.state)).toEqual([created.record]); expect(selectSalesActivityTimeline(converted.state, "LEAD", f.lead.id).tasks).toHaveLength(1);
    converted.state.currentUserId = "user-noah"; expectCode(() => selectSalesActivityTimeline(converted.state, "LEAD", f.lead.id), "OUT_OF_SCOPE");
  });
  it("accepts legacy state without the new collections", () => { const state = createDemoState(); delete state.crmTasks; delete state.crmEvents; expect(validCrmState(state)).toBe(true); expect(getCrmTasks(state)).toEqual([]); expect(getCrmEvents(state)).toEqual([]); });
});

describe("Deal history and field history tracking", () => {
  it("creates one initial core snapshot and one explicit creation event during Lead conversion", () => {
    const f = fixture(); const result = convertLeadState(f.state, f.lead.id, f.input, f.context);
    expect(getDealHistories(result.state)).toEqual([expect.objectContaining({ dealId: result.record.id, recordType: "CREATED", stage: "DISCOVERY", changedFields: ["stage", "probability", "expectedClose"] })]);
    expect(getDealFieldHistories(result.state)).toEqual([expect.objectContaining({ dealId: result.record.id, field: "__created__", recordType: "CREATED" })]);
  });
  it("writes one DealHistory snapshot and separate configured field facts for one atomic update", () => {
    const f = converted(); const before = structuredClone(f.record); const nextContext = { ...f.context, now: "2026-09-19T02:00:00.000Z" };
    const state = updateDealState(f.state, f.record.id, { stage: "SOLUTION", expectedClose: "2026-11-01T00:00:00.000Z" }, nextContext);
    const added = getDealHistories(state).filter((item) => item.recordType === "UPDATED");
    expect(added).toHaveLength(1); expect(added[0]).toMatchObject({ stage: "SOLUTION", probability: 40, closeDate: "2026-11-01T00:00:00.000Z", changedFields: ["stage", "probability", "expectedClose"] });
    expect(getDealFieldHistories(state).filter((item) => item.recordType === "UPDATED").map((item) => item.field)).toEqual(["stage", "expectedClose", "probability"]);
    expect(f.record).toEqual(before);
  });
  it("does not create a core snapshot for owner-only changes and honors field tracking configuration", () => {
    const f = converted(); const configured = updateDealHistoryTrackingSettingsState(f.state, true, ["ownerId"], f.context);
    const state = updateDealState(configured, f.record.id, { ownerId: "user-lina" }, { ...f.context, now: "2026-09-19T02:00:00.000Z" });
    expect(getDealHistories(state)).toHaveLength(1);
    expect(getDealFieldHistories(state).filter((item) => item.recordType === "UPDATED")).toEqual([expect.objectContaining({ field: "ownerId", oldValue: f.record.ownerId, newValue: "user-lina" })]);
    const disabled = updateDealHistoryTrackingSettingsState(state, false, ["stage"], { ...f.context, now: "2026-09-20T02:00:00.000Z" });
    const moved = updateDealState(disabled, f.record.id, { stage: "SOLUTION" }, { ...f.context, now: "2026-09-21T02:00:00.000Z" });
    expect(getDealHistories(moved).filter((item) => item.recordType === "UPDATED")).toHaveLength(1);
    expect(getDealFieldHistories(moved)).toHaveLength(getDealFieldHistories(state).length);
  });
  it("creates an idempotent baseline without inventing an actor or prior duration", () => {
    const state = createDemoState(); const deal = state.deals[0]; delete state.dealHistories; delete state.dealFieldHistories; delete state.dealHistoryTrackingSettings;
    const once = ensureDealHistoryBaselineState(state, deal.id, fixture().context); const twice = ensureDealHistoryBaselineState(once, deal.id, fixture().context);
    expect(getDealHistories(twice)).toEqual([expect.objectContaining({ dealId: deal.id, recordType: "BASELINE", createdById: null, changedFields: [] })]);
    expect(calculateDealStageDuration(deal, getDealHistories(twice), "2026-09-30T00:00:00.000Z")[0]).toMatchObject({ enteredAt: null, durationMs: null, historyIncomplete: true });
    expect(validCrmState(twice)).toBe(true);
  });
  it("keeps repeated stage entries separate and stops terminal duration at the close change", () => {
    const f = converted();
    const solution = updateDealState(f.state, f.record.id, { stage: "SOLUTION" }, { ...f.context, now: "2026-09-19T02:00:00.000Z" });
    const discovery = updateDealState(solution, f.record.id, { stage: "DISCOVERY" }, { ...f.context, now: "2026-09-21T02:00:00.000Z" });
    const won = updateDealState(discovery, f.record.id, { stage: "WON" }, { ...f.context, now: "2026-09-22T02:00:00.000Z" });
    const deal = won.deals.find((item) => item.id === f.record.id)!; const intervals = calculateDealStageDuration(deal, getDealHistories(won), "2026-10-22T02:00:00.000Z");
    expect(intervals.map((item) => item.stage)).toEqual(["DISCOVERY", "SOLUTION", "DISCOVERY", "WON"]);
    expect(intervals[0].durationMs).toBe(86_400_000); expect(intervals[1].durationMs).toBe(2 * 86_400_000); expect(intervals[3]).toMatchObject({ isCurrent: false, durationMs: 0 });
  });
  it("keeps legacy states valid when all history collections are absent", () => {
    const state = createDemoState(); delete state.dealHistories; delete state.dealFieldHistories; delete state.dealHistoryTrackingSettings;
    expect(validCrmState(state)).toBe(true); expect(getDealHistories(state)).toEqual([]); expect(getDealFieldHistories(state)).toEqual([]);
  });
});

describe("Product Catalog lifecycle and integrity", () => {
  const draftInput = () => ({ name: "  Spatial Cloud  ", brand: "Kivisense", code: " spatial-cloud ", category: "Platform", deliveryModel: "SAAS" as const, market: "Global", description: "", status: "DRAFT" as const, plans: [], customFields: [], capabilities: [] });

  it("creates a normalized draft without plans and writes an audit entry", () => {
    const f = fixture(); const result = addProductState(f.state, draftInput(), f.context);
    expect(result.record).toMatchObject({ code: "SPATIAL-CLOUD", name: "Spatial Cloud", status: "DRAFT", plans: [] });
    expect(getProductAudits(result.state)).toEqual([expect.objectContaining({ productId: result.record.id, action: "CREATED" })]);
  });

  it("requires an active plan before publishing and prevents duplicate product codes case-insensitively", () => {
    const f = fixture(); const created = addProductState(f.state, draftInput(), f.context);
    expectCode(() => updateProductState(created.state, created.record.id, { status: "ACTIVE" }, f.context), "PRODUCT_CONFIGURATION");
    expectCode(() => addProductState(created.state, { ...draftInput(), code: "SPATIAL-CLOUD" }, f.context), "PRODUCT_CODE_CONFLICT");
  });

  it("validates list pricing and plan codes while allowing contact pricing without an amount", () => {
    const f = fixture(); const created = addProductState(f.state, draftInput(), f.context); const base = { id: "plan-one", name: "Enterprise", code: "ENT", description: "Enterprise customers", audience: "Enterprise customers", billingCycle: "ANNUAL" as const, currency: "USD", customValues: {}, status: "ACTIVE" as const };
    expectCode(() => updateProductState(created.state, created.record.id, { plans: [{ ...base, pricingMode: "FIXED", unitPrice: -1 }] }, f.context), "PRODUCT_CONFIGURATION");
    const contact = updateProductState(created.state, created.record.id, { plans: [{ ...base, pricingMode: "CONTACT" }], status: "ACTIVE" }, f.context);
    expect(contact.products.find((item) => item.id === created.record.id)?.status).toBe("ACTIVE");
    expectCode(() => updateProductState(contact, created.record.id, { plans: [{ ...base, pricingMode: "CONTACT" }, { ...base, id: "plan-two", code: "ent", pricingMode: "CONTACT" }] }, f.context), "PRODUCT_CONFIGURATION");
  });

  it("blocks deleting a plan referenced by a customer subscription and permits disabling it", () => {
    const f = fixture(); const product = normalizeProduct(f.state.products[0]); const plan = product.plans[0]; const subscription = f.state.customerSubscriptions?.[0];
    expect(subscription).toBeTruthy();
    const referencedProduct = f.state.products.find((item) => item.id === subscription!.productId)!; const normalized = normalizeProduct(referencedProduct); const referencedPlan = normalized.plans.find((item) => item.id === subscription!.planId)!;
    expectCode(() => updateProductState(f.state, normalized.id, { plans: normalized.plans.filter((item) => item.id !== referencedPlan.id) }, f.context), "PRODUCT_PLAN_REFERENCED");
    const disabled = updateProductState(f.state, normalized.id, { plans: normalized.plans.map((item) => item.id === referencedPlan.id ? { ...item, status: "DISABLED" as const } : item) }, f.context);
    expect(normalizeProduct(disabled.products.find((item) => item.id === normalized.id)!).plans.find((item) => item.id === referencedPlan.id)?.status).toBe("DISABLED");
    expect(plan).toBeTruthy();
  });

  it("keeps catalog mutation HQ-only", () => {
    const f = fixture(); f.state.currentUserId = "user-jason";
    expectCode(() => addProductState(f.state, draftInput(), f.context), "ADMIN_REQUIRED");
  });
});

describe("Deal Products multi-product relationships", () => {
  it("adapts each legacy Deal product exactly once without mutating the source state", () => {
    const state = createDemoState(); const deal = state.deals[0]; const before = JSON.stringify(state);
    const rows = selectDealProducts(state, deal.id);
    expect(rows).toEqual([expect.objectContaining({ id: `legacy-deal-product-${deal.id}`, dealId: deal.id, productId: deal.productId, planId: null, capabilityIds: deal.capabilityIds })]);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("atomically adds multiple products with their own plans and capabilities and rejects cross-product references", () => {
    const state = createDemoState(); const context = fixture().context; const deal = state.deals[0]; const productA = normalizeProduct(state.products[0]); const productB = normalizeProduct(state.products[1]);
    const valid = [{ productId: productA.id, planId: productA.plans[0].id, capabilityIds: productA.capabilities.slice(0, 1).map((item) => item.id) }, { productId: productB.id, planId: productB.plans[0].id, capabilityIds: [] }];
    const added = addDealProductsState(state, deal.id, valid, context);
    expect(added.records).toHaveLength(2); expect(selectDealProducts(added.state, deal.id)).toHaveLength(3);
    expect(added.state.activities.filter((item) => item.entityId === deal.id && item.title === "商机产品已添加")).toHaveLength(2);
    expectCode(() => addDealProductsState(state, deal.id, [{ productId: productA.id, planId: productB.plans[0].id, capabilityIds: [] }], context), "PRODUCT_PLAN_INVALID");
    expect(state.dealProducts).toBeUndefined();
  });

  it("prevents duplicate Product and Plan combinations across existing and batch rows", () => {
    const state = createDemoState(); const context = fixture().context; const deal = state.deals[0]; const product = normalizeProduct(state.products[1]); const input = { productId: product.id, planId: product.plans[0].id, capabilityIds: [] };
    const once = addDealProductsState(state, deal.id, [input], context);
    expectCode(() => addDealProductsState(once.state, deal.id, [input], context), "DEAL_PRODUCT_DUPLICATE");
    expectCode(() => addDealProductsState(state, deal.id, [input, input], context), "DEAL_PRODUCT_DUPLICATE");
  });

  it("edits plan and add-ons in place, then removes only the relationship and updates the compatibility projection", () => {
    const state = createDemoState(); const context = fixture().context; const deal = state.deals[0]; const secondary = normalizeProduct(state.products.find((item) => item.id !== deal.productId)!); const added = addDealProductsState(state, deal.id, [{ productId: secondary.id, planId: secondary.plans[0].id, capabilityIds: [] }], context);
    const legacy = selectDealProducts(added.state, deal.id).find((item) => item.id.startsWith("legacy-deal-product"))!; const primaryProduct = normalizeProduct(state.products.find((item) => item.id === legacy.productId)!); const nextPlan = primaryProduct.plans.find((item) => item.status === "ACTIVE")!;
    const edited = updateDealProductState(added.state, legacy.id, { planId: nextPlan.id, capabilityIds: primaryProduct.capabilities.slice(0, 1).map((item) => item.id) }, context);
    expect(selectDealProducts(edited, deal.id).find((item) => item.id === legacy.id)).toMatchObject({ planId: nextPlan.id, capabilityIds: primaryProduct.capabilities.slice(0, 1).map((item) => item.id) });
    const removed = removeDealProductState(edited, legacy.id, context); const projected = removed.deals.find((item) => item.id === deal.id)!;
    expect(projected.productId).toBe(secondary.id); expect(selectDealProducts(removed, deal.id)).toHaveLength(1); expect(state.products).toEqual(createDemoState().products);
    expect(getDealFieldHistories(removed).some((item) => item.dealId === deal.id && item.field === "productId")).toBe(true);
  });

  it("inherits Deal write permissions and rejects a read-only actor", () => {
    const state = createDemoState(); const deal = state.deals.find((item) => item.ownerId === "user-jason")!; const actor = state.users.find((item) => item.id === "user-jason")!; actor.role = "VIEWER"; state.currentUserId = actor.id; const product = normalizeProduct(state.products[1]);
    expectCode(() => addDealProductsState(state, deal.id, [{ productId: product.id, planId: product.plans[0].id, capabilityIds: [] }], fixture().context), "READ_ONLY");
  });

  it("converts exact Lead product names to plan-less relationships, preserves unmatched text and stays idempotent", () => {
    const f = fixture(); f.lead.productInterest = [f.state.products[0].name, f.state.products[1].name, "Historical Unknown Product"];
    const result = convertLeadState(f.state, f.lead.id, f.input, f.context); const rows = selectDealProductDetails(result.state, result.record.id);
    expect(rows.map((item) => item.relation.productId)).toEqual(expect.arrayContaining([f.input.productId, f.state.products[1].id])); expect(rows.every((item) => item.relation.planId === null)).toBe(true);
    expect(result.unmatchedProductInterests).toEqual(["Historical Unknown Product"]); expect(f.lead.productInterest).toEqual([f.state.products[0].name, f.state.products[1].name, "Historical Unknown Product"]);
    const repeated = convertLeadState(result.state, f.lead.id, f.input, f.context); expect(selectDealProducts(repeated.state, result.record.id)).toHaveLength(rows.length); expect(repeated.alreadyConverted).toBe(true);
  });
});

describe("Customer Subscription integration", () => {
  function wonDealWithConfiguredProduct() {
    const state = createDemoState(); const context = fixture().context; const deal = state.deals[0]; const product = normalizeProduct(state.products.find((item) => item.id === deal.productId)!); const legacy = selectDealProducts(state, deal.id)[0];
    let next = updateDealProductState(state, legacy.id, { planId: product.plans[0].id, capabilityIds: product.capabilities.slice(0, 2).map((item) => item.id) }, context);
    next = updateDealState(next, deal.id, { stage: "WON" }, context);
    return { state: next, context, deal: next.deals.find((item) => item.id === deal.id)!, relation: selectDealProducts(next, deal.id)[0], product };
  }

  it("previews only explicit Won conversion and atomically creates one idempotent draft per DealProduct", () => {
    const state = createDemoState(); const context = fixture().context; const deal = state.deals[0];
    expectCode(() => createSubscriptionDraftsFromDealState(state, deal.id, context), "DEAL_NOT_WON");
    const f = wonDealWithConfiguredProduct(); const preview = previewSubscriptionDraftsFromDeal(f.state, f.deal.id);
    expect(preview).toMatchObject({ total: 1, ready: 1, existing: 0, invalid: 0 });
    const created = createSubscriptionDraftsFromDealState(f.state, f.deal.id, f.context);
    expect(created.record).toEqual([expect.objectContaining({ status: "DRAFT", sourceDealId: f.deal.id, sourceDealProductId: f.relation.id, organizationId: f.deal.organizationId, productId: f.relation.productId, planId: f.relation.planId, capabilityIds: f.relation.capabilityIds, activatedAt: null })]);
    expect(created.record[0]).not.toHaveProperty("startedAt"); expect(created.record[0]).not.toHaveProperty("expiresAt");
    expect(created.state.activities[0]).toMatchObject({ entityType: "DEAL", entityId: f.deal.id, title: "已生成客户订阅草稿" });
    const repeated = createSubscriptionDraftsFromDealState(created.state, f.deal.id, f.context);
    expect(repeated.record).toEqual([]); expect(repeated.state).toBe(created.state); expect(previewSubscriptionDraftsFromDeal(created.state, f.deal.id)).toMatchObject({ ready: 0, existing: 1 });
  });

  it("keeps invalid rows visible with reasons and generates only the valid uncreated set", () => {
    const f = wonDealWithConfiguredProduct(); const secondary = normalizeProduct(f.state.products.find((item) => item.id !== f.relation.productId)!);
    const added = addDealProductsState(f.state, f.deal.id, [{ productId: secondary.id, planId: secondary.plans[0].id, capabilityIds: [] }], f.context);
    added.state.products.find((item) => item.id === secondary.id)!.status = "DISABLED";
    const preview = previewSubscriptionDraftsFromDeal(added.state, f.deal.id);
    expect(preview).toMatchObject({ total: 2, ready: 1, invalid: 1 }); expect(preview.rows.find((item) => item.status === "INVALID")?.reason).toBe("产品未启用");
    const result = createSubscriptionDraftsFromDealState(added.state, f.deal.id, f.context);
    expect(result.record).toHaveLength(1); expect(result.record[0].sourceDealProductId).toBe(f.relation.id);
  });

  it("requires confirmed dates before activation, records the actor, and audits edits and renewal changes", () => {
    const f = wonDealWithConfiguredProduct(); const generated = createSubscriptionDraftsFromDealState(f.state, f.deal.id, f.context); const draft = generated.record[0];
    expectCode(() => activateCustomerSubscriptionState(generated.state, draft.id, f.context), "SUBSCRIPTION_START_REQUIRED");
    const edited = updateCustomerSubscriptionState(generated.state, draft.id, { startedAt: "2026-10-01T00:00:00.000Z", expiresAt: "2027-10-01T00:00:00.000Z", notes: "Confirmed service scope" }, f.context);
    const activated = activateCustomerSubscriptionState(edited, draft.id, f.context);
    expect(activated.record).toMatchObject({ status: "ACTIVE", activatedById: f.state.currentUserId, activatedAt: f.context.now });
    const renewed = updateCustomerSubscriptionState(activated.state, draft.id, { renewalStage: "CONTACTED" }, f.context);
    expect(renewed.activities[0].title).toBe("客户订阅续费阶段已更新"); expect(effectiveCustomerSubscriptionStatus({ ...activated.record, expiresAt: "2026-01-01T00:00:00.000Z" }, f.context.now)).toBe("EXPIRED");
    const suspended = suspendCustomerSubscriptionState(renewed, draft.id, f.context);
    expect(suspended.record.status).toBe("SUSPENDED"); expect(suspended.state.activities[0].title).toBe("客户订阅已停用");
  });

  it("uses calendar-cycle suggestions, permits perpetual one-time activation, and retains canceled drafts", () => {
    expect(suggestedSubscriptionEndDate("2026-01-31", "MONTHLY")).toBe("2026-02-28");
    expect(suggestedSubscriptionEndDate("2024-02-29", "ANNUAL")).toBe("2025-02-28");
    expect(suggestedSubscriptionEndDate("2026-01-01", "CUSTOM")).toBeNull();
    const f = wonDealWithConfiguredProduct(); const product = f.state.products.find((item) => item.id === f.relation.productId)!; product.plans.find((item) => item.id === f.relation.planId)!.billingCycle = "ONE_TIME";
    const generated = createSubscriptionDraftsFromDealState(f.state, f.deal.id, f.context); const draft = generated.record[0];
    const dated = updateCustomerSubscriptionState(generated.state, draft.id, { startedAt: "2026-10-01T00:00:00.000Z" }, f.context);
    expect(activateCustomerSubscriptionState(dated, draft.id, f.context).record.expiresAt).toBeUndefined();
    const second = wonDealWithConfiguredProduct(); const secondGenerated = createSubscriptionDraftsFromDealState(second.state, second.deal.id, second.context); const secondDraft = secondGenerated.record[0]; const canceled = cancelCustomerSubscriptionDraftState(secondGenerated.state, secondDraft.id, second.context);
    expect(canceled.customerSubscriptions?.find((item) => item.id === secondDraft.id)?.status).toBe("CANCELED");
  });

  it("enforces subscription RBAC and scoped reverse selectors without granting rights from Deal ownership", () => {
    const f = wonDealWithConfiguredProduct(); const generated = createSubscriptionDraftsFromDealState(f.state, f.deal.id, f.context); const draft = generated.record[0];
    generated.state.currentUserId = f.deal.ownerId; generated.state.users.find((item) => item.id === f.deal.ownerId)!.role = "VIEWER";
    expectCode(() => updateCustomerSubscriptionState(generated.state, draft.id, { notes: "Forbidden" }, f.context), "READ_ONLY");
    expect(selectSubscriptionsByDealId(generated.state, f.deal.id)).toHaveLength(1); expect(selectSubscriptionsByOrganizationId(generated.state, f.deal.organizationId!)).toHaveLength(1); expect(selectSubscriptionsByProductId(generated.state, f.product.id)).toHaveLength(1);
    generated.state.currentUserId = "user-noah"; expect(selectSubscriptionsByDealId(generated.state, f.deal.id)).toHaveLength(0);
  });

  it("keeps legacy subscriptions valid without source, capability or activation metadata", () => {
    const state = createDemoState(); const legacy = state.customerSubscriptions![0]; delete legacy.sourceDealId; delete legacy.sourceDealProductId; delete legacy.capabilityIds; delete legacy.activatedAt; delete legacy.activatedById;
    expect(validCrmState(state)).toBe(true);
  });
});
