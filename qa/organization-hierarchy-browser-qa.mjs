import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
const failedRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
page.on("requestfailed", (request) => failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`));

async function selectDemoUser(name) {
  await page.getByLabel("切换 Demo User").click();
  await page.getByRole("option", { name: new RegExp(`^${name} ·`) }).click();
}

async function createOrganization({ name, industry, country, distributor, parent }) {
  await page.goto(`${base}/#organizations`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "创建组织", exact: true }).click();
  const sheet = page.locator('[data-slot="sheet-content"]');
  const inputs = sheet.locator("input");
  await inputs.nth(0).fill(name);
  await inputs.nth(1).fill(industry);
  await inputs.nth(2).fill(country);
  if (distributor) {
    await sheet.locator("label").filter({ hasText: "分销商" }).getByRole("combobox").click();
    await page.getByRole("option", { name: distributor, exact: true }).click();
  }
  if (parent) {
    await sheet.getByRole("combobox", { name: "上级组织" }).click();
    await page.getByPlaceholder("搜索选项…").fill(parent);
    await page.getByRole("option", { name: new RegExp(`^${parent} ·`) }).click();
  }
  await sheet.getByRole("button", { name: "创建", exact: true }).click();
  await page.getByRole("heading", { name, exact: true }).waitFor();
  return page.url().split("#organizations/")[1];
}

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();

  await createOrganization({ name: "Browser Atlas Group", industry: "Technology", country: "United States", distributor: "Shanghai Partner" });
  const apacId = await createOrganization({ name: "Browser Atlas APAC", industry: "Technology", country: "Singapore", distributor: "Singapore Partner", parent: "Browser Atlas Group" });
  await createOrganization({ name: "Browser Atlas China", industry: "Technology", country: "China", distributor: "Shanghai Partner", parent: "Browser Atlas APAC" });

  await page.goto(`${base}/#organizations`, { waitUntil: "networkidle" });
  for (const heading of ["上级组织", "下级组织", "组织层级"]) assert.equal(await page.getByRole("columnheader", { name: heading, exact: true }).count(), 1, `${heading} column missing`);
  await page.getByRole("tab", { name: "层级视图", exact: true }).click();
  await page.getByPlaceholder("搜索全部组织字段").fill("Browser Atlas China");
  const tree = page.getByRole("tree", { name: "企业组织层级" });
  await tree.getByRole("link", { name: "Browser Atlas China", exact: true }).waitFor();
  assert.equal(await tree.getByRole("link", { name: "Browser Atlas Group", exact: true }).count(), 1);
  assert.equal(await tree.getByRole("link", { name: "Browser Atlas APAC", exact: true }).count(), 1);
  await tree.getByRole("button", { name: "收起 Browser Atlas Group", exact: true }).click();
  assert.equal(await tree.getByRole("link", { name: "Browser Atlas China", exact: true }).count(), 0, "Collapse did not hide descendants");
  await tree.getByRole("button", { name: "展开 Browser Atlas Group", exact: true }).click();
  await tree.getByRole("link", { name: "Browser Atlas China", exact: true }).click();
  await page.getByText("Browser Atlas Group / Browser Atlas APAC / Browser Atlas China", { exact: true }).waitFor();

  await selectDemoUser("Jason");
  await page.getByText("受限上级组织", { exact: true }).first().waitFor();
  await page.getByRole("navigation", { name: "主导航" }).getByText("组织", { exact: true }).click();
  await page.waitForURL(/#organizations$/u);
  assert.equal((await page.locator("body").innerText()).includes("Browser Atlas APAC"), false, "Distributor user can see a cross-distributor organization");
  await page.evaluate((id) => { location.hash = `organizations/${id}`; }, apacId);
  await page.waitForTimeout(300);
  assert.equal((await page.locator("body").innerText()).includes("Browser Atlas APAC"), false, "Direct route leaked a cross-distributor organization");
  await page.evaluate(() => { location.hash = "organizations"; });
  await page.getByRole("heading", { name: "组织", exact: true }).waitFor();

  await selectDemoUser("Ryan");
  await page.getByRole("link", { name: "Browser Atlas China", exact: true }).click();
  await page.getByRole("button", { name: "编辑信息", exact: true }).click();
  let sheet = page.locator('[data-slot="sheet-content"]');
  await sheet.getByRole("combobox", { name: "上级组织" }).click();
  await page.getByPlaceholder("搜索选项…").fill("Browser Atlas Group");
  await page.getByRole("option", { name: /^Browser Atlas Group ·/u }).click();
  await sheet.getByRole("button", { name: "保存", exact: true }).click();
  await page.getByText("Browser Atlas Group / Browser Atlas China", { exact: true }).waitFor();
  await page.getByRole("tab", { name: "活动", exact: true }).click();
  await page.getByText("组织关系已变更", { exact: true }).waitFor();

  await page.getByText("EN", { exact: true }).click();
  await page.getByRole("tab", { name: "Organization Hierarchy", exact: true }).waitFor();
  await page.getByText("Organization Relationships", { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("tab", { name: "Organization Hierarchy", exact: true }).click();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", threeLevelHierarchy: true, expandableTree: true, searchLocation: true, restrictedCrossDistributorParent: true, relationshipActivity: true, bilingual: true, mobileOverflow: 0, browserErrors: 0, failedRequests: 0 }, null, 2)}\n`);
} finally {
  await browser.close();
}
