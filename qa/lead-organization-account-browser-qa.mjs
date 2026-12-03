import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:5173";
const salesKey = "kivisense-crm-standalone-sales-v2";
const authKey = "kivisense-crm-standalone-auth-v2";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [], failedRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
page.on("requestfailed", (request) => failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`));

async function login(email) {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate((key) => localStorage.removeItem(key), authKey);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel(/邮箱|Email/u).fill(email);
  await page.getByLabel(/密码|Password/u).fill("kivisense");
  await page.getByRole("button", { name: /登录|Sign in/u }).click();
  await page.locator(".app-shell").waitFor();
}
async function select(label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await login("admin@kivisense.com");
  await page.goto(`${base}/#leads`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "创建线索", exact: true }).click();
  const sheet = page.locator('[data-slot="sheet-content"]');
  await sheet.getByText("企业客户", { exact: true }).click();
  await sheet.getByRole("button", { name: "创建新组织", exact: true }).click();
  await sheet.getByLabel("组织名称", { exact: true }).fill("QA Kivisense Account");
  await select("新组织行业", "科技");
  await select("新组织国家", "中国");
  await sheet.getByLabel("组织地址", { exact: true }).fill("上海市浦东新区世纪大道 100 号");
  await sheet.getByLabel("线索描述", { exact: true }).fill("完整流程验收线索");
  await sheet.locator("#lead-contact-search").fill("QA Customer");
  await sheet.getByLabel("快速创建客户联系人", { exact: true }).waitFor();
  await sheet.getByLabel("邮箱", { exact: true }).fill("qa.customer@example.com");
  await sheet.getByRole("button", { name: "产品兴趣", exact: true }).click();
  await page.locator(".crm-multi-options label").filter({ hasText: "Kivicube" }).click();
  await sheet.getByRole("button", { name: "产品兴趣", exact: true }).click();
  await sheet.getByRole("button", { name: "创建线索", exact: true }).click();
  await page.getByRole("heading", { name: "完整流程验收线索", exact: true }).waitFor();
  const created = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    const organization = state.organizations.find((item) => item.name === "QA Kivisense Account");
    const contact = state.contacts.find((item) => item.email === "qa.customer@example.com");
    const lead = state.leads.find((item) => item.description === "完整流程验收线索");
    return { organization, contact, lead, users: state.users.filter((item) => item.id.startsWith("user-kivisense-")) };
  }, salesKey);
  assert.equal(created.organization.address, "上海市浦东新区世纪大道 100 号");
  assert.equal(created.contact.organizationId, created.organization.id);
  assert.equal(created.lead.organizationId, created.organization.id);
  assert.equal(created.lead.contactId, created.contact.id);
  assert.deepEqual(created.users.map((item) => item.email).sort(), ["admin@kivisense.com", "sales@kivisense.com"]);

  await page.goto(`${base}/#organizations`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "创建组织", exact: true }).click();
  await page.getByRole("combobox", { name: "行业", exact: true }).click();
  assert.ok(await page.getByRole("option", { name: "服装", exact: true }).count(), "Chinese industry labels missing");
  assert.equal(await page.getByRole("option", { name: "Apparel", exact: true }).count(), 0, "English industry leaked into Chinese UI");
  await page.keyboard.press("Escape");
  await page.locator('[data-slot="sheet-content"]').getByRole("button", { name: "取消", exact: true }).click();
  await page.getByText("EN", { exact: true }).click();
  await page.getByRole("button", { name: "Create Organization", exact: true }).click();
  await page.getByRole("combobox", { name: "Industry", exact: true }).click();
  assert.ok(await page.getByRole("option", { name: "Apparel", exact: true }).count(), "English industry labels missing");
  assert.equal(await page.getByRole("option", { name: "服装", exact: true }).count(), 0, "Chinese industry leaked into English UI");
  await page.keyboard.press("Escape");
  await page.locator('[data-slot="sheet-content"]').getByRole("button", { name: "Cancel", exact: true }).click();

  await login("sales@kivisense.com");
  await page.goto(`${base}/#leads`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Leads", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Create Lead", exact: true }).count(), 1, "Kivisense Sales cannot create Leads");
  assert.equal(await page.getByText("Distributors", { exact: true }).count(), 0, "Sales account leaked HQ management navigation");
  assert.deepEqual(errors, []); assert.deepEqual(failedRequests, []);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", atomicOrganizationContactLead: true, organizationAddress: true, bilingualOptions: true, adminLogin: true, salesLogin: true, salesScope: true }, null, 2)}\n`);
} finally { await browser.close(); }
