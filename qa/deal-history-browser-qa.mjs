import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [], failedRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
page.on("requestfailed", (request) => failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`));
const sales = () => page.evaluate(() => JSON.parse(localStorage.getItem("kivisense-crm-standalone-sales-v2")));

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();
  await page.goto(`${base}/#deals/deal-1`, { waitUntil: "networkidle" });

  let state = await sales();
  const deal = state.deals.find((item) => item.id === "deal-1");
  assert.ok(deal, "deal-1 missing");
  await page.getByRole("tab", { name: "历史记录", exact: true }).click();
  await page.getByText("商机历史", { exact: true }).waitFor();
  state = await sales();
  assert.equal(state.dealHistories.filter((item) => item.dealId === deal.id && item.recordType === "BASELINE").length, 1, "legacy Deal baseline was not created exactly once");
  await page.getByText("历史从系统基线开始", { exact: false }).waitFor();
  await page.getByRole("columnheader", { name: "停留时长", exact: true }).waitFor();

  const nextStage = deal.stage === "DISCOVERY" ? "方案阶段" : "需求确认";
  await page.getByLabel("商机阶段").first().click();
  await page.getByRole("option", { name: nextStage, exact: true }).click();
  state = await sales();
  const updatedHistories = state.dealHistories.filter((item) => item.dealId === deal.id && item.recordType === "UPDATED");
  assert.equal(updatedHistories.length, 1, "stage update should create one core snapshot");
  assert.ok(updatedHistories[0].changedFields.includes("stage"));
  assert.ok(state.dealFieldHistories.some((item) => item.dealId === deal.id && item.field === "stage"), "stage field history missing");
  assert.ok(state.dealFieldHistories.some((item) => item.dealId === deal.id && item.field === "probability"), "derived probability field history missing");

  await page.getByRole("button", { name: "追踪设置", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "商机字段历史追踪" });
  await dialog.waitFor();
  const switches = dialog.getByRole("switch");
  for (const index of [1, 3, 4, 5, 6, 7, 8]) {
    const control = switches.nth(index);
    if (await control.isChecked()) await control.click();
  }
  await dialog.getByRole("button", { name: "保存", exact: true }).click();
  state = await sales();
  assert.deepEqual(state.dealHistoryTrackingSettings.trackedFields, ["ownerId"], "HQ tracking configuration was not persisted");
  await page.goto(`${base}/#settings`, { waitUntil: "networkidle" });
  await page.getByText("商机字段历史追踪", { exact: true }).waitFor();
  assert.equal(await page.getByRole("switch", { name: "追踪负责人", exact: true }).isChecked(), true, "settings page did not reflect persisted history tracking");
  await page.goto(`${base}/#deals/deal-1`, { waitUntil: "networkidle" });

  const oldHistoryCount = state.dealHistories.length;
  const oldFieldCount = state.dealFieldHistories.length;
  const ownerSelect = page.getByLabel("商机负责人").first();
  await ownerSelect.click();
  const ownerOptions = page.getByRole("option");
  const optionCount = await ownerOptions.count();
  const currentOwnerName = state.users.find((item) => item.id === deal.ownerId)?.name;
  let changedOwner = false;
  for (let index = 0; index < optionCount; index += 1) {
    const option = ownerOptions.nth(index); const name = (await option.innerText()).trim();
    if (name && name !== currentOwnerName) { await option.click(); changedOwner = true; break; }
  }
  assert.equal(changedOwner, true, "no alternate owner available");
  state = await sales();
  assert.equal(state.dealHistories.length, oldHistoryCount, "owner-only update created a core snapshot");
  assert.equal(state.dealFieldHistories.length, oldFieldCount + 1, "owner update did not create exactly one field fact");
  assert.equal(state.dealFieldHistories[0].field, "ownerId");

  await page.reload({ waitUntil: "networkidle" });
  state = await sales();
  assert.equal(state.dealHistories.filter((item) => item.dealId === deal.id && item.recordType === "BASELINE").length, 1, "reload duplicated baseline");
  await page.getByRole("tab", { name: "历史记录", exact: true }).click();
  await page.getByText("EN", { exact: true }).click();
  await page.getByRole("tab", { name: "History", exact: true }).click();
  await page.getByText("Opportunity History", { exact: true }).waitFor();
  await page.getByRole("columnheader", { name: "Old Value", exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", baselineIdempotent: true, stageSnapshot: true, fieldFacts: true, hqConfig: true, ownerOnlyNoCoreSnapshot: true, bilingual: true, mobileOverflow: 0 }, null, 2)}\n`);
} finally { await browser.close(); }
