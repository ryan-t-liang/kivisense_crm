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

  await page.goto(`${base}/#deals/deal-1`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "商机团队", exact: true }).click();
  const panel = page.locator(".deal-team-panel");
  await panel.getByText("Opportunity Owner", { exact: true }).waitFor();
  assert.equal(await panel.getByText("负责人", { exact: true }).count(), 1, "Owner system row missing");
  await panel.getByRole("button", { name: "添加团队成员", exact: true }).click();
  const addSheet = page.locator('[data-slot="sheet-content"]');
  await addSheet.waitFor();
  if (!(await addSheet.locator(".deal-team-user-list > article").count())) throw new Error(`No eligible team rows: ${await addSheet.innerText()}`);
  const teamUserRow = addSheet.locator(".deal-team-user-list > article").filter({ hasText: "Aoi" });
  if (!(await teamUserRow.count())) throw new Error(`Aoi is not eligible: ${await addSheet.innerText()}`);
  await teamUserRow.locator('input[type="checkbox"]').check();
  await addSheet.getByRole("button", { name: "添加所选成员", exact: true }).click();
  await panel.getByText("Aoi", { exact: true }).waitFor();
  let state = await sales();
  assert.equal(state.dealTeamMembers.filter((item) => item.dealId === "deal-1" && item.userId === "user-aoi").length, 1, "Aoi should be added once");
  assert.equal(state.dealContactRoles.filter((item) => item.dealId === "deal-1").length, 1, "Contact Roles changed during team add");

  await panel.getByRole("button", { name: "管理团队角色", exact: true }).click();
  const roleSheet = page.locator('[data-slot="sheet-content"]');
  await roleSheet.getByPlaceholder("新增销售团队角色").fill("Deal Strategist");
  await roleSheet.getByRole("button", { name: "新增角色", exact: true }).click();
  await roleSheet.locator('input[value="Deal Strategist"]').waitFor();
  assert.equal(await roleSheet.locator('input[value="Opportunity Owner"]').isDisabled(), true, "Owner role must be protected");
  await roleSheet.getByRole("button", { name: "完成", exact: true }).click();

  await switchUser("Haruto");
  await page.goto(`${base}/#settings`, { waitUntil: "networkidle" });
  const defaultTeam = page.getByText("我的默认商机团队", { exact: true }).locator("xpath=ancestor::section[1]");
  await defaultTeam.getByRole("button", { name: "添加成员", exact: true }).click();
  const defaultSheet = page.locator('[data-slot="sheet-content"]');
  await defaultSheet.getByLabel("默认团队员工").click();
  await page.getByRole("option", { name: /^Mia ·/u }).click();
  await defaultSheet.getByRole("button", { name: "添加", exact: true }).click();
  await page.getByText("Mia", { exact: true }).waitFor();
  await page.getByRole("switch", { name: "自动添加到我创建的商机", exact: true }).click();
  await page.getByRole("switch", { name: "自动添加到转交给我的未关闭商机", exact: true }).click();
  state = await sales();
  assert.equal(state.userDefaultDealTeamMembers.filter((item) => item.ownerUserId === "user-haruto" && item.userId === "user-mia").length, 1, "Default team member missing");
  assert.equal(state.users.find((user) => user.id === "user-haruto").autoAddDefaultDealTeamOnCreate, true, "Create automation setting missing");
  assert.equal(state.users.find((user) => user.id === "user-haruto").autoAddDefaultDealTeamOnTransfer, true, "Transfer automation setting missing");

  await page.goto(`${base}/#deals/deal-1`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "商机团队", exact: true }).click();
  await page.getByRole("button", { name: "添加默认团队", exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  await confirm.getByText(/新增成员：Mia（1 条）/u).waitFor();
  await confirm.getByRole("button", { name: "确认应用", exact: true }).click();
  await page.locator(".deal-team-panel").getByText("Mia", { exact: true }).waitFor();
  state = await sales();
  assert.equal(state.dealTeamMembers.filter((item) => item.dealId === "deal-1" && item.userId === "user-mia").length, 1, "Owner default team was not applied");

  await switchUser("Aoi");
  await page.goto(`${base}/#deals`, { waitUntil: "networkidle" });
  await page.getByLabel("商机团队筛选").click();
  await page.getByRole("option", { name: "我的商机团队", exact: true }).click();
  assert.equal(await page.locator('.crm-table tbody tr[data-row-key="deal-1"]').count(), 1, "My Opportunity Teams filter omitted deal-1");
  await page.goto(`${base}/#deals/deal-1`, { waitUntil: "networkidle" });
  assert.equal(await page.getByLabel("商机阶段").first().isDisabled(), true, "Read Only team member can edit Deal stage");

  await switchUser("Haruto");
  await page.getByRole("tab", { name: "商机团队", exact: true }).click();
  const teamUserTableRow = page.locator(".deal-team-panel tbody tr").filter({ hasText: "Aoi" });
  await teamUserTableRow.getByRole("button", { name: "编辑", exact: true }).click();
  const editSheet = page.locator('[data-slot="sheet-content"]');
  await editSheet.getByLabel("商机访问级别").click();
  await page.getByRole("option", { name: "读写", exact: true }).click();
  await editSheet.getByRole("button", { name: "保存", exact: true }).click();
  await switchUser("Aoi");
  assert.equal(await page.getByLabel("商机阶段").first().isDisabled(), false, "Read/Write team member cannot edit Deal stage");

  await page.getByText("EN", { exact: true }).click();
  await page.getByRole("tab", { name: "Opportunity Team", exact: true }).click();
  await page.getByRole("columnheader", { name: "Team Role", exact: true }).waitFor();
  await page.getByRole("button", { name: "Add Team Members", exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", ownerDerived: true, memberCrud: true, defaultTeamApplied: true, roleConfiguration: true, readWriteEnforced: true, teamFilter: true, bilingual: true, mobileOverflow: 0 }, null, 2)}\n`);
} finally {
  await browser.close();
}
