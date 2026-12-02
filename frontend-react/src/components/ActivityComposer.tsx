import { useMemo, useState } from "react";
import { Button, Input, Select, SideSheet, TextArea, Toast } from "@/components/crm/ui";
import { CalendarPlus, CheckSquare2, Mail, Phone } from "lucide-react";
import { useCrm } from "@/stores/crm-store";
import type { Activity, ActivityWhatType, ActivityWhoType, CrmTaskPriority, CrmTaskStatus } from "@/types/crm";

type Mode = "CALL" | "TASK" | "EVENT";
const localDateTime = (date = new Date()) => { const offset = date.getTimezoneOffset() * 60_000; return new Date(date.getTime() - offset).toISOString().slice(0, 16); };
const toIso = (value: string) => new Date(value).toISOString();

export function ActivityComposer({ entityType, entityId }: { entityType: Activity["entityType"]; entityId: string }) {
  const { state, currentUser, addCrmTask, addCrmEvent } = useCrm();
  const [mode, setMode] = useState<Mode | null>(null);
  const record = entityType === "LEAD" ? state.leads.find((item) => item.id === entityId) : entityType === "CONTACT" ? state.contacts.find((item) => item.id === entityId) : entityType === "ORGANIZATION" ? state.organizations.find((item) => item.id === entityId) : state.deals.find((item) => item.id === entityId);
  const distributorId = record?.distributorId || currentUser.distributorId;
  const owners = state.users.filter((user) => (user.distributorId === distributorId || user.role === "HQ_ADMIN") && user.status !== "INACTIVE" && user.role !== "VIEWER");
  const contacts = state.contacts.filter((contact) => contact.distributorId === distributorId);
  const relatedOptions = useMemo(() => [
    ...state.organizations.filter((item) => item.distributorId === distributorId).map((item) => ({ value: `ORGANIZATION:${item.id}`, label: `Organization · ${item.name}` })),
    ...state.deals.filter((item) => item.distributorId === distributorId).map((item) => ({ value: `DEAL:${item.id}`, label: `Deal · ${item.name}` })),
  ], [distributorId, state.deals, state.organizations]);
  const defaultReferences = () => entityType === "LEAD" ? { whoType: "LEAD" as ActivityWhoType, whoId: entityId, whatType: null, whatId: null } : entityType === "CONTACT" ? { whoType: "CONTACT" as ActivityWhoType, whoId: entityId, whatType: null, whatId: null } : { whoType: null, whoId: null, whatType: entityType as ActivityWhatType, whatId: entityId };
  const [task, setTask] = useState({ subject: "", status: "NOT_STARTED" as CrmTaskStatus, priority: "NORMAL" as CrmTaskPriority, description: "", activityDate: localDateTime(new Date(Date.now() + 86_400_000)), ownerId: currentUser.id, relatedContactId: "", relatedTo: "", callDirection: "OUTBOUND" as "INBOUND" | "OUTBOUND", callDurationMinutes: "", callResult: "" });
  const [event, setEvent] = useState({ subject: "", description: "", startDateTime: localDateTime(new Date(Date.now() + 3_600_000)), endDateTime: localDateTime(new Date(Date.now() + 7_200_000)), isAllDay: false, location: "", ownerId: currentUser.id, relatedContactId: "", relatedTo: "" });
  const references = (relatedContactId: string, relatedTo: string) => {
    const base = defaultReferences();
    if ((entityType === "ORGANIZATION" || entityType === "DEAL") && relatedContactId) return { ...base, whoType: "CONTACT" as const, whoId: relatedContactId };
    if (entityType === "CONTACT" && relatedTo) { const [whatType, whatId] = relatedTo.split(":"); return { ...base, whatType: whatType as ActivityWhatType, whatId }; }
    return base;
  };
  const close = () => setMode(null);
  const saveTask = () => {
    if (!task.subject.trim() || !task.activityDate) return Toast.warning("请填写主题和日期");
    try {
      addCrmTask({ ...references(task.relatedContactId, task.relatedTo), subject: task.subject, taskSubtype: mode === "CALL" ? "CALL" : "TASK", status: mode === "CALL" ? "COMPLETED" : task.status, priority: task.priority, description: task.description, activityDate: toIso(task.activityDate), ownerId: task.ownerId, ...(mode === "CALL" ? { callDirection: task.callDirection, callDurationMinutes: task.callDurationMinutes ? Number(task.callDurationMinutes) : undefined, callResult: task.callResult } : {}) });
      close();
    } catch { /* Store reports validation errors. */ }
  };
  const saveEvent = () => {
    if (!event.subject.trim() || !event.startDateTime || !event.endDateTime) return Toast.warning("请填写主题、开始和结束时间");
    if (Date.parse(event.endDateTime) <= Date.parse(event.startDateTime)) return Toast.warning("结束时间必须晚于开始时间");
    try { addCrmEvent({ ...references(event.relatedContactId, event.relatedTo), subject: event.subject, description: event.description, startDateTime: toIso(event.startDateTime), endDateTime: toIso(event.endDateTime), isAllDay: event.isAllDay, location: event.location, ownerId: event.ownerId }); close(); } catch { /* Store reports validation errors. */ }
  };
  const relationFields = (value: { relatedContactId: string; relatedTo: string }, onChange: (patch: Partial<typeof value>) => void) => <>
    {(entityType === "ORGANIZATION" || entityType === "DEAL") && <label>关联联系人（可选）<Select filter aria-label="关联联系人" value={value.relatedContactId || "NONE"} onChange={(next) => onChange({ relatedContactId: String(next) === "NONE" ? "" : String(next) })} optionList={[{ value: "NONE", label: "不关联联系人" }, ...contacts.map((contact) => ({ value: contact.id, label: `${contact.name} · ${contact.email}` }))]} /></label>}
    {entityType === "CONTACT" && <label>关联业务对象（可选）<Select filter aria-label="关联业务对象" value={value.relatedTo || "NONE"} onChange={(next) => onChange({ relatedTo: String(next) === "NONE" ? "" : String(next) })} optionList={[{ value: "NONE", label: "不关联其他对象" }, ...relatedOptions]} /></label>}
  </>;
  return <section className="activity-composer" aria-label="销售活动创建器"><div><strong>销售活动</strong><p>在当前记录中创建电话、任务或会议。</p></div><div className="activity-composer-actions"><Button icon={<Phone />} onClick={() => setMode("CALL")}>记录电话</Button><Button icon={<CheckSquare2 />} onClick={() => setMode("TASK")}>新建任务</Button><Button icon={<CalendarPlus />} onClick={() => setMode("EVENT")}>新建会议</Button><Button icon={<Mail />} disabled title="未接通真实邮件服务">发送邮件</Button></div>
    {(mode === "CALL" || mode === "TASK") && <SideSheet visible title={mode === "CALL" ? "记录电话" : "新建任务"} width={580} onCancel={close} footer={<div className="sheet-footer"><Button onClick={close}>取消</Button><Button theme="solid" onClick={saveTask}>保存</Button></div>}><div className="form-stack"><label>主题<Input aria-label="活动主题" value={task.subject} onChange={(subject) => setTask((current) => ({ ...current, subject }))} /></label>{mode === "CALL" && <><label>通话方向<Select aria-label="通话方向" value={task.callDirection} onChange={(value) => setTask((current) => ({ ...current, callDirection: String(value) as "INBOUND" | "OUTBOUND" }))} optionList={[{ value: "OUTBOUND", label: "去电" }, { value: "INBOUND", label: "来电" }]} /></label><label>通话时长（分钟，可选）<Input aria-label="通话时长" type="number" value={task.callDurationMinutes} onChange={(callDurationMinutes) => setTask((current) => ({ ...current, callDurationMinutes }))} /></label><label>通话结果（可选）<Input aria-label="通话结果" value={task.callResult} onChange={(callResult) => setTask((current) => ({ ...current, callResult }))} /></label></>}{mode === "TASK" && <><label>状态<Select aria-label="任务状态" value={task.status} onChange={(value) => setTask((current) => ({ ...current, status: String(value) as CrmTaskStatus }))} optionList={[{ value: "NOT_STARTED", label: "未开始" }, { value: "IN_PROGRESS", label: "进行中" }, { value: "WAITING", label: "等待他人" }, { value: "DEFERRED", label: "已推迟" }, { value: "COMPLETED", label: "已完成" }]} /></label><label>优先级<Select aria-label="任务优先级" value={task.priority} onChange={(value) => setTask((current) => ({ ...current, priority: String(value) as CrmTaskPriority }))} optionList={[{ value: "HIGH", label: "高" }, { value: "NORMAL", label: "普通" }, { value: "LOW", label: "低" }]} /></label></>}<label>{mode === "CALL" ? "通话日期" : "截止日期"}<Input aria-label={mode === "CALL" ? "通话日期" : "截止日期"} type="datetime-local" value={task.activityDate} onChange={(activityDate) => setTask((current) => ({ ...current, activityDate }))} /></label><label>负责人<Select aria-label="活动负责人" value={task.ownerId} onChange={(ownerId) => setTask((current) => ({ ...current, ownerId: String(ownerId) }))} optionList={owners.map((owner) => ({ value: owner.id, label: owner.name }))} /></label>{relationFields(task, (patch) => setTask((current) => ({ ...current, ...patch })))}<label>备注<TextArea aria-label="活动备注" rows={4} value={task.description} onChange={(description) => setTask((current) => ({ ...current, description }))} /></label></div></SideSheet>}
    {mode === "EVENT" && <SideSheet visible title="新建会议" width={580} onCancel={close} footer={<div className="sheet-footer"><Button onClick={close}>取消</Button><Button theme="solid" onClick={saveEvent}>保存</Button></div>}><div className="form-stack"><label>主题<Input aria-label="会议主题" value={event.subject} onChange={(subject) => setEvent((current) => ({ ...current, subject }))} /></label><label className="crm-checkbox-row"><input type="checkbox" checked={event.isAllDay} onChange={(change) => setEvent((current) => ({ ...current, isAllDay: change.target.checked }))} />全天事件</label><label>开始时间<Input aria-label="开始时间" type="datetime-local" value={event.startDateTime} onChange={(startDateTime) => setEvent((current) => ({ ...current, startDateTime }))} /></label><label>结束时间<Input aria-label="结束时间" type="datetime-local" value={event.endDateTime} onChange={(endDateTime) => setEvent((current) => ({ ...current, endDateTime }))} /></label><label>地点<Input aria-label="会议地点" value={event.location} onChange={(location) => setEvent((current) => ({ ...current, location }))} /></label><label>负责人<Select aria-label="会议负责人" value={event.ownerId} onChange={(ownerId) => setEvent((current) => ({ ...current, ownerId: String(ownerId) }))} optionList={owners.map((owner) => ({ value: owner.id, label: owner.name }))} /></label>{relationFields(event, (patch) => setEvent((current) => ({ ...current, ...patch })))}<label>描述<TextArea aria-label="会议描述" rows={4} value={event.description} onChange={(description) => setEvent((current) => ({ ...current, description }))} /></label></div></SideSheet>}
  </section>;
}
