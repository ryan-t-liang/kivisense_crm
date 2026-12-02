import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:4173";
const storageKey = "kivisense-crm-standalone-sales-v2";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
const failedRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
page.on("requestfailed", (request) => failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`));
const sales = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();
  await page.goto(`${base}/#deals/deal-1`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "商机产品", exact: true }).click();
  await page.getByText("商机产品", { exact: true }).last().waitFor();

  let state = await sales();
  const productCount = state.products.length;
  assert.equal(state.dealProducts, undefined, "fresh legacy state should not be materialized before a write");
  const productsPanel = page.locator('[role="tabpanel"]:visible').filter({ hasText: "商机产品" });
  assert.match(await productsPanel.textContent(), /Kivicube/, "legacy Product row missing");
  assert.match(await productsPanel.textContent(), /待配置版本/, "legacy plan-pending state missing");

  await page.getByRole("button", { name: "添加产品", exact: true }).click();
  const addDialog = page.getByRole("dialog", { name: "添加商机产品" });
  await addDialog.waitFor();
  const kiviviewRow = addDialog.getByRole("row").filter({ hasText: "Kiviview" });
  await kiviviewRow.getByRole("button", { name: "选择", exact: true }).click();
  await addDialog.getByRole("button", { name: "下一步", exact: true }).click();
  await addDialog.getByRole("combobox", { name: "Kiviview 销售版本", exact: true }).waitFor();
  await addDialog.getByRole("button", { name: "下一步", exact: true }).click();
  await addDialog.getByText("确认添加", { exact: true }).first().waitFor();
  await addDialog.getByRole("button", { name: "确认添加", exact: true }).click();

  state = await sales();
  const added = state.dealProducts.find((item) => item.dealId === "deal-1" && item.productId === "product-kiviview");
  assert.ok(added, "new DealProduct was not persisted");
  assert.equal(added.planId, "plan-kvv-growth", "first active Kiviview plan was not selected");
  assert.deepEqual(Object.keys(added).filter((key) => /price|amount|currency|discount|revenue|total/i.test(key)), [], "DealProduct persisted monetary fields");
  assert.ok(state.dealProducts.some((item) => item.dealId === "deal-1" && item.productId === "product-kivicube" && item.planId === null), "legacy Deal relationship was not materialized");
  assert.ok(state.activities.some((item) => item.entityId === "deal-1" && item.title === "商机产品已添加"), "add system Activity missing");
  assert.equal(state.products.length, productCount, "adding a relationship changed the Product catalog");

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "商机产品", exact: true }).click();
  const addedRow = page.getByRole("row").filter({ hasText: "Kiviview" });
  await addedRow.getByText("Growth", { exact: true }).waitFor();
  await addedRow.getByRole("button", { name: "编辑", exact: true }).click();
  const editDialog = page.getByRole("dialog", { name: "编辑商机产品" });
  await editDialog.getByRole("combobox", { name: "编辑销售版本", exact: true }).click();
  await page.getByRole("option", { name: /Enterprise/ }).click();
  await editDialog.getByRole("button", { name: "保存", exact: true }).click();
  state = await sales();
  const edited = state.dealProducts.find((item) => item.id === added.id);
  assert.equal(edited.planId, "plan-kvv-enterprise", "edited plan was not persisted");
  assert.ok(state.activities.some((item) => item.entityId === "deal-1" && item.title === "商机产品已更新"), "edit system Activity missing");

  await page.getByRole("row").filter({ hasText: "Kiviview" }).getByRole("button", { name: "移除", exact: true }).click();
  const removeDialog = page.locator('[role="alertdialog"], [role="dialog"]').filter({ hasText: "移除商机产品？" });
  await removeDialog.waitFor();
  await removeDialog.getByRole("button", { name: "移除", exact: true }).click();
  state = await sales();
  assert.equal(state.dealProducts.some((item) => item.id === added.id), false, "removed DealProduct remained persisted");
  assert.equal(state.products.length, productCount, "removing a relationship changed the Product catalog");
  assert.ok(state.activities.some((item) => item.entityId === "deal-1" && item.title === "商机产品已移除"), "remove system Activity missing");

  await page.getByText("EN", { exact: true }).click();
  await page.getByRole("tab", { name: "Products", exact: true }).click();
  await page.getByRole("heading", { name: "Opportunity Products", exact: true }).waitFor();
  await page.getByRole("button", { name: "Add Products", exact: true }).click();
  const englishDialog = page.getByRole("dialog", { name: "Add Opportunity Products" });
  const englishDialogText = await englishDialog.textContent();
  for (const label of ["Select Products", "Configure Plans", "Confirm", "Product Family", "Active Plans"]) {
    assert.match(englishDialogText, new RegExp(label), `English copy missing: ${label}`);
  }
  await englishDialog.getByRole("button", { name: "Cancel", exact: true }).click();

  await page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key));
    const deal = data.deals.find((item) => item.id === "deal-1");
    data.currentUserId = deal.ownerId;
    const current = data.users.find((item) => item.id === deal.ownerId);
    current.role = "VIEWER";
    localStorage.setItem(key, JSON.stringify(data));
  }, storageKey);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "Products", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "Add Products", exact: true }).count(), 0, "Viewer can add Deal Products");
  assert.equal(await page.getByRole("button", { name: "Edit", exact: true }).count(), 0, "Viewer can edit Deal Products");
  assert.equal(await page.getByRole("button", { name: "Remove", exact: true }).count(), 0, "Viewer can remove Deal Products");

  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", legacyAdapter: true, add: true, edit: true, remove: true, persistence: true, activityAudit: true, bilingual: true, viewerReadOnly: true, monetaryFields: false, mobileOverflow: 0 }, null, 2)}\n`);
} finally {
  await browser.close();
}
