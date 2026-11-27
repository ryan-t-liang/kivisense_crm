import { getActiveLocale, isLocalizationEnabled } from "@/i18n/locale";

const readableDate = (value: string | undefined, options: Intl.DateTimeFormatOptions) => {
  if (typeof value !== "string" || !value) return "—";
  const parsed = new Date(value);
  const locale = isLocalizationEnabled() ? getActiveLocale() : "zh-CN";
  return Number.isFinite(parsed.getTime()) ? new Intl.DateTimeFormat(locale, options).format(parsed) : "—";
};
export const date = (value?: string) => readableDate(value, { month: "short", day: "numeric", year: "numeric" });
export const dateTime = (value?: string) => {
  if (typeof value !== "string" || !value) return "—";
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return "—";
  const locale = isLocalizationEnabled() ? getActiveLocale() : "zh-CN";
  const parts = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: locale === "en-US" ? "short" : "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(parsed);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value || "";
  return locale === "en-US"
    ? `${part("month")} ${part("day")}, ${part("year")} ${part("hour")}:${part("minute")}:${part("second")}`
    : `${part("year")}/${part("month")}/${part("day")} ${part("hour")}:${part("minute")}:${part("second")}`;
};

function searchTokens(value: unknown, visited: WeakSet<object>): string[] {
  if (value === null || value === undefined) return [];
  if (["string", "number", "boolean", "bigint"].includes(typeof value))
    return [String(value)];
  if (typeof value !== "object") return [];
  if (visited.has(value)) return [];
  visited.add(value);
  if (Array.isArray(value))
    return value.flatMap((item) => searchTokens(item, visited));
  return Object.values(value as Record<string, unknown>).flatMap((item) =>
    searchTokens(item, visited),
  );
}

/** Full-field, case-insensitive matching for list records and resolved relations. */
export function matchesSearch(keyword: string, ...values: unknown[]) {
  const needle = keyword.trim().toLocaleLowerCase();
  if (!needle) return true;
  const visited = new WeakSet<object>();
  return values
    .flatMap((value) => searchTokens(value, visited))
    .some((value) => value.toLocaleLowerCase().includes(needle));
}
export const initials = (name: string) => name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
export const navigate = (route: string) => { window.location.hash = route; };
export const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
