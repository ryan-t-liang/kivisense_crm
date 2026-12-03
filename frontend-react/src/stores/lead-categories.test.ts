import { describe, expect, it } from "vitest";
import { createCleanSalesState } from "@/mock/demo-data";
import { addLeadCategoryState, DEFAULT_LEAD_CATEGORIES, getLeadCategories, updateLeadCategoryState } from "./lead-categories";

describe("Lead category dictionary", () => {
  it("materializes nine idempotent defaults and never stores OTHER", () => {
    const state = createCleanSalesState();
    expect(getLeadCategories(state)).toHaveLength(9);
    expect(getLeadCategories({ ...state, leadCategories: undefined })).toEqual(DEFAULT_LEAD_CATEGORIES);
    expect(getLeadCategories(state).some((item) => item.code === "OTHER")).toBe(false);
  });

  it("allows HQ to create and disable a category and rejects distributor writes", () => {
    const state = createCleanSalesState();
    const created = addLeadCategoryState(state, { name: "测试服务", nameEn: "Test Service", description: "Test", sortOrder: 100 }, "2026-12-03T01:00:00.000Z");
    expect(created.record.code).toBe("TEST_SERVICE");
    expect(updateLeadCategoryState(created.state, created.record.id, { status: "DISABLED" }, "2026-12-03T02:00:00.000Z").leadCategories?.find((item) => item.id === created.record.id)?.status).toBe("DISABLED");
    const distributorState = { ...state, currentUserId: "user-kivisense-sales" };
    expect(() => addLeadCategoryState(distributorState, { name: "无权", nameEn: "Denied", description: "", sortOrder: 1 }, "2026-12-03T01:00:00.000Z")).toThrow("仅 HQ 管理员");
  });
});
