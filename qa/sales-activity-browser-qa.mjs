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

try {
  await page.goto(`${base}/#login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("密码", { exact: true }).fill("kivisense");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.locator(".app-shell").waitFor();
  await page.goto(`${base}/#leads/lead-1`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "活动", exact: true }).click();
  await page.getByText("销售活动", { exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "发送邮件", exact: true }).isDisabled(), true, "Send Email must remain disabled without a real integration");

  await page.getByRole("button", { name: "记录电话", exact: true }).click();
  let sheet = page.locator('[data-slot="sheet-content"]');
  await sheet.getByLabel("活动主题").fill("Qualification call");
  await sheet.getByLabel("通话结果").fill("Connected");
  await sheet.getByLabel("活动备注").fill("Confirmed stakeholders and next steps.");
  await sheet.getByRole("button", { name: "保存", exact: true }).click();
  await page.getByText("Qualification call", { exact: true }).waitFor();
  let state = await sales();
  const call = state.crmTasks.find((item) => item.subject === "Qualification call");
  assert.deepEqual({ subtype: call.taskSubtype, status: call.activityStatus, whoType: call.whoType, whoId: call.whoId, whatId: call.whatId }, { subtype: "CALL", status: "COMPLETED", whoType: "LEAD", whoId: "lead-1", whatId: null });

  await page.getByRole("button", { name: "新建任务", exact: true }).click();
  sheet = page.locator('[data-slot="sheet-content"]');
  await sheet.getByLabel("活动主题").fill("Prepare solution workshop");
  await sheet.getByRole("button", { name: "保存", exact: true }).click();
  const taskCard = page.locator(".sales-activity-card").filter({ hasText: "Prepare solution workshop" });
  await taskCard.getByRole("button", { name: "完成", exact: true }).click();
  state = await sales();
  let task = state.crmTasks.find((item) => item.subject === "Prepare solution workshop");
  assert.equal(task.activityStatus, "COMPLETED"); assert.ok(task.completedAt);
  const completedCard = page.locator(".sales-activity-card").filter({ hasText: "Prepare solution workshop" });
  await completedCard.getByRole("button", { name: "重新打开", exact: true }).click();
  task = (await sales()).crmTasks.find((item) => item.subject === "Prepare solution workshop");
  assert.equal(task.activityStatus, "NOT_STARTED"); assert.equal(task.completedAt, null);
  await completedCard.getByRole("button", { name: "编辑", exact: true }).click();
  sheet = page.locator('[data-slot="sheet-content"]');
  await sheet.getByLabel("编辑任务主题").fill("Prepare final workshop");
  await sheet.getByRole("button", { name: "保存", exact: true }).click();
  await page.getByText("Prepare final workshop", { exact: true }).waitFor();

  await page.getByRole("button", { name: "新建会议", exact: true }).click();
  sheet = page.locator('[data-slot="sheet-content"]');
  await sheet.getByLabel("会议主题").fill("Customer workshop");
  await sheet.getByLabel("会议地点").fill("Shanghai");
  await sheet.getByRole("button", { name: "保存", exact: true }).click();
  await page.getByText("Customer workshop", { exact: true }).waitFor();
  state = await sales();
  assert.equal(state.crmEvents.filter((item) => item.subject === "Customer workshop").length, 1);
  assert.equal(state.activities.some((item) => item.title === "线索已创建"), true, "System audit rows were lost");

  for (const route of ["contacts/contact-1", "organizations/org-1", "deals/deal-1"]) {
    await page.goto(`${base}/#${route}`, { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: "活动", exact: true }).click();
    await page.getByRole("button", { name: "记录电话", exact: true }).waitFor();
    await page.getByRole("button", { name: "新建任务", exact: true }).waitFor();
    await page.getByRole("button", { name: "新建会议", exact: true }).waitFor();
  }

  await page.getByText("EN", { exact: true }).click();
  await page.getByRole("button", { name: "Log a Call", exact: true }).waitFor();
  await page.getByRole("button", { name: "New Task", exact: true }).waitFor();
  await page.getByRole("button", { name: "New Event", exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), "mobile document overflow");
  assert.deepEqual(errors, [], `Browser errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(failedRequests, [], `Failed requests: ${JSON.stringify(failedRequests)}`);
  process.stdout.write(`${JSON.stringify({ status: "PASSED", callCompleted: true, taskLifecycle: true, eventCreated: true, fourDetailsUnified: true, auditPreserved: true, fakeEmailDisabled: true, bilingual: true, mobileOverflow: 0 }, null, 2)}\n`);
} finally { await browser.close(); }
