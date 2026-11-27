import { useEffect, useMemo, useState } from "react";
import { format, isValid, parse } from "date-fns";
import { enUS, zhCN } from "date-fns/locale";
import { CalendarDays, ChevronDown } from "lucide-react";
import type { DateRange, Labels, Modifiers } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { useOptionalLanguage } from "@/i18n/LanguageProvider";
import { getActiveLocale } from "@/i18n/locale";
import { cn } from "@/lib/utils";
import { DAY, resolveRange, shanghaiDate, type PeriodPreset } from "./dashboard-model";

const shortcuts: Array<{ value: PeriodPreset; label: string }> = [
  { value: "custom", label: "自定义" },
  { value: "today", label: "今天" },
  { value: "yesterday", label: "昨天" },
  { value: "week", label: "本周（周日至今天）" },
  { value: "7", label: "过去 7 天" },
  { value: "lastWeek", label: "上周（周日至周六）" },
  { value: "28", label: "过去 28 天" },
  { value: "30", label: "过去 30 天" },
  { value: "month", label: "本月" },
  { value: "lastMonth", label: "上月" },
  { value: "90", label: "过去 90 天" },
  { value: "quarter", label: "季度初至今" },
];

const parseCalendarDate = (value: string) => {
  const parsed = parse(value, "yyyy-MM-dd", new Date());
  return isValid(parsed) ? parsed : undefined;
};
const dateValue = (date?: Date) => date ? format(date, "yyyy-MM-dd") : "";

const zhCalendarLabels: Partial<Labels> = {
  labelNav: () => "日历导航",
  labelNext: () => "下个月",
  labelPrevious: () => "上个月",
  labelMonthDropdown: () => "选择月份",
  labelYearDropdown: () => "选择年份",
  labelDayButton: (date: Date, modifiers: Modifiers) =>
    `${modifiers.today ? "今天，" : ""}${modifiers.selected ? "已选择，" : ""}${format(date, "yyyy年M月d日 EEEE", { locale: zhCN })}`,
};

type DashboardPeriodPickerProps = {
  className?: string;
  from: string;
  now: number;
  onApply: (value: { preset: PeriodPreset; from: string; to: string }) => void;
  preset: PeriodPreset;
  to: string;
};

export function DashboardPeriodPicker({ className, from, now, onApply, preset, to }: DashboardPeriodPickerProps) {
  const locale = useOptionalLanguage()?.locale ?? getActiveLocale();
  const localeDefinition = locale === "zh-CN" ? zhCN : enUS;
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [draftPreset, setDraftPreset] = useState(preset);
  const [draft, setDraft] = useState({ from, to });
  useEffect(() => {
    if (!open) {
      const appliedRange = resolveRange(preset, now, from, to).range;
      setDraftPreset(preset);
      setDraft(appliedRange ? {
        from: shanghaiDate(appliedRange.start),
        to: shanghaiDate(appliedRange.end - DAY),
      } : { from, to });
    }
  }, [open, preset, from, to, now]);
  const activeRange = resolveRange(preset, now, from, to).range;
  const triggerLabel = preset === "custom" && activeRange
    ? `${shanghaiDate(activeRange.start)} – ${shanghaiDate(activeRange.end - DAY)}`
    : shortcuts.find((item) => item.value === preset)?.label || "选择日期范围";
  const selected = useMemo<DateRange | undefined>(() => draft.from || draft.to ? {
    from: parseCalendarDate(draft.from),
    to: parseCalendarDate(draft.to),
  } : undefined, [draft]);
  const chooseShortcut = (value: PeriodPreset) => {
    setDraftPreset(value);
    if (value === "custom") return;
    const range = resolveRange(value, now).range;
    if (range) setDraft({ from: shanghaiDate(range.start), to: shanghaiDate(range.end - DAY) });
  };
  const result = resolveRange("custom", now, draft.from, draft.to);
  const apply = () => {
    if (!result.range) return;
    onApply({ preset: draftPreset === "custom" ? "custom" : draftPreset, ...draft });
    setOpen(false);
  };
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button type="button" variant="outline" className={cn("dashboard-period-trigger", className)} aria-label="统计周期" aria-expanded={open}>
        <CalendarDays aria-hidden="true" />
        <span>{triggerLabel}</span>
        <ChevronDown aria-hidden="true" />
      </Button>
    </PopoverTrigger>
    <PopoverContent className="dashboard-period-popover" align="end" sideOffset={8}>
      <div className="dashboard-period-layout">
        <nav className="dashboard-period-shortcuts" aria-label="快捷日期范围">
          {shortcuts.map((item) => <button key={item.value} type="button" data-active={draftPreset === item.value} onClick={() => chooseShortcut(item.value)}>{item.label}</button>)}
        </nav>
        <div className="dashboard-period-calendar">
          <div className="dashboard-period-inputs">
            <Field><FieldLabel htmlFor="dashboard-period-start">开始日期</FieldLabel><Input id="dashboard-period-start" readOnly value={draft.from} /></Field>
            <span aria-hidden="true">—</span>
            <Field><FieldLabel htmlFor="dashboard-period-end">结束日期</FieldLabel><Input id="dashboard-period-end" readOnly value={draft.to} /></Field>
          </div>
          <Calendar
            mode="range"
            showOutsideDays={false}
            resetOnSelect
            defaultMonth={isMobile
              ? selected?.from
              : selected?.to
                ? new Date(selected.to.getFullYear(), selected.to.getMonth() - 1, 1)
                : selected?.from}
            selected={selected}
            onSelect={(next) => {
              setDraftPreset("custom");
              setDraft({ from: dateValue(next?.from), to: dateValue(next?.to) });
            }}
            numberOfMonths={isMobile ? 1 : 2}
            locale={localeDefinition}
            labels={locale === "zh-CN" ? zhCalendarLabels : undefined}
            captionLayout="dropdown"
          />
          {!result.range && draft.from && <p className="dashboard-period-error">{result.error}</p>}
        </div>
      </div>
      <footer className="dashboard-period-footer">
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>取消</Button>
        <Button type="button" disabled={!result.range} onClick={apply}>应用</Button>
      </footer>
    </PopoverContent>
  </Popover>;
}
