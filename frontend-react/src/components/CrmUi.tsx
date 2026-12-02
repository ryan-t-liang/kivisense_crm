import { Fragment, type ComponentProps, type ReactNode } from "react";
import {
  Avatar,
  Button,
  Empty,
  SideSheet,
  Skeleton,
  Tag,
  Tooltip,
} from "@/components/crm/ui";
import {
  ArrowLeft as IconArrowLeft,
  Pencil as IconEdit,
  Plus as IconPlus,
} from "lucide-react";
import { initials, navigate } from "@/utils/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button as ShadcnButton } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export function PageHeader({
  title,
  description: _description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
      </div>
      <div className="page-actions">{actions}</div>
    </header>
  );
}

type FormSideSheetProps = Omit<
  ComponentProps<typeof SideSheet>,
  "width" | "onCancel"
> & {
  width?: number;
  onCancel: () => void;
  onOk?: () => void;
  okText?: string;
  cancelText?: string;
  okButtonProps?: ComponentProps<typeof Button>;
};

/** Shared create/edit surface; field validation and persistence remain with each caller. */
export function FormSideSheet({
  width = 640,
  onCancel,
  onOk,
  okText = "保存",
  cancelText = "取消",
  okButtonProps,
  footer,
  ...props
}: FormSideSheetProps) {
  return (
    <SideSheet
      closeOnEsc
      maskClosable={false}
      {...props}
      placement="right"
      width={Math.min(
        width,
        typeof window === "undefined" ? width : window.innerWidth,
      )}
      onCancel={onCancel}
      footer={
        <div className="sheet-footer">
          {footer !== undefined ? (
            footer
          ) : (
            <>
              <Button onClick={onCancel}>{cancelText}</Button>
              <Button theme="solid" {...okButtonProps} onClick={onOk}>
                {okText}
              </Button>
            </>
          )}
        </div>
      }
    />
  );
}

export function TableEntity({
  name,
  detail,
  route,
}: {
  name: string;
  detail?: string;
  route?: string;
}) {
  return (
    <div className="table-entity">
      <Avatar size="small" color="grey">
        {initials(name)}
      </Avatar>
      <div>
        {route ? <a href={`#${route}`}>{name}</a> : <strong>{name}</strong>}
        {detail && <small>{detail}</small>}
      </div>
    </div>
  );
}

const tagColors: Record<
  string,
  "green" | "blue" | "amber" | "red" | "grey" | "cyan"
> = {
  QUALIFIED: "green",
  CONVERTED: "blue",
  WON: "green",
  LOST: "red",
  UNQUALIFIED: "grey",
  NEW: "cyan",
  CONTACTED: "blue",
  NURTURING: "amber",
  DISCOVERY: "cyan",
  SOLUTION: "blue",
  QUOTATION: "amber",
  NEGOTIATION: "amber",
  ACTIVE: "green",
  DRAFT: "amber",
  SUSPENDED: "amber",
  EXPIRED: "red",
  DISABLED: "grey",
  OPEN: "blue",
  DONE: "green",
  CANCELED: "grey",
};
export function StatusTag({ value, label }: { value: string; label: string }) {
  return (
    <Tag color={tagColors[value] || "grey"} size="small">
      {label}
    </Tag>
  );
}

export function LoadingBlock() {
  return (
    <div className="state-block">
      <Skeleton
        placeholder={
          <>
            <Skeleton.Title />
            <Skeleton.Paragraph rows={5} />
          </>
        }
        loading
        active
      />
    </div>
  );
}
export function EmptyBlock({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: () => void;
}) {
  return (
    <div className="state-block">
      <Empty title={title} description={description}>
        {action && (
          <Button icon={<IconPlus />} onClick={action}>
            创建记录
          </Button>
        )}
      </Empty>
    </div>
  );
}

export function DetailWorkspace({
  eyebrow,
  title,
  subtitle,
  tags,
  actions,
  summary,
  tabs,
  sidebar,
  backRoute,
}: {
  eyebrow: string;
  title: ReactNode;
  subtitle?: ReactNode;
  tags?: ReactNode;
  actions?: ReactNode;
  summary?: ReactNode;
  tabs: ReactNode;
  sidebar: ReactNode;
  backRoute: string;
}) {
  return (
    <div className="detail-page">
      <ShadcnButton
        className="back-link"
        variant="ghost"
        size="sm"
        onClick={() => navigate(backRoute)}
      >
        <IconArrowLeft data-icon="inline-start" />
        返回列表
      </ShadcnButton>
      <header className="detail-header">
        <div className="detail-title">
          <span>{eyebrow}</span>
          <h1>{title}</h1>
          {subtitle && <div className="detail-subtitle">{subtitle}</div>}
          <div className="detail-tags">{tags}</div>
        </div>
        <div className="detail-actions">{actions}</div>
      </header>
      {summary}
      <div className="detail-grid">
        <section className="detail-main">{tabs}</section>
        <aside className="detail-sidebar">{sidebar}</aside>
      </div>
    </div>
  );
}

export function DataValue({
  value,
  className,
}: {
  value: ReactNode;
  className?: string;
}) {
  return (
    <span className={className} data-i18n="off">
      {value}
    </span>
  );
}

export function SummaryStrip({
  items,
}: {
  items: Array<{ label: string; value: ReactNode }>;
}) {
  return (
    <Card className="summary-strip" aria-label="记录概要">
      {items.map((item, index) => (
        <Fragment key={item.label}>
          {index > 0 && (
            <Separator
              orientation="vertical"
              className="summary-strip-separator"
            />
          )}
          <div className="summary-strip-item">
            <div>
              <span>{item.label}</span>
              <strong>{item.value || "—"}</strong>
            </div>
          </div>
        </Fragment>
      ))}
    </Card>
  );
}

export function SideSection({
  title,
  children,
  actions,
  onEdit,
  editDisabled = false,
  editLabel = "编辑信息",
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  onEdit?: () => void;
  editDisabled?: boolean;
  editLabel?: string;
}) {
  return (
    <Card className="side-section">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {actions}
        {onEdit && (
          <Tooltip content={editLabel}>
            <span>
              <Button
                theme="borderless"
                size="small"
                icon={<IconEdit />}
                aria-label={editLabel}
                disabled={editDisabled}
                onClick={onEdit}
              />
            </span>
          </Tooltip>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function DataList({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="data-list">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
