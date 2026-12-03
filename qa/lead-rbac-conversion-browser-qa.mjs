import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:4176";
const evidenceDir = process.env.LEAD_QA_EVIDENCE || "/tmp/kivisense-lead-rbac-conversion-qa";
const salesStorageKey = "kivisense-crm-standalone-sales-v2";

await mkdir(evidenceDir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const browserErrors = [];
const failedRequests = [];

async function newSession() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`);
  });
  page.on("requestfailed", (request) => {
    failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`);
  });
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.locator('input[type="email"]').fill("ryan@kivisense.com");
  await page.locator('input[type="password"]').fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();
  return { context, page };
}

async function go(page, route) {
  await page.goto(`${base}/#${route}`, { waitUntil: "networkidle" });
  await page.locator(".page-scroll").waitFor();
}

async function salesState(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), salesStorageKey);
}

async function selectOption(page, trigger, label) {
  await trigger.click();
  await page.getByRole("option", { name: label, exact: true }).click();
}

try {
  const hq = await newSession();
  await go(hq.page, "leads");
  await hq.page.getByRole("button", { name: "创建线索", exact: true }).click();
  const createSheet = hq.page.locator('[data-slot="sheet-content"]');
  await createSheet.waitFor();
  assert.equal(await createSheet.getByLabel("线索名称", { exact: true }).count(), 0, "salespeople must not be required to name a lead");
  assert.equal(await createSheet.getByLabel("线索描述", { exact: true }).count(), 1, "lead description must be the single required lead-content field");
  assert.ok(await createSheet.getByText("归属团队", { exact: true }).count(), "assigned-team field missing");
  assert.ok(await createSheet.getByRole("combobox", { name: "归属团队", exact: true }).count(), "HQ personal lead must have an editable team select");
  assert.ok(await createSheet.getByText("跟进销售", { exact: true }).count(), "sales-owner field missing");
  assert.ok(await createSheet.getByText("这里填写客户本人；“跟进销售”是我方人员。", { exact: true }).count(), "customer/internal owner explanation missing");

  const interestTrigger = createSheet.getByRole("button", { name: "产品兴趣", exact: true });
  await interestTrigger.click();
  const productOptions = await hq.page.locator(".crm-multi-options label").allTextContents();
  assert.deepEqual(productOptions.map((value) => value.trim()), ["Kivicube", "Kiviview", "KiviStudio"], "lead product interests must be exactly the three products");
  await interestTrigger.click();

  await createSheet.locator("#lead-contact-search").fill("QA New Customer");
  await createSheet.getByLabel("快速创建客户联系人", { exact: true }).waitFor();
  assert.ok(await createSheet.getByLabel("客户姓名", { exact: true }).count(), "quick-create customer-name field missing");
  await hq.page.screenshot({ path: `${evidenceDir}/hq-create-lead-zh.png`, fullPage: true });
  await createSheet.getByRole("button", { name: "取消", exact: true }).click();

  await go(hq.page, "leads");
  await selectOption(hq.page, hq.page.getByRole("combobox", { name: "切换 Demo User", exact: true }), "Jason · Distributor Manager");
  await hq.page.getByRole("button", { name: "创建线索", exact: true }).click();
  const distributorSheet = hq.page.locator('[data-slot="sheet-content"]');
  const lockedTeam = distributorSheet.locator('input[aria-label="归属团队"]');
  await lockedTeam.waitFor();
  assert.equal(await lockedTeam.isDisabled(), true, "distributor team must be locked");
  assert.equal(await lockedTeam.inputValue(), "Shanghai Partner", "distributor must be locked to its own team");
  assert.equal(await distributorSheet.getByRole("combobox", { name: "归属团队", exact: true }).count(), 0, "distributor must not get an editable team select");
  await hq.page.screenshot({ path: `${evidenceDir}/distributor-create-lead-zh.png`, fullPage: true });
  await hq.context.close();

  const conversion = await newSession();
  await go(conversion.page, "leads/lead-4");
  await conversion.page.getByRole("button", { name: "转为商机", exact: true }).click();
  const convertSheet = conversion.page.locator('[data-slot="sheet-content"]');
  await convertSheet.waitFor();
  for (const label of ["商机名称", "客户类型", "归属团队", "客户联系人（对方）", "跟进销售", "产品", "优先级", "预计成交日期", "初始阶段", "项目需求简述", "需求整理", "附加能力（可选）", "转换备注（可选）"]) {
    assert.ok(await convertSheet.getByText(label, { exact: true }).count(), `conversion field missing: ${label}`);
  }
  assert.equal(await convertSheet.locator('input[aria-label="转换归属团队"]').isDisabled(), true, "conversion team must preserve the lead scope");
  assert.equal(await convertSheet.getByRole("combobox", { name: "转换产品", exact: true }).textContent(), "Kivicube", "conversion product should default from lead product interest");

  const dateTrigger = convertSheet.getByRole("button", { name: "转换预计成交日期", exact: true });
  await dateTrigger.click();
  assert.ok(await conversion.page.locator('[data-slot="calendar"]').count(), "expected-close control must open the shadcn calendar");
  await conversion.page.keyboard.press("Escape");

  await convertSheet.locator("#convert-requirement-detail").fill("确认版本、交付范围、用量与上线时间。");
  await convertSheet.locator("#convert-note").fill("资格审查通过，转入正式商机。");
  await conversion.page.screenshot({ path: `${evidenceDir}/convert-lead-complete-fields-zh.png`, fullPage: true });
  await convertSheet.getByRole("button", { name: "转换", exact: true }).click();
  await conversion.page.waitForURL(/#deals\/deal-/u);

  let state = await salesState(conversion.page);
  const converted = state.deals.find((deal) => deal.sourceLeadId === "lead-4");
  assert.ok(converted, "converted deal missing from persisted state");
  assert.equal(converted.name, state.leads.find((lead) => lead.id === "lead-4").name, "generated deal name must not persist a locale-specific suffix");
  assert.equal(converted.priority, "MEDIUM");
  assert.equal(converted.requirementSummary, state.leads.find((lead) => lead.id === "lead-4").name);
  assert.equal(converted.requirementDetail, "确认版本、交付范围、用量与上线时间。");
  assert.equal(converted.conversionNote, "资格审查通过，转入正式商机。");

  await conversion.page.reload({ waitUntil: "networkidle" });
  await conversion.page.locator(".page-scroll").waitFor();
  state = await salesState(conversion.page);
  assert.ok(state.deals.some((deal) => deal.id === converted.id && deal.sourceLeadId === "lead-4"), "converted deal did not survive reload");

  for (const text of ["Lead status changed", "Deal created", "Stage changed", "Owner", "Distributor", "Expected Close", "Probability", "Add-ons"]) {
    assert.equal(await conversion.page.getByText(text, { exact: true }).count(), 0, `Chinese detail page leaked English UI: ${text}`);
  }

  const tokenAudit = await conversion.page.evaluate(() => {
    const resolveColor = (property) => {
      const probe = document.createElement("div");
      probe.style.backgroundColor = `var(${property})`;
      document.body.append(probe);
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return value;
    };
    const resolveBorder = () => {
      const probe = document.createElement("div");
      probe.style.border = "1px solid var(--border)";
      document.body.append(probe);
      const value = getComputedStyle(probe).borderTopColor;
      probe.remove();
      return value;
    };
    const card = resolveColor("--card");
    const border = resolveBorder();
    const inspect = (selector) => [...document.querySelectorAll(selector)].map((element) => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, border: style.borderTopColor, radius: style.borderRadius };
    });
    return {
      card,
      border,
      recordTabs: inspect(".record-tab-card"),
      sideSections: inspect(".side-section"),
      sideHeaders: inspect('.side-section > [data-slot="card-header"]'),
      activityCards: inspect(".activity-card"),
      summaryDirection: getComputedStyle(document.querySelector(".summary-strip")).flexDirection,
      titleSize: getComputedStyle(document.querySelector(".detail-title h1")).fontSize,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  assert.equal(tokenAudit.titleSize, "24px", "detail title does not use the normalized type scale");
  assert.equal(tokenAudit.summaryDirection, "row", "detail summary metrics must remain a horizontal shadcn Card composition");
  assert.ok(tokenAudit.overflow <= 1, `detail page overflow: ${tokenAudit.overflow}`);
  for (const item of [...tokenAudit.recordTabs, ...tokenAudit.sideSections, ...tokenAudit.activityCards]) {
    assert.equal(item.background, tokenAudit.card, "detail surface is not using --card");
    assert.equal(item.border, tokenAudit.border, "detail surface is not using --border");
  }
  for (const item of tokenAudit.sideHeaders) assert.equal(item.background, tokenAudit.card, "side-section header has an unrelated grey fill");
  await conversion.page.screenshot({ path: `${evidenceDir}/converted-deal-detail-zh.png`, fullPage: true });

  await conversion.page.getByText("EN", { exact: true }).click();
  for (const text of ["Activity", "Emails", "Comments", "Data", "Calls", "Tasks", "Notes", "Attachments", "Deal Details", "Sales Owner", "Assigned Team", "Customer Contact"]) {
    assert.ok(await conversion.page.getByText(text, { exact: true }).count(), `English detail label missing: ${text}`);
  }
  await conversion.page.getByRole("tab", { name: "Data", exact: true }).click();
  for (const text of ["Requirement Summary", "Requirement Details", "Conversion Note"]) {
    assert.ok(await conversion.page.getByText(text, { exact: true }).count(), `English detail data label missing: ${text}`);
  }
  for (const text of ["活动", "邮件", "评论", "资料", "电话", "任务", "笔记", "附件", "商机信息", "跟进销售", "归属团队", "阶段", "中", "商机资料"]) {
    assert.equal(await conversion.page.locator(".detail-page").getByText(text, { exact: true }).count(), 0, `English detail page leaked Chinese UI: ${text}`);
  }
  assert.ok(await conversion.page.getByText("确认版本、交付范围、用量与上线时间。", { exact: true }).count(), "customer-entered requirement detail was altered by UI localization");
  assert.ok(await conversion.page.getByText("资格审查通过，转入正式商机。", { exact: true }).count(), "customer-entered conversion note was altered by UI localization");
  assert.equal(await conversion.page.getByText(/ConfirmEdition/u).count(), 0, "UI localization partially rewrote customer-entered data");
  await conversion.page.screenshot({ path: `${evidenceDir}/converted-deal-detail-en.png`, fullPage: true });

  await conversion.page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await conversion.page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile detail page overflows the viewport");
  await conversion.context.close();

  assert.deepEqual(browserErrors, [], `browser errors: ${JSON.stringify(browserErrors)}`);
  assert.deepEqual(failedRequests, [], `failed requests: ${JSON.stringify(failedRequests)}`);
  const report = {
    status: "PASSED",
    hqTeamEditable: true,
    distributorTeamLocked: true,
    quickCreateContact: true,
    productOptions,
    conversionContractPersisted: true,
    shadcnCalendar: true,
    tokenAudit,
    chineseDetailLeaks: 0,
    englishDetailLeaks: 0,
    mobileOverflow: 0,
    browserErrors: 0,
    failedRequests: 0,
  };
  await writeFile(`${evidenceDir}/report.json`, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} finally {
  await browser.close();
}
