import { CircleHelp } from "lucide-react";
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useOptionalLanguage } from "@/i18n/LanguageProvider";
import { getActiveLocale, translateText } from "@/i18n/locale";

type MetricLogic = { en: string; zh: string };

type DashboardMetricHelpProps = {
  label: string;
  logic: MetricLogic;
};

export function DashboardMetricHelp({ label, logic }: DashboardMetricHelpProps) {
  const locale = useOptionalLanguage()?.locale ?? getActiveLocale();
  const localizedLabel = translateText(label);
  const button = <button type="button" className="dashboard-metric-help" aria-label={locale === "zh-CN" ? `查看${label}计算逻辑` : `View calculation logic for ${localizedLabel}`}><CircleHelp aria-hidden="true" /></button>;
  return <TooltipProvider delayDuration={180}>
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>{button}</PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="top">{locale === "zh-CN" ? "查看计算逻辑" : "View calculation logic"}</TooltipContent>
      </Tooltip>
      <PopoverContent className="dashboard-metric-help-popover" align="start" sideOffset={6}>
        <PopoverHeader>
          <PopoverTitle>{localizedLabel}</PopoverTitle>
        </PopoverHeader>
        <div className="dashboard-metric-help-body">
          <strong>{locale === "zh-CN" ? "计算逻辑" : "Calculation"}</strong>
          <p>{locale === "zh-CN" ? logic.zh : logic.en}</p>
        </div>
      </PopoverContent>
    </Popover>
  </TooltipProvider>;
}

export function dashboardMetricLogic(label: string, note = "", temporal: "period" | "current" = "period") {
  const context: MetricLogic = temporal === "period"
    ? { zh: "仅统计所选起止日期内创建的记录，并应用当前分销商、品牌和权限范围。", en: "Counts records created within the selected start and end dates, using the current distributor, brand, and permission scope." }
    : { zh: "统计当前可见且未处于未来时间的记录，不随日期范围变化。", en: "Counts currently visible records that are not future-dated. This metric does not change with the date range." };
  if (label.includes("转 Deal 比例")) return { zh: "分子为本期创建且已确认关联唯一 Deal 的 Lead；分母为本期创建的全部 Lead。计算公式：分子 ÷ 分母 × 100%；分母为 0 时显示“—”。", en: "Numerator: Leads created in the period with one confirmed linked Deal. Denominator: all Leads created in the period. Formula: numerator ÷ denominator × 100%. Displays “—” when the denominator is zero." };
  if (label.includes("胜率")) return { zh: "分子为当前状态是 WON 的已结案 Deal；分母为当前状态是 WON 或 LOST 的 Deal。计算公式：WON ÷ (WON + LOST) × 100%；没有已结案记录时显示“—”。", en: "Numerator: closed Deals currently marked WON. Denominator: Deals currently marked WON or LOST. Formula: WON ÷ (WON + LOST) × 100%. Displays “—” when there are no closed Deals." };
  if (label.includes("逾期销售任务")) return { zh: "筛选状态为 OPEN，且到期时间早于当前查看时刻的销售任务；每条任务按 ID 计数一次。", en: "Counts sales tasks whose status is OPEN and whose due time is earlier than the current view time. Each task ID is counted once." };
  if (label.includes("进行中") && label.includes("Deal")) return { zh: "统计当前阶段为需求发现、方案沟通、报价或谈判的 Deal；已赢单、已输单和未来创建的记录不计入。", en: "Counts Deals currently in Discovery, Solution, Quotation, or Negotiation. Won, lost, and future-dated records are excluded." };
  if (label.includes("未关联") && label.includes("意向")) return { zh: "统计尚未关联品牌会员档案的购买意向；这是允许但需要核查的业务状态，不代表同步失败。", en: "Counts purchase intents that are not linked to a brand member profile. This is an allowed state that needs review, not a sync failure." };
  if (label.includes("同步异常")) return { zh: "统计同步状态为未同步，且存在非空错误信息的购买意向；已同步但仍有错误的记录单独归入待核验。", en: "Counts purchase intents marked unsynced with a non-empty error. Synced records that still contain an error are reviewed separately." };
  if (label.includes("集团客户")) return { zh: `按集团客户 ID 去重统计，不按品牌档案、手机号或 UnionID 合并。${context.zh}`, en: `Deduplicates by group customer ID. Brand profiles, phone numbers, and UnionIDs are not merged. ${context.en}` };
  if (label.includes("品牌档案") || label.includes("档案")) return { zh: `${label.includes("新增") || label.includes("本期") ? "统计所选日期范围内创建" : "统计当前未删除"}的品牌用户档案；不同品牌档案分别计数，不按自然人跨品牌合并。`, en: `${label.includes("新增") || label.includes("本期") ? "Counts brand user profiles created in the selected period" : "Counts current non-deleted brand user profiles"}. Profiles from different brands are counted separately and are not merged into one person.` };
  if (label.includes("购买意向") || label.includes("意向")) return { zh: `${label.includes("新增") || label.includes("本期") ? "统计所选日期范围内创建" : "统计当前可见"}的独立购买意向记录；每条意向按 ID 计数一次，不等同于 Sales Lead 或 Deal。`, en: `${label.includes("新增") || label.includes("本期") ? "Counts independent purchase intents created in the selected period" : "Counts currently visible independent purchase intents"}. Each intent ID is counted once and is not a Sales Lead or Deal.` };
  if (label.includes("新增 Lead")) return { zh: `统计所选日期范围内创建的 Lead，不区分当前状态；每条 Lead 按 ID 计数一次。${note ? `补充口径：${note}。` : ""}`, en: "Counts Leads created in the selected date range, regardless of current status. Each Lead ID is counted once." };
  if (label.includes("新增 Deal")) return { zh: `统计所选日期范围内创建的 Deal，不区分当前阶段；每条 Deal 按 ID 计数一次。${note ? `补充口径：${note}。` : ""}`, en: "Counts Deals created in the selected date range, regardless of current stage. Each Deal ID is counted once." };
  if (label.includes("占比")) return { zh: `分子为当前分类的记录数，分母为同一图表全部分类的记录数；计算公式：分子 ÷ 分母 × 100%。${note ? `补充口径：${note}。` : ""}`, en: "Numerator: records in the current category. Denominator: all categorized records in the same chart. Formula: numerator ÷ denominator × 100%." };
  return { zh: `${context.zh}${note ? `补充口径：${note}。` : "每条记录按 ID 计数一次。"}`, en: `${context.en} Each record ID is counted once.` };
}
