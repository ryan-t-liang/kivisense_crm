import { ArrowUpRight, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CrmTask, CrmState } from "@/types/crm";
import { dateTime } from "@/utils/format";

type Group = "overdue" | "today" | "upcoming";
const relationRoutes: Record<CrmTask["relationType"], string> = { LEAD: "leads", DEAL: "deals", CONTACT: "contacts", ORGANIZATION: "organizations" };
const relationLabels: Record<CrmTask["relationType"], string> = { LEAD: "线索", DEAL: "商机", CONTACT: "联系人", ORGANIZATION: "组织" };

export function taskDueGroup(dueAt: string, now: Date): Group {
  const due = new Date(dueAt).getTime();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  return due < start ? "overdue" : due < nextDay ? "today" : "upcoming";
}

export function TaskWorkbench({ tasks, state, mode, canWrite, onEdit, onComplete }: {
  tasks: CrmTask[];
  state: CrmState;
  mode: "mine" | "team";
  canWrite: boolean;
  onEdit: (task: CrmTask) => void;
  onComplete: (task: CrmTask) => void;
}) {
  const now = new Date();
  const sorted = [...tasks].filter((task) => task.status === "OPEN").sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
  const groups: { id: Group; label: string; empty: string }[] = [
    { id: "overdue", label: "已逾期", empty: "没有逾期任务" },
    { id: "today", label: "今天截止", empty: "今天没有到期任务" },
    { id: "upcoming", label: "后续待办", empty: "暂无后续待办" },
  ];
  const visibleGroups = groups.filter((group) => sorted.some((task) => taskDueGroup(task.dueAt, now) === group.id));
  const relation = (task: CrmTask) => (task.relationType === "LEAD" ? state.leads : task.relationType === "DEAL" ? state.deals : task.relationType === "CONTACT" ? state.contacts : state.organizations).find((record) => record.id === task.relationId);
  return <div className="grid min-w-0 gap-3">
    {!visibleGroups.length && <Card className="gap-0 shadow-none"><CardContent className="py-8 text-center text-sm text-muted-foreground">暂无待办任务</CardContent></Card>}
    {visibleGroups.map((group) => {
      const items = sorted.filter((task) => taskDueGroup(task.dueAt, now) === group.id);
      return <Card key={group.id} className="gap-0 shadow-none">
        <CardHeader className="border-b"><CardTitle className="text-sm">{group.label} <span className="ml-1 font-normal text-muted-foreground">{items.length}</span></CardTitle></CardHeader>
        <CardContent className="p-0">{items.length ? <ul>{items.map((task) => {
          const record = relation(task);
          const owner = state.users.find((user) => user.id === task.ownerId);
          return <li key={task.id} className="min-w-0 border-b border-border last:border-0"><div className="flex min-w-0 flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><strong className="text-sm font-semibold">{task.title}</strong>{task.priority === "HIGH" && <Badge variant="outline">高优先级</Badge>}</div>
              <p className="mt-1 text-xs text-muted-foreground">{relationLabels[task.relationType]} · {record?.name || "关联记录不可用"}{mode === "team" && owner ? ` · ${owner.name}` : ""}</p>
              {task.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{task.description}</p>}</div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end"><time className="text-xs tabular-nums text-muted-foreground" dateTime={task.dueAt}>{dateTime(task.dueAt)}</time>
              {record && <Button size="sm" variant="outline" onClick={() => { window.location.hash = `${relationRoutes[task.relationType]}/${record.id}`; }}>打开记录 <ArrowUpRight /></Button>}
              {canWrite && <Button size="icon-sm" variant="ghost" aria-label={`编辑任务 ${task.title}`} onClick={() => onEdit(task)}><Pencil /></Button>}
              {canWrite && <Button size="sm" onClick={() => onComplete(task)}>完成</Button>}</div>
          </div></li>;
        })}</ul> : <p className="px-4 py-5 text-sm text-muted-foreground">{group.empty}</p>}</CardContent>
      </Card>;
    })}
  </div>;
}
