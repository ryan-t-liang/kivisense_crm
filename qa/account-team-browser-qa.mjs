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
async function switchUser(name) { await page.getByLabel("切换 Demo User").click(); await page.getByRole("option", { name: new RegExp(`^${name} ·`, "u") }).click(); }

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();

  await page.goto(`${base}/#organizations/org-1`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "企业团队", exact: true }).click();
  const panel = page.locator(".deal-team-panel");
  await panel.getByText("Account Owner", { exact: true }).waitFor();
  await panel.getByRole("button", { name: "添加团队成员", exact: true }).click();
  const addSheet = page.locator('[data-slot="sheet-content"]');
  const userRow = addSheet.locator(".deal-team-user-list > article").filter({ hasText: "Lina" });
  await userRow.locator('input[type="checkbox"]').check();
  await userRow.getByLabel("Lina 商机访问").click();
  await page.getByRole("option", { name: "读写", exact: true }).click();
  await addSheet.getByRole("button", { name: "添加所选成员", exact: true }).click();
  await panel.getByText("Lina", { exact: true }).waitFor();
  let state = await sales();
  assert.equal(state.organizationTeamMembers.filter((item) => item.organizationId === "org-1" && item.userId === "user-lina").length, 1);
  assert.equal(state.dealTeamMembers.length, 0, "Account Team must not create Opportunity Team records");

  await switchUser("Lina");
  await page.goto(`${base}/#organizations`, { waitUntil: "networkidle" });
  await page.getByLabel("企业团队筛选").click();
  await page.getByRole("option", { name: "我参与的企业团队", exact: true }).click();
  assert.equal(await page.locator('.crm-table tbody tr[data-row-key="org-1"]').count(), 1, "My Account Teams omitted org-1");

  await page.goto(`${base}/#settings`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "添加成员", exact: true }).first().click();
  const defaultSheet = page.locator('[data-slot="sheet-content"]');
  await defaultSheet.getByLabel("默认企业团队员工").click();
  await page.getByRole("option", { name: /^Ryan ·/u }).click();
  await defaultSheet.getByRole("button", { name: "添加", exact: true }).click();
  await page.getByRole("switch", { name: "自动应用默认企业团队", exact: true }).click();
  state = await sales();
  assert.equal(state.userDefaultOrganizationTeamMembers.filter((item) => item.ownerUserId === "user-lina" && item.userId === "user-ryan").length, 1);
  assert.equal(state.users.find((user) => user.id === "user-lina").autoAddDefaultOrganizationTeam, true);

  await page.goto(`${base}/#organizations/org-1`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "企业团队", exact: true }).click();
  await page.getByText("EN", { exact: true }).click();
  await page.getByRole("tab", { name: "Account Team", exact: true }).click();
  await panel.getByText("Account Owner", { exact: true }).waitFor();
  const headers = await panel.getByRole("columnheader").allInnerTexts();
  assert.ok(headers.some((value) => /Access/u.test(value)), `Account Team access columns were not localized: ${headers.join(" | ")}`);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", ownerDerived: true, memberCrud: true, independentFromOpportunityTeam: true, defaultTeam: true, teamFilter: true, bilingual: true, mobileOverflow: 0 }, null, 2)}\n`);
} finally {
  await browser.close();
}
