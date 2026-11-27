import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:4173";
const screenshots = process.env.PRODUCT_QA_SCREENSHOTS || "/tmp/kivisense-product-catalog-qa";
const storageKey = "kivisense-crm-prototype-v1";

await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
const failedRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
page.on("requestfailed", (request) => failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`));

async function go(route) {
  await page.goto(`${base}/#${route}`, { waitUntil: "networkidle" });
  await page.locator(".page-scroll").waitFor();
}

async function salesState() {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
}

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();

  await go("products");
  for (const text of ["产品", "可售版本", "有效客户订阅", "30 天内需跟进", "续费提醒", "Kivicube", "Kiviview", "KiviStudio"]) {
    assert.ok(await page.getByText(text, { exact: true }).count(), `missing product list text: ${text}`);
  }
  const beforeTaskCount = (await salesState()).tasks.length;
  const renewalAction = page.getByRole("button", { name: "创建续费任务", exact: true }).first();
  assert.ok(await renewalAction.count(), "missing renewal task action");
  await renewalAction.click();
  await page.getByText("续费跟进任务已创建", { exact: true }).waitFor();
  const taskState = await salesState();
  assert.equal(taskState.tasks.length, beforeTaskCount + 1, "renewal task was not persisted");
  assert.ok(taskState.tasks.some((task) => task.status === "OPEN" && task.description.includes("Renewal subscription:")), "renewal task marker missing");
  await page.screenshot({ path: `${screenshots}/products-renewals-zh.png`, fullPage: true });

  await go("products/product-kivicube");
  await page.getByRole("tab", { name: "版本与定价", exact: true }).click();
  for (const text of ["基础版", "个人版", "高级版", "企业版", "¥79.9", "¥5,300", "¥10,600"]) {
    assert.ok(await page.getByText(text, { exact: false }).count(), `missing Kivicube edition text: ${text}`);
  }
  await page.screenshot({ path: `${screenshots}/kivicube-editions-zh.png`, fullPage: true });

  await page.getByRole("tab", { name: "自定义字段", exact: true }).click();
  await page.getByRole("button", { name: "新增自定义字段", exact: true }).click();
  await page.locator("#field-label").fill("Contract Region");
  await page.locator("#field-key").fill("contractRegion");
  await page.locator("#field-group").fill("Commercial Terms");
  const requiredSwitch = page.getByRole("switch", { name: "销售版本必填", exact: true });
  assert.equal(await requiredSwitch.isDisabled(), true, "new fields must not invalidate existing editions");
  await page.getByRole("button", { name: "新增字段", exact: true }).click();
  await page.getByText("Contract Region", { exact: true }).waitFor();
  assert.ok((await salesState()).products.find((product) => product.id === "product-kivicube").customFields.some((field) => field.key === "contractRegion"), "custom field was not persisted");

  await page.getByRole("tab", { name: "客户订阅", exact: true }).click();
  const beforeSubscriptions = (await salesState()).customerSubscriptions.length;
  await page.getByRole("button", { name: "记录客户购买", exact: true }).click();
  await page.getByRole("combobox", { name: "客户类型", exact: true }).click();
  await page.getByRole("option", { name: "企业客户", exact: true }).click();
  await page.getByRole("combobox", { name: "订阅组织", exact: true }).click();
  await page.locator('[data-slot="command-item"]').filter({ hasText: "Nike China" }).click();
  await page.getByRole("combobox", { name: "订阅客户联系人", exact: true }).click();
  await page.locator('[data-slot="command-item"]').filter({ hasText: "Bob Martinez" }).click();
  await page.getByRole("button", { name: "保存订阅", exact: true }).click();
  await page.getByText("客户订阅已记录", { exact: true }).waitFor();
  const subscriptionState = await salesState();
  assert.equal(subscriptionState.customerSubscriptions.length, beforeSubscriptions + 1, "customer purchase was not persisted");
  const createdSubscription = subscriptionState.customerSubscriptions[0];
  assert.equal(createdSubscription.organizationId, "org-1");
  assert.equal(createdSubscription.contactId, "contact-1");

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "客户订阅", exact: true }).click();
  assert.ok(await page.getByText("Nike China", { exact: true }).count(), "saved subscription missing after reload");
  assert.equal((await salesState()).customerSubscriptions.length, beforeSubscriptions + 1, "subscription was lost after reload");

  await page.getByText("EN", { exact: true }).click();
  const englishCjk = {};
  for (const route of ["products", "products/product-kivicube"]) {
    await go(route);
    const tabs = route.includes("product-kivicube") ? ["Overview", "Editions & Pricing", "Customer Subscriptions", "Add-ons", "Custom Fields"] : [];
    for (const tab of tabs) await page.getByRole("tab", { name: tab, exact: true }).click();
    const values = (await page.locator("body").innerText()).split("\n").map((value) => value.trim()).filter((value) => /[\u3400-\u9fff]/u.test(value) && value !== "中");
    if (values.length) englishCjk[route] = [...new Set(values)];
  }
  assert.deepEqual(englishCjk, {}, `English product UI contains CJK: ${JSON.stringify(englishCjk)}`);

  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["products", "products/product-kivicube"]) {
    await go(route);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), `${route}: mobile document overflow`);
  }

  assert.deepEqual(errors, []);
  assert.deepEqual(failedRequests, []);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", products: taskState.products.length, editions: taskState.products.flatMap((product) => product.plans || []).length, renewalTaskCreated: true, customFieldPersisted: true, customerPurchasePersisted: true, englishCjk: 0, mobileOverflow: 0 }, null, 2)}\n`);
} finally {
  await browser.close();
}
