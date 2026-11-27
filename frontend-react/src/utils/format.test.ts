import { afterEach, expect, it } from "vitest";
import { disableLocalization, enableLocalization, setActiveLocale } from "@/i18n/locale";
import { date, dateTime } from "./format";

afterEach(() => {
  disableLocalization();
  setActiveLocale("zh-CN");
});
it.each([undefined, "", "invalid legacy date"])("missing/invalid date %s is unavailable, never today or a rendering exception", (value) => {
  expect(date(value)).toBe("—"); expect(dateTime(value)).toBe("—");
});
it("valid stored timestamps remain readable without changing their value", () => {
  const value = "2026-09-18T01:00:00Z";
  expect(date(value)).not.toBe("—"); expect(dateTime(value)).not.toBe("—"); expect(value).toBe("2026-09-18T01:00:00Z");
});
it("uses the required seconds-level Chinese and English date-time formats", () => {
  enableLocalization();
  setActiveLocale("zh-CN");
  expect(dateTime("2026-09-18T01:02:03Z")).toMatch(/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/);
  setActiveLocale("en-US");
  expect(dateTime("2026-09-18T01:02:03Z")).toMatch(/^[A-Z][a-z]{2} \d{2}, \d{4} \d{2}:\d{2}:\d{2}$/);
});
