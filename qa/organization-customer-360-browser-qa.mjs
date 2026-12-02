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

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();

  const scopeNames = await page.evaluate(() => {
    const key = "kivisense-crm-standalone-sales-v2";
    const state = JSON.parse(localStorage.getItem(key));
    const [root, child, grandchild, sameDistributorChild] = state.organizations;
    child.parentOrganizationId = root.id;
    grandchild.parentOrganizationId = child.id;
    sameDistributorChild.parentOrganizationId = root.id;
    localStorage.setItem(key, JSON.stringify(state));
    return { hiddenChild: child.name };
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.goto(`${base}/#organizations/org-1`, { waitUntil: "networkidle" });

  await page.getByText("数据范围", { exact: true }).waitFor();
  assert.equal(await page.getByText("当前组织及所有下级", { exact: true }).count(), 1, "Group scope option missing");
  const currentOrganizations = await page.getByText("组织", { exact: true }).locator("..").locator("strong").innerText();
  assert.equal(currentOrganizations, "1", "Current scope should include only the current organization");
  await page.getByText("当前组织及所有下级", { exact: true }).click();
  await page.getByRole("heading", { name: "组织明细", exact: true }).waitFor();
  const groupedOrganizations = await page.getByText("组织", { exact: true }).locator("..").locator("strong").innerText();
  assert.equal(groupedOrganizations, "4", "HQ group scope should include all three recursive descendants");
  assert.equal(await page.locator(".organization-breakdown-row").count(), 4, "Breakdown should render four hierarchy rows");

  await page.getByRole("tab", { name: "联系人", exact: true }).click();
  await page.getByRole("columnheader", { name: "关联企业", exact: true }).waitFor();
  await page.getByRole("combobox", { name: "按组织筛选" }).click();
  await page.getByRole("option", { name: "Nike China", exact: true }).click();
  assert.ok(await page.locator("tbody tr").count() > 0, "Organization filter should keep matching contacts");

  await page.getByRole("tab", { name: "活动", exact: true }).click();
  await page.getByRole("columnheader", { name: "关联对象", exact: true }).waitFor();
  await page.getByRole("tab", { name: "附件", exact: true }).click();
  await page.getByText(/暂无关联附件|文件/u).first().waitFor();

  await page.goto(`${base}/#organizations/org-2`, { waitUntil: "networkidle" });
  await page.getByText("当前组织及所有下级", { exact: true }).click();
  assert.equal(await page.locator(".organization-breakdown-row").count(), 2, "Middle-node group scope must exclude its ancestor and sibling");

  await selectDemoUser("Jason");
  await page.goto(`${base}/#organizations/org-1`, { waitUntil: "networkidle" });
  await page.getByText("当前组织及所有下级", { exact: true }).click();
  assert.equal(await page.locator(".organization-breakdown-row").count(), 2, "Distributor group scope should include only same-distributor descendants");
  assert.equal((await page.locator("body").innerText()).includes(scopeNames.hiddenChild), false, "Distributor scope leaked a cross-distributor descendant");

  await selectDemoUser("Ryan");
  await page.goto(`${base}/#organizations/org-1`, { waitUntil: "networkidle" });
  await page.getByText("EN", { exact: true }).click();
  await page.getByText("Data Scope", { exact: true }).waitFor();
  await page.getByText("Organization & Descendants", { exact: true }).click();
  await page.getByRole("heading", { name: "Organization Breakdown", exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", recursiveScope: true, middleNodeIsolation: true, roleIntersection: true, groupTables: true, activities: true, attachments: true, bilingual: true, mobileOverflow: 0 }, null, 2)}\n`);
} finally {
  await browser.close();
}
