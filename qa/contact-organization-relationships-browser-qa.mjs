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

  const beforeCount = await page.evaluate(() => JSON.parse(localStorage.getItem("kivisense-crm-standalone-sales-v2")).contacts.length);
  await page.goto(`${base}/#contacts/contact-1`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "企业关联关系", exact: true }).click();
  assert.equal(await page.locator("tbody tr").count(), 1, "Legacy primary relationship should be visible");
  await page.getByRole("button", { name: "添加企业关联", exact: true }).click();
  const sheet = page.locator('[data-slot="sheet-content"]');
  await sheet.getByRole("combobox", { name: "关联企业" }).click();
  const options = page.getByRole("option");
  const targetName = await options.nth(1).innerText();
  await options.nth(1).click();
  await sheet.getByLabel("关联职位").fill("Regional Advisor");
  await sheet.getByLabel("关联部门").fill("Strategy");
  await sheet.getByRole("button", { name: "保存", exact: true }).click();
  await page.getByText("Regional Advisor", { exact: true }).waitFor();
  assert.equal(await page.locator("tbody tr").count(), 2, "Contact should show two organization relationships");
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem("kivisense-crm-standalone-sales-v2")));
  assert.equal(after.contacts.length, beforeCount, "Linking an existing Contact must not create a duplicate Contact");
  const relation = after.contactOrganizationRelationships.find((item) => item.contactId === "contact-1" && item.jobTitle === "Regional Advisor");
  assert.ok(relation, "Relationship write did not persist");
  assert.equal(after.activities[0].entityType, "CONTACT");
  assert.equal(after.activities[0].entityId, "contact-1");

  await page.goto(`${base}/#organizations/${relation.organizationId}`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "联系人", exact: true }).click();
  await page.getByRole("link", { name: "Bob Martinez", exact: true }).waitFor();
  await page.getByText("Regional Advisor", { exact: true }).waitFor();

  await page.getByText("EN", { exact: true }).click();
  await page.getByRole("tab", { name: "Contacts", exact: true }).click();
  await page.getByRole("button", { name: "Link Existing Contact", exact: true }).waitFor();
  await page.getByRole("columnheader", { name: "Relationship Type", exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", oneContactMultipleOrganizations: true, sharedContactIdAcrossDetails: true, noDuplicateContact: true, activityRecorded: true, bilingual: true, mobileOverflow: 0, targetOrganization: targetName }, null, 2)}\n`);
} finally {
  await browser.close();
}
