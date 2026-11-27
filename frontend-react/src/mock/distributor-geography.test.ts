import { describe, expect, it } from "vitest";
import { canonicalDistributorCountry, distributorGeography, isDistributorRegion, regionsForCountry } from "./distributor-geography";

describe("global distributor geography", () => {
  it("covers the global country dataset and first-level subdivisions", () => {
    expect(distributorGeography.length).toBeGreaterThanOrEqual(240);
    expect(distributorGeography.map((item) => item.country)).toEqual(expect.arrayContaining(["Brazil", "Canada", "Germany", "India", "South Africa", "United States"]));
    expect(regionsForCountry("Brazil")).toContain("São Paulo");
    expect(regionsForCountry("Canada")).toContain("British Columbia");
    expect(isDistributorRegion("Germany", "Bavaria")).toBe(true);
  });

  it("keeps legacy demo values editable while normalizing country aliases", () => {
    expect(canonicalDistributorCountry("Korea")).toBe("South Korea");
    expect(regionsForCountry("Singapore")).toContain("Southeast Asia");
  });
});
