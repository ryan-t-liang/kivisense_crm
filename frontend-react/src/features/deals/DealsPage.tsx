import { useMemo, useState } from "react";
import {
  Button,
  Input,
  RadioGroup,
  Radio,
  Select,
  Table,
  Tag,
  TextArea,
} from "@/components/crm/ui";
import {
  LayoutGrid as IconGridView,
  List as IconListView,
  Search as IconSearch,
} from "lucide-react";
import {
  DataList,
  DataValue,
  DetailWorkspace,
  EmptyBlock,
  FormSideSheet,
  LoadingBlock,
  PageHeader,
  SideSection,
  SummaryStrip,
  StatusTag,
  TableEntity,
} from "@/components/CrmUi";
import { RecordTabs } from "@/features/communication/RecordTabs";
import { dealStageLabels, useCrm } from "@/stores/crm-store";
import {
  getAssignableOwnersForDistributor,
  isTerminalDeal,
} from "@/stores/crm-model";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import type { Deal, DealPriority, DealStage } from "@/types/crm";
import { date, dateTime, matchesSearch, navigate } from "@/utils/format";
import { useOptionalLanguage } from "@/i18n/LanguageProvider";
import { getActiveLocale } from "@/i18n/locale";

const stages = Object.entries(dealStageLabels).map(([value, label]) => ({
  value,
  label,
}));
const dealPriorityLabels: Record<DealPriority, string> = {
  HIGH: "高",
  MEDIUM: "中",
  LOW: "低",
};

export function DealsPage({ id }: { id?: string }) {
  return id ? <DealDetail id={id} /> : <DealList />;
}

function DealList() {
  const { state, isHq, canWrite, scoped, loading, updateDeal } = useCrm();
  const [view, setView] = useState<"list" | "kanban">("list");
  const [filters, setFilters] = useState({
    keyword: "",
    stage: "all",
    distributorId: "all",
    productId: "all",
  });
  const rows = useMemo(
    () =>
      scoped(state.deals, filters.distributorId).filter(
        (deal) =>
          matchesSearch(
            filters.keyword,
            deal,
            state.organizations.find((item) => item.id === deal.organizationId),
            state.contacts.find((item) => item.id === deal.primaryContactId),
            state.products.find((item) => item.id === deal.productId),
            state.users.find((item) => item.id === deal.ownerId),
            state.distributors.find((item) => item.id === deal.distributorId),
          ) &&
          (filters.stage === "all" || deal.stage === filters.stage) &&
          (filters.productId === "all" || deal.productId === filters.productId),
      ),
    [filters, scoped, state],
  );
  const columns = [
    {
      title: "Deal",
      dataIndex: "name",
      width: 270,
      sorter: (a?: Deal, b?: Deal) =>
        (a?.name || "").localeCompare(b?.name || ""),
      render: (_: unknown, deal: Deal) => (
        <TableEntity
          name={deal.name}
          detail={
            state.organizations.find((item) => item.id === deal.organizationId)
              ?.name || "个人客户"
          }
          route={`deals/${deal.id}`}
        />
      ),
    },
    {
      title: "Product",
      dataIndex: "productId",
      width: 132,
      render: (value: string) =>
        state.products.find((item) => item.id === value)?.name,
    },
    {
      title: "Add-ons",
      dataIndex: "capabilityIds",
      width: 240,
      render: (ids: string[], deal: Deal) => (
        <div className="tag-line">
          {ids
            .map(
              (id) =>
                state.products
                  .find((item) => item.id === deal.productId)
                  ?.capabilities.find((item) => item.id === id)?.name,
            )
            .filter(Boolean)
            .map((name) => (
              <Tag size="small" key={name}>
                {name}
              </Tag>
            ))}
        </div>
      ),
    },
    {
      title: "Stage",
      dataIndex: "stage",
      width: 132,
      render: (value: DealStage, deal: Deal) => (
        <Select
          disabled={!canWrite || isTerminalDeal(deal)}
          size="small"
          value={value}
          onChange={(next) =>
            updateDeal(deal.id, { stage: String(next) as DealStage })
          }
          optionList={stages}
        />
      ),
    },
    {
      title: "Owner",
      dataIndex: "ownerId",
      width: 120,
      render: (value: string) =>
        state.users.find((item) => item.id === value)?.name,
    },
    ...(isHq
      ? [
          {
            title: "Distributor",
            dataIndex: "distributorId",
            width: 150,
            render: (value: string) =>
              state.distributors.find((item) => item.id === value)?.name,
          },
        ]
      : []),
    {
      title: "Expected Close",
      dataIndex: "expectedClose",
      width: 130,
      sorter: (a?: Deal, b?: Deal) =>
        (a?.expectedClose || "").localeCompare(b?.expectedClose || ""),
      render: (value: string) => date(value),
    },
    {
      title: "Last Activity",
      dataIndex: "lastActivityAt",
      width: 126,
      render: (value: string) => dateTime(value),
    },
  ];
  return (
    <div className="page">
      <PageHeader
        title="Deals"
        description="已经确认存在、正在积极推进的正式销售机会。"
        actions={
          <RadioGroup
            type="button"
            value={view}
            onChange={(event) => setView(event.target.value)}
          >
            <Radio value="list">
              <IconListView /> List
            </Radio>
            <Radio value="kanban">
              <IconGridView /> Kanban
            </Radio>
          </RadioGroup>
        }
      />
      <div className="metric-strip">
        {(
          [
            [
              "Open Deals",
              rows.filter((item) => !["WON", "LOST"].includes(item.stage))
                .length,
            ],
            [
              "Discovery",
              rows.filter((item) => item.stage === "DISCOVERY").length,
            ],
            ["Won", rows.filter((item) => item.stage === "WON").length],
            ["Lost", rows.filter((item) => item.stage === "LOST").length],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <section className="data-surface">
        <div className="table-toolbar">
          <Input
            prefix={<IconSearch />}
            value={filters.keyword}
            onChange={(value) =>
              setFilters((current) => ({ ...current, keyword: value }))
            }
            placeholder="搜索全部商机字段"
            showClear
          />
          <Select
            filter
            value={filters.stage}
            onChange={(value) =>
              setFilters((current) => ({ ...current, stage: String(value) }))
            }
            optionList={[{ value: "all", label: "All Stages" }, ...stages]}
          />
          <Select
            value={filters.productId}
            onChange={(value) =>
              setFilters((current) => ({
                ...current,
                productId: String(value),
              }))
            }
            optionList={[
              { value: "all", label: "All Products" },
              ...state.products.map((item) => ({
                value: item.id,
                label: item.name,
              })),
            ]}
          />
          {isHq && (
            <Select
              value={filters.distributorId}
              onChange={(value) =>
                setFilters((current) => ({
                  ...current,
                  distributorId: String(value),
                }))
              }
              optionList={[
                { value: "all", label: "All Distributors" },
                ...state.distributors.map((item) => ({
                  value: item.id,
                  label: item.name,
                })),
              ]}
            />
          )}
        </div>
        {loading ? (
          <LoadingBlock />
        ) : !rows.length ? (
          <EmptyBlock
            title="没有匹配的 Deal"
            description="调整筛选条件，或从 Qualified Lead 转换。"
          />
        ) : view === "list" ? (
          <Table
            columns={columns}
            dataSource={rows}
            rowKey="id"
            pagination={{ pageSize: 10 }}
            scroll={{ x: 1280 }}
          />
        ) : (
          <DealKanban deals={rows} />
        )}
      </section>
    </div>
  );
}

function DealKanban({ deals }: { deals: Deal[] }) {
  const { state, updateDeal, canWrite } = useCrm();
  const [dragging, setDragging] = useState("");
  return (
    <div className="kanban" aria-label="Deal Pipeline">
      {(Object.keys(dealStageLabels) as DealStage[]).map((stage) => (
        <section
          key={stage}
          className="kanban-column"
          onDragOver={(event) => event.preventDefault()}
          onDrop={() => {
            const deal = deals.find((item) => item.id === dragging);
            if (
              canWrite &&
              deal &&
              !isTerminalDeal(deal) &&
              deal.stage !== stage
            )
              updateDeal(
                deal.id,
                { stage },
                `${dealStageLabels[deal.stage]} → ${dealStageLabels[stage]}`,
              );
            setDragging("");
          }}
        >
          <header>
            <strong>{dealStageLabels[stage]}</strong>
            <span>{deals.filter((item) => item.stage === stage).length}</span>
          </header>
          <div>
            {deals
              .filter((item) => item.stage === stage)
              .map((deal) => {
                const organization = state.organizations.find(
                  (item) => item.id === deal.organizationId,
                );
                const product = state.products.find(
                  (item) => item.id === deal.productId,
                );
                return (
                  <article
                    draggable={canWrite && !isTerminalDeal(deal)}
                    key={deal.id}
                    className={`deal-card ${dragging === deal.id ? "is-dragging" : ""}`}
                    onDragStart={() => setDragging(deal.id)}
                    onDragEnd={() => setDragging("")}
                  >
                    <a href={`#deals/${deal.id}`}>{deal.name}</a>
                    <p>{organization?.name || "个人客户"}</p>
                    <div className="deal-card-tags">
                      <Tag size="small">{product?.name}</Tag>
                      {deal.capabilityIds.slice(0, 2).map((id) => (
                        <Tag size="small" key={id}>
                          {
                            product?.capabilities.find((item) => item.id === id)
                              ?.name
                          }
                        </Tag>
                      ))}
                    </div>
                    <footer>
                      <span>
                        {
                          state.users.find((item) => item.id === deal.ownerId)
                            ?.name
                        }
                      </span>
                      <time>{date(deal.expectedClose)}</time>
                    </footer>
                  </article>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}

function DealDetail({ id }: { id: string }) {
  const { state, updateDeal, canWrite } = useCrm();
  const locale = useOptionalLanguage()?.locale ?? getActiveLocale();
  const [editOpen, setEditOpen] = useState(false);
  const deal = state.deals.find((item) => item.id === id);
  if (!deal)
    return (
      <div className="page">
        <EmptyBlock title="Deal 不存在" action={() => navigate("deals")} />
      </div>
    );
  const organization = state.organizations.find(
    (item) => item.id === deal.organizationId,
  );
  const contact = state.contacts.find(
    (item) => item.id === deal.primaryContactId,
  )!;
  const owner = state.users.find((item) => item.id === deal.ownerId)!;
  const distributor = state.distributors.find(
    (item) => item.id === deal.distributorId,
  )!;
  const product = state.products.find((item) => item.id === deal.productId)!;
  if (!contact || !owner || !distributor || !product)
    return (
      <div className="page">
        <EmptyBlock
          title="Deal 关联资料缺失，待核验"
          description="原始记录已保留；缺失的联系人、负责人、分销商或产品不会自动补建。"
          action={() => navigate("deals")}
        />
      </div>
    );
  const capabilityNames = deal.capabilityIds
    .map((id) => product.capabilities.find((item) => item.id === id)?.name)
    .filter(Boolean);
  const priorityLabel = deal.priority
    ? locale === "en-US"
      ? ({ HIGH: "High", MEDIUM: "Medium", LOW: "Low" } as const)[deal.priority]
      : dealPriorityLabels[deal.priority]
    : "—";
  return (
    <>
      <DetailWorkspace
        eyebrow="Deals / Pipeline"
        title={<DataValue value={deal.name} />}
        subtitle={`${organization?.name || "个人客户"} · ${product.name}`}
        backRoute="deals"
        tags={
          <>
            <StatusTag value={deal.stage} label={dealStageLabels[deal.stage]} />
            {capabilityNames.map((item) => (
              <Tag size="small" key={item}>
                {item}
              </Tag>
            ))}
          </>
        }
        actions={
          <>
            <Select
              disabled={!canWrite}
              aria-label="Deal Owner"
              value={deal.ownerId}
              onChange={(value) =>
                updateDeal(deal.id, { ownerId: String(value) })
              }
              optionList={getAssignableOwnersForDistributor(
                state.users,
                deal.distributorId,
              ).map((user) => ({ value: user.id, label: user.name }))}
            />
            <Select
              disabled={!canWrite || isTerminalDeal(deal)}
              aria-label="Deal Stage"
              value={deal.stage}
              onChange={(value) =>
                updateDeal(deal.id, { stage: String(value) as DealStage })
              }
              optionList={stages}
            />
            <Button
              disabled={!canWrite || isTerminalDeal(deal)}
              type="tertiary"
              onClick={() => updateDeal(deal.id, { stage: "LOST" })}
            >
              Mark Lost
            </Button>
            <Button
              disabled={!canWrite || isTerminalDeal(deal)}
              theme="solid"
              onClick={() => updateDeal(deal.id, { stage: "WON" })}
            >
              Mark Won
            </Button>
          </>
        }
        summary={
          <SummaryStrip
            items={[
              { label: "跟进销售", value: owner.name },
              { label: "阶段", value: dealStageLabels[deal.stage] },
              { label: "优先级", value: priorityLabel },
              { label: "预计成交日期", value: date(deal.expectedClose) },
              { label: "成交概率", value: `${deal.probability}%` },
            ]}
          />
        }
        tabs={
          <RecordTabs
            entityType="DEAL"
            entityId={deal.id}
            contactId={deal.primaryContactId}
            distributorId={deal.distributorId}
            dataTitle="商机资料"
            dataDescription="商机推进、客户需求、产品与来源信息。"
            dataPanel={
              <DataList
                rows={[
                  ["阶段", dealStageLabels[deal.stage]],
                  ["优先级", priorityLabel],
                  ["预计成交日期", date(deal.expectedClose)],
                  ["成交概率", `${deal.probability}%`],
                  [
                    "项目需求简述",
                    <DataValue value={deal.requirementSummary || "—"} />,
                  ],
                  [
                    "需求整理",
                    <DataValue value={deal.requirementDetail || "—"} />,
                  ],
                  ["产品", product.name],
                  ["附加能力", capabilityNames.join(" · ")],
                  [
                    "转换备注",
                    <DataValue value={deal.conversionNote || "—"} />,
                  ],
                  [
                    "来源线索",
                    deal.sourceLeadId ? (
                      <a href={`#leads/${deal.sourceLeadId}`}>打开来源线索</a>
                    ) : (
                      "—"
                    ),
                  ],
                ]}
              />
            }
          />
        }
        sidebar={
          <>
            <SideSection
              title="商机信息"
              onEdit={() => setEditOpen(true)}
              editDisabled={!canWrite}
              editLabel="编辑商机信息"
            >
              <DataList
                rows={[
                  ["组织", organization?.name || "个人客户（无组织）"],
                  ["归属团队", distributor.name],
                  ["跟进销售", owner.name],
                  ["阶段", dealStageLabels[deal.stage]],
                  ["优先级", priorityLabel],
                  ["预计成交日期", date(deal.expectedClose)],
                  ["成交概率", `${deal.probability}%`],
                ]}
              />
            </SideSection>
            <SideSection title="产品">
              <label className="side-field">
                产品
                <Select
                  disabled={!canWrite}
                  aria-label="Deal Product"
                  value={deal.productId}
                  onChange={(value) =>
                    updateDeal(deal.id, {
                      productId: String(value),
                      capabilityIds: [],
                    })
                  }
                  optionList={state.products
                    .filter((item) => item.status === "ACTIVE")
                    .map((item) => ({ value: item.id, label: item.name }))}
                />
              </label>
              <label className="side-field">
                附加能力
                <Select
                  disabled={!canWrite}
                  aria-label="Deal Add-ons"
                  multiple
                  value={deal.capabilityIds}
                  onChange={(value) =>
                    updateDeal(deal.id, { capabilityIds: value as string[] })
                  }
                  optionList={product.capabilities
                    .filter((item) => item.enabled)
                    .map((item) => ({ value: item.id, label: item.name }))}
                />
              </label>
            </SideSection>
            <SideSection title="客户联系人（对方）">
              <DataList
                rows={[
                  ["姓名", contact.name],
                  ["职位", contact.jobTitle],
                  ["邮箱", contact.email],
                  ["电话", contact.phone],
                ]}
              />
            </SideSection>
          </>
        }
      />
      {editOpen && (
        <DealEditSheet
          key={`${deal.id}:edit`}
          deal={deal}
          onClose={() => setEditOpen(false)}
          onSave={(patch) => {
            if (updateDeal(deal.id, patch)) setEditOpen(false);
          }}
        />
      )}
    </>
  );
}

function DealEditSheet({
  deal,
  onClose,
  onSave,
}: {
  deal: Deal;
  onClose: () => void;
  onSave: (patch: Partial<Deal>) => void;
}) {
  const { state } = useCrm();
  const organizations = state.organizations.filter(
    (item) => item.distributorId === deal.distributorId,
  );
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    name: deal.name,
    organizationId: deal.organizationId,
    primaryContactId: deal.primaryContactId,
    ownerId: deal.ownerId,
    stage: deal.stage,
    expectedClose: deal.expectedClose.slice(0, 10),
    priority: deal.priority || ("MEDIUM" as DealPriority),
    requirementSummary: deal.requirementSummary || deal.name,
    requirementDetail: deal.requirementDetail || "",
    conversionNote: deal.conversionNote || "",
  });
  const save = () => {
    setSubmitted(true);
    if (
      !form.name.trim() ||
      !form.primaryContactId ||
      !form.requirementSummary.trim() ||
      !form.expectedClose ||
      !Number.isFinite(Date.parse(form.expectedClose))
    )
      return;
    onSave({
      ...form,
      expectedClose: new Date(form.expectedClose).toISOString(),
    });
  };
  const nameInvalid = submitted && !form.name.trim();
  const contactInvalid = submitted && !form.primaryContactId;
  const summaryInvalid = submitted && !form.requirementSummary.trim();
  const closeInvalid =
    submitted &&
    (!form.expectedClose || !Number.isFinite(Date.parse(form.expectedClose)));
  return (
    <FormSideSheet
      visible
      title="编辑商机信息"
      width={680}
      okText="保存"
      cancelText="取消"
      onCancel={onClose}
      onOk={save}
    >
      <div className="form-grid">
        <Field className="wide" data-invalid={nameInvalid}>
          <FieldLabel htmlFor="deal-name">商机名称</FieldLabel>
          <Input
            id="deal-name"
            aria-label="商机名称"
            aria-invalid={nameInvalid}
            value={form.name}
            onChange={(name) => setForm((current) => ({ ...current, name }))}
          />
          <FieldError>{nameInvalid ? "请输入商机名称" : null}</FieldError>
        </Field>
        <Field>
          <FieldLabel>客户类型</FieldLabel>
          <Select
            aria-label="商机客户类型"
            filter
            value={form.organizationId || "PERSONAL"}
            onChange={(value) => {
              const organizationId =
                String(value) === "PERSONAL" ? undefined : String(value);
              setForm((current) => ({
                ...current,
                organizationId,
                primaryContactId: organizationId
                  ? ""
                  : current.primaryContactId,
              }));
            }}
            optionList={[
              { value: "PERSONAL", label: "个人客户（无组织）" },
              ...organizations.map((item) => ({
                value: item.id,
                label: item.name,
              })),
            ]}
          />
        </Field>
        <Field data-invalid={contactInvalid}>
          <FieldLabel>客户联系人（对方）</FieldLabel>
          <Select
            aria-label="商机客户联系人"
            filter
            aria-invalid={contactInvalid}
            value={form.primaryContactId}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                primaryContactId: String(value),
              }))
            }
            optionList={state.contacts
              .filter(
                (item) =>
                  item.distributorId === deal.distributorId &&
                  (!form.organizationId ||
                    item.organizationId === form.organizationId),
              )
              .map((item) => ({
                value: item.id,
                label: `${item.name}${item.jobTitle ? ` · ${item.jobTitle}` : ""}`,
              }))}
          />
          <FieldError>{contactInvalid ? "请选择客户联系人" : null}</FieldError>
        </Field>
        <Field>
          <FieldLabel>跟进销售</FieldLabel>
          <Select
            aria-label="商机跟进销售"
            value={form.ownerId}
            onChange={(value) =>
              setForm((current) => ({ ...current, ownerId: String(value) }))
            }
            optionList={getAssignableOwnersForDistributor(
              state.users,
              deal.distributorId,
            ).map((item) => ({ value: item.id, label: item.name }))}
          />
        </Field>
        <Field>
          <FieldLabel>优先级</FieldLabel>
          <Select
            aria-label="编辑商机优先级"
            value={form.priority}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                priority: String(value) as DealPriority,
              }))
            }
            optionList={(
              Object.entries(dealPriorityLabels) as Array<
                [DealPriority, string]
              >
            ).map(([value, label]) => ({ value, label }))}
          />
        </Field>
        <Field>
          <FieldLabel>阶段</FieldLabel>
          <Select
            aria-label="商机阶段"
            disabled={isTerminalDeal(deal)}
            value={form.stage}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                stage: String(value) as DealStage,
              }))
            }
            optionList={stages}
          />
        </Field>
        <Field data-invalid={closeInvalid}>
          <FieldLabel htmlFor="deal-close-date">预计成交日期</FieldLabel>
          <Input
            id="deal-close-date"
            aria-label="预计成交日期"
            aria-invalid={closeInvalid}
            type="date"
            value={form.expectedClose}
            onChange={(expectedClose) =>
              setForm((current) => ({ ...current, expectedClose }))
            }
          />
          <FieldError>{closeInvalid ? "请选择有效日期" : null}</FieldError>
        </Field>
        <Field className="wide" data-invalid={summaryInvalid}>
          <FieldLabel htmlFor="deal-requirement-summary">
            项目需求简述
          </FieldLabel>
          <Input
            id="deal-requirement-summary"
            aria-invalid={summaryInvalid}
            value={form.requirementSummary}
            onChange={(requirementSummary) =>
              setForm((current) => ({ ...current, requirementSummary }))
            }
          />
          <FieldError>
            {summaryInvalid ? "请填写项目需求简述" : null}
          </FieldError>
        </Field>
        <Field className="wide">
          <FieldLabel htmlFor="deal-requirement-detail">需求整理</FieldLabel>
          <TextArea
            id="deal-requirement-detail"
            value={form.requirementDetail}
            onChange={(requirementDetail) =>
              setForm((current) => ({ ...current, requirementDetail }))
            }
            autosize={{ minRows: 3, maxRows: 6 }}
          />
        </Field>
        <Field className="wide">
          <FieldLabel htmlFor="deal-conversion-note">转换备注</FieldLabel>
          <TextArea
            id="deal-conversion-note"
            value={form.conversionNote}
            onChange={(conversionNote) =>
              setForm((current) => ({ ...current, conversionNote }))
            }
            autosize={{ minRows: 2, maxRows: 4 }}
          />
        </Field>
      </div>
    </FormSideSheet>
  );
}
