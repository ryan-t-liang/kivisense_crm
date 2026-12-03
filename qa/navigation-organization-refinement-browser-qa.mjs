import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [], failedRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
page.on("requestfailed", (request) => failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`));

async function go(route) {
  await page.goto(`${base}/#${route}`, { waitUntil: "networkidle" });
  await page.locator(".app-shell").waitFor();
}
async function switchUser(name) {
  await page.getByLabel("切换 Demo User").click();
  await page.getByRole("option", { name: new RegExp(`^${name} ·`, "u") }).click();
}

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();

  await go("dashboard");
  await page.getByRole("heading", { name: "销售概览", exact: true }).waitFor();
  await page.getByText("数据", { exact: true }).first().waitFor();
  await page.getByRole("button", { name: "统计周期", exact: true }).click();
  const period = page.locator(".dashboard-period-popover");
  await period.waitFor();
  const periodBox = await period.boundingBox();
  assert.ok(periodBox && periodBox.width <= 620 && periodBox.height <= 570, `period picker is oversized: ${JSON.stringify(periodBox)}`);
  await page.keyboard.press("Escape");

  await go("dashboard/analytics");
  await page.getByRole("heading", { name: "数据分析", exact: true }).waitFor();
  for (const label of ["产品品牌", "产品分类", "产品", "产品版本", "订阅状态", "续费阶段"]) {
    const text = await page.getByRole("combobox", { name: label, exact: true }).textContent();
    assert.ok(text?.trim(), `${label} default label is blank`);
  }

  for (const [route, heading] of [["products", "产品"], ["products/renewals", "续费提醒"], ["products/subscriptions", "客户订阅"]]) {
    await go(route);
    await page.getByRole("heading", { name: heading, exact: true }).first().waitFor();
  }
  for (const label of ["筛选客户组织", "筛选订阅产品", "筛选销售版本", "筛选订阅状态", "筛选续费阶段", "筛选到期日期"]) {
    const text = await page.getByRole("combobox", { name: label, exact: true }).textContent();
    assert.ok(text?.trim(), `${label} default label is blank`);
  }

  await go("organizations");
  await page.getByRole("button", { name: /Create Organization|创建组织/u }).click();
  const createSheet = page.locator('[data-slot="sheet-content"]');
  await createSheet.getByRole("combobox", { name: /Industry|行业/u }).click();
  assert.ok(await page.locator('[data-slot="command-item"]').count() > 10, "industry combobox is not populated");
  await page.keyboard.press("Escape");
  await createSheet.getByRole("combobox", { name: /Country|国家/u }).click();
  assert.ok(await page.locator('[data-slot="command-item"]').count() > 100, "country combobox is not global");
  await page.keyboard.press("Escape");
  assert.equal(await createSheet.getByText(/Distributor|分销商/u).count(), 1, "HQ distributor selector missing");
  await createSheet.getByRole("combobox", { name: /Owner|负责人/u }).click();
  assert.ok(await page.getByRole("option").count() > 0, "HQ owner options missing");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await switchUser("Jason");
  await go("organizations");
  await page.getByRole("button", { name: /Create Organization|创建组织/u }).click();
  const distributorSheet = page.locator('[data-slot="sheet-content"]');
  assert.equal(await distributorSheet.getByText(/Distributor|分销商/u).count(), 0, "distributor user can edit distributor");
  await distributorSheet.getByRole("combobox", { name: /Owner|负责人/u }).click();
  const ownerOptions = await page.getByRole("option").allInnerTexts();
  assert.ok(ownerOptions.some((value) => value.includes("Jason")), "current distributor manager missing from owner options");
  assert.equal(ownerOptions.some((value) => value.includes("Emma") || value.includes("Noah")), false, `foreign distributor owner leaked: ${ownerOptions.join(", ")}`);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await switchUser("Ryan");
  await go("organizations/org-1");
  await page.getByRole("tab", { name: "集团层级", exact: true }).click();
  const hierarchy = page.locator(".organization-hierarchy");
  await hierarchy.getByRole("link", { name: "Nike China", exact: true }).waitFor();
  for (const unrelated of ["Samsung Electronics", "L'Oréal APAC", "BMW China", "Shiseido"]) assert.equal(await hierarchy.getByText(unrelated, { exact: true }).count(), 0, `unrelated organization leaked into hierarchy: ${unrelated}`);

  await page.getByRole("tab", { name: "企业团队", exact: true }).click();
  const teamPanel = page.locator(".deal-team-panel");
  assert.equal(await teamPanel.getByRole("button", { name: "添加默认团队", exact: true }).count(), 0, "default Account Team action still visible");
  assert.equal(await teamPanel.getByText("当前登录用户有效权限", { exact: true }).count(), 0, "developer permission explanation still visible");
  await teamPanel.getByRole("button", { name: "添加团队成员", exact: true }).click();
  const teamSheet = page.locator('[data-slot="sheet-content"]');
  const lina = teamSheet.locator(".deal-team-user-list > article").filter({ hasText: "Lina" });
  await lina.locator('input[type="checkbox"]').check();
  assert.ok(await lina.evaluate((node) => node.scrollWidth <= node.clientWidth + 1), "team member row overflows its sheet");
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await lina.evaluate((node) => node.scrollWidth <= node.clientWidth + 1), "team member row overflows on mobile");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");

  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", navigation: true, dashboardDefaults: true, compactPeriodPicker: true, productSubmenus: true, subscriptionDefaults: true, organizationSelectors: true, ownerScope: true, hierarchyScope: true, accountTeamLayout: true, defaultAccountTeamRemoved: true, mobileOverflow: 0 }, null, 2)}\n`);
} finally {
  await browser.close();
}
