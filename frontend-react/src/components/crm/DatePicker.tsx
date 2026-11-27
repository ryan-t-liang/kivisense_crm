import { useMemo, useState } from "react";
import { format, isValid, parse } from "date-fns";
import { enUS, zhCN } from "date-fns/locale";
import { CalendarIcon, X } from "lucide-react";
import type { DateRange, Labels, Modifiers } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { useOptionalLanguage } from "@/i18n/LanguageProvider";
import { getActiveLocale } from "@/i18n/locale";
import { cn } from "@/lib/utils";

const parseDate = (value?: string) => {
  if (!value) return undefined;
  const parsed = parse(value.slice(0, 10), "yyyy-MM-dd", new Date());
  return isValid(parsed) ? parsed : undefined;
};

const dateValue = (date?: Date) => (date ? format(date, "yyyy-MM-dd") : "");

const zhCalendarLabels: Partial<Labels> = {
  labelNav: () => "日历导航",
  labelNext: () => "下个月",
  labelPrevious: () => "上个月",
  labelMonthDropdown: () => "选择月份",
  labelYearDropdown: () => "选择年份",
  labelDayButton: (date: Date, modifiers: Modifiers) =>
    `${modifiers.today ? "今天，" : ""}${modifiers.selected ? "已选择，" : ""}${format(date, "yyyy年M月d日 EEEE", { locale: zhCN })}`,
};

type DatePickerProps = {
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling";
  className?: string;
  disabled?: boolean;
  id?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  type?: "date" | "datetime-local";
  value?: string;
};

export function DatePicker({
  className,
  disabled,
  id,
  onChange,
  placeholder,
  type = "date",
  value = "",
  ...aria
}: DatePickerProps) {
  const locale = useOptionalLanguage()?.locale ?? getActiveLocale();
  const [open, setOpen] = useState(false);
  const selected = parseDate(value);
  const time = type === "datetime-local" ? value.slice(11, 16) || "09:00" : "";
  const localeDefinition = locale === "zh-CN" ? zhCN : enUS;
  const label = selected
    ? `${format(selected, locale === "zh-CN" ? "yyyy年M月d日" : "MMM d, yyyy", { locale: localeDefinition })}${type === "datetime-local" ? ` ${time}` : ""}`
    : placeholder || (locale === "zh-CN" ? "选择日期" : "Pick a date");
  const updateDate = (date?: Date) => {
    if (!date) return;
    onChange?.(
      type === "datetime-local"
        ? `${dateValue(date)}T${time}`
        : dateValue(date),
    );
    if (type === "date") setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn("crm-date-picker", className)}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-label={aria["aria-label"]}
            aria-invalid={aria["aria-invalid"]}
            aria-expanded={open}
            className="crm-date-trigger"
          >
            <CalendarIcon aria-hidden="true" />
            <span>{label}</span>
          </Button>
        </PopoverTrigger>
        {value && !disabled && (
          <button
            type="button"
            className="crm-date-clear"
            aria-label={locale === "zh-CN" ? "清除日期" : "Clear date"}
            onClick={() => onChange?.("")}
          >
            <X aria-hidden="true" />
          </button>
        )}
      </div>
      <PopoverContent className="crm-calendar-popover" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={updateDate}
          defaultMonth={selected}
          locale={localeDefinition}
          labels={locale === "zh-CN" ? zhCalendarLabels : undefined}
          captionLayout="dropdown"
        />
        {type === "datetime-local" && (
          <div className="crm-calendar-time">
            <label htmlFor={`${id || "date"}-time`}>
              {locale === "zh-CN" ? "时间" : "Time"}
            </label>
            <Input
              id={`${id || "date"}-time`}
              type="time"
              value={time}
              onChange={(event) =>
                selected &&
                onChange?.(`${dateValue(selected)}T${event.target.value}`)
              }
            />
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

type DateRangePickerProps = {
  className?: string;
  disabled?: boolean;
  from: string;
  id?: string;
  label: string;
  onChange: (range: { from: string; to: string }) => void;
  to: string;
};

export function DateRangePicker({
  className,
  disabled,
  from,
  id = "date-picker-range",
  label,
  onChange,
  to,
}: DateRangePickerProps) {
  const locale = useOptionalLanguage()?.locale ?? getActiveLocale();
  const isMobile = useIsMobile();
  const localeDefinition = locale === "zh-CN" ? zhCN : enUS;
  const selected = useMemo<DateRange | undefined>(
    () =>
      from || to ? { from: parseDate(from), to: parseDate(to) } : undefined,
    [from, to],
  );
  const display = selected?.from
    ? selected.to
      ? `${format(selected.from, locale === "zh-CN" ? "yyyy年M月d日" : "MMM d, yyyy", { locale: localeDefinition })} – ${format(selected.to, locale === "zh-CN" ? "yyyy年M月d日" : "MMM d, yyyy", { locale: localeDefinition })}`
      : format(
          selected.from,
          locale === "zh-CN" ? "yyyy年M月d日" : "MMM d, yyyy",
          { locale: localeDefinition },
        )
    : locale === "zh-CN"
      ? "选择日期范围"
      : "Pick a date range";
  return (
    <Field className={cn("crm-date-range-field", className)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            className="crm-date-range-trigger"
          >
            <CalendarIcon aria-hidden="true" />
            <span>{display}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="crm-calendar-popover crm-calendar-range-popover"
          align="start"
        >
          <Calendar
            mode="range"
            defaultMonth={selected?.from}
            selected={selected}
            onSelect={(next) =>
              onChange({ from: dateValue(next?.from), to: dateValue(next?.to) })
            }
            numberOfMonths={isMobile ? 1 : 2}
            locale={localeDefinition}
            labels={locale === "zh-CN" ? zhCalendarLabels : undefined}
            captionLayout="dropdown"
          />
        </PopoverContent>
      </Popover>
    </Field>
  );
}
