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
async function openUserForm() {
  await page.getByRole("button", { name: "新增用户", exact: true }).click();
  return page.locator('[data-slot="dialog-content"]');
}
async function fillUserForm(dialog, { name, email, title, role, distributor }) {
  const labels = dialog.locator("label");
  await labels.nth(0).locator("input").fill(name);
  await labels.nth(1).locator("input").fill(email);
  await labels.nth(2).locator("input").fill(title);
  if (role) {
    await labels.nth(3).getByRole("combobox").click();
    await page.getByRole("option", { name: role.replaceAll("_", " "), exact: true }).click();
  }
  if (distributor) {
    await labels.nth(4).getByRole("combobox").click();
    await page.getByRole("option", { name: distributor, exact: true }).click();
  }
}
async function deleteRow(name) {
  const row = page.locator("tbody tr").filter({ hasText: name });
  await row.getByRole("button", { name: "删除", exact: true }).click();
  await page.getByRole("button", { name: "删除", exact: true }).last().click();
  await row.waitFor({ state: "detached" });
}

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();

  assert.equal(await page.getByRole("tab", { name: "销售 CRM", exact: true }).count(), 1);
  assert.equal(await page.getByRole("tab", { name: "会员营销 CRM", exact: true }).count(), 1);
  await page.getByRole("heading", { name: "销售概览", exact: true }).waitFor();
  assert.equal(await page.getByText("当前逾期销售任务", { exact: true }).count(), 0, "Sales overview must not expose the overdue task metric or list");
  assert.equal(await page.getByText("业务总览", { exact: true }).count(), 0);
  assert.equal(await page.getByRole("navigation", { name: "主导航" }).getByText("线索", { exact: true }).count(), 1);
  assert.equal(await page.getByRole("navigation", { name: "主导航" }).getByText("任务", { exact: true }).count(), 0);
  assert.equal(await page.getByRole("navigation", { name: "主导航" }).getByText("设置", { exact: true }).count(), 0);
  assert.equal(await page.getByRole("navigation", { name: "主导航" }).getByText("集团客户", { exact: true }).count(), 0);
  await page.getByRole("tab", { name: "会员营销 CRM", exact: true }).click();
  await page.waitForURL(/#dashboard\/members$/u);
  await page.getByRole("heading", { name: "会员运营概览", exact: true }).waitFor();
  await page.getByRole("navigation", { name: "主导航" }).getByText("集团客户", { exact: true }).waitFor();
  for (const label of ["数据概览", "集团客户", "品牌会员", "购买意向", "营销活动"]) assert.equal(await page.getByRole("navigation", { name: "主导航" }).getByText(label, { exact: true }).count(), 1, `${label} missing from member workspace`);
  assert.equal(await page.getByRole("navigation", { name: "主导航" }).getByText("线索", { exact: true }).count(), 0);
  await page.getByRole("tab", { name: "销售 CRM", exact: true }).click();
  await page.waitForURL(/#dashboard$/u);

  await selectDemoUser("Jason");
  assert.equal(await page.getByRole("tab", { name: "会员营销 CRM", exact: true }).count(), 0, "Distributor Manager should not see member workspace");
  assert.equal(await page.getByRole("navigation", { name: "主导航" }).getByText("用户", { exact: true }).count(), 1);
  await page.getByRole("navigation", { name: "主导航" }).getByText("用户", { exact: true }).click();
  await page.waitForURL(/#users$/u);
  await page.getByRole("heading", { name: "用户", exact: true }).waitFor();
  assert.equal((await page.locator(".data-surface tbody").innerText()).includes("Singapore Partner"), false, "Distributor Manager leaked another Distributor");

  let dialog = await openUserForm();
  await fillUserForm(dialog, { name: "Browser Manager User", email: "browser.manager@example.com", title: "Sales Test", role: "DISTRIBUTOR_SALES" });
  assert.equal(await dialog.locator("label").nth(4).getByRole("combobox").isDisabled(), true);
  await dialog.getByRole("button", { name: "创建", exact: true }).click();
  let row = page.locator("tbody tr").filter({ hasText: "Browser Manager User" });
  await row.waitFor();
  await row.getByRole("button", { name: "编辑", exact: true }).click();
  dialog = page.locator('[data-slot="dialog-content"]');
  await dialog.locator("label").nth(2).locator("input").fill("Senior Sales Test");
  await dialog.getByRole("button", { name: "保存", exact: true }).click();
  await row.getByText("Senior Sales Test", { exact: true }).waitFor();
  await deleteRow("Browser Manager User");

  await selectDemoUser("Ryan");
  assert.equal((await page.locator(".data-surface tbody").innerText()).includes("Singapore Partner"), true, "HQ should see all Distributors");
  await page.getByRole("navigation", { name: "主导航" }).getByText("分销商", { exact: true }).click();
  await page.waitForURL(/#distributors$/u);
  await page.getByRole("heading", { name: "分销商", exact: true }).waitFor();
  const headings = await page.locator(".data-surface thead").innerText();
  assert.match(headings, /分销商经理/u);
  assert.match(headings, /当前已成交商机/u);
  assert.equal(/\bManager\b/u.test(headings), false, "Chinese distributor table leaked Manager");
  assert.equal(/\bWon\b/u.test(headings), false, "Chinese distributor table leaked Won");
  await page.getByRole("button", { name: "新增分销商", exact: true }).click();
  let distributorDialog = page.locator('[data-slot="dialog-content"]');
  await distributorDialog.locator("#distributor-name").fill("Browser Europe Partner");
  await distributorDialog.locator("#distributor-code").fill("BEP");
  const country = distributorDialog.getByRole("combobox", { name: "国家" });
  const region = distributorDialog.getByRole("combobox", { name: "区域" });
  assert.equal(await region.isDisabled(), true, "Region must be disabled until a country is selected");
  await country.click();
  assert.ok(await page.getByRole("option").count() >= 240, "Country selector must cover the global country dataset");
  await page.getByRole("option", { name: "Brazil", exact: true }).click();
  assert.equal(await region.isEnabled(), true, "Region must enable after a country is selected");
  await region.click();
  await page.getByRole("option", { name: "São Paulo", exact: true }).click();
  await distributorDialog.getByRole("button", { name: "创建", exact: true }).click();
  let distributorRow = page.locator("tbody tr").filter({ hasText: "Browser Europe Partner" });
  await distributorRow.waitFor();
  await distributorRow.getByRole("button", { name: "编辑", exact: true }).click();
  distributorDialog = page.locator('[data-slot="dialog-content"]');
  await distributorDialog.locator("#distributor-name").fill("Browser Australia Partner");
  await distributorDialog.locator("#distributor-code").fill("BAP");
  await distributorDialog.getByRole("combobox", { name: "国家" }).click();
  await page.getByRole("option", { name: "Australia", exact: true }).click();
  assert.equal(await distributorDialog.getByRole("combobox", { name: "区域" }).textContent(), "选择区域", "Changing country must reset region");
  await distributorDialog.getByRole("combobox", { name: "区域" }).click();
  await page.getByRole("option", { name: "Victoria", exact: true }).click();
  await distributorDialog.getByRole("combobox", { name: "状态" }).click();
  await page.getByRole("option", { name: "INACTIVE", exact: true }).click();
  await distributorDialog.getByRole("button", { name: "保存", exact: true }).click();
  distributorRow = page.locator("tbody tr").filter({ hasText: "Browser Australia Partner" });
  await distributorRow.waitFor();
  assert.match(await distributorRow.innerText(), /Australia/u);
  assert.match(await distributorRow.innerText(), /INACTIVE/u);
  await distributorRow.getByRole("button", { name: "删除", exact: true }).click();
  await page.getByRole("button", { name: "删除", exact: true }).last().click();
  await distributorRow.waitFor({ state: "detached" });
  await page.getByRole("navigation", { name: "主导航" }).getByText("用户", { exact: true }).click();
  await page.waitForURL(/#users$/u);
  dialog = await openUserForm();
  await fillUserForm(dialog, { name: "Browser HQ User", email: "browser.hq@example.com", title: "Regional Viewer", role: "VIEWER", distributor: "Singapore Partner" });
  await dialog.getByRole("button", { name: "创建", exact: true }).click();
  row = page.locator("tbody tr").filter({ hasText: "Browser HQ User" });
  await row.waitFor();
  assert.match(await row.innerText(), /Singapore Partner/u);
  await deleteRow("Browser HQ User");

  const createdToast = page.getByText("用户已创建", { exact: true });
  if (await createdToast.count()) await createdToast.last().waitFor({ state: "detached" });
  await page.getByText("EN", { exact: true }).click();
  assert.equal(await page.getByRole("tab", { name: "Sales CRM", exact: true }).count(), 1);
  assert.equal(await page.getByRole("tab", { name: "Member Marketing CRM", exact: true }).count(), 1);
  const cjk = await page.locator("body").evaluate((body) => {
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const values = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      const value = node.textContent?.trim() || "";
      if (value && /[\u3400-\u9fff]/u.test(value) && value !== "中" && !parent?.closest('[data-i18n="off"]')) values.push(value);
    }
    return [...new Set(values)];
  });
  assert.deepEqual(cjk, [], `English management UI contains CJK: ${JSON.stringify(cjk)}`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "desktop document overflow");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/#users`, { waitUntil: "networkidle" });
  await page.locator(".page-scroll").waitFor();
  const mobileLayout = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth, wide: [...document.querySelectorAll("body *")].filter((element) => element.getBoundingClientRect().right > innerWidth + 1).slice(0, 8).map((element) => ({ tag: element.tagName, className: element.className, right: Math.round(element.getBoundingClientRect().right), width: Math.round(element.getBoundingClientRect().width) })) }));
  assert.ok(mobileLayout.overflow <= 1, `mobile document overflow: ${JSON.stringify(mobileLayout)}`);
  assert.equal(await page.getByRole("tab", { name: "Sales CRM", exact: true }).count(), 1);
  assert.equal(await page.getByRole("tab", { name: "Member Marketing CRM", exact: true }).count(), 1);
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", workspaceTabs: 2, salesOverviewDefault: true, memberOverviewMoved: true, tasksNavigationRemoved: true, settingsNavigationRemoved: true, distributorLinkedSelectCrud: true, distributorChineseHeadings: true, managerCrud: true, hqCrud: true, englishCjk: 0, desktopOverflow: 0, mobileOverflow: 0, browserErrors: 0, failedRequests: 0 }, null, 2)}\n`);
} finally {
  await browser.close();
}
