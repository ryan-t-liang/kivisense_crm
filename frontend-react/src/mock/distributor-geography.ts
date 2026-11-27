import { Country, State } from "country-state-city";

const legacyCountryAliases: Record<string, string> = { Korea: "South Korea" };
const legacyRegions: Record<string, readonly string[]> = {
  China: ["Hong Kong"],
  Singapore: ["Southeast Asia"],
  Korea: ["Seoul"],
};

export const distributorGeography = Country.getAllCountries()
  .map((country) => {
    const subdivisions = State.getStatesOfCountry(country.isoCode).map((state) => state.name);
    return { country: country.name, regions: subdivisions.length ? subdivisions : [country.name] };
  })
  .sort((left, right) => left.country.localeCompare(right.country, "en"));

export function canonicalDistributorCountry(country: string) {
  return legacyCountryAliases[country] || country;
}

export function regionsForCountry(country: string): readonly string[] {
  const canonical = canonicalDistributorCountry(country);
  const regions = distributorGeography.find((item) => item.country === canonical)?.regions || [];
  return [...new Set([...regions, ...(legacyRegions[country] || [])])];
}

export function isDistributorRegion(country: string, region: string) {
  return regionsForCountry(country).includes(region);
}
