import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.PROTOTYPE_BASE_URL || "http://127.0.0.1:4173";
const screenshots = process.env.DETAIL_QA_SCREENSHOTS || "/tmp/kivisense-detail-review";
const detailRoutes = [
  "leads/lead-1",
  "deals/deal-1",
  "contacts/contact-1",
  "organizations/org-1",
  "products/product-kivicube",
  "distributors/dist-cn",
  "member-customers/customer-1001",
  "brand-members/user-gp-1001-a",
  "purchase-intents/intent-gp-linked",
  "marketing/activity/activity-demo-redemption-200-v1/participants",
];

await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
const failedRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
page.on("requestfailed", (request) => failedRequests.push(`${request.failure()?.errorText || "failed"} ${request.url()}`));

async function go(route) {
  await page.goto(`${base}/#${route}`, { waitUntil: "networkidle" });
  await page.locator(".page-scroll").waitFor();
}

async function pageMetrics(route) {
  return page.evaluate((currentRoute) => {
    const sidebar = document.querySelector(".detail-sidebar");
    const tabs = [...document.querySelectorAll('.record-tabs [data-slot="tabs-trigger"]')];
    const summaries = [...document.querySelectorAll(".summary-strip-item")];
    return {
      route: currentRoute,
      overflow: document.documentElement.scrollWidth - innerWidth,
      sidebarWidth: sidebar?.getBoundingClientRect().width ?? 0,
      tabWidths: tabs.map((tab) => Math.round(tab.getBoundingClientRect().width)),
      summaryGaps: summaries.slice(1).map((item, index) => Math.round((item.getBoundingClientRect().left - summaries[index].getBoundingClientRect().right) * 10) / 10),
      titleSize: document.querySelector(".detail-title h1") ? getComputedStyle(document.querySelector(".detail-title h1")).fontSize : "",
      directShadcnTabs: Boolean(document.querySelector('.record-tabs > [data-slot="tabs-list"]')),
    };
  }, route);
}

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();

  await page.goto(`${base}/#leads`, { waitUntil: "domcontentloaded" });
  await page.reload({ waitUntil: "domcontentloaded" });
  const leadSkeleton = page.locator('.lead-list-skeleton[aria-busy="true"]');
  await leadSkeleton.waitFor({ state: "visible" });
  assert.equal(await leadSkeleton.locator('[data-skeleton="customer"]').count(), 6, "lead list should render customer identity skeletons");
  await page.locator('.crm-table tbody tr[data-row-key="lead-1"]').waitFor();
  const zhLeadHeaders = (await page.locator(".crm-table thead th").allTextContents()).map((value) => value.trim()).filter(Boolean);
  assert.deepEqual(zhLeadHeaders.slice(0, 3), ["线索描述", "客户姓名", "组织"], "lead list field hierarchy");
  const seededLeadCells = page.locator('.crm-table tbody tr[data-row-key="lead-1"] td');
  assert.equal((await seededLeadCells.nth(1).innerText()).trim(), "了解高级版本、交付范围与演示安排", "lead list should display only the sales description");
  assert.equal((await seededLeadCells.nth(1).innerText()).includes("China AR Campaign Inquiry"), false, "internal lead name leaked into the sales UI");
  assert.equal((await seededLeadCells.nth(1).innerText()).includes("Bob Martinez"), false, "customer name leaked into the lead description column");
  assert.match(await seededLeadCells.nth(2).innerText(), /Bob Martinez/u, "customer name is missing from its own column");
  assert.match(await seededLeadCells.nth(3).innerText(), /Nike China/u, "organization is missing from its own column");
  const seededLeadText = await seededLeadCells.allTextContents();
  assert.ok(seededLeadText.filter((value) => /\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}/u.test(value)).length >= 2, "last activity and created time must use yyyy/mm/dd hh:mm:ss");
  assert.equal(await page.locator(".table-toolbar input").first().evaluate((element) => getComputedStyle(element).fontSize), "10px", "filter controls should be 2px smaller");
  await page.getByPlaceholder("搜索全部线索字段", { exact: true }).fill("bob.martinez@example.com");
  assert.equal(await page.locator('.crm-table tbody tr[data-row-key="lead-1"]').count(), 1, "lead full-field search should resolve contact email");
  await page.getByPlaceholder("搜索全部线索字段", { exact: true }).fill("");
  await page.screenshot({ path: `${screenshots}/lead-list-fields-zh.png`, fullPage: true });

  const desktop = [];
  for (const route of detailRoutes) {
    await go(route);
    const metrics = await pageMetrics(route);
    assert.ok(metrics.overflow <= 1, `${route}: document overflow ${metrics.overflow}`);
    assert.equal(metrics.titleSize, "24px", `${route}: inconsistent detail title size`);
    if (metrics.sidebarWidth) assert.ok(metrics.sidebarWidth >= 289, `${route}: narrow sidebar ${metrics.sidebarWidth}`);
    assert.ok(metrics.tabWidths.every((width) => width <= 180), `${route}: stretched tabs ${metrics.tabWidths.join(",")}`);
    assert.ok(metrics.summaryGaps.every((gap) => Math.abs(gap) <= 1), `${route}: summary background gap`);
    assert.equal(metrics.directShadcnTabs, true, `${route}: record workspace is not composed from shadcn Tabs slots`);
    desktop.push(metrics);
  }

  await go("leads/lead-1");
  await page.locator(".lead-product-summary").getByText("客户想了解的产品", { exact: true }).waitFor();
  assert.equal(await page.locator(".page-header p").count(), 0, "page title helper descriptions should be removed");
  const activityTab = page.getByRole("tab", { name: "活动", exact: true });
  await activityTab.focus();
  const tabFocus = await activityTab.evaluate((element) => {
    const style = getComputedStyle(element);
    return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth, boxShadow: style.boxShadow };
  });
  assert.ok(tabFocus.outlineStyle === "none" || tabFocus.outlineWidth === "0px", `legacy focus outline is stacked on shadcn ring: ${JSON.stringify(tabFocus)}`);
  assert.notEqual(tabFocus.boxShadow, "none", "keyboard-focused shadcn tab lost its accessible focus ring");
  const leadText = await page.locator(".detail-page").innerText();
  assert.equal(leadText.includes("UN已确认"), false, "lead status activity contains a partial token translation");
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await page.screenshot({ path: `${screenshots}/lead-detail-shadcn-zh.png`, fullPage: true });

  for (const [route, labels] of [
    ["leads/lead-1", ["编辑线索信息", "编辑联系人信息", "编辑组织信息"]],
    ["deals/deal-1", ["编辑商机信息"]],
    ["organizations/org-1", ["编辑信息"]],
    ["contacts/contact-1", ["编辑联系人"]],
    ["marketing/activity/activity-demo-redemption-200-v1/participants", ["编辑活动信息"]],
  ]) {
    await go(route);
    for (const label of labels) {
      await page.getByRole("button", { name: label, exact: true }).first().click();
      await page.locator('[data-slot="sheet-content"]').waitFor();
      await page.getByRole("button", { name: "取消", exact: true }).click();
    }
  }

  await go("leads");
  await page.getByRole("button", { name: "创建线索", exact: true }).click();
  const sheet = page.locator('[data-slot="sheet-content"]');
  const surfaces = await sheet.locator("button.crm-select:not(:disabled), button.crm-multi-select:not(:disabled)").evaluateAll((items) => items.map((item) => getComputedStyle(item).backgroundColor));
  assert.ok(surfaces.every((color) => color === "rgb(255, 255, 255)"), `editable controls are grey: ${surfaces.join(",")}`);
  await page.getByRole("button", { name: "产品兴趣", exact: true }).click();
  const scrollState = await page.locator(".crm-multi-options").evaluate((element) => ({
    overflowY: getComputedStyle(element).overflowY,
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    lastBottom: element.lastElementChild?.getBoundingClientRect().bottom ?? 0,
    contentBottom: element.getBoundingClientRect().bottom,
  }));
  assert.ok(["auto", "scroll"].includes(scrollState.overflowY), `multi-select overflow is ${scrollState.overflowY}`);
  assert.ok(scrollState.lastBottom <= scrollState.contentBottom + 1 || scrollState.scrollHeight > scrollState.clientHeight, "last multi-select option is unreachable");
  await page.getByRole("button", { name: "产品兴趣", exact: true }).click();
  await page.getByRole("button", { name: "创建线索", exact: true }).click();
  assert.equal(await sheet.getByLabel("线索名称", { exact: true }).count(), 0, "salespeople should not be asked to invent a lead name");
  assert.equal(await page.getByText("请输入线索描述", { exact: true }).count(), 1, "missing description field error");
  assert.equal(await page.locator("[data-sonner-toast]").count(), 0, "generic toast replaced field validation");
  await sheet.getByLabel("线索描述", { exact: true }).fill("客户希望了解个人版续费与交付范围");
  await sheet.getByLabel("客户联系人（对方）", { exact: true }).fill("QA Personal Customer");
  const quickCreate = sheet.getByRole("region", { name: "快速创建客户联系人", exact: true });
  await quickCreate.waitFor();
  await quickCreate.getByLabel("邮箱", { exact: true }).fill("qa.personal.0924@example.com");
  await quickCreate.getByLabel("电话", { exact: true }).fill("+971 50 000 0924");
  await quickCreate.getByLabel("国家/地区（可选）", { exact: true }).fill("United Arab Emirates");
  await sheet.getByRole("button", { name: "产品兴趣", exact: true }).click();
  await page.getByRole("checkbox", { name: "Kivicube", exact: true }).click();
  await page.keyboard.press("Escape");
  await sheet.getByRole("button", { name: "创建线索", exact: true }).click();
  await page.getByRole("heading", { name: "客户希望了解个人版续费与交付范围", exact: true }).waitFor();
  assert.deepEqual(await page.locator(".lead-context-field > span").allTextContents(), ["客户姓名", "组织"], "lead context field order");
  await page.getByRole("region", { name: "个人客户卡片", exact: true }).waitFor();
  assert.equal(await page.locator('.record-tabs > [data-slot="tabs-list"]').getAttribute("data-variant"), "default", "lead tabs should use the shadcn default variant");
  for (const tabName of ["活动", "邮件", "评论", "资料", "电话", "任务", "笔记", "附件"]) {
    await page.getByRole("tab", { name: tabName, exact: true }).click();
    assert.equal(await page.locator('.record-tabs [data-slot="tabs-content"][data-state="active"] > [data-slot="card"]').count(), 1, `${tabName}: active panel is not a shadcn Card`);
  }
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("region", { name: "个人客户卡片", exact: true }).waitFor();
  assert.equal(await page.getByText("QA Personal Customer", { exact: true }).count() > 0, true, "personal customer did not persist after reload");
  await page.screenshot({ path: `${screenshots}/lead-personal-customer-card-zh.png`, fullPage: true });

  await go("leads");
  const personalLeadRow = page.locator(".crm-table tbody tr", { hasText: "客户希望了解个人版续费与交付范围" });
  await personalLeadRow.waitFor();
  const personalLeadCells = personalLeadRow.locator("td");
  assert.equal((await personalLeadCells.nth(1).innerText()).trim(), "客户希望了解个人版续费与交付范围", "personal lead should display only the sales description");
  assert.match(await personalLeadCells.nth(2).innerText(), /QA Personal Customer/u, "personal customer is missing from its own column");
  assert.match(await personalLeadCells.nth(3).innerText(), /未关联组织/u, "personal lead should not masquerade as an organization");

  await go("organizations/org-1");
  await page.getByRole("tab", { name: "联系人", exact: true }).click();
  assert.equal(await page.locator('.record-tabs [data-slot="tabs-content"][data-state="active"] > [data-slot="card"]').count(), 1, "organization active tab should use a shadcn Card");
  await page.screenshot({ path: `${screenshots}/organization-contacts-zh.png`, fullPage: true });
  await go("contacts");
  await page.getByRole("button", { name: "创建联系人", exact: true }).click();
  const contactSheet = page.locator('[data-slot="sheet-content"]');
  for (const field of ["联系人姓名", "组织职位", "国家/地区", "喜好 / 备注"]) {
    await contactSheet.getByText(field, { exact: true }).first().waitFor();
  }
  assert.equal(await contactSheet.getByText("LinkedIn", { exact: true }).count(), 0, "Chinese contact form leaked LinkedIn label");
  assert.equal(await contactSheet.getByText("WhatsApp", { exact: true }).count(), 0, "Chinese contact form leaked WhatsApp label");
  assert.equal(await contactSheet.getByText("WeChat", { exact: true }).count(), 0, "Chinese contact form leaked WeChat label");
  await contactSheet.getByRole("button", { name: "取消", exact: true }).click();
  await go("marketing/activity/activity-demo-redemption-200-v1/participants");
  await page.screenshot({ path: `${screenshots}/marketing-participants-zh.png`, fullPage: true });

  await page.getByText("EN", { exact: true }).click();
  await go("leads");
  await page.locator(".crm-table tbody tr").first().waitFor();
  const enLeadHeaders = (await page.locator(".crm-table thead th").allTextContents()).map((value) => value.trim()).filter(Boolean);
  assert.deepEqual(enLeadHeaders.slice(0, 3), ["Lead Description", "Customer Name", "Organization"], "English lead list field hierarchy");
  const enLeadRowText = await page.locator(".crm-table tbody tr").first().innerText();
  assert.ok((enLeadRowText.match(/[A-Z][a-z]{2} \d{2}, \d{4} \d{2}:\d{2}:\d{2}/gu) || []).length >= 2, "English last activity and created time must use English month date-time with seconds");
  const englishCjk = {};
  for (const route of detailRoutes) {
    await go(route);
    const values = await page.locator("body").evaluate((body) => {
      const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
      const rows = [];
      let node = walker.nextNode();
      while (node) {
        const parent = node.parentElement;
        const value = node.textContent?.trim() || "";
        if (value && /[\u3400-\u9fff]/u.test(value) && value !== "中" && !parent?.closest('[data-i18n="off"]')) rows.push(value);
        node = walker.nextNode();
      }
      return rows;
    });
    if (values.length) englishCjk[route] = [...new Set(values)];
  }
  assert.deepEqual(englishCjk, {}, `English UI contains CJK: ${JSON.stringify(englishCjk)}`);
  await go("marketing/activity/activity-demo-redemption-200-v1/participants");
  await page.screenshot({ path: `${screenshots}/marketing-participants-en.png`, fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["leads/lead-1", "deals/deal-1", "organizations/org-1", "marketing/activity/activity-demo-redemption-200-v1/participants"]) {
    await go(route);
    const mobileOverflow = await page.evaluate(() => ({
      amount: document.documentElement.scrollWidth - innerWidth,
      offenders: [...document.querySelectorAll("body *")]
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.right > innerWidth + 1 || rect.left < -1;
        })
        .slice(0, 8)
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            tag: element.tagName,
            className: element.className?.toString().slice(0, 160) || "",
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
          };
        }),
    }));
    assert.ok(mobileOverflow.amount <= 1, `${route}: mobile document overflow ${JSON.stringify(mobileOverflow)}`);
  }

  assert.deepEqual(errors, []);
  assert.deepEqual(failedRequests, []);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", routes: detailRoutes.length, desktop, scrollState }, null, 2)}\n`);
} finally {
  await browser.close();
}
