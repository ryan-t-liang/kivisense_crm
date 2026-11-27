import { useEffect, useState } from "react";
import { Button, Input, Select, Table, TextArea, Toast } from "@/components/crm/ui";
import { Pencil as IconEdit, Plus as IconPlus, Search as IconSearch } from "lucide-react";
import { FormSideSheet, PageHeader, StatusTag, TableEntity } from "@/components/CrmUi";
import { useCrm } from "@/stores/crm-store";
import { getAssignableOwnersForDistributor } from "@/stores/crm-model";
import type { Contact, CrmTask, Deal, Lead, Organization } from "@/types/crm";
import { dateTime, matchesSearch } from "@/utils/format";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TaskWorkbench } from "@/features/work/TaskWorkbench";
import { SalesPipelineCard } from "@/features/work/SalesPipelineCard";

const localDateTimeInput = (value: Date) => {
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
};
const relationLabels: Record<CrmTask["relationType"], string> = { LEAD: "线索", DEAL: "商机", CONTACT: "联系人", ORGANIZATION: "组织" };
const priorityLabels: Record<CrmTask["priority"], string> = { LOW: "低优先级", MEDIUM: "普通", HIGH: "高优先级" };
const blank = { title: "", relationType: "LEAD" as CrmTask["relationType"], relationId: "", ownerId: "", dueAt: localDateTimeInput(new Date(Date.now() + 86_400_000)), priority: "MEDIUM" as CrmTask["priority"], description: "" };
export function TasksPage() {
  const { state, currentUser, scoped, canWrite, addTask, updateTask } = useCrm();
  const [status, setStatus] = useState("OPEN"); const [keyword, setKeyword] = useState(""); const [open, setOpen] = useState(false);
  const [view, setView] = useState("mine");
  useEffect(() => setView("mine"), [currentUser.id]);
  const [editing, setEditing] = useState<CrmTask | null>(null); const [form, setForm] = useState(blank);
  const tasks = scoped(state.tasks).filter((item) => {
    const relation = (item.relationType === "LEAD" ? state.leads : item.relationType === "DEAL" ? state.deals : item.relationType === "CONTACT" ? state.contacts : state.organizations).find((record) => record.id === item.relationId);
    return (status === "all" || item.status === status) && matchesSearch(keyword, item, relation, state.users.find((user) => user.id === item.ownerId), state.distributors.find((distributor) => distributor.id === item.distributorId));
  });
  const myOpenTasks = scoped(state.tasks).filter((task) => task.ownerId === currentUser.id && task.status === "OPEN");
  const teamOpenTasks = scoped(state.tasks).filter((task) => task.ownerId !== currentUser.id && task.status === "OPEN");
  const isSales = currentUser.role === "DISTRIBUTOR_SALES";
  const myLeads = scoped(state.leads).filter((lead) => lead.ownerId === currentUser.id);
  const myDeals = scoped(state.deals).filter((deal) => deal.ownerId === currentUser.id);
  const pool = (type: CrmTask["relationType"]): (Lead | Deal | Contact | Organization)[] => type === "LEAD" ? state.leads : type === "DEAL" ? state.deals : type === "CONTACT" ? state.contacts : state.organizations;
  const relationOptions = scoped(pool(form.relationType)).filter((item) => !editing || item.distributorId === editing.distributorId);
  const relation = relationOptions.find((item) => item.id === form.relationId);
  const distributorId = editing?.distributorId || relation?.distributorId || "";
  const owners = getAssignableOwnersForDistributor(state.users, distributorId);
  const start = (task?: CrmTask) => {
    setEditing(task || null);
    const first = scoped(state.leads)[0];
    const firstOwners = first ? getAssignableOwnersForDistributor(state.users, first.distributorId) : [];
    setForm(task ? { title: task.title, relationType: task.relationType, relationId: task.relationId, ownerId: task.ownerId, dueAt: localDateTimeInput(new Date(task.dueAt)), priority: task.priority, description: task.description } : { ...blank, dueAt: localDateTimeInput(new Date(Date.now() + 86_400_000)), relationId: first?.id || "", ownerId: firstOwners.find((user) => user.id === currentUser.id)?.id || firstOwners[0]?.id || "" });
    setOpen(true);
  };
  const save = () => {
    if (!form.title.trim() || !relation || !form.ownerId || !Number.isFinite(Date.parse(form.dueAt))) { Toast.warning("请完成必填字段并选择有效时间"); return; }
    const payload = { ...form, dueAt: new Date(form.dueAt).toISOString() };
    const saved = editing ? updateTask(editing.id, payload) : addTask({ ...payload, distributorId, status: "OPEN" });
    if (saved) setOpen(false);
  };
  const columns = [
    { title: "任务", dataIndex: "title", width: 250, render: (_: unknown, task: CrmTask) => <TableEntity name={task.title} detail={task.description} /> },
    { title: "关联记录", render: (_: unknown, task: CrmTask) => `${relationLabels[task.relationType]} · ${pool(task.relationType).find((item) => item.id === task.relationId)?.name || "—"}` },
    { title: "负责人", dataIndex: "ownerId", render: (value: string, task: CrmTask) => <Select disabled={!canWrite} size="small" value={value} onChange={(next) => updateTask(task.id, { ownerId: String(next) })} optionList={getAssignableOwnersForDistributor(state.users, task.distributorId).map((user) => ({ value: user.id, label: user.name }))} /> },
    { title: "截止时间", dataIndex: "dueAt", render: (value: string) => dateTime(value) }, { title: "优先级", dataIndex: "priority", render: (value: CrmTask["priority"]) => priorityLabels[value] },
    { title: "状态", dataIndex: "status", render: (value: CrmTask["status"]) => <StatusTag value={value} label={value === "OPEN" ? "待完成" : value === "DONE" ? "已完成" : "已取消"} /> },
    { title: "操作", render: (_: unknown, task: CrmTask) => <div className="row-actions"><Button disabled={!canWrite} size="small" icon={<IconEdit />} onClick={() => start(task)}>编辑</Button>{task.status === "OPEN" && <><Button disabled={!canWrite} size="small" onClick={() => updateTask(task.id, { status: "DONE" })}>完成</Button><Button disabled={!canWrite} size="small" type="tertiary" onClick={() => updateTask(task.id, { status: "CANCELED" })}>取消</Button></>}</div> },
  ];
  return <div className="page"><PageHeader title={isSales ? "我的工作台" : "任务"} actions={canWrite && <Button theme="solid" icon={<IconPlus />} onClick={() => start()}>创建任务</Button>} />
    <Tabs value={view} onValueChange={setView} className="min-w-0"><TabsList aria-label="任务视图"><TabsTrigger value="mine">我的待办</TabsTrigger><TabsTrigger value="team">团队待办</TabsTrigger><TabsTrigger value="all">全部任务</TabsTrigger></TabsList>
      <TabsContent value="mine"><div className={isSales ? "grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]" : "min-w-0"}><TaskWorkbench tasks={myOpenTasks} state={state} mode="mine" canWrite={canWrite} onEdit={start} onComplete={(task) => updateTask(task.id, { status: "DONE" })} />{isSales && <SalesPipelineCard leads={myLeads} deals={myDeals} />}</div></TabsContent>
      <TabsContent value="team"><TaskWorkbench tasks={teamOpenTasks} state={state} mode="team" canWrite={canWrite} onEdit={start} onComplete={(task) => updateTask(task.id, { status: "DONE" })} /></TabsContent>
      <TabsContent value="all"><section className="data-surface"><div className="table-toolbar"><Input prefix={<IconSearch />} value={keyword} onChange={setKeyword} showClear placeholder="搜索全部任务字段" /><Select value={status} onChange={(value) => setStatus(String(value))} optionList={[{ value: "all", label: "全部状态" }, { value: "OPEN", label: "待完成" }, { value: "DONE", label: "已完成" }, { value: "CANCELED", label: "已取消" }]} /></div><Table rowKey="id" columns={columns} dataSource={tasks} pagination={{ pageSize: 10 }} scroll={{ x: 1050 }} /></section></TabsContent>
    </Tabs>
    <FormSideSheet visible={open} title={editing ? "编辑任务" : "创建任务"} onCancel={() => setOpen(false)} onOk={save}><div className="form-stack">
      <label>任务名称<Input aria-label="任务名称" value={form.title} onChange={(value) => setForm((current) => ({ ...current, title: value }))} /></label>
      <label>关联类型<Select aria-label="关联类型" value={form.relationType} onChange={(value) => setForm((current) => ({ ...current, relationType: String(value) as CrmTask["relationType"], relationId: "", ownerId: editing ? current.ownerId : "" }))} optionList={[["LEAD", "线索"], ["DEAL", "商机"], ["CONTACT", "联系人"], ["ORGANIZATION", "组织"]].map(([value, label]) => ({ value, label }))} /></label>
      <label>关联记录<Select aria-label="关联记录" filter value={form.relationId} onChange={(value) => { const selected = relationOptions.find((item) => item.id === String(value)); const possibleOwners = selected ? getAssignableOwnersForDistributor(state.users, editing?.distributorId || selected.distributorId) : []; setForm((current) => ({ ...current, relationId: String(value), ownerId: possibleOwners.find((user) => user.id === current.ownerId)?.id || possibleOwners.find((user) => user.id === currentUser.id)?.id || possibleOwners[0]?.id || "" })); }} optionList={relationOptions.map((item) => ({ value: item.id, label: item.name }))} /></label>
      <label>跟进销售<Select aria-label="跟进销售" value={form.ownerId} onChange={(value) => setForm((current) => ({ ...current, ownerId: String(value) }))} optionList={owners.map((user) => ({ value: user.id, label: user.name }))} /></label>
      <label>截止时间<Input aria-label="截止时间" type="datetime-local" value={form.dueAt} onChange={(value) => setForm((current) => ({ ...current, dueAt: value }))} /></label>
      <label>优先级<Select aria-label="优先级" value={form.priority} onChange={(value) => setForm((current) => ({ ...current, priority: String(value) as CrmTask["priority"] }))} optionList={[["LOW", "低优先级"], ["MEDIUM", "普通"], ["HIGH", "高优先级"]].map(([value, label]) => ({ value, label }))} /></label>
      <label>备注<TextArea value={form.description} onChange={(value) => setForm((current) => ({ ...current, description: value }))} /></label>
    </div></FormSideSheet>
  </div>;
}
