import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:4173";
const salesKey = "kivisense-crm-standalone-sales-v2";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [], failedRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
page.on("requestfailed", (request) => failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`));

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense"); await page.getByRole("button", { name: "登录", exact: true }).click(); await page.locator(".app-shell").waitFor();
  await page.goto(`${base}/#dashboard`, { waitUntil: "networkidle" }); await page.getByRole("heading", { name: "销售概览", exact: true }).waitFor();

  for (const heading of ["本期新增", "当前待处理", "销售分析", "产品分析", "订阅分析", "商机阶段停留分析", "产品表现分析", "当前订阅概览"]) await page.getByRole("heading", { name: heading, exact: true }).waitFor();
  await page.getByRole("heading", { name: /订阅转化/ }).waitFor();
  await page.getByRole("heading", { name: /新增.*趋势/ }).first().waitFor();
  for (const filter of ["产品品牌", "产品分类", "产品", "产品版本", "订阅状态", "续费阶段"]) assert.equal(await page.getByRole("combobox", { name: filter, exact: true }).count(), 1, `${filter} filter missing`);

  const newBusinessPanel = page.locator(".dashboard-panel").filter({ has: page.getByRole("heading", { name: "本期新增", exact: true }) }).first(); const leadMetric = newBusinessPanel.locator(".overview-metric").first().locator(".dashboard-number"); const leadBefore = await leadMetric.textContent();
  const productFilter = page.getByRole("combobox", { name: "产品", exact: true }); await productFilter.click(); const productOption = page.getByRole("option").nth(1); if (await productOption.count()) await productOption.click();
  assert.equal(await leadMetric.textContent(), leadBefore, "product filter changed the Lead KPI");

  const subscriptionTotal = page.getByRole("button", { name: "当前订阅总数：查看明细", exact: true }); await subscriptionTotal.click(); const sheet = page.getByRole("dialog", { name: "当前订阅总数" }); await sheet.waitFor(); await sheet.getByText("只读，不修改业务记录", { exact: false }).waitFor(); await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "可计算阶段历史：查看明细", exact: true }).click(); await page.getByRole("dialog", { name: "可计算阶段历史" }).waitFor(); await page.keyboard.press("Escape");

  const bodyText = await page.locator("main").textContent();
  for (const forbidden of ["Pipeline Amount", "Weighted Forecast", "ARR", "MRR", "Revenue", "成交金额", "订阅金额"]) assert.equal(bodyText.includes(forbidden), false, `forbidden metric shown: ${forbidden}`);

  await page.getByText("EN", { exact: true }).click(); await page.getByRole("heading", { name: "Sales Performance", exact: true }).waitFor(); await page.getByRole("heading", { name: "Product Performance", exact: true }).waitFor(); await page.getByRole("heading", { name: "Subscription Performance", exact: true }).waitFor(); const analyticsEnglish = (await page.locator(".dashboard-analysis-section").allTextContents()).join(" "); assert.equal(/[\u3400-\u9fff]/u.test(analyticsEnglish), false, `Analytics section contains untranslated Chinese: ${analyticsEnglish.match(/[\u3400-\u9fff]{2,}/gu)?.slice(0, 12).join(", ")}`);

  const persisted = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), salesKey); const viewer = persisted.users.find((item) => item.role !== "HQ_ADMIN" && item.status !== "INACTIVE"); assert.ok(viewer, "Distributor user fixture missing");
  await page.evaluate(([key, userId]) => { const data = JSON.parse(localStorage.getItem(key)); const user = data.users.find((item) => item.id === userId); user.role = "VIEWER"; data.currentUserId = userId; localStorage.setItem(key, JSON.stringify(data)); }, [salesKey, viewer.id]); await page.reload({ waitUntil: "networkidle" }); await page.getByRole("heading", { name: /Sales Overview|销售概览/ }).waitFor();
  const state = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), salesKey); const expectedSubscriptionIds = new Set(state.customerSubscriptions.filter((item) => item.distributorId === viewer.distributorId).map((item) => item.id)); const viewerSubscriptionMetric = page.locator(".overview-metric").filter({ hasText: /Current Subscriptions|当前订阅总数/ }).first().locator(".dashboard-number"); await viewerSubscriptionMetric.click(); const visibleIds = await page.locator(".dashboard-record-id").allTextContents(); assert.ok(visibleIds.every((id) => expectedSubscriptionIds.has(id.trim())), "Viewer subscription drilldown escaped distributor scope"); await page.keyboard.press("Escape");

  for (const [width, height] of [[1440, 1000], [1280, 800], [390, 844]]) { await page.setViewportSize({ width, height }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), `${width}px document overflow`); }
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`); assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", existingDashboardPreserved: true, stageCoverage: true, productAnalytics: true, subscriptionAnalytics: true, sharedFilters: true, drilldown: true, viewerScope: true, bilingual: true, monetaryMetrics: false, mobileOverflow: 0 }, null, 2)}\n`);
} finally { await browser.close(); }
