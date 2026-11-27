import { describe, expect, it } from "vitest";
import { createDemoState } from "@/mock/demo-data";

describe("Kivisense CRM prototype dataset", () => {
  it("provides presentation-scale demo coverage", () => {
    const state = createDemoState();
    expect(state.leads.length).toBeGreaterThanOrEqual(30);
    expect(state.deals.length).toBeGreaterThanOrEqual(20);
    expect(state.contacts.length).toBeGreaterThanOrEqual(20);
    expect(state.organizations.length).toBeGreaterThanOrEqual(10);
    expect(state.distributors.length).toBeGreaterThanOrEqual(4);
    expect(state.users.length).toBeGreaterThanOrEqual(8);
  });

  it("keeps every scoped record attached to a valid distributor", () => {
    const state = createDemoState();
    const ids = new Set(state.distributors.map((item) => item.id));
    for (const record of [...state.leads, ...state.deals, ...state.contacts, ...state.organizations, ...state.tasks]) expect(ids.has(record.distributorId)).toBe(true);
  });

  it("keeps Lead and Deal relationships referentially intact", () => {
    const state = createDemoState();
    for (const lead of state.leads) {
      expect(state.organizations.some((item) => item.id === lead.organizationId)).toBe(true);
      expect(state.contacts.some((item) => item.id === lead.contactId)).toBe(true);
    }
    for (const deal of state.deals) {
      expect(state.products.some((item) => item.id === deal.productId)).toBe(true);
      expect(state.contacts.some((item) => item.id === deal.primaryContactId)).toBe(true);
    }
  });

  it("keeps the converted Lead and source Deal relationship one-to-one", () => {
    const state = createDemoState();
    const convertedLeads = state.leads.filter((lead) => lead.status === "CONVERTED");
    const sourcedDeals = state.deals.filter((deal) => deal.sourceLeadId);
    expect(sourcedDeals).toHaveLength(convertedLeads.length);
    expect(new Set(sourcedDeals.map((deal) => deal.sourceLeadId)).size).toBe(sourcedDeals.length);
    expect(new Set(convertedLeads.map((lead) => lead.convertedDealId)).size).toBe(convertedLeads.length);
    for (const lead of convertedLeads) {
      const deal = state.deals.find((item) => item.id === lead.convertedDealId);
      expect(deal).toBeDefined();
      expect(deal?.sourceLeadId).toBe(lead.id);
      expect(deal?.distributorId).toBe(lead.distributorId);
      expect(deal?.primaryContactId).toBe(lead.contactId);
    }
    for (const lead of state.leads.filter((item) => item.status !== "CONVERTED")) {
      expect(state.deals.some((deal) => deal.sourceLeadId === lead.id)).toBe(false);
    }
  });

  it("uses the requested lifecycle without an Opportunity model", () => {
    const state = createDemoState();
    expect(new Set(state.leads.map((item) => item.status))).toEqual(new Set(["NEW", "CONTACTED", "NURTURING", "QUALIFIED", "CONVERTED", "UNQUALIFIED"]));
    expect(new Set(state.deals.map((item) => item.stage))).toEqual(new Set(["DISCOVERY", "SOLUTION", "QUOTATION", "NEGOTIATION", "WON", "LOST"]));
  });

  it("keeps deal values out of CRM records while allowing catalog plan pricing", () => {
    const state = createDemoState();
    const commercialRecords = JSON.stringify({ leads: state.leads, deals: state.deals }).toLowerCase();
    for (const forbidden of ["revenue", "discount", "dealvalue", "quotationamount", "price"]) expect(commercialRecords).not.toContain(forbidden);

    const plans = state.products.flatMap((product) => product.plans);
    expect(plans.some((plan) => plan.pricingMode === "FIXED")).toBe(true);
    for (const plan of plans) {
      if (plan.pricingMode === "FIXED") expect(plan.unitPrice).toBeGreaterThanOrEqual(0);
      if (plan.pricingMode === "CONTACT") expect(plan.unitPrice).toBeUndefined();
    }
  });

  it("returns a fresh reset state", () => {
    const first = createDemoState(); const second = createDemoState();
    first.leads[0].name = "Changed";
    expect(second.leads[0].name).not.toBe("Changed");
  });
});
