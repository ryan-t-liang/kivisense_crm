import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { CalendarClock as IconCalendarClock, CircleCheck as IconTickCircle, Mail as IconMail, MessageSquare as IconComment, Phone as IconPhone } from "lucide-react";
import { useCrm } from "@/stores/crm-store";
import type { Activity } from "@/types/crm";
import { dateTime, initials } from "@/utils/format";
import { useOptionalLanguage } from "@/i18n/LanguageProvider";
import { getActiveLocale } from "@/i18n/locale";

const iconFor = (type: Activity["type"]) => type === "EMAIL" ? <IconMail /> : type === "CALL" ? <IconPhone /> : type === "COMMENT" ? <IconComment /> : type === "TASK" ? <IconTickCircle /> : <IconCalendarClock />;
const typeLabels: Record<Activity["type"], string> = { SYSTEM: "系统", EMAIL: "邮件", COMMENT: "评论", CALL: "电话", TASK: "任务", STATUS_CHANGE: "状态变更", STAGE_CHANGE: "阶段变更", ATTACHMENT: "附件", NOTE: "笔记" };
const titleLabels: Record<string, string> = {
  "Lead created": "线索已创建",
  "Lead status changed": "线索状态已变更",
  "Lead converted to Deal": "线索已转为商机",
  "Deal created": "商机已创建",
  "Stage changed": "商机阶段已变更",
  "Call logged": "电话记录已添加",
  "Comment added": "评论已添加",
  "Task created": "任务已创建",
  "Task completed": "任务已完成",
  "Task canceled": "任务已取消",
  "Task reopened": "任务已重新打开",
  "Note added": "笔记已添加",
  "Note updated": "笔记已更新",
  "Attachment uploaded": "附件已上传",
};
const englishTypeLabels: Record<Activity["type"], string> = { SYSTEM: "System", EMAIL: "Email", COMMENT: "Comment", CALL: "Call", TASK: "Task", STATUS_CHANGE: "Status Change", STAGE_CHANGE: "Stage Change", ATTACHMENT: "Attachment", NOTE: "Note" };
const englishTitleLabels: Record<string, string> = {
  "线索已创建": "Lead Created",
  "线索状态已变更": "Lead Status Changed",
  "线索已转为商机": "Lead Converted to Deal",
  "商机已创建": "Deal Created",
  "商机阶段已变更": "Deal Stage Changed",
  "电话记录已添加": "Call Logged",
  "评论已添加": "Comment Added",
  "任务已创建": "Task Created",
  "任务已完成": "Task Completed",
  "任务已取消": "Task Canceled",
  "任务已重新打开": "Task Reopened",
  "笔记已添加": "Note Added",
  "笔记已更新": "Note Updated",
  "附件已上传": "Attachment Uploaded",
};
const detailLabels: Record<string, string> = {
  NEW: "新线索", CONTACTED: "已联系", NURTURING: "培育中", QUALIFIED: "已确认", CONVERTED: "已转换", UNQUALIFIED: "不合格",
  DISCOVERY: "需求确认", SOLUTION: "方案阶段", QUOTATION: "报价阶段", NEGOTIATION: "商务推进", WON: "成交", LOST: "丢单",
};
export function localizedActivityDetail(detail: string, locale: "zh-CN" | "en-US") {
  if (locale === "en-US") {
    const englishExact: Record<string, string> = {
      "已沟通产品匹配情况与下一步演示安排。": "Discussed product fit and the next demo step.",
      "已沟通产品匹配度与下一次演示安排。": "Discussed product fit and the next demo step.",
      "由已确认线索转换。": "Converted from a qualified Lead.",
      "已进入需求确认。": "Moved to qualification.",
      "已进入需求确认阶段。": "Moved to qualification.",
      "已进入方案阶段。": "Moved to solution.",
      "已进入报价阶段。": "Moved to proposal.",
      "已进入商务推进阶段。": "Moved to negotiation.",
      "已进入成交阶段。": "Moved to won.",
      "已进入丢单阶段。": "Moved to lost.",
    };
    if (englishExact[detail]) return englishExact[detail];
    return detail
      .replace(/^来源：/u, "Source: ")
      .replace(/^由线索转换：/u, "Converted from: ")
      .replace(/^网站(?=\s|·|$)/u, "Website")
      .replace(/^活动 \/ 展会(?=\s|·|$)/u, "Event / Trade Show")
      .replace(/^合作伙伴转介(?=\s|·|$)/u, "Partner Referral")
      .replace(/^客户转介绍(?=\s|·|$)/u, "Customer Referral")
      .replace(/^付费搜索 \/ 社交媒体(?=\s|·|$)/u, "Paid Search / Social")
      .replace(/^主动销售开发(?=\s|·|$)/u, "Outbound Sales");
  }
  const exactLabels: Record<string, string> = {
    "Discussed product fit and the next demo step.": "已沟通产品匹配度与下一次演示安排。",
    "Converted from a qualified Lead.": "由已确认线索转换。",
    "Moved to discovery.": "已进入需求确认阶段。",
    "Moved to solution.": "已进入方案阶段。",
    "Moved to quotation.": "已进入报价阶段。",
    "Moved to negotiation.": "已进入商务推进阶段。",
    "Moved to won.": "已进入成交阶段。",
    "Moved to lost.": "已进入丢单阶段。",
  };
  if (exactLabels[detail]) return exactLabels[detail];
  const transition = detail.match(/^([A-Z_]+)\s*(?:→|->)\s*([A-Z_]+)$/u);
  if (transition) {
    return `${detailLabels[transition[1]] ?? transition[1]} → ${detailLabels[transition[2]] ?? transition[2]}`;
  }
  let next = detail;
  for (const [source, target] of Object.entries(detailLabels).sort(([left], [right]) => right.length - left.length)) next = next.replaceAll(source, target);
  return next
    .replace(/^Source:\s*/u, "来源：")
    .replace(/^Converted from\s*/u, "由线索转换：")
    .replace(/^Website(?=\s|·|$)/u, "网站")
    .replace(/^Event \/ Trade Show(?=\s|·|$)/u, "活动 / 展会")
    .replace(/^Partner Referral(?=\s|·|$)/u, "合作伙伴转介")
    .replace(/^Customer Referral(?=\s|·|$)/u, "客户转介绍")
    .replace(/^Paid Search \/ Social(?=\s|·|$)/u, "付费搜索 / 社交媒体")
    .replace(/^Outbound Sales(?=\s|·|$)/u, "主动销售开发");
}

export function ActivityTimeline({ entityType, entityId }: { entityType: Activity["entityType"]; entityId: string }) {
  const { state } = useCrm();
  const locale = useOptionalLanguage()?.locale ?? getActiveLocale();
  const rows = state.activities.filter((item) => item.entityType === entityType && item.entityId === entityId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!rows.length) return <Empty><EmptyHeader><EmptyTitle>暂无活动</EmptyTitle><EmptyDescription>邮件、电话、评论、任务和状态变化会统一出现在这里。</EmptyDescription></EmptyHeader></Empty>;
  return <div className="activity-timeline">{rows.map((item) => {
    const actor = state.users.find((user) => user.id === item.actorId);
    const actorName = actor?.name || (locale === "en-US" ? "System" : "系统");
    const title = locale === "en-US" ? englishTitleLabels[item.title] || item.title : titleLabels[item.title] || item.title;
    return <article key={item.id} className="activity-item"><div className="activity-rail"><span>{iconFor(item.type)}</span></div><Card className="activity-card"><CardHeader className="activity-card-header"><div><Avatar className="activity-avatar"><AvatarFallback>{initials(actorName)}</AvatarFallback></Avatar><strong>{actorName}</strong><Badge variant="outline">{locale === "en-US" ? englishTypeLabels[item.type] : typeLabels[item.type]}</Badge></div><time>{dateTime(item.createdAt)}</time></CardHeader><CardContent className="activity-card-content"><h3>{title}</h3>{item.detail && <p>{localizedActivityDetail(item.detail, locale)}</p>}</CardContent></Card></article>;
  })}</div>;
}
