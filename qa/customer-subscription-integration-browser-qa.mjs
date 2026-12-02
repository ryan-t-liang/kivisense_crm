import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:4173";
const storageKey = "kivisense-crm-standalone-sales-v2";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [], failedRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
page.on("requestfailed", (request) => failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`));
const sales = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense"); await page.getByRole("button", { name: "登录", exact: true }).click(); await page.locator(".app-shell").waitFor();
  let state = await sales(); const wonDeal = state.deals.find((item) => item.stage === "WON" && item.organizationId); const openDeal = state.deals.find((item) => !["WON", "LOST"].includes(item.stage) && item.organizationId); assert.ok(wonDeal, "Won Deal fixture missing"); assert.ok(openDeal, "open Deal fixture missing");
  await page.goto(`${base}/#deals/${openDeal.id}`, { waitUntil: "networkidle" }); await page.getByRole("tab", { name: "商机产品", exact: true }).click(); assert.equal(await page.getByRole("button", { name: "生成订阅草稿", exact: true }).isDisabled(), true, "non-Won Deal can generate drafts"); await page.getByText("商机赢单后才可以生成订阅草稿。", { exact: true }).waitFor();
  await page.goto(`${base}/#deals/${wonDeal.id}`, { waitUntil: "networkidle" }); await page.getByRole("tab", { name: "商机产品", exact: true }).click();
  const productsPanel = page.locator('[role="tabpanel"]:visible').filter({ hasText: "订阅生成" });
  await productsPanel.getByRole("button", { name: "编辑", exact: true }).first().click();
  const productDialog = page.getByRole("dialog", { name: "编辑商机产品" }); await productDialog.waitFor();
  const planCombo = productDialog.getByRole("combobox", { name: "编辑销售版本", exact: true }); await planCombo.click(); const annualOption = page.getByRole("option", { name: /Personal|Advanced|Enterprise/ }).first(); if (await annualOption.count()) await annualOption.click(); else await page.getByRole("option").first().click(); await productDialog.getByRole("button", { name: "保存", exact: true }).click();
  state = await sales(); const relation = state.dealProducts.find((item) => item.dealId === wonDeal.id); assert.ok(relation?.planId, "DealProduct plan was not confirmed");

  await productsPanel.getByRole("button", { name: "生成订阅草稿", exact: true }).click();
  const preview = page.getByRole("dialog", { name: "生成订阅草稿" }); await preview.waitFor();
  for (const label of ["总关联数", "可生成", "已生成", "无法生成", "待生成"]) assert.match(await preview.textContent(), new RegExp(label), `Preview missing ${label}`);
  await preview.getByRole("button", { name: "确认生成草稿", exact: true }).click();
  state = await sales(); const draft = state.customerSubscriptions.find((item) => item.sourceDealProductId === relation.id);
  assert.ok(draft, "subscription draft not persisted"); assert.equal(draft.status, "DRAFT"); assert.equal(draft.sourceDealId, wonDeal.id); assert.equal(draft.organizationId, wonDeal.organizationId); assert.deepEqual(draft.capabilityIds, relation.capabilityIds); assert.equal(draft.startedAt, undefined); assert.equal(draft.expiresAt, undefined); assert.equal(draft.activatedAt, null);
  assert.deepEqual(Object.keys(draft).filter((key) => /price|amount|currency|discount|revenue|arr|mrr/i.test(key)), [], "subscription persisted monetary fields");

  await productsPanel.getByRole("button", { name: "生成订阅草稿", exact: true }).click(); const repeated = page.getByRole("dialog", { name: "生成订阅草稿" }); await repeated.waitFor(); assert.match(await repeated.textContent(), /已生成/); assert.equal(await repeated.getByRole("button", { name: "确认生成草稿", exact: true }).isDisabled(), true, "idempotent preview still allows generation"); await repeated.getByRole("button", { name: "取消", exact: true }).click();

  await page.goto(`${base}/#products`, { waitUntil: "networkidle" }); await page.getByText("客户订阅", { exact: true }).last().waitFor();
  for (const label of ["筛选客户组织", "筛选订阅产品", "筛选销售版本", "筛选订阅状态", "筛选续费阶段", "筛选到期日期"]) assert.equal(await page.getByRole("combobox", { name: label }).count(), 1, `${label} missing`);
  let draftRow = page.getByRole("row").filter({ hasText: wonDeal.name }).filter({ hasText: "DRAFT" }); await draftRow.getByRole("button", { name: "编辑", exact: true }).click();
  const editDialog = page.getByRole("dialog", { name: "编辑客户订阅" }); await editDialog.getByRole("button", { name: "服务开始日期", exact: true }).click(); await page.locator('[data-slot="calendar"] button[data-day="2026/12/10"]:visible').click(); const suggestionButton = editDialog.getByRole("button", { name: "采用", exact: true }); assert.equal(await suggestionButton.count(), 1, "annual plan did not offer a calendar-year suggestion"); await suggestionButton.click(); await editDialog.getByRole("button", { name: "保存订阅", exact: true }).click();
  state = await sales(); const dated = state.customerSubscriptions.find((item) => item.id === draft.id); assert.ok(dated.startedAt, "service start was not persisted"); assert.ok(dated.expiresAt, "suggested or entered service end was not persisted");
  draftRow = page.getByRole("row").filter({ hasText: wonDeal.name }).filter({ hasText: "DRAFT" }); await draftRow.getByRole("button", { name: "激活", exact: true }).click();
  state = await sales(); const active = state.customerSubscriptions.find((item) => item.id === draft.id); assert.equal(active.status, "ACTIVE"); assert.equal(active.activatedById, state.currentUserId); assert.ok(active.activatedAt, "activation timestamp missing");
  const activeRow = page.getByRole("row").filter({ hasText: wonDeal.name }); await activeRow.getByRole("button", { name: "续费任务", exact: true }).click(); state = await sales(); assert.equal(state.tasks.filter((task) => task.description.includes(`Renewal subscription: ${draft.id}`)).length, 1, "renewal task was not integrated");

  await page.goto(`${base}/#organizations/${wonDeal.organizationId}`, { waitUntil: "networkidle" }); await page.getByRole("tab", { name: "客户订阅", exact: true }).click(); await page.getByRole("link", { name: wonDeal.name, exact: true }).waitFor();
  await page.goto(`${base}/#products/${draft.productId}`, { waitUntil: "networkidle" }); await page.getByRole("tab", { name: "客户订阅", exact: true }).click(); await page.getByText("购买该产品的客户订阅", { exact: true }).waitFor(); await page.getByRole("link", { name: wonDeal.name, exact: true }).waitFor();

  await page.getByText("EN", { exact: true }).click(); await page.getByRole("tab", { name: "Customer Subscriptions", exact: true }).click().catch(() => {}); await page.getByText("Customers Subscribed to This Product", { exact: true }).waitFor(); await page.getByRole("columnheader", { name: "Source Deal", exact: true }).waitFor();
  await page.evaluate((key) => { const data = JSON.parse(localStorage.getItem(key)); const subscription = data.customerSubscriptions.find((item) => item.sourceDealProductId); data.currentUserId = subscription.ownerId; data.users.find((item) => item.id === subscription.ownerId).role = "VIEWER"; localStorage.setItem(key, JSON.stringify(data)); }, storageKey);
  await page.reload({ waitUntil: "networkidle" }); await page.getByRole("tab", { name: /Customer Subscriptions|客户订阅/ }).click(); const viewerRow = page.getByRole("row").filter({ hasText: wonDeal.name }); assert.equal(await viewerRow.getByRole("button", { name: /Edit|编辑/, exact: true }).isDisabled(), true, "Viewer can edit subscription"); assert.equal(await viewerRow.getByRole("combobox", { name: new RegExp(`(Renewal stage|续费阶段) ${draft.id}`) }).isDisabled(), true, "Viewer can edit renewal stage");

  await page.setViewportSize({ width: 390, height: 844 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`); assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", wonPreview: true, idempotentDrafts: true, sourceMapping: true, addOnsInherited: true, explicitActivation: true, activationAudit: true, renewalTask: true, organizationReverseLookup: true, productReverseLookup: true, bilingual: true, viewerReadOnly: true, monetaryFields: false, mobileOverflow: 0 }, null, 2)}\n`);
} finally { await browser.close(); }
