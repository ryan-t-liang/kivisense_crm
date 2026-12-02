import { useEffect, useMemo, useState } from "react";
import { Button, Empty, Modal, Select, Switch, Table, Tag } from "@/components/crm/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useOptionalLanguage } from "@/i18n/LanguageProvider";
import { getActiveLocale } from "@/i18n/locale";
import { calculateDealStageDuration, dealTrackableFields } from "@/stores/crm-model";
import { dealStageLabels, useCrm } from "@/stores/crm-store";
import type { Deal, DealFieldHistory, DealHistory, DealTrackableField } from "@/types/crm";
import { date, dateTime } from "@/utils/format";

const fieldLabels: Record<DealTrackableField, { zh: string; en: string }> = {
  stage: { zh: "阶段", en: "Stage" },
  ownerId: { zh: "负责人", en: "Owner" },
  organizationId: { zh: "组织", en: "Organization" },
  primaryContactId: { zh: "主要联系人", en: "Primary Contact" },
  expectedClose: { zh: "预计成交日期", en: "Expected Close" },
  probability: { zh: "成交概率", en: "Probability" },
  priority: { zh: "优先级", en: "Priority" },
  productId: { zh: "产品", en: "Product" },
};

function durationText(value: number | null, en: boolean) {
  if (value === null) return en ? "Unknown" : "历史不完整";
  const hours = value / 3_600_000;
  if (hours < 24) return hours < 1 ? (en ? "Less than 1 hour" : "不足 1 小时") : `${Math.floor(hours)} ${en ? "hours" : "小时"}`;
  const days = Math.floor(hours / 24);
  return `${days} ${en ? (days === 1 ? "day" : "days") : "天"}`;
}

export function DealHistoryPanel({ deal }: { deal: Deal }) {
  const { state, currentUser, isHq, scoped, ensureDealHistoryBaseline, getDealHistories, getDealFieldHistories, getDealHistoryTrackingSettings, updateDealHistoryTrackingSettings } = useCrm();
  const en = (useOptionalLanguage()?.locale ?? getActiveLocale()) === "en-US";
  const [stageFilter, setStageFilter] = useState("ALL");
  const [fieldFilter, setFieldFilter] = useState("ALL");
  const [actorFilter, setActorFilter] = useState("ALL");
  const [period, setPeriod] = useState("ALL");
  const [detail, setDetail] = useState<DealHistory | DealFieldHistory | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const settings = getDealHistoryTrackingSettings();
  const [configEnabled, setConfigEnabled] = useState(settings.enabled);
  const [configFields, setConfigFields] = useState<DealTrackableField[]>(settings.trackedFields);

  useEffect(() => { ensureDealHistoryBaseline(deal.id); }, [deal.id, ensureDealHistoryBaseline]);
  const histories = getDealHistories(deal.id);
  const fieldHistories = getDealFieldHistories(deal.id);
  const durations = calculateDealStageDuration(deal, histories);
  const cutoff = period === "ALL" ? 0 : Date.now() - Number(period) * 86_400_000;
  const visibleStageHistory = histories.filter((item) => (stageFilter === "ALL" || item.changedFields.includes("stage") || item.recordType !== "UPDATED") && (!cutoff || Date.parse(item.createdAt) >= cutoff));
  const visibleFieldHistory = fieldHistories.filter((item) => (fieldFilter === "ALL" || item.field === fieldFilter) && (actorFilter === "ALL" || item.createdById === actorFilter) && (!cutoff || Date.parse(item.createdAt) >= cutoff));
  const ascendingStageEntries = [...histories].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.sequence - b.sequence);
  const previousStage = (row: DealHistory) => {
    if (row.recordType !== "UPDATED" || !row.changedFields.includes("stage")) return null;
    const index = ascendingStageEntries.findIndex((item) => item.id === row.id);
    return index > 0 ? ascendingStageEntries[index - 1].stage : null;
  };
  const visibleUsers = new Set(scoped(state.users).map((item) => item.id));
  const visibleOrganizations = new Set(scoped(state.organizations).map((item) => item.id));
  const visibleContacts = new Set(scoped(state.contacts).map((item) => item.id));
  const valueText = (row: DealFieldHistory, side: "old" | "new") => {
    const value = side === "old" ? row.oldValue : row.newValue;
    const snapshot = side === "old" ? row.oldDisplayValue : row.newDisplayValue;
    if (value === null) return "—";
    if (row.field === "stage" && typeof value === "string") return dealStageLabels[value as keyof typeof dealStageLabels] || value;
    if (row.field === "expectedClose" && typeof value === "string") return date(value);
    if (row.field === "probability") return `${value}%`;
    if (["ownerId", "organizationId", "primaryContactId", "productId"].includes(row.field)) {
      const allowed = row.field === "ownerId" ? visibleUsers.has(String(value)) : row.field === "organizationId" ? visibleOrganizations.has(String(value)) : row.field === "primaryContactId" ? visibleContacts.has(String(value)) : state.products.some((item) => item.id === value);
      return allowed ? snapshot || String(value) : (en ? "Unavailable reference" : "历史引用不可用");
    }
    return String(value);
  };
  const durationRows = durations.map((item, index) => ({ ...item, id: `${item.stage}-${item.enteredAt || "unknown"}-${index}` }));
  const stageColumns = [
    { title: en ? "Stage" : "阶段", render: (_: unknown, row: DealHistory) => <><strong>{dealStageLabels[row.stage]}</strong>{row.recordType !== "UPDATED" && <Tag size="small">{row.recordType === "CREATED" ? (en ? "Created" : "创建") : (en ? "Baseline" : "基线")}</Tag>}</> },
    { title: en ? "Previous Stage" : "上一阶段", render: (_: unknown, row: DealHistory) => previousStage(row) ? dealStageLabels[previousStage(row)!] : "—" },
    { title: en ? "Probability" : "成交概率", dataIndex: "probability", render: (value: number) => `${value}%` },
    { title: en ? "Expected Close" : "预计成交日期", dataIndex: "closeDate", render: (value: string) => date(value) },
    { title: en ? "Changed By" : "修改人", render: (_: unknown, row: DealHistory) => row.createdById ? state.users.find((item) => item.id === row.createdById)?.name || (en ? "Unavailable user" : "历史用户不可用") : (en ? "System baseline" : "系统基线") },
    { title: en ? "Changed At" : "修改时间", dataIndex: "createdAt", render: (value: string) => dateTime(value) },
    { title: en ? "Details" : "详情", render: (_: unknown, row: DealHistory) => <Button size="small" onClick={() => setDetail(row)}>{en ? "View" : "查看"}</Button> },
  ];
  const fieldColumns = [
    { title: en ? "Date" : "日期", dataIndex: "createdAt", render: (value: string) => dateTime(value) },
    { title: en ? "Changed By" : "修改人", render: (_: unknown, row: DealFieldHistory) => state.users.find((item) => item.id === row.createdById)?.name || (en ? "Unavailable user" : "历史用户不可用") },
    { title: en ? "Field" : "字段", render: (_: unknown, row: DealFieldHistory) => row.field === "__created__" ? (en ? "Record Created" : "记录创建") : (en ? fieldLabels[row.field].en : fieldLabels[row.field].zh) },
    { title: en ? "Old Value" : "修改前", render: (_: unknown, row: DealFieldHistory) => valueText(row, "old") },
    { title: en ? "New Value" : "修改后", render: (_: unknown, row: DealFieldHistory) => row.field === "__created__" ? (en ? "Created" : "已创建") : valueText(row, "new") },
    { title: en ? "Details" : "详情", render: (_: unknown, row: DealFieldHistory) => <Button size="small" onClick={() => setDetail(row)}>{en ? "View" : "查看"}</Button> },
  ];

  return <Card className="record-tab-card">
    <CardHeader className="record-tab-card-header"><div><CardTitle>{en ? "Opportunity History" : "商机历史"}</CardTitle><p className="text-sm text-muted-foreground">{en ? "Read-only stage snapshots, field changes, and known stage duration." : "只读展示阶段快照、字段变更和已知阶段停留时间。"}</p></div>{isHq && <Button onClick={() => { setConfigEnabled(settings.enabled); setConfigFields(settings.trackedFields); setConfigOpen(true); }}>{en ? "Tracking Settings" : "追踪设置"}</Button>}</CardHeader>
    <CardContent className="space-y-6">
      {histories.some((item) => item.recordType === "BASELINE") && <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{en ? "History starts from the system baseline. Earlier stage timing is unknown and has not been reconstructed from Activity text." : "历史从系统基线开始；此前阶段时间未知，未从 Activity 文本推断或回填。"}</div>}
      <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-base font-semibold">{en ? "Stage Duration" : "阶段停留时间"}</h3><Tag>{en ? `Current: ${dealStageLabels[deal.stage]}` : `当前：${dealStageLabels[deal.stage]}`}</Tag></div><Table rowKey="id" columns={[
        { title: en ? "Stage" : "阶段", dataIndex: "stage", render: (value: Deal["stage"]) => dealStageLabels[value] },
        { title: en ? "Entered At" : "进入时间", dataIndex: "enteredAt", render: (value: string | null) => value ? dateTime(value) : (en ? "Unknown" : "未知") },
        { title: en ? "Exited At" : "离开时间", dataIndex: "exitedAt", render: (value: string | null, row: typeof durationRows[number]) => value ? dateTime(value) : row.isCurrent ? (en ? "Current" : "当前") : "—" },
        { title: en ? "Duration" : "停留时长", dataIndex: "durationMs", render: (value: number | null) => durationText(value, en) },
      ]} dataSource={durationRows} pagination={false} scroll={{ x: 760 }} /></section>
      <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-base font-semibold">{en ? "Stage History" : "阶段历史"}</h3><div className="flex flex-wrap gap-2"><Select aria-label={en ? "Stage history filter" : "阶段历史筛选"} value={stageFilter} onChange={(value) => setStageFilter(String(value))} optionList={[{ value: "ALL", label: en ? "All core snapshots" : "全部核心快照" }, { value: "STAGE", label: en ? "Stage changes only" : "仅阶段变化" }]} /><Select aria-label={en ? "History period" : "历史时间范围"} value={period} onChange={(value) => setPeriod(String(value))} optionList={[{ value: "ALL", label: en ? "All time" : "全部时间" }, { value: "7", label: en ? "Last 7 days" : "最近 7 天" }, { value: "30", label: en ? "Last 30 days" : "最近 30 天" }, { value: "90", label: en ? "Last 90 days" : "最近 90 天" }]} /></div></div>{visibleStageHistory.length ? <Table rowKey="id" columns={stageColumns} dataSource={visibleStageHistory} pagination={false} scroll={{ x: 1100 }} /> : <Empty title={en ? "No stage history" : "暂无阶段历史"} description={en ? "Core state changes will appear here after they are saved." : "保存后的核心销售状态变化会显示在这里。"} />}</section>
      <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-base font-semibold">{en ? "Field History" : "字段历史"}</h3><div className="flex flex-wrap gap-2"><Select aria-label={en ? "Field filter" : "字段筛选"} value={fieldFilter} onChange={(value) => setFieldFilter(String(value))} optionList={[{ value: "ALL", label: en ? "All fields" : "全部字段" }, ...dealTrackableFields.map((item) => ({ value: item.id, label: en ? fieldLabels[item.id].en : fieldLabels[item.id].zh }))]} /><Select aria-label={en ? "Changed by filter" : "操作人筛选"} value={actorFilter} onChange={(value) => setActorFilter(String(value))} optionList={[{ value: "ALL", label: en ? "All users" : "全部用户" }, ...state.users.filter((user) => fieldHistories.some((item) => item.createdById === user.id)).map((user) => ({ value: user.id, label: user.name }))]} /></div></div>{visibleFieldHistory.length ? <Table rowKey="id" columns={fieldColumns} dataSource={visibleFieldHistory} pagination={false} scroll={{ x: 1050 }} /> : <Empty title={en ? "No field history" : "暂无字段历史"} description={settings.enabled ? (en ? "Tracked field changes will appear after a successful save." : "已启用字段在成功保存后的变化会显示在这里。") : (en ? "Field history tracking is disabled. Existing history is retained." : "字段历史追踪已停用，已有历史仍会保留。")} />}</section>
    </CardContent>
    <Modal visible={Boolean(detail)} title={en ? "History Details" : "历史详情"} footer={<Button onClick={() => setDetail(null)}>{en ? "Close" : "关闭"}</Button>} onCancel={() => setDetail(null)}>{detail && <dl className="grid grid-cols-[140px_1fr] gap-3 text-sm"><dt>{en ? "Record ID" : "记录 ID"}</dt><dd className="break-all">{detail.id}</dd><dt>{en ? "Change Set" : "变更批次"}</dt><dd className="break-all">{detail.changeSetId}</dd><dt>{en ? "Changed At" : "修改时间"}</dt><dd>{dateTime(detail.createdAt)}</dd><dt>{en ? "Record Type" : "记录类型"}</dt><dd>{detail.recordType}</dd>{"field" in detail ? <><dt>{en ? "Field" : "字段"}</dt><dd>{detail.field}</dd><dt>{en ? "Data Type" : "数据类型"}</dt><dd>{detail.dataType}</dd></> : <><dt>{en ? "Changed Fields" : "变化字段"}</dt><dd>{detail.changedFields.join(", ") || "—"}</dd></>}</dl>}</Modal>
    <Modal visible={configOpen} title={en ? "Deal Field History Tracking" : "商机字段历史追踪"} okText={en ? "Save" : "保存"} cancelText={en ? "Cancel" : "取消"} onCancel={() => setConfigOpen(false)} onOk={() => { if (updateDealHistoryTrackingSettings(configEnabled, configFields)) setConfigOpen(false); }}><div className="space-y-4"><label className="flex items-center justify-between gap-4 rounded-md border p-3"><span><strong>{en ? "Enable field history tracking" : "启用字段历史追踪"}</strong><small className="block text-muted-foreground">{en ? "Fixed stage snapshots remain active when this is off." : "停用后固定的核心阶段快照仍会继续记录。"}</small></span><Switch checked={configEnabled} onChange={setConfigEnabled} /></label><div className="grid gap-2 sm:grid-cols-2">{dealTrackableFields.map((item) => { const checked = configFields.includes(item.id); return <label key={item.id} className="flex items-center justify-between gap-3 rounded-md border p-3"><span><strong>{en ? fieldLabels[item.id].en : fieldLabels[item.id].zh}</strong><small className="block text-muted-foreground">{item.dataType}</small></span><Switch disabled={!configEnabled} checked={checked} onChange={(next) => setConfigFields((current) => next ? [...current, item.id] : current.filter((field) => field !== item.id))} /></label>; })}</div><p className="text-sm text-muted-foreground">{en ? `${configFields.length} of 20 fields selected. Changes are tracked only after saving this configuration.` : `已选择 ${configFields.length}/20 个字段；配置保存后才开始记录后续变化，不回填旧数据。`}</p></div></Modal>
  </Card>;
}
