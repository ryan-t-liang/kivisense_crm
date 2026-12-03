import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:5173";
const keys = {
  sales: "kivisense-crm-standalone-sales-v2",
  members: "kivisense-crm-standalone-members-v2",
  marketing: "kivisense-crm-standalone-marketing-v2",
  auth: "kivisense-crm-standalone-auth-v2",
  salesMarker: "kivisense-crm-clean-sales-2026-12-03-v1",
  memberMarker: "kivisense-crm-clean-members-2026-12-03-v1",
  marketingMarker: "kivisense-crm-clean-marketing-2026-12-03-v1",
};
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
  await page.waitForFunction((marker) => localStorage.getItem(marker) === "done", keys.salesMarker);
  await page.evaluate((k) => {
    const sales = JSON.parse(localStorage.getItem(k.sales));
    sales.users.push({ id: "user-ryan", name: "Ryan", email: "ryan@kivisense.com", role: "HQ_ADMIN", distributorId: "dist-hq", title: "Legacy Admin", avatarColor: "green" });
    sales.currentUserId = "user-ryan";
    sales.organizations.push({ id: "legacy-org", name: "Legacy Test Organization", industry: "Technology", country: "China", ownerId: "user-ryan", distributorId: "dist-hq", lastActivityAt: new Date().toISOString() });
    localStorage.setItem(k.sales, JSON.stringify(sales));
    localStorage.setItem(k.members, JSON.stringify({ version: 2, brandScope: "ALL", customers: [{ id: "legacy-customer", created_at: "2026-01-01", updated_at: "2026-01-01" }], brandUsers: [], userProfiles: [], purchaseIntents: [] }));
    localStorage.setItem(k.marketing, JSON.stringify({ version: 2, revision: 0, seededAt: "2026-01-01", activities: [{ id: "legacy-activity" }], participations: [], bookings: [], chances: [], draws: [], awards: [], audits: [], redemptions: [] }));
    localStorage.setItem(k.auth, JSON.stringify({ authenticated: true, userId: "user-ryan" }));
    localStorage.removeItem(k.salesMarker); localStorage.removeItem(k.memberMarker); localStorage.removeItem(k.marketingMarker);
  }, keys);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "登录", exact: true }).waitFor();
  await page.getByLabel("邮箱", { exact: true }).fill("admin@kivisense.com");
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();
  assert.equal(await page.getByRole("combobox", { name: "切换 Demo User", exact: true }).count(), 0, "topbar user switcher still exists");
  const state = await page.evaluate((k) => ({ sales: JSON.parse(localStorage.getItem(k.sales)), members: JSON.parse(localStorage.getItem(k.members)), marketing: JSON.parse(localStorage.getItem(k.marketing)) }), keys);
  for (const key of ["organizations", "contacts", "leads", "deals", "customerSubscriptions", "activities", "emails", "tasks", "notes", "attachments"]) assert.equal(state.sales[key].length, 0, `Sales ${key} was not cleared`);
  assert.deepEqual(state.sales.users.map((user) => user.email).sort(), ["admin@kivisense.com", "sales@kivisense.com"]);
  assert.deepEqual(state.sales.distributors.map((row) => row.id), ["dist-hq"]);
  assert.equal(state.sales.products.length, 3, "product reference configuration was removed");
  for (const key of ["customers", "brandUsers", "userProfiles", "purchaseIntents"]) assert.equal(state.members[key].length, 0, `Member ${key} was not cleared`);
  for (const key of ["activities", "participations", "bookings", "chances", "draws", "awards", "audits", "redemptions"]) assert.equal(state.marketing[key].length, 0, `Marketing ${key} was not cleared`);
  await page.goto(`${base}/#organizations`, { waitUntil: "networkidle" });
  await page.getByText("没有匹配的组织", { exact: true }).waitFor();
  assert.deepEqual(errors, []); assert.deepEqual(failedRequests, []);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", legacyDataPurged: true, userSwitcherRemoved: true, salesEmpty: true, memberEmpty: true, marketingEmpty: true, accountsPreserved: 2, productsPreserved: 3 }, null, 2)}\n`);
} finally { await browser.close(); }
