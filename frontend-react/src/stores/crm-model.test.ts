import { describe, expect, it } from "vitest";
import { createDemoState } from "@/mock/demo-data";
import { addContactState, addCustomerSubscriptionState, addDistributorState, addLeadState, addLeadWithContactState, addOrganizationState, addTaskState, addUserState, assertEntityWrite, assertHq, assertProductConfiguration, assertWritableDistributor, convertLeadState, createRenewalTaskState, CrmBusinessError, deleteDistributorState, deleteUserState, getAssignableOwnersForDistributor, normalizeProduct, ordinaryLeadStatuses, stageProbability, updateContactState, updateCustomerSubscriptionState, updateDealState, updateDistributorState, updateLeadState, updateOrganizationState, updateTaskState, updateUserState, validCrmState, type ConvertLeadInput, type MutationContext } from "./crm-model";
import type { CrmState, CrmTask, DealStage, Lead, LeadStatus } from "@/types/crm";

function fixture() {
  const state = createDemoState();
  const lead: Lead = { ...state.leads[0], id: "integrity-lead", status: "QUALIFIED", convertedDealId: undefined };
  state.leads = [lead]; state.deals = []; state.tasks = [];
  let sequence = 0;
  const context: MutationContext = { now: "2026-09-18T02:00:00.000Z", id: (prefix) => `test-${prefix}-${++sequence}` };
  const input: ConvertLeadInput = { name: "Integrity Deal", organizationId: lead.organizationId, primaryContactId: lead.contactId, ownerId: lead.ownerId, productId: state.products[0].id, capabilityIds: [], expectedClose: "2026-10-18T00:00:00.000Z", stage: "DISCOVERY", priority: "HIGH", requirementSummary: "Enterprise WebAR campaign", requirementDetail: "Confirm scope and launch date.", conversionNote: "Qualified by sales." };
  const task: Omit<CrmTask, "id"> = { title: "Integrity follow-up", relationType: "LEAD", relationId: lead.id, ownerId: lead.ownerId, distributorId: lead.distributorId, dueAt: "2026-09-20T00:00:00.000Z", priority: "MEDIUM", status: "OPEN", description: "Follow-up" };
  return { state, lead, context, input, task };
}
function expectCode(action: () => unknown, code: string) { try { action(); throw new Error("Action unexpectedly succeeded"); } catch (error) { expect(error).toBeInstanceOf(CrmBusinessError); expect((error as CrmBusinessError).code).toBe(code); } }
function converted() { const f = fixture(); return { ...f, ...convertLeadState(f.state, f.lead.id, f.input, f.context) }; }

describe("Sales core integrity: model actions", () => {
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
  it.each(["missing-array", "null-record", "missing-name"])("rejects render-unsafe %s data while leaving it unchanged", (scenario) => { const f = fixture(); if (scenario === "missing-array") delete (f.state as Partial<CrmState>).contacts; if (scenario === "null-record") (f.state.organizations as unknown[])[0] = null; if (scenario === "missing-name") delete (f.state.organizations[0] as Partial<typeof f.state.organizations[0]>).name; const raw = JSON.stringify(f.state); expect(validCrmState(f.state)).toBe(false); expect(JSON.stringify(f.state)).toBe(raw); });
});
