import type { CrmState, DemoUser, Lead, Deal, CrmTask, DealHistory, DealProduct, CustomerSubscription, CustomerSubscriptionStatus, RenewalStage } from "@/types/crm";
import type { MemberOperationsState, MemberBrandScope, SowindBrandCode, SowindBrandUser, SowindCustomer, SowindPurchaseIntent } from "@/types/member-operations";
import { authorizedSales, confirmedConversions, dealOutcome, openStages, ratio, winRate } from "@/features/shared/sales-metrics";
import { calculateDealStageDuration, effectiveCustomerSubscriptionStatus, normalizeProduct, selectDealProducts } from "@/stores/crm-model";
export { authorizedSales, confirmedConversions, dealOutcome, openStages, ratio, winRate } from "@/features/shared/sales-metrics";

import { brandScopeLabels } from "@/utils/brand-display";

export const DAY = 86_400_000;
const OFFSET = 8 * 3_600_000;
export type PeriodPreset = "today" | "yesterday" | "week" | "7" | "lastWeek" | "28" | "30" | "month" | "lastMonth" | "90" | "quarter" | "custom";
export interface DateRange { start: number; end: number; now: number; label: string }
export interface RangeResult { range?: DateRange; error?: string }
export function shanghaiDate(time: number): string { return new Date(time + OFFSET).toISOString().slice(0, 10); }
export function dayStart(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(`${value}T00:00:00+08:00`);
  return Number.isFinite(time) && shanghaiDate(time) === value ? time : NaN;
}
/** Offset-less SQL DATETIME is interpreted in Asia/Shanghai, never in the browser timezone. */
export function parseCreatedAt(value: unknown): number {
  if (typeof value !== "string") return NaN;
  const date = value.slice(0, 10);
  if (!Number.isFinite(dayStart(date))) return NaN;
  const clock = value.match(/[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (clock && (Number(clock[1]) > 23 || Number(clock[2]) > 59 || Number(clock[3] ?? 0) > 59)) return NaN;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return dayStart(value);
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(value)) return Date.parse(`${value.replace(" ", "T")}+08:00`);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value)) return Date.parse(value);
  return NaN;
}
export function resolveRange(preset: PeriodPreset, now: number, from = "", to = ""): RangeResult {
  const today = shanghaiDate(now);
  const todayStart = dayStart(today);
  let start = todayStart;
  let end = todayStart + DAY;
  if (["7", "28", "30", "90"].includes(preset)) start -= (Number(preset) - 1) * DAY;
  if (preset === "yesterday") { start -= DAY; end = todayStart; }
  if (preset === "week" || preset === "lastWeek") {
    const weekday = new Date(todayStart + OFFSET).getUTCDay();
    const thisWeekStart = todayStart - weekday * DAY;
    if (preset === "week") start = thisWeekStart;
    else { start = thisWeekStart - 7 * DAY; end = thisWeekStart; }
  }
  if (preset === "month") start = dayStart(`${today.slice(0, 7)}-01`);
  if (preset === "lastMonth") {
    const date = new Date(todayStart + OFFSET);
    end = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) - OFFSET;
    start = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1) - OFFSET;
  }
  if (preset === "quarter") {
    const month = Math.floor((Number(today.slice(5, 7)) - 1) / 3) * 3 + 1;
    start = dayStart(`${today.slice(0, 4)}-${String(month).padStart(2, "0")}-01`);
  }
  if (preset === "custom") {
    if (!from || !to) return { error: "请选择完整的开始日期和结束日期。" };
    start = dayStart(from); end = dayStart(to) + DAY;
    if (!Number.isFinite(start) || !Number.isFinite(end)) return { error: "日期无效，请重新选择。" };
    if (start >= end) return { error: "开始日期不能晚于结束日期。" };
    if (start > now) return { error: "所选日期全部在未来，暂无可统计记录。" };
  }
  return { range: { start, end, now, label: `${shanghaiDate(start)} — ${shanghaiDate(end - 1)}` } };
}
export interface DateBucket { start: number; end: number; label: string }
export function dateBuckets(range: DateRange): DateBucket[] {
  const days = Math.ceil((range.end - range.start) / DAY);
  const buckets: DateBucket[] = [];
  let cursor = range.start;
  while (cursor < range.end) {
    let next: number;
    if (days <= 31) next = cursor + DAY;
    else if (days <= 93) {
      const weekday = new Date(cursor + OFFSET).getUTCDay();
      next = cursor + (weekday === 1 ? 7 : (8 - weekday) % 7) * DAY;
    } else {
      const date = new Date(cursor + OFFSET);
      next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) - OFFSET;
    }
    next = Math.min(next, range.end);
    buckets.push({ start: cursor, end: next, label: days <= 31 ? shanghaiDate(cursor).slice(5) : `${shanghaiDate(cursor).slice(5)}–${shanghaiDate(next - 1).slice(5)}` });
    cursor = next;
  }
  return buckets;
}
export interface Cohort<T> { rows: T[]; unknown: T[]; future: T[]; known: number; available: boolean }
export function cohort<T>(records: T[], date: (record: T) => unknown, range: DateRange): Cohort<T> {
  const rows: T[] = [], unknown: T[] = [], future: T[] = [];
  let known = 0;
  records.forEach((record) => {
    const time = parseCreatedAt(date(record));
    if (!Number.isFinite(time)) unknown.push(record);
    else if (time > range.now) future.push(record);
    else { known++; if (time >= range.start && time < range.end) rows.push(record); }
  });
  return { rows, unknown, future, known, available: records.length === 0 || known > 0 || future.length === records.length };
}
export const leadLabels: Record<string, string> = { NEW: "新建", CONTACTED: "已联系", NURTURING: "培育中", QUALIFIED: "已合格", CONVERTED: "已转为 Deal", UNQUALIFIED: "不合格", UNKNOWN: "未知状态" };
export const stageLabels: Record<string, string> = { DISCOVERY: "需求发现", SOLUTION: "方案沟通", QUOTATION: "报价阶段", NEGOTIATION: "谈判阶段", WON: "赢单", LOST: "输单", UNKNOWN: "未知阶段" };
export type HqCategory = "pending" | "anomaly" | "success" | "inconsistent" | "unknown";
export function hqCategory(intent: Pick<SowindPurchaseIntent, "hq_sync_status" | "error">): HqCategory {
  const error = typeof intent.error === "string" && intent.error.trim().length > 0;
  if (intent.hq_sync_status === 0) return error ? "anomaly" : "pending";
  if (intent.hq_sync_status === 1) return error ? "inconsistent" : "success";
  return "unknown";
}
export const hqLabels: Record<HqCategory, string> = { pending: "未同步", anomaly: "同步异常", success: "已同步", inconsistent: "状态与错误不一致 / 待核验", unknown: "同步状态未提供" };
export type AssociationCategory = "linked" | "unlinked" | "invalid";
export function association(intent: SowindPurchaseIntent, users: SowindBrandUser[]): AssociationCategory {
  if (intent.user_id === null) return "unlinked";
  return users.some((user) => user.id === intent.user_id && user.brand === intent.brand && user.is_deleted === 0) ? "linked" : "invalid";
}
export interface MemberAccess { brands: SowindBrandCode[]; group: boolean; crossBrand: boolean }
export function memberAccess(actor: DemoUser): MemberAccess { return actor.role === "HQ_ADMIN" ? { brands: ["gp", "un"], group: true, crossBrand: true } : { brands: [], group: false, crossBrand: false }; }
export interface DashboardQuery {
  range: DateRange;
  distributorId: string;
  brand: MemberBrandScope;
  actor: DemoUser;
  access?: MemberAccess;
  productBrand?: string;
  productCategory?: string;
  productId?: string;
  planId?: string;
  subscriptionStatus?: CustomerSubscriptionStatus | "ALL";
  renewalStage?: RenewalStage | "ALL";
}
export interface RowGroup<T> { key: string; label: string; rows: T[] }
function partition<T>(rows: T[], keys: string[], classify: (row: T) => string, labels: Record<string, string>): RowGroup<T>[] {
  return keys.map((key) => ({ key, label: labels[key] ?? key, rows: rows.filter((row) => classify(row) === key) }));
}
export interface DealStageDurationRecord {
  id: string;
  deal: Deal;
  stage: Deal["stage"];
  enteredAt: string;
  exitedAt: string | null;
  durationMs: number;
  isCurrent: boolean;
}
export interface ProductPerformanceRow {
  key: string;
  label: string;
  productId: string | null;
  relations: DealProduct[];
  deals: Deal[];
  open: Deal[];
  won: Deal[];
  lost: Deal[];
}
export interface SubscriptionPerformanceRow {
  key: string;
  label: string;
  subscriptions: CustomerSubscription[];
  active: CustomerSubscription[];
  suspended: CustomerSubscription[];
  expired: CustomerSubscription[];
}
const uniqueById = <T extends { id: string }>(rows: T[]) => [...new Map(rows.map((row) => [row.id, row])).values()];
const productMatches = (sales: CrmState, query: DashboardQuery, productId: string, planId?: string | null) => {
  const productRaw = sales.products.find((item) => item.id === productId);
  if (!productRaw) return !query.productBrand && !query.productCategory && !query.productId && !query.planId;
  const product = normalizeProduct(productRaw);
  return (!query.productBrand || product.brand === query.productBrand)
    && (!query.productCategory || product.category === query.productCategory)
    && (!query.productId || product.id === query.productId)
    && (!query.planId || planId === query.planId);
};
function groupProductPerformance(sales: CrmState, relations: DealProduct[], deals: Deal[]): ProductPerformanceRow[] {
  const dealMap = new Map(deals.map((deal) => [deal.id, deal]));
  const keys = [...new Set(relations.map((item) => item.productId))];
  return keys.map((productId) => {
    const product = sales.products.find((item) => item.id === productId);
    const selected = relations.filter((item) => item.productId === productId);
    const linkedDeals = uniqueById(selected.map((item) => dealMap.get(item.dealId)).filter((item): item is Deal => Boolean(item)));
    return { key: productId, label: product?.name || `无法解析的产品 · ${productId}`, productId: product ? productId : null, relations: selected, deals: linkedDeals, open: linkedDeals.filter((item) => openStages.includes(item.stage)), won: linkedDeals.filter((item) => item.stage === "WON"), lost: linkedDeals.filter((item) => item.stage === "LOST") };
  }).sort((left, right) => right.deals.length - left.deals.length || left.label.localeCompare(right.label));
}
export function buildDashboard(sales: CrmState, members: MemberOperationsState, query: DashboardQuery) {
  const { range, actor } = query;
  const notFuture = (date: unknown) => !Number.isFinite(parseCreatedAt(date)) || parseCreatedAt(date) <= range.now;
  const salesScope = <T extends { distributorId: string }>(rows: T[]) => authorizedSales(rows, actor).filter((row) => query.distributorId === "all" || row.distributorId === query.distributorId);
  const leads = salesScope(sales.leads), deals = salesScope(sales.deals), tasks = salesScope(sales.tasks);
  const leadCohort = cohort(leads, (row) => row.createdAt, range), dealCohort = cohort(deals, (row) => row.createdAt, range);
  const currentDeals = deals.filter((row) => notFuture(row.createdAt));
  const openDeals = currentDeals.filter((row) => openStages.includes(row.stage));
  const overdueTasks = tasks.filter((row) => row.status === "OPEN" && Number.isFinite(parseCreatedAt(row.dueAt)) && parseCreatedAt(row.dueAt) < range.now);
  const conversion = confirmedConversions(leadCohort.rows, currentDeals, authorizedSales(sales.leads, actor), authorizedSales(sales.deals, actor));
  const leadStatuses = partition(leadCohort.rows, Object.keys(leadLabels), (row) => leadLabels[row.status] ? row.status : "UNKNOWN", leadLabels);
  const currentStages = partition(openDeals, openStages, (row) => row.stage, stageLabels);
  const unknownDeals = currentDeals.filter((row) => dealOutcome(row) === "UNKNOWN");
  const outcomes = partition(dealCohort.rows, ["OPEN", "WON", "LOST", "UNKNOWN"], dealOutcome, { OPEN: "进行中", WON: "当前赢单", LOST: "当前输单", UNKNOWN: "未知阶段" });
  const visibleDealIds = new Set(currentDeals.map((item) => item.id));
  const histories = (sales.dealHistories || []).filter((item) => visibleDealIds.has(item.dealId));
  const stageDurationRecords: DealStageDurationRecord[] = currentDeals.flatMap((deal) => calculateDealStageDuration(deal, histories, new Date(range.now).toISOString()).flatMap((duration, index) => duration.durationMs === null || !duration.enteredAt || duration.historyIncomplete ? [] : [{ id: `${deal.id}:${duration.stage}:${index}`, deal, stage: duration.stage, enteredAt: duration.enteredAt, exitedAt: duration.exitedAt, durationMs: duration.durationMs, isCurrent: duration.isCurrent }]));
  const stageHistoryCompleteDeals = currentDeals.filter((deal) => {
    const rows = histories.filter((item) => item.dealId === deal.id);
    return rows.some((item) => item.recordType === "CREATED") && calculateDealStageDuration(deal, rows, new Date(range.now).toISOString()).every((item) => !item.historyIncomplete && item.durationMs !== null);
  });
  const stageHistoryIncompleteDeals = currentDeals.filter((deal) => !stageHistoryCompleteDeals.some((item) => item.id === deal.id));
  const stageDurations = Object.keys(stageLabels).filter((stage) => stage !== "UNKNOWN").map((stage) => {
    const records = stageDurationRecords.filter((item) => item.stage === stage);
    const current = records.filter((item) => item.isCurrent);
    return { key: stage, label: stageLabels[stage], records, current, averageMs: records.length ? Math.round(records.reduce((sum, item) => sum + item.durationMs, 0) / records.length) : null };
  });
  const terminalEvents = histories.filter((item) => item.recordType === "UPDATED" && item.changedFields.includes("stage") && ["WON", "LOST"].includes(item.stage) && Number.isFinite(parseCreatedAt(item.createdAt)) && parseCreatedAt(item.createdAt) <= range.now);
  const terminalEventCohort = cohort(terminalEvents, (item) => item.createdAt, range);
  const wonEvents = terminalEventCohort.rows.filter((item) => item.stage === "WON");
  const lostEvents = terminalEventCohort.rows.filter((item) => item.stage === "LOST");
  const terminalTrend = dateBuckets(range).map((bucket) => ({ ...bucket, won: wonEvents.filter((item) => parseCreatedAt(item.createdAt) >= bucket.start && parseCreatedAt(item.createdAt) < bucket.end), lost: lostEvents.filter((item) => parseCreatedAt(item.createdAt) >= bucket.start && parseCreatedAt(item.createdAt) < bucket.end) }));
  const ownerPerformance = sales.users.filter((user) => actor.role === "HQ_ADMIN" || user.distributorId === actor.distributorId).map((user) => {
    const owned = currentDeals.filter((deal) => deal.ownerId === user.id);
    const ownedIds = new Set(owned.map((deal) => deal.id));
    const ownerStageRecords = stageDurationRecords.filter((item) => item.isCurrent && ownedIds.has(item.deal.id));
    return { key: user.id, label: user.name, deals: owned, open: owned.filter((deal) => openStages.includes(deal.stage)), wonEvents: wonEvents.filter((event) => ownedIds.has(event.dealId)), lostEvents: lostEvents.filter((event) => ownedIds.has(event.dealId)), tasks: tasks.filter((task) => task.ownerId === user.id && task.status === "OPEN"), averageCurrentStageMs: ownerStageRecords.length ? Math.round(ownerStageRecords.reduce((sum, item) => sum + item.durationMs, 0) / ownerStageRecords.length) : null };
  }).filter((row) => row.deals.length || row.tasks.length).sort((left, right) => right.open.length - left.open.length || left.label.localeCompare(right.label));

  const allDealProducts = selectDealProducts(sales).filter((item) => visibleDealIds.has(item.dealId));
  const dealProducts = allDealProducts.filter((item) => productMatches(sales, query, item.productId, item.planId));
  const productLinkedDeals = uniqueById(dealProducts.map((item) => currentDeals.find((deal) => deal.id === item.dealId)).filter((item): item is Deal => Boolean(item)));
  const productPerformance = groupProductPerformance(sales, dealProducts, currentDeals);
  const planPerformance = [...new Set(dealProducts.map((item) => `${item.productId}:${item.planId || "UNCONFIGURED"}`))].map((key) => {
    const [productId, planId] = key.split(":"); const productRaw = sales.products.find((item) => item.id === productId); const product = productRaw ? normalizeProduct(productRaw) : undefined; const selected = dealProducts.filter((item) => item.productId === productId && (item.planId || "UNCONFIGURED") === planId); const linkedDeals = uniqueById(selected.map((item) => currentDeals.find((deal) => deal.id === item.dealId)).filter((item): item is Deal => Boolean(item)));
    return { key, label: `${product?.name || productId} / ${planId === "UNCONFIGURED" ? "待配置版本" : product?.plans.find((item) => item.id === planId)?.name || `无法解析版本 · ${planId}`}`, relations: selected, deals: linkedDeals, open: linkedDeals.filter((item) => openStages.includes(item.stage)), won: linkedDeals.filter((item) => item.stage === "WON"), lost: linkedDeals.filter((item) => item.stage === "LOST") };
  }).sort((left, right) => right.deals.length - left.deals.length || left.label.localeCompare(right.label));
  const productAddons = sales.products.flatMap((productRaw) => { const product = normalizeProduct(productRaw); return product.capabilities.map((capability) => { const selected = dealProducts.filter((item) => item.productId === product.id && item.capabilityIds.includes(capability.id)); const linkedDeals = uniqueById(selected.map((item) => currentDeals.find((deal) => deal.id === item.dealId)).filter((item): item is Deal => Boolean(item))); return { key: `${product.id}:${capability.id}`, label: `${product.name} / ${capability.name}`, relations: selected, deals: linkedDeals, open: linkedDeals.filter((item) => openStages.includes(item.stage)), won: linkedDeals.filter((item) => item.stage === "WON"), lost: linkedDeals.filter((item) => item.stage === "LOST") }; }); }).filter((row) => row.deals.length).sort((left, right) => right.deals.length - left.deals.length || left.label.localeCompare(right.label));
  const productCombinations = currentDeals.map((deal) => { const ids = [...new Set(dealProducts.filter((item) => item.dealId === deal.id).map((item) => item.productId))].sort(); return { deal, ids }; }).filter((item) => item.ids.length > 1).reduce<Array<{ key: string; label: string; deals: Deal[] }>>((rows, item) => { const key = item.ids.join("+"); const existing = rows.find((row) => row.key === key); if (existing) existing.deals.push(item.deal); else rows.push({ key, label: item.ids.map((id) => sales.products.find((product) => product.id === id)?.name || id).join(" + "), deals: [item.deal] }); return rows; }, []).sort((left, right) => right.deals.length - left.deals.length || left.label.localeCompare(right.label));

  const visibleSubscriptions = salesScope(sales.customerSubscriptions || []);
  const subscriptions = visibleSubscriptions.filter((item) => productMatches(sales, query, item.productId, item.planId)).filter((item) => !query.subscriptionStatus || query.subscriptionStatus === "ALL" || effectiveCustomerSubscriptionStatus(item, new Date(range.now).toISOString()) === query.subscriptionStatus).filter((item) => !query.renewalStage || query.renewalStage === "ALL" || item.renewalStage === query.renewalStage);
  const subscriptionStatuses = partition(subscriptions, ["DRAFT", "ACTIVE", "SUSPENDED", "EXPIRED", "CANCELED"], (item) => effectiveCustomerSubscriptionStatus(item, new Date(range.now).toISOString()), { DRAFT: "草稿", ACTIVE: "有效", SUSPENDED: "暂停", EXPIRED: "已到期", CANCELED: "已取消" });
  const subscriptionProducts: SubscriptionPerformanceRow[] = [...new Set(subscriptions.map((item) => item.productId))].map((productId) => { const rows = subscriptions.filter((item) => item.productId === productId); const product = sales.products.find((item) => item.id === productId); return { key: productId, label: product?.name || `无法解析的产品 · ${productId}`, subscriptions: rows, active: rows.filter((item) => effectiveCustomerSubscriptionStatus(item, new Date(range.now).toISOString()) === "ACTIVE"), suspended: rows.filter((item) => effectiveCustomerSubscriptionStatus(item, new Date(range.now).toISOString()) === "SUSPENDED"), expired: rows.filter((item) => effectiveCustomerSubscriptionStatus(item, new Date(range.now).toISOString()) === "EXPIRED") }; }).sort((left, right) => right.subscriptions.length - left.subscriptions.length || left.label.localeCompare(right.label));
  const subscriptionPlans = [...new Set(subscriptions.map((item) => `${item.productId}:${item.planId}`))].map((key) => { const [productId, planId] = key.split(":"); const productRaw = sales.products.find((item) => item.id === productId); const product = productRaw ? normalizeProduct(productRaw) : undefined; const rows = subscriptions.filter((item) => item.productId === productId && item.planId === planId); return { key, label: `${product?.name || productId} / ${product?.plans.find((item) => item.id === planId)?.name || `无法解析版本 · ${planId}`}`, subscriptions: rows, active: rows.filter((item) => effectiveCustomerSubscriptionStatus(item, new Date(range.now).toISOString()) === "ACTIVE"), expired: rows.filter((item) => effectiveCustomerSubscriptionStatus(item, new Date(range.now).toISOString()) === "EXPIRED") }; }).sort((left, right) => right.subscriptions.length - left.subscriptions.length || left.label.localeCompare(right.label));
  const activationCohort = cohort(subscriptions.filter((item) => item.activatedAt), (item) => item.activatedAt, range);
  const activationTrend = dateBuckets(range).map((bucket) => ({ ...bucket, subscriptions: activationCohort.rows.filter((item) => parseCreatedAt(item.activatedAt) >= bucket.start && parseCreatedAt(item.activatedAt) < bucket.end) }));
  const activeExpiring = subscriptions.filter((item) => effectiveCustomerSubscriptionStatus(item, new Date(range.now).toISOString()) === "ACTIVE" && item.expiresAt && Number.isFinite(parseCreatedAt(item.expiresAt)) && parseCreatedAt(item.expiresAt) >= range.now);
  const expiryBands = [{ key: "30", label: "未来 30 天", start: 0, end: 30, includeStart: true }, { key: "60", label: "31–60 天", start: 30, end: 60, includeStart: false }, { key: "90", label: "61–90 天", start: 60, end: 90, includeStart: false }].map((band) => ({ ...band, rows: activeExpiring.filter((item) => { const days = (parseCreatedAt(item.expiresAt) - range.now) / DAY; return (band.includeStart ? days >= band.start : days > band.start) && days <= band.end; }) }));
  const renewalStages = partition(subscriptions, ["NOT_STARTED", "CONTACTED", "PROPOSAL", "RENEWED", "NOT_RENEWING"], (item) => item.renewalStage, { NOT_STARTED: "未开始", CONTACTED: "已联系", PROPOSAL: "已提案", RENEWED: "已续费", NOT_RENEWING: "不续费" });
  const sourcedSubscriptions = subscriptions.filter((item) => item.sourceDealProductId && item.sourceDealId && visibleDealIds.has(item.sourceDealId));
  const wonDealProducts = dealProducts.filter((item) => currentDeals.some((deal) => deal.id === item.dealId && deal.stage === "WON"));
  const sourcedIds = new Set(sourcedSubscriptions.map((item) => item.sourceDealProductId));
  const dealToSubscription = { wonDeals: currentDeals.filter((item) => item.stage === "WON"), wonDealProducts, sourcedSubscriptions, draftSubscriptions: sourcedSubscriptions.filter((item) => item.status === "DRAFT"), activeSubscriptions: sourcedSubscriptions.filter((item) => effectiveCustomerSubscriptionStatus(item, new Date(range.now).toISOString()) === "ACTIVE"), missingDealProducts: wonDealProducts.filter((item) => !sourcedIds.has(item.id)) };
  const access = query.access ?? memberAccess(actor);
  const authorizedUsers = members.brandUsers.filter((row) => access.brands.includes(row.brand));
  const authorizedIntents = members.purchaseIntents.filter((row) => access.brands.includes(row.brand));
  const brandFilter = <T extends { brand: SowindBrandCode }>(rows: T[]) => rows.filter((row) => query.brand === "ALL" || row.brand === query.brand);
  const users = brandFilter(authorizedUsers), allIntents = brandFilter(authorizedIntents);
  const intents = allIntents.filter((row) => notFuture(row.created_at));
  const effectiveUsers = users.filter((row) => row.is_deleted === 0 && notFuture(row.created_at));
  const unknownDeletion = users.filter((row) => row.is_deleted !== 0 && row.is_deleted !== 1);
  const userCohort = cohort(users.filter((row) => row.is_deleted === 0), (row) => row.created_at, range), intentCohort = cohort(allIntents, (row) => row.created_at, range);
  const userDateCoverage = cohort(users, (row) => row.created_at, range);
  if (users.length > 0 && users.every((row) => row.is_deleted !== 0 && row.is_deleted !== 1)) userCohort.available = false;
  const visibleCustomers = access.group ? members.customers.filter((row, index, all) => notFuture(row.created_at) && all.findIndex((other) => other.id === row.id) === index) : [];
  const selectedCustomerIds = new Set(effectiveUsers.map((row) => row.customer_id).filter((id): id is string => id !== null));
  const customers = query.brand === "ALL" && access.crossBrand && access.brands.length === 2 ? visibleCustomers : visibleCustomers.filter((row) => selectedCustomerIds.has(row.id));
  const noCustomer = effectiveUsers.filter((row) => row.customer_id === null);
  const invalidCustomer = effectiveUsers.filter((row) => row.customer_id !== null && access.group && !visibleCustomers.some((customer) => customer.id === row.customer_id));
  const unlinkedIntents = intents.filter((row) => row.user_id === null);
  const syncGroups = partition(intents, ["pending", "anomaly", "success", "inconsistent", "unknown"], hqCategory, hqLabels);
  const syncAnomalies = intents.filter((row) => hqCategory(row) === "anomaly");
  const associations = partition(intentCohort.rows, ["linked", "unlinked", "invalid"], (row) => association(row, authorizedUsers.filter((user) => notFuture(user.created_at))), { linked: "关联有效同品牌会员", unlinked: "未关联会员（待核查）", invalid: "关联不可用 / 待核验" });
  const showGroupRelationship = access.group && access.crossBrand && access.brands.length === 2 && query.brand === "ALL";
  const groupRelationships: RowGroup<SowindCustomer>[] = showGroupRelationship ? partition(visibleCustomers, ["gp", "un", "both", "none"], (customer) => {
    const brands = new Set(authorizedUsers.filter((user) => user.is_deleted === 0 && notFuture(user.created_at) && user.customer_id === customer.id).map((user) => user.brand));
    return brands.size === 2 ? "both" : brands.has("gp") ? "gp" : brands.has("un") ? "un" : "none";
  }, { gp: `仅 ${brandScopeLabels.gp}`, un: `仅 ${brandScopeLabels.un}`, both: `${brandScopeLabels.gp} + ${brandScopeLabels.un}`, none: "暂无有效品牌关联" }) : [];
  const brandComparison = access.brands.filter((brand) => query.brand === "ALL" || brand === query.brand).map((brand) => {
    const current = effectiveUsers.filter((row) => row.brand === brand), currentIntents = intents.filter((row) => row.brand === brand);
    const brandUsers = users.filter((row) => row.brand === brand);
    const currentAvailable = brandUsers.length === 0 || brandUsers.some((row) => row.is_deleted === 0 || row.is_deleted === 1);
    const newUsers = cohort(brandUsers.filter((row) => row.is_deleted === 0), (row) => row.created_at, range);
    if (!currentAvailable) newUsers.available = false;
    return { brand, current, currentAvailable, newUsers, newIntents: cohort(allIntents.filter((row) => row.brand === brand), (row) => row.created_at, range), unlinked: currentIntents.filter((row) => row.user_id === null), anomalies: currentIntents.filter((row) => hqCategory(row) === "anomaly") };
  });
  const merchandise = new Map<string, RowGroup<SowindPurchaseIntent>>();
  intentCohort.rows.forEach((row) => {
    const sku = row.product_sku?.trim(), model = row.model?.trim();
    const key = JSON.stringify([row.brand, sku ? "sku" : model ? "model" : "empty", sku || model || ""]);
    const label = `${brandScopeLabels[row.brand]} · ${sku || model || "未填写商品"}${sku ? "（SKU）" : model ? "（型号）" : ""}`;
    merchandise.set(key, { key, label, rows: [...(merchandise.get(key)?.rows ?? []), row] });
  });
  const trend = dateBuckets(range).map((bucket) => ({ ...bucket,
    leads: leadCohort.rows.filter((row) => parseCreatedAt(row.createdAt) >= bucket.start && parseCreatedAt(row.createdAt) < bucket.end),
    deals: dealCohort.rows.filter((row) => parseCreatedAt(row.createdAt) >= bucket.start && parseCreatedAt(row.createdAt) < bucket.end),
    users: userCohort.rows.filter((row) => parseCreatedAt(row.created_at) >= bucket.start && parseCreatedAt(row.created_at) < bucket.end),
    intents: intentCohort.rows.filter((row) => parseCreatedAt(row.created_at) >= bucket.start && parseCreatedAt(row.created_at) < bucket.end),
  }));
  const analysis = (key: string, label: string, selectedLeads: Lead[], selectedDeals: Deal[]) => ({ key, label, leads: selectedLeads, deals: selectedDeals, won: selectedDeals.filter((row) => row.stage === "WON"), lost: selectedDeals.filter((row) => row.stage === "LOST") });
  const distributors = sales.distributors.filter((row) => (actor.role === "HQ_ADMIN" || row.id === actor.distributorId) && (query.distributorId === "all" || row.id === query.distributorId)).map((row) => analysis(row.id, row.name, leadCohort.rows.filter((lead) => lead.distributorId === row.id), dealCohort.rows.filter((deal) => deal.distributorId === row.id)));
  const products = sales.products.map((row) => analysis(row.id, row.name, leadCohort.rows.filter((lead) => lead.standardProductIds?.includes(row.id) || lead.productInterest.includes(row.id) || lead.productInterest.includes(row.name)), dealCohort.rows.filter((deal) => deal.productId === row.id)));
  const addons = sales.products.flatMap((product) => product.capabilities.map((capability) => ({ key: `${product.id}:${capability.id}`, label: `${product.name} / ${capability.name}`, deals: dealCohort.rows.filter((deal) => deal.productId === product.id && deal.capabilityIds.includes(capability.id)), won: dealCohort.rows.filter((deal) => deal.productId === product.id && deal.capabilityIds.includes(capability.id) && deal.stage === "WON") })));
  return { query, access, leads, deals, tasks, leadCohort, dealCohort, openDeals, overdueTasks, conversion, leadStatuses, currentStages, unknownDeals, outcomes, histories, stageDurationRecords, stageHistoryCompleteDeals, stageHistoryIncompleteDeals, stageDurations, terminalEventCohort, wonEvents, lostEvents, terminalTrend, ownerPerformance, allDealProducts, dealProducts, productLinkedDeals, productPerformance, planPerformance, productAddons, productCombinations, subscriptions, subscriptionStatuses, subscriptionProducts, subscriptionPlans, activationCohort, activationTrend, expiryBands, renewalStages, dealToSubscription, users, effectiveUsers, unknownDeletion, userCohort, userDateCoverage, intentCohort, intents, customers, noCustomer, invalidCustomer, unlinkedIntents, syncGroups, syncAnomalies, associations, groupRelationships, brandComparison, merchandise: [...merchandise.values()], trend, distributors, products, addons };
}
export type DashboardSnapshot = ReturnType<typeof buildDashboard>;
/** Distributor Performance is current stock, unlike the Dashboard creation cohort. */
export function buildCurrentDistributorMetrics(sales: CrmState, actor: DemoUser, distributorId: string, now: number) {
  const visibleLeads = authorizedSales(sales.leads, actor), visibleDeals = authorizedSales(sales.deals, actor);
  const current = <T extends { distributorId: string; createdAt: string }>(rows: T[]) => rows.filter((row) => row.distributorId === distributorId && (!Number.isFinite(parseCreatedAt(row.createdAt)) || parseCreatedAt(row.createdAt) <= now));
  const leads = current(visibleLeads), deals = current(visibleDeals);
  const conversion = confirmedConversions(leads, deals, visibleLeads, visibleDeals);
  return { leads, deals, conversion, conversionRate: ratio(conversion.confirmed.length, leads.length), winRate: winRate(deals), openDeals: deals.filter((deal) => dealOutcome(deal) === "OPEN"), wonDeals: deals.filter((deal) => dealOutcome(deal) === "WON") };
}
export type DashboardRecord = Lead | Deal | CrmTask | DealHistory | DealProduct | CustomerSubscription | SowindBrandUser | SowindPurchaseIntent | SowindCustomer;
export type RecordKind = "lead" | "deal" | "task" | "history" | "dealProduct" | "subscription" | "user" | "intent" | "customer";
export function recordLabel(row: DashboardRecord): string {
  if ("name" in row && row.name) return row.name;
  if ("title" in row) return row.title;
  if ("dealId" in row && "productId" in row) return `${row.dealId} / ${row.productId}`;
  if ("productId" in row && "planId" in row) return `${row.productNameSnapshot || row.productId} / ${row.planNameSnapshot || row.planId}`;
  if ("dealId" in row && "recordType" in row) return `${row.dealId} / ${stageLabels[row.stage] || row.stage}`;
  return row.id;
}
