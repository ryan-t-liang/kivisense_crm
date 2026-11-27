import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:4173";
const root = resolve("artifacts/prototype-qa", `${new Date().toISOString().replaceAll(":", "-")}-dashboard-v1`);
await mkdir(root, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: "America/Los_Angeles" });
const page = await context.newPage();
const errors = [], requests = [], results = [], evidence = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) requests.push({ status: response.status(), url: response.url() }); });
page.on("requestfailed", (request) => requests.push({ url: request.url(), error: request.failure()?.errorText }));
const keys = ["kivisense-crm-prototype-v1", "kivisense-member-operations-v2"];
const zhMetric = (value) => value.replaceAll("Lead", "线索").replaceAll("Deal", "商机");
const read = () => page.evaluate((keys) => keys.map((key) => JSON.parse(localStorage.getItem(key))), keys);
const pass = (name, detail = "") => { results.push({ name, status: "PASS", detail }); process.stdout.write(`PASS ${name}\n`); };
async function select(label, text) {
  const control = label === "切换 Demo User" ? page.locator(".demo-user-select") : page.getByRole("combobox", { name: label, exact: true });
  await control.click(); await page.locator("[data-slot=select-item]:visible").filter({ hasText: new RegExp(`^${text}$`) }).click();
  await control.getByText(text, { exact: true }).waitFor(); await page.waitForTimeout(100);
}
async function period(text) {
  const trigger = page.getByRole("button", { name: "统计周期", exact: true });
  await trigger.click();
  const shortcuts = page.getByRole("navigation", { name: "快捷日期范围", exact: true });
  await shortcuts.getByRole("button", { name: text, exact: true }).click();
  await page.getByRole("button", { name: "应用", exact: true }).click();
  await page.waitForTimeout(100);
}
async function route(view, title) { await page.goto(`${base}/#dashboard${view ? `/${view}` : ""}`, { waitUntil: "networkidle" }); await page.getByRole("heading", { name: title, exact: true }).waitFor(); }
async function shot(name) {
  await page.waitForTimeout(200);
  const layout = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, documentWidth: document.documentElement.scrollWidth, scrollWidth: document.querySelector(".page-scroll").scrollWidth, clientWidth: document.querySelector(".page-scroll").clientWidth }));
  assert.ok(layout.documentWidth <= layout.width + 1, `${name} document overflow`); assert.ok(layout.scrollWidth <= layout.clientWidth + 1, `${name} workspace overflow`);
  const file = resolve(root, `${name}.png`), bytes = await page.screenshot({ path: file, fullPage: true });
  evidence.push({ name, file, layout, sha256: createHash("sha256").update(bytes).digest("hex") });
}
async function drawer(label, expected, sections) {
  const button = page.getByRole("button", { name: `${zhMetric(label)}：查看明细`, exact: true }).first();
  if (!sections) assert.equal(await button.textContent(), String(expected.length));
  await button.click();
  const sheet = page.locator(".crm-sheet:visible"); await sheet.waitFor();
  assert.ok((await sheet.textContent()).includes("当前角色授权范围"));
  const lists = sections || [{ label: "匹配记录", ids: expected.map((row) => row.id) }];
  for (const list of lists) {
    const section = sheet.locator(".dashboard-drilldown > section").filter({ has: page.getByRole("heading", { name: `${zhMetric(list.label)} · ${list.ids.length} 条`, exact: true }) });
    await section.waitFor();
    const ids = [];
    if (list.ids.length) {
      while (true) {
        ids.push(...await section.locator(".dashboard-record-id").allTextContents());
        const next = section.locator("button[aria-label='下一页']");
        if (!await next.count() || await next.isDisabled()) break;
        await next.click(); await page.waitForTimeout(80);
      }
    } else await section.getByText("当前口径没有匹配记录", { exact: true }).waitFor();
    assert.deepEqual(ids.sort(), [...list.ids].sort(), `${label} drawer ids`);
  }
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });
}
try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();
  await route("", "业务总览");
  await page.waitForFunction((keys) => keys.every((key) => localStorage.getItem(key)), keys);
  const [sales, members] = await read();
  assert.ok((await page.getByRole("button", { name: "统计周期", exact: true }).textContent()).includes("季度初至今"));
  assert.equal(await page.getByText("部分会员数据待补", { exact: true }).count(), 0);
  assert.equal(await page.getByRole("tab").count(), 3);
  assert.equal(await page.locator('.dashboard-tabs > [data-slot="tabs-list"]').getAttribute("data-variant"), "default", "dashboard views must use the shadcn default Tabs style");
  assert.ok(await page.locator('.dashboard-panel[data-slot="card"] > [data-slot="card-header"]').count() > 0, "dashboard panels are not composed from shadcn Card slots");
  assert.ok(await page.locator('.dashboard-panel[data-slot="card"] > [data-slot="card-content"]').count() > 0, "dashboard panel content is not inside shadcn CardContent");
  for (const [width, height] of [[1440, 900], [1280, 800], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    for (const [view, title] of [["", "业务总览"], ["sales", "销售概览"], ["members", "会员运营概览"]]) { await route(view, title); await shot(`${view || "business"}-${width}x${height}`); }
  }
  pass("Three views, old #dashboard and desktop layout", "1440×900 / 1280×800 / 1024×768; browser timezone Los Angeles, statistics Shanghai");
  await page.setViewportSize({ width: 1280, height: 800 });
  await route("", "业务总览");
  const salesNumbers = await page.locator(".dashboard-summaries > section").first().locator(".dashboard-number").allTextContents();
  const memberNumbers = await page.locator(".dashboard-summaries > section").nth(1).locator(".dashboard-number").allTextContents();
  const summaryHelp = page.locator(".dashboard-summaries .overview-metric .dashboard-metric-help");
  assert.equal(await summaryHelp.count(), 8);
  await summaryHelp.first().hover();
  await page.getByRole("tooltip").getByText("查看计算逻辑", { exact: true }).waitFor();
  await summaryHelp.first().click();
  const logicPopover = page.locator(".dashboard-metric-help-popover:visible");
  await logicPopover.getByText("计算逻辑", { exact: true }).waitFor();
  await logicPopover.getByText(/所选起止日期|所选日期范围/).waitFor();
  await page.keyboard.press("Escape");
  pass("Every business summary metric exposes hover help and click-through calculation logic");
  await select("概览品牌范围", "Kivisense");
  assert.deepEqual(await page.locator(".dashboard-summaries > section").first().locator(".dashboard-number").allTextContents(), salesNumbers);
  const gpNumbers = await page.locator(".dashboard-summaries > section").nth(1).locator(".dashboard-number").allTextContents();
  await select("销售分销商范围", "Shanghai Partner");
  assert.deepEqual(await page.locator(".dashboard-summaries > section").nth(1).locator(".dashboard-number").allTextContents(), gpNumbers);
  const cnLeads = sales.leads.filter((row) => row.distributorId === "dist-cn");
  const snapshotAt = Date.now();
  const shanghaiToday = new Date(snapshotAt + 8 * 3_600_000).toISOString().slice(0, 10);
  const quarterMonth = Math.floor((Number(shanghaiToday.slice(5, 7)) - 1) / 3) * 3 + 1;
  const start = Date.parse(`${shanghaiToday.slice(0, 4)}-${String(quarterMonth).padStart(2, "0")}-01T00:00:00+08:00`);
  const end = Date.parse(`${shanghaiToday}T00:00:00+08:00`) + 86_400_000;
  const inPeriod = (row) => { const time = Date.parse(row.createdAt); return time >= start && time < end && time <= snapshotAt; };
  const notFuture = (row) => !Number.isFinite(Date.parse(row.createdAt)) || Date.parse(row.createdAt) <= snapshotAt;
  await drawer("本期新增 Lead", cnLeads.filter(inPeriod));
  await drawer("进行中 Deal", sales.deals.filter((row) => row.distributorId === "dist-cn" && notFuture(row) && ["DISCOVERY", "SOLUTION", "QUOTATION", "NEGOTIATION"].includes(row.stage)));
  await drawer("未关联会员意向", members.purchaseIntents.filter((row) => row.brand === "gp" && row.user_id === null));
  await drawer("同步异常", members.purchaseIntents.filter((row) => row.brand === "gp" && row.hq_sync_status === 0 && row.error?.trim()));
  const currentBefore = await page.getByRole("button", { name: "进行中 商机：查看明细", exact: true }).first().textContent();
  await period("今天"); assert.equal(await page.getByRole("button", { name: "进行中 商机：查看明细", exact: true }).first().textContent(), currentBefore);
  pass("Independent brand/distributor/date filters and exact snapshot drilldowns");
  await page.getByRole("tab", { name: "销售概览", exact: true }).click(); await page.getByRole("heading", { name: "销售概览", exact: true }).waitFor();
  assert.ok((await page.getByRole("button", { name: "统计周期", exact: true }).textContent()).includes("今天"));
  assert.ok((await page.getByRole("combobox", { name: "销售分销商范围" }).textContent()).includes("Shanghai Partner"));
  await period("季度初至今");
  const cohortLeads = cnLeads.filter(inPeriod);
  const metricActor = sales.users.find((user) => user.id === sales.currentUserId);
  assert.ok(metricActor, "metric actor must exist");
  const authorized = (rows) => metricActor.role === "HQ_ADMIN" ? rows : ["DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES", "VIEWER"].includes(metricActor.role) ? rows.filter((row) => row.distributorId === metricActor.distributorId) : [];
  const visibleLeads = authorized(sales.leads), visibleDeals = authorized(sales.deals);
  const numerator = cohortLeads.filter((lead) => {
    const targets = visibleDeals.filter((row) => row.id === lead.convertedDealId && row.distributorId === "dist-cn" && notFuture(row));
    if (targets.length !== 1) return false;
    const deal = targets[0], reverse = visibleDeals.filter((row) => row.sourceLeadId === lead.id);
    return lead.status === "CONVERTED" && deal.sourceLeadId === lead.id && deal.distributorId === lead.distributorId
      && visibleLeads.filter((row) => row.id === lead.id).length === 1
      && visibleLeads.filter((row) => row.convertedDealId === deal.id).length === 1
      && visibleDeals.filter((row) => row.id === deal.id).length === 1
      && reverse.length === 1 && reverse[0].id === deal.id;
  });
  const expectedConversion = cohortLeads.length ? `${Math.round(numerator.length / cohortLeads.length * 100)}%` : "—";
  assert.equal(await page.getByRole("button", { name: "新增 线索 转 商机 比例：查看明细", exact: true }).textContent(), expectedConversion);
  await drawer("新增 Lead 转 Deal 比例", [], [{ label: "分子：已确认转 Deal 的 Lead", ids: numerator.map((row) => row.id) }, { label: "分母：本期创建的全部 Lead", ids: cohortLeads.map((row) => row.id) }]);
  const cohortDeals = visibleDeals.filter((row) => row.distributorId === "dist-cn" && inPeriod(row));
  const won = cohortDeals.filter((row) => row.stage === "WON"), lost = cohortDeals.filter((row) => row.stage === "LOST");
  const expectedWinRate = won.length + lost.length ? `${Math.round(won.length / (won.length + lost.length) * 100)}%` : "—";
  assert.equal(await page.getByRole("button", { name: "已结案记录胜率：查看明细", exact: true }).textContent(), expectedWinRate);
  await drawer("已结案记录胜率", [], [{ label: "分子：当前赢单", ids: won.map((row) => row.id) }, { label: "分母：当前已结案", ids: [...won, ...lost].map((row) => row.id) }]);
  await page.locator(".dashboard-secondary > summary").click();
  const product = sales.products[0];
  const productDeals = sales.deals.filter((row) => row.productId === product.id && row.distributorId === "dist-cn" && inPeriod(row));
  await drawer(`${product.name} / 新增 Deal`, productDeals);
  await page.locator(".dashboard-chart-container").waitFor();
  await page.locator(".dashboard-trend-details > summary").click(); const firstBin = page.locator(".dashboard-trend-details tbody tr").first(); await firstBin.locator("button").first().click(); await page.locator(".dashboard-drilldown").waitFor(); await page.keyboard.press("Escape");
  pass("Ratio numerator/denominator, product table, chart rendering and trend-bucket drilldowns; filters survive tab switch");
  await page.getByRole("tab", { name: "会员运营概览", exact: true }).click(); await page.getByRole("heading", { name: "会员运营概览", exact: true }).waitFor();
  await drawer("本品牌关联集团客户数", members.customers.filter((customer) => members.brandUsers.some((row) => row.brand === "gp" && row.is_deleted === 0 && row.customer_id === customer.id)));
  assert.equal(await page.getByRole("heading", { name: "集团品牌关系结构", exact: true }).count(), 0);
  await select("概览品牌范围", "全部授权品牌");
  await drawer("集团客户记录数", members.customers);
  await page.getByRole("heading", { name: "集团品牌关系结构", exact: true }).waitFor();
  await drawer("集团品牌关系结构 / Kivisense + Kivicube", members.customers.filter((row) => row.id === "customer-1001"));
  pass("Deduplicated group drilldown, shared-brand customers and single-brand intersection hidden");
  const amended = structuredClone(members);
  amended.purchaseIntents.push({ ...members.purchaseIntents[0], id: "qa-inconsistent", error: "persisted old error", hq_sync_status: 1 });
  amended.purchaseIntents.push({ ...members.purchaseIntents[0], id: "qa-whitespace", error: "  \n ", hq_sync_status: 0, hq_ref: { present: true } });
  amended.purchaseIntents.push({ ...members.purchaseIntents[0], id: "qa-cross-brand", user_id: "user-un-1001-a", hq_sync_status: 0, error: null });
  await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [keys[1], amended]); await page.reload({ waitUntil: "networkidle" });
  await drawer("当前 HQ 同步状态 / 状态与错误不一致 / 待核验", amended.purchaseIntents.filter((row) => row.hq_sync_status === 1 && row.error?.trim()));
  await drawer("当前 HQ 同步状态 / 未同步", amended.purchaseIntents.filter((row) => row.hq_sync_status === 0 && !row.error?.trim()));
  await drawer("当前关联待核验意向", amended.purchaseIntents.filter((row) => row.id === "qa-cross-brand"));
  await shot("members-hq-and-association-edge-cases"); pass("HQ 0/1 error combinations and cross-brand association classification");
  const periodTrigger = page.getByRole("button", { name: "统计周期", exact: true });
  await periodTrigger.click();
  assert.match(await page.getByLabel("开始日期", { exact: true }).inputValue(), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(await page.getByLabel("结束日期", { exact: true }).inputValue(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(await page.getByRole("navigation", { name: "快捷日期范围", exact: true }).getByRole("button").count(), 12);
  assert.equal(await page.locator('[data-slot="calendar"] .rdp-month').count(), 2);
  assert.equal(await page.getByRole("button", { name: "应用", exact: true }).isEnabled(), true);
  const appliedFrom = await page.getByLabel("开始日期", { exact: true }).inputValue();
  const appliedTo = await page.getByLabel("结束日期", { exact: true }).inputValue();
  const [rangeYear, rangeMonth] = appliedTo.split("-");
  const customStart = `${rangeYear}-${rangeMonth}-01`;
  const customEnd = `${rangeYear}-${rangeMonth}-17`;
  const previousMonth = new Date(Number(rangeYear), Number(rangeMonth) - 2, 1);
  const previousMonthPrefix = `${previousMonth.getFullYear()}/${previousMonth.getMonth() + 1}/`;
  const daySelector = (value) => {
    const [year, month, day] = value.split("-").map(Number);
    return `[data-slot="calendar"] button[data-day="${year}/${month}/${day}"]:visible`;
  };
  const visibleDayValues = async () => page.locator('[data-slot="calendar"] button[data-day]:visible').evaluateAll((buttons) => buttons.map((button) => button.getAttribute("data-day")));
  let visibleDays = await visibleDayValues();
  assert.equal(visibleDays.length, new Set(visibleDays).size, "two-month calendar must not render duplicate visible dates");
  assert.equal(await page.locator(daySelector(customStart)).count(), 1, `${customStart} must be visible exactly once`);
  await page.locator(daySelector(customStart)).click();
  assert.equal(await page.getByLabel("开始日期", { exact: true }).inputValue(), customStart);
  assert.equal(await page.getByLabel("结束日期", { exact: true }).inputValue(), "");
  assert.equal(await page.getByRole("button", { name: "应用", exact: true }).isEnabled(), false);
  await page.locator(daySelector(customEnd)).click();
  assert.equal(await page.getByLabel("开始日期", { exact: true }).inputValue(), customStart);
  assert.equal(await page.getByLabel("结束日期", { exact: true }).inputValue(), customEnd);
  assert.equal(await page.getByRole("button", { name: "应用", exact: true }).isEnabled(), true);
  assert.equal(await page.locator(`${daySelector(customStart)}[data-range-start="true"]`).count(), 1, "input start and visual range start must agree");
  assert.equal(await page.locator(`${daySelector(customEnd)}[data-range-end="true"]`).count(), 1, "input end and visual range end must agree");
  assert.equal(await page.locator(`[data-slot="calendar"] button[data-day^="${previousMonthPrefix}"][data-range-middle="true"]:visible`).count(), 0, "the previous month must not remain visually selected");
  visibleDays = await visibleDayValues();
  assert.equal(visibleDays.length, new Set(visibleDays).size, "custom selection must keep every visible date unique");
  await page.getByRole("button", { name: "取消", exact: true }).click();
  assert.ok((await periodTrigger.textContent()).includes("季度初至今"), "Cancel must preserve the applied preset");
  await periodTrigger.click();
  assert.equal(await page.getByLabel("开始日期", { exact: true }).inputValue(), appliedFrom);
  assert.equal(await page.getByLabel("结束日期", { exact: true }).inputValue(), appliedTo);
  await page.locator(daySelector(customEnd)).click();
  assert.equal(await page.getByLabel("结束日期", { exact: true }).inputValue(), "");
  await page.locator(daySelector(customStart)).click();
  assert.equal(await page.getByLabel("开始日期", { exact: true }).inputValue(), customStart);
  assert.equal(await page.getByLabel("结束日期", { exact: true }).inputValue(), customEnd);
  await shot("date-range-reverse-selection");
  await page.getByRole("button", { name: "应用", exact: true }).click();
  assert.ok((await periodTrigger.textContent()).includes(`${customStart} – ${customEnd}`), "Apply must commit the custom range");
  pass("Composite shadcn date range picker supports unique two-month dates, first-click reset, reverse selection, cancel, and apply");
  const incompleteMembers = structuredClone(members);
  delete incompleteMembers.brandUsers[0].created_at;
  await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [keys[1], incompleteMembers]);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByText("Member 数据结构无法读取，原始数据已保留。", { exact: true }).waitFor();
  assert.deepEqual(JSON.parse(await page.evaluate((key) => localStorage.getItem(key), keys[1])), incompleteMembers);
  await page.evaluate((key) => localStorage.removeItem(key), keys[1]);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction((key) => Boolean(localStorage.getItem(key)), keys[1]);
  const freshMembers = (await read())[1];
  for (const row of [...freshMembers.customers, ...freshMembers.brandUsers, ...freshMembers.userProfiles, ...freshMembers.purchaseIntents]) {
    assert.ok(row.created_at && row.updated_at, `${row.id} must have complete timestamps`);
  }
  assert.ok(freshMembers.brandUsers.every((row) => row.is_deleted === 0 || row.is_deleted === 1));
  assert.equal(await page.getByText("部分会员数据待补", { exact: true }).count(), 0);
  pass("Incomplete member data is never presented as business metrics; a fresh complete prototype seed is created");
  const editedSales = structuredClone((await read())[0]), editedMembers = structuredClone(freshMembers);
  editedSales.leads[0].name = "QA sales edit";
  editedMembers.userProfiles[0].has_watch = editedMembers.userProfiles[0].has_watch === 1 ? 0 : 1;
  await page.evaluate(([keys, values]) => keys.forEach((key, index) => localStorage.setItem(key, JSON.stringify(values[index]))), [keys, [editedSales, editedMembers]]);
  await page.goto(`${base}/#settings`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Reset Sales Demo Data", exact: true }).click(); await page.getByRole("button", { name: "确认", exact: true }).click();
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).leads[0].name !== "QA sales edit", keys[0]);
  assert.deepEqual((await read())[1], editedMembers);
  const resetSales = (await read())[0];
  await page.getByRole("button", { name: "Reset Member Demo Data", exact: true }).click(); await page.getByRole("button", { name: "确认", exact: true }).click();
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).brandUsers.every((row) => row.is_deleted === 0), keys[1]);
  assert.deepEqual((await read())[0], resetSales); pass("Sales/member resets remain mutually isolated");
  await select("切换 Demo User", "Jason · Distributor Manager");
  await route("", "业务总览"); assert.equal(await page.getByRole("tab", { name: "会员运营概览", exact: true }).count(), 0); assert.equal(await page.getByRole("heading", { name: "会员摘要", exact: true }).count(), 0); assert.equal(await page.getByText(/Sowind/).count(), 0);
  const actor = sales.users.find((row) => row.id === "user-jason"); const hiddenLead = sales.leads.find((row) => row.distributorId !== actor.distributorId); const hiddenDeal = sales.deals.find((row) => row.distributorId !== actor.distributorId);
  for (const route of [`leads/${hiddenLead.id}`, `deals/${hiddenDeal.id}`]) { await page.goto(`${base}/#${route}`, { waitUntil: "networkidle" }); await page.getByText("记录不存在或不在当前角色授权范围", { exact: true }).waitFor(); }
  await route("members", "会员运营概览"); await page.getByText("当前角色无权查看会员运营概览", { exact: true }).waitFor(); assert.equal(await page.locator(".dashboard-number").count(), 0);
  await shot("unauthorized-member-dashboard"); pass("Role guard: hidden member stats, direct dashboard URL and sales detail URLs denied");
  assert.deepEqual(errors, []); assert.deepEqual(requests, []); pass("Console/runtime errors and failed requests", "0 / 0");
} catch (error) {
  results.push({ name: "Dashboard browser QA", status: "FAIL", detail: error.stack || String(error) }); await page.screenshot({ path: resolve(root, "FAILED.png"), fullPage: true }).catch(() => {}); throw error;
} finally {
  await writeFile(resolve(root, "results.json"), JSON.stringify({ base, completedAt: new Date().toISOString(), browser: "Chrome", timezone: "America/Los_Angeles", results, errors, requests, evidence }, null, 2));
  process.stdout.write(`Evidence ${root}\n`); await browser.close();
}
