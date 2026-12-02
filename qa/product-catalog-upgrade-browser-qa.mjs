import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:4173";
const key = "kivisense-crm-standalone-sales-v2";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [], failedRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
page.on("requestfailed", (request) => failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`));
const sales = () => page.evaluate((storageKey) => JSON.parse(localStorage.getItem(storageKey)), key);

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();
  await page.goto(`${base}/#products`, { waitUntil: "networkidle" });

  for (const label of ["筛选品牌", "筛选类别", "筛选交付模式", "筛选产品状态"]) assert.equal(await page.getByRole("combobox", { name: label }).count(), 1, `${label} missing`);
  await page.getByRole("button", { name: "创建产品", exact: true }).click();
  await page.getByRole("dialog", { name: "创建产品" }).waitFor();
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  assert.ok(await page.getByText("请输入产品名称", { exact: true }).count(), "step-one validation missing");
  await page.locator("#wizard-product-name").fill("QA Spatial Catalog");
  await page.locator("#wizard-product-code").fill("qa-spatial-catalog");
  await page.locator("#wizard-product-brand").fill("Kivisense");
  await page.locator("#wizard-product-category").fill("Spatial Platform");
  await page.locator("#wizard-product-market").fill("Global");
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await page.locator("#wizard-plan-name").fill("Enterprise");
  await page.locator("#wizard-plan-code").fill("ent-global");
  await page.getByRole("combobox", { name: "定价方式", exact: true }).click();
  await page.getByRole("option", { name: "固定目录价", exact: true }).click();
  await page.locator("#wizard-plan-price").fill("9800");
  await page.locator("#wizard-plan-description").fill("Global enterprise teams");
  await page.getByRole("button", { name: "添加版本", exact: true }).click();
  await page.getByText("ENT-GLOBAL", { exact: true }).waitFor();
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await page.locator("#wizard-field-label").fill("Deployment Region");
  await page.locator("#wizard-field-key").fill("deploymentRegion");
  await page.locator("#wizard-field-default").fill("Global");
  await page.getByRole("button", { name: "添加规格", exact: true }).click();
  await page.locator("#wizard-capability-name").fill("Priority Support");
  await page.locator("#wizard-capability-code").fill("priority-support");
  await page.locator("#wizard-capability-description").fill("Priority service channel");
  await page.getByRole("button", { name: "添加能力", exact: true }).click();
  await page.getByRole("button", { name: "发布产品", exact: true }).click();
  await page.locator("h1").filter({ hasText: "QA Spatial Catalog" }).waitFor();

  let state = await sales();
  const product = state.products.find((item) => item.code === "QA-SPATIAL-CATALOG");
  assert.ok(product, "published product missing from LocalStorage");
  assert.equal(product.status, "ACTIVE");
  assert.equal(product.plans[0].unitPrice, 9800);
  assert.equal(product.customFields[0].key, "deploymentRegion");
  assert.equal(product.capabilities[0].code, "PRIORITY-SUPPORT");
  assert.ok(state.productAudits.some((item) => item.productId === product.id && item.action === "PUBLISHED"), "publish audit missing");

  await page.getByRole("tab", { name: "版本与目录价", exact: true }).click();
  await page.getByRole("button", { name: "编辑", exact: true }).click();
  await page.locator("#plan-name").fill("Enterprise Global");
  await page.getByRole("button", { name: "保存版本", exact: true }).click();
  await page.getByText("Enterprise Global", { exact: true }).waitFor();
  state = await sales();
  assert.equal(state.products.find((item) => item.id === product.id).plans[0].name, "Enterprise Global", "plan edit not persisted");
  assert.ok(state.productAudits.some((item) => item.productId === product.id && item.action === "PLAN_UPDATED"), "plan audit missing");

  await page.goto(`${base}/#products`, { waitUntil: "networkidle" });
  await page.getByRole("combobox", { name: "筛选产品状态" }).click();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.ok(await page.getByText("QA Spatial Catalog", { exact: true }).count(), "status filter hid active product");

  await page.getByText("EN", { exact: true }).click();
  await page.getByRole("button", { name: "Create Product", exact: true }).click();
  await page.getByRole("dialog", { name: "Create Product" }).waitFor();
  const englishDialog = page.getByRole("dialog", { name: "Create Product" });
  for (const text of ["Basic Information", "Product Plans", "Specifications & Add-ons", "Save as Draft", "Next"]) assert.ok(await englishDialog.getByText(text, { exact: false }).count(), `English wizard text missing: ${text}`);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByText("中", { exact: true }).click();

  await page.evaluate((storageKey) => { const data = JSON.parse(localStorage.getItem(storageKey)); data.currentUserId = "user-jason"; localStorage.setItem(storageKey, JSON.stringify(data)); }, key);
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.getByRole("button", { name: "创建产品", exact: true }).count(), 0, "distributor can create products");
  await page.goto(`${base}/#products/${product.id}`, { waitUntil: "networkidle" });
  assert.equal(await page.getByRole("button", { name: "编辑产品", exact: true }).count(), 0, "distributor can edit product");
  await page.getByRole("tab", { name: "版本与目录价", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "编辑", exact: true }).count(), 0, "distributor can edit plans");

  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", wizard: true, publish: true, planEdit: true, filters: true, audit: true, bilingualWizard: true, distributorReadOnly: true, mobileOverflow: 0 }, null, 2)}\n`);
} finally {
  await browser.close();
}
