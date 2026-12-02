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

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();
  const initial = await page.evaluate(() => JSON.parse(localStorage.getItem("kivisense-crm-standalone-sales-v2")));
  const relationshipCount = initial.contactOrganizationRelationships.length;

  await page.goto(`${base}/#deals/deal-1`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "商机联系人角色", exact: true }).click();
  assert.equal(await page.locator(".deal-contact-roles tbody tr").count(), 1, "Legacy primary role should be visible");
  await page.getByRole("button", { name: "添加联系人角色", exact: true }).click();
  const sheet = page.locator('[data-slot="sheet-content"]');
  const candidates = sheet.locator(".deal-contact-role-contact-list > article").filter({ hasNotText: "已关联" });
  assert.ok(await candidates.count() >= 2, "Expected at least two accessible Contacts outside the existing role");
  await candidates.nth(0).locator('input[type="checkbox"]').first().check();
  await candidates.nth(1).locator('input[type="checkbox"]').first().check();
  const selected = sheet.locator(".deal-contact-role-contact-list > article.is-selected");
  const firstName = (await selected.nth(0).locator("strong").innerText()).split(" · ")[0];
  const secondName = (await selected.nth(1).locator("strong").innerText()).split(" · ")[0];
  await selected.nth(0).getByRole("combobox").click();
  await page.getByRole("option", { name: "评估人", exact: true }).click();
  await selected.nth(1).locator('input[type="checkbox"]').last().check();
  await sheet.getByRole("button", { name: "添加所选联系人", exact: true }).click();
  await page.locator(".deal-contact-roles").getByRole("link", { name: firstName, exact: true }).waitFor();
  await page.locator(".deal-contact-roles").getByRole("link", { name: secondName, exact: true }).waitFor();
  assert.equal(await page.locator(".deal-contact-roles tbody tr").count(), 3, "Batch add should create two role records");
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem("kivisense-crm-standalone-sales-v2")));
  assert.equal(persisted.contactOrganizationRelationships.length, relationshipCount, "Deal roles must not create Contact-Organization relationships");
  assert.equal(persisted.dealContactRoles.filter((role) => role.dealId === "deal-1" && role.isPrimary).length, 1, "Deal must have at most one Primary role");
  const primary = persisted.dealContactRoles.find((role) => role.dealId === "deal-1" && role.isPrimary);
  assert.equal(persisted.deals.find((deal) => deal.id === "deal-1").primaryContactId, primary.contactId, "Compatibility projection is not synchronized");

  await page.getByRole("button", { name: "管理角色选项", exact: true }).click();
  const config = page.locator('[data-slot="sheet-content"]');
  await config.getByPlaceholder("新增角色名称").fill("Security Reviewer");
  await config.getByRole("button", { name: "新增角色", exact: true }).click();
  await config.getByLabel("Security Reviewer 状态").waitFor();
  await config.getByRole("button", { name: "完成", exact: true }).click();

  const selectedContactId = persisted.contacts.find((contact) => contact.name === firstName).id;
  await page.goto(`${base}/#contacts/${selectedContactId}`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "商机", exact: true }).click();
  await page.getByRole("link", { name: /Nike China - AR Campaign/u }).waitFor();
  await page.getByText("评估人", { exact: true }).waitFor();

  await page.goto(`${base}/#deals/deal-1`, { waitUntil: "networkidle" });
  await page.getByText("EN", { exact: true }).click();
  await page.getByRole("tab", { name: "Contact Roles", exact: true }).click();
  await page.getByRole("button", { name: "Add Contact Roles", exact: true }).waitFor();
  await page.getByRole("columnheader", { name: "Primary Contact", exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", batchAdd: 2, onePrimary: true, rolePicklistConfigured: true, contactDetailLinked: true, organizationRelationshipsUnchanged: true, bilingual: true, mobileOverflow: 0 }, null, 2)}\n`);
} finally {
  await browser.close();
}
