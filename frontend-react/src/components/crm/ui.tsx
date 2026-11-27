import {
  Children,
  Fragment,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type ComponentProps,
  type FormEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { ChevronDown, UploadIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar as AvatarRoot, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button as ShadcnButton } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty as EmptyRoot,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input as ShadcnInput } from "@/components/ui/input";
import { DatePicker } from "@/components/crm/DatePicker";
import { getActiveLocale } from "@/i18n/locale";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  RadioGroup as ShadcnRadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import {
  Select as ShadcnSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton as ShadcnSkeleton } from "@/components/ui/skeleton";
import { Switch as ShadcnSwitch } from "@/components/ui/switch";
import {
  Table as ShadcnTable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tabs as ShadcnTabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Textarea as ShadcnTextarea } from "@/components/ui/textarea";
import {
  Tooltip as ShadcnTooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type ButtonProps = Omit<
  ComponentProps<typeof ShadcnButton>,
  "size" | "type"
> & {
  block?: boolean;
  htmlType?: "button" | "submit" | "reset";
  icon?: ReactNode;
  iconPosition?: "left" | "right";
  loading?: boolean;
  size?: "small" | "default" | "large";
  theme?: "solid" | "borderless" | "light";
  type?: "primary" | "secondary" | "tertiary" | "warning" | "danger";
};

export function Button({
  block,
  children,
  className,
  htmlType = "button",
  icon,
  iconPosition = "left",
  loading,
  size = "default",
  theme,
  type,
  disabled,
  ...props
}: ButtonProps) {
  const variant =
    type === "danger"
      ? "destructive"
      : theme === "solid"
        ? "default"
        : theme === "borderless" || type === "tertiary"
          ? "ghost"
          : type === "secondary"
            ? "secondary"
            : "outline";
  const mappedSize =
    size === "small" ? "sm" : size === "large" ? "lg" : "default";
  return (
    <ShadcnButton
      type={htmlType}
      variant={variant}
      size={mappedSize}
      disabled={disabled || loading}
      className={cn(block && "w-full", className)}
      {...props}
    >
      {iconPosition === "left" && icon}
      {children}
      {iconPosition === "right" && icon}
    </ShadcnButton>
  );
}

type InputProps = Omit<
  ComponentProps<typeof ShadcnInput>,
  "onChange" | "prefix"
> & {
  onChange?: (value: string) => void;
  onEnterPress?: (event: KeyboardEvent<HTMLInputElement>) => void;
  prefix?: ReactNode;
  showClear?: boolean;
};

export function Input({
  className,
  onChange,
  onEnterPress,
  onKeyDown,
  prefix,
  showClear,
  value,
  ...props
}: InputProps) {
  const dateType: "date" | "datetime-local" | undefined =
    props.type === "date" || props.type === "datetime-local"
      ? (props.type as "date" | "datetime-local")
      : undefined;
  if (dateType)
    return (
      <DatePicker
        aria-label={props["aria-label"]}
        aria-invalid={props["aria-invalid"]}
        className={className}
        disabled={props.disabled}
        id={props.id}
        onChange={onChange}
        placeholder={props.placeholder}
        type={dateType}
        value={typeof value === "string" ? value : ""}
      />
    );
  const field = (
    <ShadcnInput
      {...props}
      className={cn(prefix && "pl-8", showClear && "pr-8", className)}
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key === "Enter") onEnterPress?.(event);
      }}
    />
  );
  if (!prefix && !showClear) return field;
  return (
    <span className="crm-input-shell">
      {prefix && <span className="crm-input-prefix">{prefix}</span>}
      {field}
      {showClear && value && (
        <button
          type="button"
          className="crm-input-clear"
          aria-label="清除"
          onClick={() => onChange?.("")}
        >
          ×
        </button>
      )}
    </span>
  );
}

type TextAreaProps = Omit<ComponentProps<typeof ShadcnTextarea>, "onChange"> & {
  autosize?: { minRows?: number; maxRows?: number };
  onChange?: (value: string) => void;
};

export function TextArea({
  autosize,
  onChange,
  rows,
  ...props
}: TextAreaProps) {
  return (
    <ShadcnTextarea
      rows={rows ?? autosize?.minRows}
      onChange={(event) => onChange?.(event.target.value)}
      {...props}
    />
  );
}

type InputNumberProps = Omit<
  ComponentProps<typeof ShadcnInput>,
  "onChange" | "value" | "prefix" | "size"
> & {
  onChange?: (value: number | string) => void;
  precision?: number;
  suffix?: ReactNode;
  value?: number | string;
};

export function InputNumber({
  className,
  onChange,
  precision,
  suffix,
  value,
  ...props
}: InputNumberProps) {
  return (
    <span className="crm-number-input">
      <ShadcnInput
        className={className}
        type="number"
        step={precision === 0 ? 1 : props.step}
        value={value ?? ""}
        onChange={(event) =>
          onChange?.(
            event.target.value === "" ? "" : Number(event.target.value),
          )
        }
        {...props}
      />
      {suffix && <span>{suffix}</span>}
    </span>
  );
}

export type SelectOption = {
  value: string | number;
  label: ReactNode;
  disabled?: boolean;
};
type SelectProps = {
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-invalid"?: boolean;
  className?: string;
  disabled?: boolean;
  filter?: boolean;
  id?: string;
  multiple?: boolean;
  onChange?: (value: string | number | Array<string | number>) => void;
  optionList?: SelectOption[];
  placeholder?: string;
  size?: "small" | "default";
  value?: string | number | Array<string | number>;
};

export function Select({
  className,
  disabled,
  filter,
  id,
  multiple,
  onChange,
  optionList = [],
  placeholder,
  size,
  value,
  ...aria
}: SelectProps) {
  const [filterOpen, setFilterOpen] = useState(false);
  const byString = (next: string) =>
    optionList.find((option) => String(option.value) === next)?.value ?? next;
  if (multiple) {
    const values = Array.isArray(value) ? value : [];
    const selected = new Set(values.map(String));
    const label = optionList
      .filter((option) => selected.has(String(option.value)))
      .map((option) => option.label);
    return (
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id={id}
            disabled={disabled}
            className={cn("crm-multi-select", className)}
            aria-label={aria["aria-label"]}
            aria-labelledby={aria["aria-labelledby"]}
            aria-invalid={aria["aria-invalid"]}
          >
            {label.length ? (
              <span>
                {label.map((item, index) => (
                  <span key={index}>
                    {item}
                    {index < label.length - 1 ? " · " : ""}
                  </span>
                ))}
              </span>
            ) : (
              placeholder || "请选择"
            )}
            <ChevronDown aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="crm-multi-options" align="start">
          {optionList.map((option) => (
            <label key={String(option.value)}>
              <Checkbox
                checked={selected.has(String(option.value))}
                disabled={option.disabled}
                onCheckedChange={(checked) => {
                  const next = checked
                    ? [...values, option.value]
                    : values.filter(
                        (item) => String(item) !== String(option.value),
                      );
                  onChange?.(next);
                }}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </PopoverContent>
      </Popover>
    );
  }
  if (filter) {
    const selected = optionList.find(
      (option) => String(option.value) === String(value),
    );
    return (
      <Popover open={filterOpen} onOpenChange={setFilterOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            disabled={disabled}
            className={cn("crm-select crm-filter-select", className)}
            aria-label={aria["aria-label"]}
            aria-labelledby={aria["aria-labelledby"]}
            aria-invalid={aria["aria-invalid"]}
            role="combobox"
            aria-expanded={filterOpen}
          >
            <span>{selected?.label ?? placeholder ?? "请选择"}</span>
            <ChevronDown aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="crm-filter-options" align="start">
          <Command>
            <CommandInput placeholder="搜索选项…" />
            <CommandList>
              <CommandEmpty>没有匹配选项</CommandEmpty>
              <CommandGroup>
                {optionList.map((option) => (
                  <CommandItem
                    key={String(option.value)}
                    value={String(option.value)}
                    keywords={
                      typeof option.label === "string"
                        ? [option.label]
                        : undefined
                    }
                    disabled={option.disabled}
                    data-checked={String(option.value) === String(value)}
                    onSelect={() => {
                      onChange?.(option.value);
                      setFilterOpen(false);
                    }}
                  >
                    {option.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    );
  }
  return (
    <ShadcnSelect
      value={value === undefined ? undefined : String(value)}
      onValueChange={(next) => onChange?.(byString(next))}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        className={cn("crm-select", className)}
        size={size === "small" ? "sm" : "default"}
        aria-label={aria["aria-label"]}
        aria-labelledby={aria["aria-labelledby"]}
        aria-invalid={aria["aria-invalid"]}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {optionList.map((option) => (
          <SelectItem
            key={String(option.value)}
            value={String(option.value)}
            disabled={option.disabled}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </ShadcnSelect>
  );
}

type BannerProps = {
  children?: ReactNode;
  className?: string;
  closeIcon?: ReactNode;
  description?: ReactNode;
  title?: ReactNode;
  type?: "info" | "warning" | "danger" | "success";
};

export function Banner({
  children,
  className,
  description,
  title,
  type = "info",
}: BannerProps) {
  return (
    <Alert
      className={cn("crm-banner", `is-${type}`, className)}
      variant={type === "danger" ? "destructive" : "default"}
    >
      {title && <AlertTitle>{title}</AlertTitle>}
      {description && <AlertDescription>{description}</AlertDescription>}
      {children}
    </Alert>
  );
}

type TagProps = ComponentProps<typeof Badge> & {
  color?: "green" | "blue" | "amber" | "red" | "grey" | "cyan";
  size?: "small" | "large";
};
export function Tag({ className, color = "grey", size, ...props }: TagProps) {
  return (
    <Badge
      className={cn(
        "crm-tag",
        `is-${color}`,
        size === "small" && "is-small",
        className,
      )}
      variant="outline"
      {...props}
    />
  );
}

type AvatarProps = Omit<ComponentProps<typeof AvatarRoot>, "color" | "size"> & {
  color?: string;
  size?: "extra-small" | "small" | "default" | "large";
};
export function Avatar({
  children,
  className,
  color = "grey",
  size = "default",
  ...props
}: AvatarProps) {
  return (
    <AvatarRoot
      className={cn("crm-avatar", `is-${color}`, `is-${size}`, className)}
      {...props}
    >
      <AvatarFallback>{children}</AvatarFallback>
    </AvatarRoot>
  );
}

export function Empty({
  children,
  description,
  title,
  className,
}: {
  children?: ReactNode;
  description?: ReactNode;
  title?: ReactNode;
  className?: string;
}) {
  return (
    <EmptyRoot className={cn("crm-empty", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon">—</EmptyMedia>
        {title && <EmptyTitle>{title}</EmptyTitle>}
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </EmptyRoot>
  );
}

function SkeletonTitle() {
  return <ShadcnSkeleton className="h-5 w-1/3" />;
}
function SkeletonParagraph({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grid gap-2">
      {Array.from({ length: rows }, (_, index) => (
        <ShadcnSkeleton key={index} className="h-4 w-full" />
      ))}
    </div>
  );
}
export function Skeleton({
  active: _active,
  children,
  loading = true,
  placeholder,
}: {
  active?: boolean;
  children?: ReactNode;
  loading?: boolean;
  placeholder?: ReactNode;
}) {
  return loading ? (
    <div className="crm-skeleton">{placeholder ?? <SkeletonParagraph />}</div>
  ) : (
    children
  );
}
Skeleton.Title = SkeletonTitle;
Skeleton.Paragraph = SkeletonParagraph;

type SheetProps = {
  children?: ReactNode;
  className?: string;
  closeOnEsc?: boolean;
  footer?: ReactNode;
  maskClosable?: boolean;
  motion?: boolean;
  onCancel: () => void;
  placement?: "right" | "left" | "top" | "bottom";
  title?: ReactNode;
  visible?: boolean;
  width?: number;
};
export function SideSheet({
  children,
  className,
  closeOnEsc = true,
  footer,
  maskClosable = true,
  onCancel,
  placement = "right",
  title,
  visible = false,
  width = 640,
}: SheetProps) {
  return (
    <Sheet
      open={visible}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <SheetContent
        side={placement}
        className={cn("crm-sheet", className)}
        style={{ width: `min(${width}px, 100vw)`, maxWidth: "100vw" }}
        onEscapeKeyDown={(event) => {
          if (!closeOnEsc) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (!maskClosable) event.preventDefault();
        }}
      >
        <SheetHeader>
          <SheetTitle>{title ?? "详情"}</SheetTitle>
          <SheetDescription className="sr-only">
            当前上下文操作面板
          </SheetDescription>
        </SheetHeader>
        <div className="crm-sheet-body">{children}</div>
        {footer !== undefined && <SheetFooter>{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}

type ModalProps = {
  bodyStyle?: CSSProperties;
  cancelText?: string;
  children?: ReactNode;
  className?: string;
  footer?: ReactNode;
  maskClosable?: boolean;
  okButtonProps?: ButtonProps;
  okText?: string;
  onCancel: () => void;
  onOk?: () => void | Promise<void>;
  title?: ReactNode;
  visible?: boolean;
  width?: number;
};

type ConfirmOptions = Omit<ModalProps, "visible" | "children" | "onCancel"> & {
  content?: ReactNode;
  onCancel?: () => void;
};
const CONFIRM_EVENT = "kivisense:confirm";

export function Modal({
  bodyStyle,
  cancelText = "取消",
  children,
  className,
  footer,
  maskClosable = true,
  okButtonProps,
  okText = "确认",
  onCancel,
  onOk,
  title,
  visible = false,
  width = 520,
}: ModalProps) {
  return (
    <Dialog
      open={visible}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent
        className={cn("crm-modal-surface crm-dialog", className)}
        style={{ maxWidth: `min(${width}px, calc(100vw - 2rem))` }}
        onPointerDownOutside={(event) => {
          if (!maskClosable) event.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title ?? "确认"}</DialogTitle>
          <DialogDescription className="sr-only">
            完成当前操作
          </DialogDescription>
        </DialogHeader>
        <div className="crm-dialog-body" style={bodyStyle}>
          {children}
        </div>
        {footer !== undefined ? (
          <DialogFooter>{footer}</DialogFooter>
        ) : (
          <DialogFooter>
            <Button onClick={onCancel}>{cancelText}</Button>
            <Button theme="solid" {...okButtonProps} onClick={onOk}>
              {okText}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
Modal.confirm = (options: ConfirmOptions) => {
  if (typeof window !== "undefined")
    window.dispatchEvent(
      new CustomEvent<ConfirmOptions>(CONFIRM_EVENT, { detail: options }),
    );
};

export function ConfirmHost() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  useEffect(() => {
    const open = (event: Event) =>
      setOptions((event as CustomEvent<ConfirmOptions>).detail);
    window.addEventListener(CONFIRM_EVENT, open);
    return () => window.removeEventListener(CONFIRM_EVENT, open);
  }, []);
  const close = () => {
    options?.onCancel?.();
    setOptions(null);
  };
  const approve = async () => {
    await options?.onOk?.();
    setOptions(null);
  };
  return (
    <AlertDialog
      open={Boolean(options)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <AlertDialogContent className="crm-modal-surface crm-confirm">
        <AlertDialogHeader>
          <AlertDialogTitle>{options?.title ?? "确认操作？"}</AlertDialogTitle>
          {options?.content && (
            <AlertDialogDescription asChild>
              <div>{options.content}</div>
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={close}>
            {options?.cancelText ?? "取消"}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              void approve();
            }}
          >
            {options?.okText ?? "确认"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export const Toast = {
  error: (message: ReactNode) => toast.error(message),
  info: (message: ReactNode) => toast.info(message),
  success: (message: ReactNode) => toast.success(message),
  warning: (message: ReactNode) => toast.warning(message),
};

type TabPaneProps = {
  children?: ReactNode;
  disabled?: boolean;
  itemKey: string;
  tab: ReactNode;
};
export function TabPane(_props: TabPaneProps) {
  return null;
}

export function Tabs({
  activeKey,
  children,
  className,
  defaultActiveKey,
  onChange,
  type: _type,
}: {
  activeKey?: string;
  children?: ReactNode;
  className?: string;
  defaultActiveKey?: string;
  onChange?: (key: string) => void;
  type?: string;
}) {
  const panes = Children.toArray(children).filter(
    (child): child is ReactElement<TabPaneProps> =>
      isValidElement(child) && child.type === TabPane,
  );
  const first = panes[0]?.props.itemKey ?? "";
  const [internal, setInternal] = useState(defaultActiveKey ?? first);
  const value = activeKey ?? internal;
  return (
    <ShadcnTabs
      className={className}
      value={value}
      onValueChange={(next) => {
        setInternal(next);
        onChange?.(next);
      }}
    >
      <TabsList>
        {panes.map((pane) => (
          <TabsTrigger
            key={pane.props.itemKey}
            value={pane.props.itemKey}
            disabled={pane.props.disabled}
          >
            {pane.props.tab}
          </TabsTrigger>
        ))}
      </TabsList>
      {panes.map((pane) => (
        <TabsContent key={pane.props.itemKey} value={pane.props.itemKey}>
          <Card className="record-tab-card">
            <CardContent className="record-tab-card-content">
              {pane.props.children}
            </CardContent>
          </Card>
        </TabsContent>
      ))}
    </ShadcnTabs>
  );
}

type RadioContextValue = { button: boolean };
const RadioContext = createContext<RadioContextValue>({ button: false });
type RadioGroupProps = Omit<
  ComponentProps<typeof ShadcnRadioGroup>,
  "onChange" | "onValueChange" | "type"
> & { onChange?: (event: { target: { value: any } }) => void; type?: "button" };
export function RadioGroup({
  children,
  className,
  onChange,
  type,
  value,
  ...props
}: RadioGroupProps) {
  return (
    <RadioContext.Provider value={{ button: type === "button" }}>
      <ShadcnRadioGroup
        {...props}
        className={cn(type === "button" && "crm-radio-buttons", className)}
        value={value}
        onValueChange={(next) => onChange?.({ target: { value: next } })}
      >
        {children}
      </ShadcnRadioGroup>
    </RadioContext.Provider>
  );
}
export function Radio({
  children,
  value,
  disabled,
}: {
  children?: ReactNode;
  value: string;
  disabled?: boolean;
}) {
  const id = useId(),
    { button } = useContext(RadioContext);
  return (
    <label className={cn("crm-radio", button && "is-button")} htmlFor={id}>
      <RadioGroupItem id={id} value={value} disabled={disabled} />
      <span>{children}</span>
    </label>
  );
}

export function RadioChoiceCard({
  description,
  disabled,
  title,
  value,
}: {
  description: ReactNode;
  disabled?: boolean;
  title: ReactNode;
  value: string;
}) {
  const id = useId();
  return (
    <FieldLabel htmlFor={id} className="crm-choice-card">
      <Field orientation="horizontal" data-disabled={disabled || undefined}>
        <FieldContent>
          <FieldTitle>{title}</FieldTitle>
          <FieldDescription>{description}</FieldDescription>
        </FieldContent>
        <RadioGroupItem id={id} value={value} disabled={disabled} />
      </Field>
    </FieldLabel>
  );
}

export function Switch({
  checked,
  disabled,
  onChange,
  size: _size,
  ...props
}: Omit<
  ComponentProps<typeof ShadcnSwitch>,
  "onChange" | "onCheckedChange" | "size"
> & { onChange?: (checked: boolean) => void; size?: "small" }) {
  return (
    <ShadcnSwitch
      checked={checked}
      disabled={disabled}
      onCheckedChange={onChange}
      {...props}
    />
  );
}

export function SwitchField({
  checked,
  description,
  disabled,
  invalid,
  onChange,
  title,
}: {
  checked: boolean;
  description?: ReactNode;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (checked: boolean) => void;
  title: ReactNode;
}) {
  const id = useId();
  return (
    <FieldLabel htmlFor={id} className="crm-switch-card">
      <Field
        orientation="horizontal"
        data-disabled={disabled || undefined}
        data-invalid={invalid || undefined}
      >
        <FieldContent>
          <FieldTitle>{title}</FieldTitle>
          {description && <FieldDescription>{description}</FieldDescription>}
        </FieldContent>
        <ShadcnSwitch
          id={id}
          checked={checked}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          onCheckedChange={onChange}
        />
      </Field>
    </FieldLabel>
  );
}

type Column = {
  align?: "left" | "center" | "right";
  dataIndex?: string;
  fixed?: "left" | "right";
  render?: (value: any, row: any, index: number) => ReactNode;
  sorter?: (a?: any, b?: any) => number;
  title?: ReactNode;
  width?: number;
};
type TableProps = {
  columns: Column[];
  dataSource: any[];
  empty?: ReactNode;
  pagination?: false | { pageSize?: number; showSizeChanger?: boolean };
  rowKey?: string | ((row: any) => string);
  rowSelection?: {
    onChange?: (keys: Array<string | number>) => void;
    selectedRowKeys?: Array<string | number>;
  };
  scroll?: { x?: number };
  size?: "small" | "default";
};

function visiblePages(page: number, pageCount: number) {
  if (pageCount <= 7)
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  const pages = new Set(
    [1, pageCount, page - 1, page, page + 1].filter(
      (value) => value > 0 && value <= pageCount,
    ),
  );
  return [...pages].sort((a, b) => a - b);
}

export function Table({
  columns,
  dataSource,
  empty,
  pagination,
  rowKey = "id",
  rowSelection,
  scroll,
}: TableProps) {
  const locale = getActiveLocale();
  const configuredPageSize =
    pagination === false
      ? Math.max(dataSource.length, 1)
      : (pagination?.pageSize ?? 10);
  const [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(configuredPageSize),
    [sortIndex, setSortIndex] = useState<number | null>(null),
    [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  useEffect(() => {
    setPageSize(configuredPageSize);
    setPage(1);
  }, [configuredPageSize]);
  const keyFor = (row: any, index: number) =>
    typeof rowKey === "function" ? rowKey(row) : String(row[rowKey] ?? index);
  const sorted = useMemo(() => {
    if (sortIndex === null || !columns[sortIndex]?.sorter) return dataSource;
    return [...dataSource].sort(
      (a, b) =>
        (columns[sortIndex].sorter?.(a, b) ?? 0) *
        (sortDirection === "asc" ? 1 : -1),
    );
  }, [columns, dataSource, sortDirection, sortIndex]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);
  const current =
    pagination === false
      ? sorted
      : sorted.slice(
          (Math.min(page, pageCount) - 1) * pageSize,
          Math.min(page, pageCount) * pageSize,
        );
  const selected = new Set((rowSelection?.selectedRowKeys ?? []).map(String));
  const toggle = (key: string, checked: boolean) =>
    rowSelection?.onChange?.(
      checked
        ? [...selected, key]
        : [...selected].filter((item) => item !== key),
    );
  if (!dataSource.length)
    return (
      <div className="crm-table-empty">
        {empty ?? <Empty title="暂无数据" />}
      </div>
    );
  return (
    <div className="crm-table-shell">
      <div className="crm-table-scroll">
        <ShadcnTable
          className="crm-table"
          style={scroll?.x ? { minWidth: scroll.x } : undefined}
        >
          <TableHeader>
            <TableRow>
              {rowSelection && (
                <TableHead className="crm-selection-cell">
                  <Checkbox
                    aria-label="全选当前页"
                    checked={
                      current.length > 0 &&
                      current.every((row, index) =>
                        selected.has(keyFor(row, index)),
                      )
                    }
                    onCheckedChange={(checked) => {
                      const pageKeys = current.map(keyFor);
                      const next = new Set(selected);
                      pageKeys.forEach((key) =>
                        checked ? next.add(key) : next.delete(key),
                      );
                      rowSelection.onChange?.([...next]);
                    }}
                  />
                </TableHead>
              )}
              {columns.map((column, index) => (
                <TableHead
                  key={index}
                  style={{ width: column.width, textAlign: column.align }}
                  data-fixed={column.fixed}
                >
                  {column.sorter ? (
                    <button
                      type="button"
                      className="crm-sort"
                      onClick={() => {
                        if (sortIndex === index)
                          setSortDirection((value) =>
                            value === "asc" ? "desc" : "asc",
                          );
                        else {
                          setSortIndex(index);
                          setSortDirection("asc");
                        }
                      }}
                    >
                      {column.title}
                      {sortIndex === index
                        ? sortDirection === "asc"
                          ? " ↑"
                          : " ↓"
                        : ""}
                    </button>
                  ) : (
                    column.title
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {current.map((row, index) => {
              const key = keyFor(row, index);
              return (
                <TableRow key={key} data-row-key={key}>
                  {rowSelection && (
                    <TableCell className="crm-selection-cell">
                      <Checkbox
                        aria-label={`选择 ${key}`}
                        checked={selected.has(key)}
                        onCheckedChange={(checked) =>
                          toggle(key, Boolean(checked))
                        }
                      />
                    </TableCell>
                  )}
                  {columns.map((column, columnIndex) => {
                    const value = column.dataIndex
                      ? row[column.dataIndex]
                      : undefined;
                    return (
                      <TableCell
                        key={columnIndex}
                        style={{ width: column.width, textAlign: column.align }}
                        data-fixed={column.fixed}
                      >
                        {column.render
                          ? column.render(value, row, index)
                          : (value as ReactNode)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableBody>
        </ShadcnTable>
      </div>
      {pagination !== false && pageCount > 1 && (
        <div className="crm-pagination">
          <div className="crm-pagination-meta">
            <span>
              {sorted.length} 条 · {Math.min(page, pageCount)} / {pageCount}
            </span>
            {pagination?.showSizeChanger && (
              <Select
                aria-label="每页行数"
                size="small"
                value={pageSize}
                onChange={(value) => {
                  setPageSize(Number(value));
                  setPage(1);
                }}
                optionList={[...new Set([10, 20, 50, configuredPageSize])]
                  .sort((a, b) => a - b)
                  .map((value) => ({ value, label: `${value} 条 / 页` }))}
              />
            )}
          </div>
          <Pagination className="crm-pagination-nav">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  text="上一页"
                  aria-disabled={page <= 1}
                  tabIndex={page <= 1 ? -1 : 0}
                  onClick={(event) => {
                    event.preventDefault();
                    if (page > 1) setPage(page - 1);
                  }}
                />
              </PaginationItem>
              {visiblePages(Math.min(page, pageCount), pageCount).map(
                (item, index, items) => (
                  <Fragment key={item}>
                    {index > 0 && item - items[index - 1] > 1 && (
                      <PaginationItem>
                        <PaginationEllipsis />
                      </PaginationItem>
                    )}
                    <PaginationItem>
                      <PaginationLink
                        href="#"
                        isActive={item === Math.min(page, pageCount)}
                        aria-label={
                          locale === "zh-CN" ? `第 ${item} 页` : `Page ${item}`
                        }
                        onClick={(event) => {
                          event.preventDefault();
                          setPage(item);
                        }}
                      >
                        {item}
                      </PaginationLink>
                    </PaginationItem>
                  </Fragment>
                ),
              )}
              <PaginationItem>
                <PaginationNext
                  href="#"
                  text="下一页"
                  aria-disabled={page >= pageCount}
                  tabIndex={page >= pageCount ? -1 : 0}
                  onClick={(event) => {
                    event.preventDefault();
                    if (page < pageCount) setPage(page + 1);
                  }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </div>
  );
}

type DropdownProps = {
  children: ReactNode;
  clickToHide?: boolean;
  menu?: DropDownMenuItem[];
  onVisibleChange?: (open: boolean) => void;
  position?: string;
  render?: ReactNode;
  trigger?: string;
  visible?: boolean;
};
export function Dropdown({
  children,
  menu,
  onVisibleChange,
  render,
  visible,
}: DropdownProps) {
  const trigger = isValidElement(children) ? children : <span>{children}</span>;
  const content =
    render ??
    menu?.map((item, index) =>
      item.node === "divider" ? (
        <DropdownMenuSeparator key={`divider-${index}`} />
      ) : (
        <DropdownMenuItem
          key={index}
          disabled={item.disabled}
          variant={item.type === "danger" ? "destructive" : "default"}
          onSelect={(event) => item.onClick?.(event)}
        >
          {item.name}
        </DropdownMenuItem>
      ),
    );
  return (
    <DropdownMenu open={visible} onOpenChange={onVisibleChange}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="crm-dropdown">
        {content}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
Dropdown.Menu = ({ children }: { children?: ReactNode }) => <>{children}</>;
Dropdown.Item = ({
  children,
  disabled,
  onClick,
  type,
}: {
  children?: ReactNode;
  disabled?: boolean;
  onClick?: (...args: any[]) => void;
  type?: "danger";
}) => (
  <DropdownMenuItem
    disabled={disabled}
    variant={type === "danger" ? "destructive" : "default"}
    onSelect={onClick}
  >
    {children}
  </DropdownMenuItem>
);

export function Tooltip({
  children,
  content,
}: {
  children: ReactElement;
  content: ReactNode;
}) {
  return (
    <TooltipProvider>
      <ShadcnTooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent>{content}</TooltipContent>
      </ShadcnTooltip>
    </TooltipProvider>
  );
}

export function Upload({
  accept,
  children,
  disabled,
  multiple,
  onFileChange,
}: {
  accept?: string;
  action?: string;
  children: ReactNode;
  disabled?: boolean;
  multiple?: boolean;
  onFileChange?: (files: File[]) => void;
  showUploadList?: boolean;
  uploadTrigger?: string;
}) {
  const id = useId();
  return (
    <span className="crm-upload">
      <input
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        multiple={multiple}
        onChange={(event) =>
          onFileChange?.(Array.from(event.target.files ?? []))
        }
      />
      <label htmlFor={id} aria-disabled={disabled}>
        {children ?? (
          <>
            <UploadIcon />
            Upload
          </>
        )}
      </label>
    </span>
  );
}

export function Form({
  children,
  onSubmit,
  ...props
}: Omit<ComponentProps<"form">, "onSubmit"> & {
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} {...props}>
      {children}
    </form>
  );
}

export const Typography = {
  Text: ({
    children,
    copyable: _copyable,
    ellipsis,
    strong,
    ...props
  }: ComponentProps<"span"> & {
    copyable?: boolean;
    ellipsis?: boolean | { showTooltip?: boolean };
    strong?: boolean;
  }) => {
    const title =
      ellipsis && typeof children === "string" ? children : props.title;
    return strong ? (
      <strong {...props} title={title}>
        {children}
      </strong>
    ) : (
      <span {...props} title={title}>
        {children}
      </span>
    );
  },
  Title: ({
    children,
    heading = 3,
    ...props
  }: ComponentProps<"h3"> & { heading?: 1 | 2 | 3 | 4 | 5 | 6 }) => {
    const Heading = `h${heading}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
    return <Heading {...props}>{children}</Heading>;
  },
};

export type DropDownMenuItem = {
  disabled?: boolean;
  name?: ReactNode;
  node?: "item" | "divider";
  onClick?: (...args: any[]) => void;
  type?: "danger" | "warning";
};
