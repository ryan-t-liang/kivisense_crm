import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Input,
  Select,
  SideSheet,
  Table as DataTable,
  Tag,
  TextArea,
} from "@/components/crm/ui";
import {
  Building2,
  Check,
  CircleUserRound,
  Package2,
  Pencil,
  Plus as IconPlus,
  Search as IconSearch,
} from "lucide-react";
import {
  FormSideSheet,
  DataList,
  DataValue,
  DetailWorkspace,
  EmptyBlock,
  PageHeader,
  SideSection,
  StatusTag,
  TableEntity,
} from "@/components/CrmUi";
import { RecordTabs } from "@/features/communication/RecordTabs";
import {
  ContactEditSheet,
  OrganizationEditSheet,
  countryLabel,
  countryOptions,
  industryLabel,
  organizationIndustryOptions,
} from "@/features/customer/CustomerPages";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table as ShadcnTable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { dealStageLabels, leadStatusLabels, useCrm } from "@/stores/crm-store";
import {
  contactHasActiveOrganization,
  getAssignableOwnersForDistributor,
  ordinaryLeadStatuses,
} from "@/stores/crm-model";
import type {
  Contact,
  DealPriority,
  DealStage,
  Lead,
  LeadStatus,
  Organization,
} from "@/types/crm";
import { dateTime, initials, matchesSearch, navigate } from "@/utils/format";
import { getActiveLocale } from "@/i18n/locale";

const statuses = Object.entries(leadStatusLabels).map(([value, label]) => ({
  value,
  label,
}));
export const editableLeadStatusOptions = ordinaryLeadStatuses.map((value) => ({
  value,
  label: leadStatusLabels[value],
}));
const leadSourceOptions = [
  { value: "Website", label: "Website" },
  { value: "Event / Trade Show", label: "Event / Trade Show" },
  { value: "Partner Referral", label: "Partner Referral" },
  { value: "Customer Referral", label: "Customer Referral" },
  { value: "Paid Search / Social", label: "Paid Search / Social" },
  { value: "Outbound Sales", label: "Outbound Sales" },
  { value: "OTHER", label: "Other / Custom" },
] as const;
const standardLeadSources = new Set<string>(
  leadSourceOptions
    .filter((item) => item.value !== "OTHER")
    .map((item) => item.value),
);
type LeadSubjectType = "PERSONAL" | "BUSINESS";
const leadInternalName = (description: string) =>
  description.trim().replace(/\s+/gu, " ").slice(0, 80);
type LeadCreatePayload = {
  lead: Omit<Lead, "id" | "createdAt" | "lastActivityAt">;
  newContact?: Omit<Contact, "id" | "lastActivityAt">;
  newOrganization?: Omit<Organization, "id" | "lastActivityAt">;
};
const normalizedPhone = (value: string) => value.replace(/\D/gu, "");

export function LeadsPage({ id }: { id?: string }) {
  return id ? <LeadDetail id={id} /> : <LeadList />;
}

function LeadList() {
  const {
    state,
    currentUser,
    isHq,
    canWrite,
    scoped,
    loading,
    updateLead,
    addLead,
    addLeadWithContact,
    addLeadWithOrganizationAndContact,
    getLeadCategories,
  } = useCrm();
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [filters, setFilters] = useState({
    keyword: "",
    status: "all",
    ownerId: "all",
    distributorId: "all",
    source: "all",
    category: "all",
    product: "all",
    created: "",
  });
  const rows = useMemo(
    () =>
      scoped(state.leads, filters.distributorId).filter((lead) => {
        const organization = state.organizations.find(
          (item) => item.id === lead.organizationId,
        );
        const contact = state.contacts.find(
          (item) => item.id === lead.contactId,
        );
        const owner = state.users.find((item) => item.id === lead.ownerId);
        const distributor = state.distributors.find(
          (item) => item.id === lead.distributorId,
        );
        return (
          matchesSearch(filters.keyword, lead, organization, contact, owner, distributor) &&
          (filters.status === "all" || lead.status === filters.status) &&
          (filters.ownerId === "all" || lead.ownerId === filters.ownerId) &&
          (filters.source === "all" || lead.source === filters.source) &&
          (filters.category === "all" || (filters.category === "OTHER" ? Boolean(lead.leadCategoryOtherText) : lead.leadCategoryId === filters.category)) &&
          (filters.product === "all" ||
            lead.standardProductIds?.includes(filters.product) || lead.productInterest.includes(filters.product)) &&
          (!filters.created ||
            (lead.createdAt || "").slice(0, 10) >= filters.created)
        );
      }),
    [filters, scoped, state],
  );
  const owners = scoped(state.users.filter((user) => user.role !== "VIEWER"));
  const columns = [
    {
      title: "线索描述",
      dataIndex: "name",
      width: 340,
      sorter: (a?: Lead, b?: Lead) =>
        (a?.description || a?.name || "").localeCompare(
          b?.description || b?.name || "",
        ),
      render: (_: unknown, lead: Lead) => (
        <a
          className="lead-description-link"
          data-i18n="off"
          href={`#leads/${lead.id}`}
        >
          {lead.description?.trim() || lead.name}
        </a>
      ),
    },
    {
      title: "客户姓名",
      dataIndex: "contactId",
      width: 220,
      render: (value: string) => {
        const contact = state.contacts.find((item) => item.id === value);
        return contact ? (
          <TableEntity
            name={contact.name}
            detail={contact.jobTitle || contact.email}
            route={`contacts/${contact.id}`}
          />
        ) : (
          "—"
        );
      },
    },
    {
      title: "Organization",
      dataIndex: "organizationId",
      width: 176,
      render: (value: string | undefined) => {
        const organization = state.organizations.find(
          (item) => item.id === value,
        );
        return organization ? (
          <a
            className="table-record-link"
            data-i18n="off"
            href={`#organizations/${organization.id}`}
          >
            {organization.name}
          </a>
        ) : (
          <span className="text-muted-foreground">未关联组织</span>
        );
      },
    },
    {
      title: "线索分类",
      dataIndex: "leadCategoryId",
      width: 220,
      render: (_: unknown, lead: Lead) => lead.leadCategoryId ? <Tag size="small">{getLeadCategories().find((item) => item.id === lead.leadCategoryId)?.name || "已停用分类"}</Tag> : lead.leadCategoryOtherText ? <Tag size="small">其他 · {lead.leadCategoryOtherText}</Tag> : <span className="text-muted-foreground">历史兼容数据</span>,
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 132,
      render: (value: LeadStatus, lead: Lead) =>
        value === "CONVERTED" ? (
          <StatusTag value={value} label={leadStatusLabels[value]} />
        ) : (
          <Select
            disabled={!canWrite}
            size="small"
            value={value}
            optionList={editableLeadStatusOptions}
            onChange={(next) =>
              updateLead(lead.id, { status: String(next) as LeadStatus })
            }
          />
        ),
    },
    {
      title: "Owner",
      dataIndex: "ownerId",
      width: 142,
      render: (value: string, lead: Lead) => (
        <Select
          disabled={!canWrite}
          size="small"
          value={value}
          optionList={getAssignableOwnersForDistributor(
            state.users,
            lead.distributorId,
          ).map((user) => ({ value: user.id, label: user.name }))}
          onChange={(next) => updateLead(lead.id, { ownerId: String(next) })}
        />
      ),
    },
    ...(isHq
      ? [
          {
            title: "Distributor",
            dataIndex: "distributorId",
            width: 156,
            render: (value: string) =>
              state.distributors.find((item) => item.id === value)?.name,
          },
        ]
      : []),
    {
      title: "Last Activity",
      dataIndex: "lastActivityAt",
      width: 132,
      sorter: (a?: Lead, b?: Lead) =>
        (a?.lastActivityAt || "").localeCompare(b?.lastActivityAt || ""),
      render: (value: string) => dateTime(value),
    },
    {
      title: "Created",
      dataIndex: "createdAt",
      width: 110,
      sorter: (a?: Lead, b?: Lead) =>
        (a?.createdAt || "").localeCompare(b?.createdAt || ""),
      render: (value: string) => dateTime(value),
    },
  ];
  return (
    <div className="page">
      <PageHeader
        title="Leads"
        description="尚未确认是否构成正式销售机会的潜在线索。"
        actions={
          canWrite && (
            <Button
              theme="solid"
              icon={<IconPlus />}
              onClick={() => setCreateOpen(true)}
            >
              Create Lead
            </Button>
          )
        }
      />
      <div className="metric-strip">
        {(
          [
            ["All Leads", rows.length],
            [
              "Qualified",
              rows.filter((item) => item.status === "QUALIFIED").length,
            ],
            [
              "Needs Action",
              rows.filter((item) => ["NEW", "CONTACTED"].includes(item.status))
                .length,
            ],
            [
              "Converted",
              rows.filter((item) => item.status === "CONVERTED").length,
            ],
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
            placeholder="搜索全部线索字段"
            showClear
          />
          <Select
            value={filters.status}
            onChange={(value) =>
              setFilters((current) => ({ ...current, status: String(value) }))
            }
            optionList={[{ value: "all", label: "All Status" }, ...statuses]}
          />
          <Select
            value={filters.ownerId}
            onChange={(value) =>
              setFilters((current) => ({ ...current, ownerId: String(value) }))
            }
            optionList={[
              { value: "all", label: "All Owners" },
              ...owners.map((user) => ({ value: user.id, label: user.name })),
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
          <Select
            value={filters.source}
            onChange={(value) =>
              setFilters((current) => ({ ...current, source: String(value) }))
            }
            optionList={[
              { value: "all", label: "All Sources" },
              ...Array.from(
                new Set(state.leads.map((item) => item.source)),
              ).map((value) => ({ value, label: value })),
            ]}
          />
          <Select
            value={filters.category}
            onChange={(value) => setFilters((current) => ({ ...current, category: String(value) }))}
            optionList={[{ value: "all", label: "全部线索分类" }, ...getLeadCategories().map((item) => ({ value: item.id, label: item.name })), { value: "OTHER", label: "其他" }]}
          />
          <Select
            value={filters.product}
            onChange={(value) =>
              setFilters((current) => ({ ...current, product: String(value) }))
            }
            optionList={[
              { value: "all", label: "全部标准产品" },
              ...state.products.filter((item) => item.status === "ACTIVE").map((item) => ({ value: item.id, label: item.name })),
            ]}
          />
          <Input
            type="date"
            value={filters.created}
            onChange={(value) =>
              setFilters((current) => ({ ...current, created: value }))
            }
            aria-label="Created Date"
          />
        </div>
        {canWrite && selected.length > 0 && (
          <div className="selection-bar">
            <strong>{selected.length} selected</strong>
            <Button
              disabled={selected.some(
                (leadId) =>
                  state.leads.find((lead) => lead.id === leadId)
                    ?.distributorId !== currentUser.distributorId,
              )}
              size="small"
              onClick={() => {
                selected.forEach((leadId) =>
                  updateLead(leadId, { ownerId: currentUser.id }),
                );
                setSelected([]);
              }}
            >
              Assign to me
            </Button>
            <Button
              disabled={selected.some(
                (leadId) =>
                  state.leads.find((lead) => lead.id === leadId)?.status ===
                  "CONVERTED",
              )}
              size="small"
              onClick={() => {
                selected.forEach((leadId) =>
                  updateLead(leadId, { status: "QUALIFIED" }),
                );
                setSelected([]);
              }}
            >
              Mark Qualified
            </Button>
          </div>
        )}
        {loading ? (
          <LeadListSkeleton isHq={isHq} />
        ) : rows.length ? (
          <DataTable
            columns={columns}
            dataSource={rows}
            rowKey="id"
            pagination={{ pageSize: 10, showSizeChanger: true }}
            scroll={{ x: 1520 }}
            rowSelection={{
              selectedRowKeys: selected,
              onChange: (keys?: (string | number)[]) =>
                setSelected((keys || []).map(String)),
            }}
          />
        ) : (
          <EmptyBlock
            title="没有匹配的 Lead"
            description="调整筛选条件，或创建一条新的 Lead。"
            action={() => setCreateOpen(true)}
          />
        )}
      </section>
      <CreateLeadSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={({ lead, newContact, newOrganization }) => {
          try {
            const created = newOrganization && newContact
              ? addLeadWithOrganizationAndContact(
                  { ...lead, organizationId: undefined, contactId: "" },
                  newOrganization,
                  { ...newContact, organizationId: undefined },
                )
              : newContact
              ? addLeadWithContact(lead, newContact)
              : addLead(lead);
            setCreateOpen(false);
            navigate(`leads/${created.id}`);
          } catch {
            /* The Store displays the business error; keep the form for correction. */
          }
        }}
      />
    </div>
  );
}

function LeadCustomerSkeleton() {
  return (
    <div
      className="table-entity lead-list-skeleton-identity"
      data-skeleton="customer"
    >
      <Skeleton className="size-7 shrink-0 rounded-full" />
      <div className="lead-list-skeleton-copy">
        <Skeleton className="h-3.5 w-36" />
        <Skeleton className="h-3 w-24" />
      </div>
    </div>
  );
}

function LeadListSkeleton({ isHq }: { isHq: boolean }) {
  const headers = [
    "线索描述",
    "客户姓名",
    "Organization",
    "产品兴趣",
    "状态",
    "负责人",
    ...(isHq ? ["分销商"] : []),
    "最后活动",
    "创建时间",
  ];

  return (
    <div
      className="lead-list-skeleton"
      role="status"
      aria-busy="true"
      aria-label="线索列表加载中"
    >
      <ShadcnTable className="min-w-[1520px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              <Skeleton className="size-4" />
            </TableHead>
            {headers.map((header) => (
              <TableHead key={header}>{header}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 6 }, (_, index) => (
            <TableRow key={index}>
              <TableCell><Skeleton className="size-4" /></TableCell>
              <TableCell>
                <div className="lead-list-skeleton-copy">
                  <Skeleton className="h-3.5 w-56" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </TableCell>
              <TableCell><LeadCustomerSkeleton /></TableCell>
              <TableCell><Skeleton className="h-3.5 w-28" /></TableCell>
              <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
              <TableCell><Skeleton className="h-8 w-24" /></TableCell>
              <TableCell><Skeleton className="h-8 w-24" /></TableCell>
              {isHq && <TableCell><Skeleton className="h-3.5 w-28" /></TableCell>}
              <TableCell><Skeleton className="h-3.5 w-24" /></TableCell>
              <TableCell><Skeleton className="h-3.5 w-20" /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </ShadcnTable>
      <span className="sr-only">线索列表加载中</span>
    </div>
  );
}

function CreateLeadSheet({
  visible,
  onClose,
  onCreate,
}: {
  visible: boolean;
  onClose: () => void;
  onCreate: (payload: LeadCreatePayload) => void;
}) {
  const { state, currentUser, isHq, scoped, getLeadCategories } = useCrm();
  const scopedOrganizations = scoped(state.organizations);
  const scopedContacts = scoped(state.contacts);
  const productOptions = state.products
    .filter((product) => product.status === "ACTIVE")
    .map((product) => ({ value: product.id, label: `${product.name} · ${product.brand} · ${product.code}` }));
  const leadCategories = getLeadCategories().filter((item) => item.status === "ACTIVE");
  const [subjectType, setSubjectType] = useState<LeadSubjectType>("PERSONAL");
  const [createOrganization, setCreateOrganization] = useState(false);
  const [newOrganization, setNewOrganization] = useState({ name: "", industry: "", country: "", address: "" });
  const [submitted, setSubmitted] = useState(false);
  const [contactQuery, setContactQuery] = useState("");
  const [newContact, setNewContact] = useState({
    name: "",
    jobTitle: "",
    email: "",
    phone: "",
    country: "",
  });
  const [sourceChoice, setSourceChoice] = useState("Website");
  const [customSource, setCustomSource] = useState("");
  const [form, setForm] = useState({
    description: "",
    organizationId: "" as string | undefined,
    contactId: "",
    ownerId: currentUser.id,
    distributorId: currentUser.distributorId,
    productInterest: [] as string[],
    leadCategoryId: "",
    leadCategoryOtherText: "",
    standardProductIds: [] as string[],
  });
  useEffect(() => {
    if (!visible) return;
    setSubjectType("PERSONAL");
    setCreateOrganization(false);
    setNewOrganization({ name: "", industry: "", country: "", address: "" });
    setSubmitted(false);
    setContactQuery("");
    setNewContact({
      name: "",
      jobTitle: "",
      email: "",
      phone: "",
      country: "",
    });
    setSourceChoice("Website");
    setCustomSource("");
    setForm({
      description: "",
      organizationId: undefined,
      contactId: "",
      ownerId: currentUser.id,
      distributorId: currentUser.distributorId,
      productInterest: [], leadCategoryId: "", leadCategoryOtherText: "", standardProductIds: [],
    });
  }, [currentUser.distributorId, currentUser.id, visible]);
  const isEnglish = getActiveLocale() === "en-US";
  const organization = state.organizations.find(
    (item) => item.id === form.organizationId,
  );
  const contactPool = scopedContacts.filter(
    (item) =>
      (isHq || item.distributorId === form.distributorId) &&
      (subjectType === "PERSONAL"
        ? !item.organizationId
        : Boolean(form.organizationId && contactHasActiveOrganization(state, item.id, form.organizationId))),
  );
  const normalizedQuery = contactQuery.trim().toLowerCase();
  const matchingContacts = normalizedQuery
    ? contactPool
        .filter((item) =>
          `${item.name} ${item.email} ${item.phone}`
            .toLowerCase()
            .includes(normalizedQuery),
        )
        .slice(0, 6)
    : [];
  const canQuickCreate =
    normalizedQuery.length >= 2 &&
    matchingContacts.length === 0 &&
    !form.contactId;
  const duplicateContact = scopedContacts.find(
    (item) =>
      item.distributorId === form.distributorId &&
      ((newContact.email.trim() &&
        item.email.trim().toLowerCase() ===
          newContact.email.trim().toLowerCase()) ||
        (normalizedPhone(newContact.phone) &&
          normalizedPhone(item.phone) === normalizedPhone(newContact.phone))),
  );
  const ownerOptions = getAssignableOwnersForDistributor(
    state.users,
    form.distributorId,
  );
  const contactInvalid =
    submitted &&
    !form.contactId &&
    (!canQuickCreate ||
      !newContact.name.trim() ||
      !newContact.email.trim() ||
      Boolean(duplicateContact));
  const sourceInvalid =
    submitted && sourceChoice === "OTHER" && !customSource.trim();
  const newOrganizationInvalid = createOrganization && (!newOrganization.name.trim() || !newOrganization.industry || !newOrganization.country);
  const organizationInvalid = submitted && subjectType === "BUSINESS" && (!createOrganization && !form.organizationId || newOrganizationInvalid);
  const assignedTeam = state.distributors.find(
    (item) => item.id === form.distributorId,
  );
  const submit = () => {
    setSubmitted(true);
    const description = form.description.trim();
    const source =
      sourceChoice === "OTHER" ? customSource.trim() : sourceChoice;
    const invalidOrganization =
      subjectType === "BUSINESS" && (!createOrganization && !form.organizationId || newOrganizationInvalid);
    const invalidContact =
      !form.contactId &&
      (!canQuickCreate ||
        !newContact.name.trim() ||
        !newContact.email.trim() ||
        Boolean(duplicateContact));
    if (
      !description ||
      invalidOrganization ||
      !form.leadCategoryId ||
      (form.leadCategoryId === "OTHER" && !form.leadCategoryOtherText.trim()) ||
      (leadCategories.find((item) => item.id === form.leadCategoryId)?.code === "STANDARD_SOFTWARE" && !form.standardProductIds.length) ||
      !source ||
      invalidContact
    )
      return;
    const distributorId = organization?.distributorId || form.distributorId;
    onCreate({
      lead: {
        ...form,
        name: leadInternalName(description),
        description,
        organizationId:
          subjectType === "BUSINESS" ? form.organizationId : undefined,
        distributorId,
        source,
        status: "NEW", productInterest: [], leadCategoryId: form.leadCategoryId === "OTHER" ? null : form.leadCategoryId,
      },
      newContact: form.contactId
        ? undefined
        : {
            ...newContact,
            name: newContact.name.trim(),
            email: newContact.email.trim(),
            phone: newContact.phone.trim(),
            organizationId:
              subjectType === "BUSINESS" ? form.organizationId : undefined,
            linkedin: "",
            whatsapp: "",
            wechat: "",
            ownerId: form.ownerId,
            distributorId,
          },
      newOrganization: createOrganization
        ? {
            ...newOrganization,
            name: newOrganization.name.trim(),
            address: newOrganization.address.trim(),
            ownerId: form.ownerId,
            distributorId,
            parentOrganizationId: undefined,
          }
        : undefined,
    });
  };
  const chooseSubjectType = (value: string) => {
    const next = value as LeadSubjectType;
    setSubjectType(next);
    setCreateOrganization(false);
    setNewOrganization({ name: "", industry: "", country: "", address: "" });
    setSubmitted(false);
    setContactQuery("");
    setNewContact({
      name: "",
      jobTitle: "",
      email: "",
      phone: "",
      country: "",
    });
    if (next === "PERSONAL")
      setForm((current) => ({
        ...current,
        organizationId: undefined,
        contactId: "",
        distributorId: currentUser.distributorId,
        ownerId: currentUser.id,
      }));
    else
      setForm((current) => ({ ...current, organizationId: "", contactId: "" }));
  };
  const updateContactQuery = (value: string) => {
    setContactQuery(value);
    setForm((current) => ({ ...current, contactId: "" }));
    setNewContact((current) => ({ ...current, name: value }));
  };
  const chooseContact = (contact: Contact) => {
    setForm((current) => ({
      ...current,
      contactId: contact.id,
      distributorId: contact.distributorId,
      ownerId: contact.ownerId,
    }));
    setContactQuery(contact.name);
    setNewContact({
      name: "",
      jobTitle: "",
      email: "",
      phone: "",
      country: "",
    });
  };
  return (
    <SideSheet
      visible={visible}
      width={680}
      title="Create Lead"
      onCancel={onClose}
      footer={
        <div className="sheet-footer">
          <Button onClick={onClose}>Cancel</Button>
          <Button theme="solid" onClick={submit}>
            Create Lead
          </Button>
        </div>
      }
    >
      <div className="form-stack">
        <Field className="crm-form-field">
          <FieldLabel>线索对象</FieldLabel>
          <RadioGroup
            value={subjectType}
            onValueChange={chooseSubjectType}
            className="crm-choice-card-group"
          >
            <FieldLabel
              htmlFor="lead-subject-personal"
              className="crm-choice-card"
            >
              <Field orientation="horizontal">
                <CircleUserRound className="size-4 shrink-0" />
                <FieldContent>
                  <FieldTitle>个人客户</FieldTitle>
                  <FieldDescription>
                    个人购买或尚未关联公司的客户。
                  </FieldDescription>
                </FieldContent>
                <RadioGroupItem id="lead-subject-personal" value="PERSONAL" />
              </Field>
            </FieldLabel>
            <FieldLabel
              htmlFor="lead-subject-business"
              className="crm-choice-card"
            >
              <Field orientation="horizontal">
                <Building2 className="size-4 shrink-0" />
                <FieldContent>
                  <FieldTitle>企业客户</FieldTitle>
                  <FieldDescription>
                    先选择组织，再选择该组织的客户联系人。
                  </FieldDescription>
                </FieldContent>
                <RadioGroupItem id="lead-subject-business" value="BUSINESS" />
              </Field>
            </FieldLabel>
          </RadioGroup>
        </Field>
        <Field
          className="crm-form-field"
          data-invalid={submitted && !form.description.trim()}
        >
          <FieldLabel htmlFor="create-lead-description">线索描述</FieldLabel>
          <TextArea
            id="create-lead-description"
            aria-invalid={submitted && !form.description.trim()}
            value={form.description}
            onChange={(description) =>
              setForm((current) => ({ ...current, description }))
            }
            placeholder="简要记录客户需求、购买场景或下一步计划"
            autosize={{ minRows: 2, maxRows: 4 }}
          />
          <FieldError>
            {submitted && !form.description.trim()
              ? "请输入线索描述"
              : undefined}
          </FieldError>
        </Field>
        {subjectType === "BUSINESS" && (
          <Field className="crm-form-field" data-invalid={organizationInvalid}>
            <FieldLabel>Organization</FieldLabel>
            {!createOrganization && <Select
              aria-label="Organization"
              aria-invalid={organizationInvalid}
              filter
              placeholder="选择组织"
              value={form.organizationId}
              onChange={(value) => {
                const organizationId = String(value);
                const linked = state.organizations.find(
                  (item) => item.id === organizationId,
                );
                const distributorId =
                  linked?.distributorId || form.distributorId;
                setForm((current) => ({
                  ...current,
                  organizationId,
                  contactId: "",
                  distributorId,
                  ownerId:
                    getAssignableOwnersForDistributor(
                      state.users,
                      distributorId,
                    )[0]?.id || current.ownerId,
                }));
                setContactQuery("");
                setNewContact({
                  name: "",
                  jobTitle: "",
                  email: "",
                  phone: "",
                  country: linked?.country || "",
                });
              }}
              optionList={scopedOrganizations.map((item) => ({
                value: item.id,
                label: item.name,
              }))}
            />}
            <Button type="tertiary" icon={<IconPlus />} onClick={() => {
              setCreateOrganization((current) => !current);
              setForm((current) => ({ ...current, organizationId: "", contactId: "" }));
              setContactQuery("");
            }}>{createOrganization ? "选择现有组织" : "创建新组织"}</Button>
            {createOrganization && <Card aria-label="快速创建组织" className="gap-0 shadow-none">
              <CardHeader><CardTitle className="text-sm">创建新组织</CardTitle><CardDescription>组织、客户联系人和线索将在确认后一起保存。</CardDescription></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3">
                <Field className="crm-form-field col-span-2"><FieldLabel htmlFor="quick-organization-name">组织名称</FieldLabel><Input id="quick-organization-name" value={newOrganization.name} onChange={(name) => setNewOrganization((current) => ({ ...current, name }))} /></Field>
                <Field className="crm-form-field"><FieldLabel>行业</FieldLabel><Select filter aria-label="新组织行业" placeholder="选择行业" value={newOrganization.industry || undefined} onChange={(value) => setNewOrganization((current) => ({ ...current, industry: String(value) }))} optionList={organizationIndustryOptions.map((value) => ({ value, label: industryLabel(value) }))} /></Field>
                <Field className="crm-form-field"><FieldLabel>国家/地区</FieldLabel><Select filter aria-label="新组织国家" placeholder="选择国家/地区" value={newOrganization.country || undefined} onChange={(value) => setNewOrganization((current) => ({ ...current, country: String(value) }))} optionList={countryOptions.map((value) => ({ value, label: countryLabel(value) }))} /></Field>
                <Field className="crm-form-field col-span-2"><FieldLabel htmlFor="quick-organization-address">组织地址</FieldLabel><Input id="quick-organization-address" value={newOrganization.address} onChange={(address) => setNewOrganization((current) => ({ ...current, address }))} placeholder="街道、城市、邮政编码" /></Field>
              </CardContent>
            </Card>}
            <FieldError>
              {organizationInvalid ? "请选择组织" : undefined}
            </FieldError>
          </Field>
        )}
        <Field className="crm-form-field">
          <FieldLabel>归属团队</FieldLabel>
          {(subjectType === "PERSONAL" || createOrganization) && isHq ? (
            <Select
              aria-label="归属团队"
              value={form.distributorId}
              onChange={(value) => {
                const distributorId = String(value);
                setForm((current) => ({
                  ...current,
                  distributorId,
                  contactId: "",
                  ownerId:
                    getAssignableOwnersForDistributor(
                      state.users,
                      distributorId,
                    )[0]?.id || current.ownerId,
                }));
                setContactQuery("");
                setNewContact({
                  name: "",
                  jobTitle: "",
                  email: "",
                  phone: "",
                  country: "",
                });
              }}
              optionList={state.distributors
                .filter((item) => item.status === "ACTIVE")
                .map((item) => ({ value: item.id, label: item.name }))}
            />
          ) : (
            <Input
              aria-label="归属团队"
              value={assignedTeam?.name || "—"}
              disabled
            />
          )}
        </Field>
        <Field className="crm-form-field" data-invalid={contactInvalid}>
          <FieldLabel htmlFor="lead-contact-search">
            客户联系人（对方）
          </FieldLabel>
          <FieldDescription>
            这里填写客户本人；“跟进销售”是我方人员。
          </FieldDescription>
          <Input
            id="lead-contact-search"
            aria-invalid={contactInvalid}
            prefix={<IconSearch />}
            value={contactQuery}
            onChange={updateContactQuery}
            placeholder="搜索姓名、邮箱或手机号"
          />
          {matchingContacts.length > 0 && (
            <div
              className="grid max-h-48 gap-2 overflow-y-auto"
              role="listbox"
              aria-label="客户联系人搜索结果"
            >
              {matchingContacts.map((contact) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={form.contactId === contact.id}
                  key={contact.id}
                  className="flex w-full items-center justify-between rounded-md border bg-card px-3 py-2 text-left hover:bg-muted/50"
                  onClick={() => chooseContact(contact)}
                >
                  <span className="min-w-0">
                    <strong className="block truncate text-sm">
                      {contact.name}
                    </strong>
                    <small className="block truncate text-muted-foreground">
                      {contact.email}
                      {contact.jobTitle ? ` · ${contact.jobTitle}` : ""}
                    </small>
                  </span>
                  {form.contactId === contact.id && (
                    <Check className="size-4 text-primary" />
                  )}
                </button>
              ))}
            </div>
          )}
          {canQuickCreate && (
            <Card aria-label="快速创建客户联系人" className="gap-0 shadow-none">
              <CardHeader>
                <CardTitle className="text-sm">创建新客户联系人</CardTitle>
                <CardDescription>
                  {isEnglish
                    ? `No match for “${contactQuery.trim()}”. The contact and lead will be saved together.`
                    : `未找到“${contactQuery.trim()}”。联系人会和这条线索一起保存。`}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3">
                <Field className="crm-form-field">
                  <FieldLabel htmlFor="quick-contact-name">客户姓名</FieldLabel>
                  <Input
                    id="quick-contact-name"
                    value={newContact.name}
                    onChange={(name) =>
                      setNewContact((current) => ({ ...current, name }))
                    }
                  />
                </Field>
                <Field
                  className="crm-form-field"
                  data-invalid={submitted && !newContact.email.trim()}
                >
                  <FieldLabel htmlFor="quick-contact-email">邮箱</FieldLabel>
                  <Input
                    id="quick-contact-email"
                    aria-invalid={submitted && !newContact.email.trim()}
                    value={newContact.email}
                    onChange={(email) =>
                      setNewContact((current) => ({ ...current, email }))
                    }
                    placeholder="name@example.com"
                  />
                  <FieldError>
                    {submitted && !newContact.email.trim()
                      ? "请输入邮箱"
                      : undefined}
                  </FieldError>
                </Field>
                <Field className="crm-form-field">
                  <FieldLabel htmlFor="quick-contact-phone">电话</FieldLabel>
                  <Input
                    id="quick-contact-phone"
                    value={newContact.phone}
                    onChange={(phone) =>
                      setNewContact((current) => ({ ...current, phone }))
                    }
                  />
                </Field>
                <Field className="crm-form-field">
                  <FieldLabel htmlFor="quick-contact-title">
                    职位（可选）
                  </FieldLabel>
                  <Input
                    id="quick-contact-title"
                    value={newContact.jobTitle}
                    onChange={(jobTitle) =>
                      setNewContact((current) => ({ ...current, jobTitle }))
                    }
                  />
                </Field>
                <Field className="crm-form-field col-span-2">
                  <FieldLabel htmlFor="quick-contact-country">
                    国家/地区（可选）
                  </FieldLabel>
                  <Input
                    id="quick-contact-country"
                    value={newContact.country}
                    onChange={(country) =>
                      setNewContact((current) => ({ ...current, country }))
                    }
                  />
                </Field>
                {duplicateContact && (
                  <FieldError className="col-span-2">
                    {isEnglish
                      ? `A customer contact with this email or phone already exists: ${duplicateContact.name}. Return to search and select the existing contact.`
                      : `已存在相同邮箱或手机号的客户联系人：${duplicateContact.name}。请返回搜索并选择现有联系人。`}
                  </FieldError>
                )}
              </CardContent>
            </Card>
          )}
          <FieldError>
            {contactInvalid && !canQuickCreate
              ? "请选择客户联系人，或输入新联系人姓名"
              : undefined}
          </FieldError>
        </Field>
        <Field className="crm-form-field">
          <FieldLabel>跟进销售</FieldLabel>
          <Select
            aria-label="跟进销售"
            value={form.ownerId}
            onChange={(value) =>
              setForm((current) => ({ ...current, ownerId: String(value) }))
            }
            optionList={ownerOptions.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
          />
        </Field>
        <Field className="crm-form-field" data-invalid={submitted && !form.leadCategoryId}>
          <FieldLabel>线索分类</FieldLabel>
          <Select
            aria-label="线索分类" value={form.leadCategoryId}
            onChange={(value) => setForm((current) => ({ ...current, leadCategoryId: String(value), standardProductIds: [], leadCategoryOtherText: "" }))}
            optionList={[...leadCategories.map((item) => ({ value: item.id, label: isEnglish ? item.nameEn || item.name : item.name })), { value: "OTHER", label: isEnglish ? "Other" : "其他" }]}
          />
          <FieldError>{submitted && !form.leadCategoryId ? "请选择线索分类" : undefined}</FieldError>
        </Field>
        {leadCategories.find((item) => item.id === form.leadCategoryId)?.code === "STANDARD_SOFTWARE" && <Field className="crm-form-field"><FieldLabel>关联标准产品</FieldLabel><Select filter multiple value={form.standardProductIds} onChange={(value) => setForm((current) => ({ ...current, standardProductIds: value as string[] }))} optionList={productOptions} /><FieldError>{submitted && !form.standardProductIds.length ? "请至少选择一个标准产品" : undefined}</FieldError></Field>}
        {form.leadCategoryId === "OTHER" && <Field className="crm-form-field"><FieldLabel>其他业务类型</FieldLabel><Input value={form.leadCategoryOtherText} onChange={(leadCategoryOtherText) => setForm((current) => ({ ...current, leadCategoryOtherText }))} /><FieldError>{submitted && !form.leadCategoryOtherText.trim() ? "请填写其他业务类型" : undefined}</FieldError></Field>}
        <Field className="crm-form-field" data-invalid={sourceInvalid}>
          <FieldLabel>Source</FieldLabel>
          <Select
            aria-label="Source"
            aria-invalid={sourceInvalid}
            value={sourceChoice}
            onChange={(value) => setSourceChoice(String(value))}
            optionList={[...leadSourceOptions]}
          />
          {sourceChoice === "OTHER" && (
            <>
              <Input
                aria-label="自定义来源"
                aria-invalid={sourceInvalid}
                value={customSource}
                onChange={setCustomSource}
                placeholder="输入具体来源，例如 WhatsApp 社群"
              />
              <FieldError>
                {sourceInvalid ? "请输入自定义来源" : undefined}
              </FieldError>
            </>
          )}
        </Field>
      </div>
    </SideSheet>
  );
}

function LeadDetail({ id }: { id: string }) {
  const {
    state,
    updateLead,
    updateContact,
    updateOrganization,
    canWrite,
    loading,
    getLeadCategories,
  } = useCrm();
  const lead = state.leads.find((item) => item.id === id);
  const [convertOpen, setConvertOpen] = useState(false);
  const [editLead, setEditLead] = useState(false);
  const [editContact, setEditContact] = useState(false);
  const [editOrganization, setEditOrganization] = useState(false);
  if (loading) return <LeadDetailSkeleton />;
  if (!lead)
    return (
      <div className="page">
        <EmptyBlock
          title="Lead 不存在"
          description="它可能已被重置。"
          action={() => navigate("leads")}
        />
      </div>
    );
  const organization = state.organizations.find(
    (item) => item.id === lead.organizationId,
  );
  const contact = state.contacts.find((item) => item.id === lead.contactId)!;
  const owner = state.users.find((item) => item.id === lead.ownerId)!;
  const distributor = state.distributors.find(
    (item) => item.id === lead.distributorId,
  )!;
  const leadCategory = getLeadCategories().find((item) => item.id === lead.leadCategoryId);
  const standardProducts = state.products.filter((product) => lead.standardProductIds?.includes(product.id));
  const interestedProducts = state.products.filter((product) =>
    lead.productInterest.some(
      (interest) => interest === product.id || interest === product.name,
    ),
  );
  const capabilityInterests = lead.productInterest.filter(
    (interest) =>
      !interestedProducts.some(
        (product) => interest === product.id || interest === product.name,
      ),
  );
  if (!contact || !owner || !distributor)
    return (
      <div className="page">
        <EmptyBlock
          title="Lead 关联资料缺失，待核验"
          description="原始记录已保留；缺失的联系人、负责人或分销商不会自动补建。"
          action={() => navigate("leads")}
        />
      </div>
    );
  return (
    <>
      <DetailWorkspace
        eyebrow="线索 / 列表"
        title={<DataValue value={lead.description?.trim() || lead.name} />}
        subtitle={
          <div className="lead-header-context">
            <div className="lead-context" aria-label="线索客户信息">
              <div className="lead-context-field">
                <span>客户姓名</span>
                <strong>
                  <DataValue value={contact.name} />
                </strong>
              </div>
              <div className="lead-context-field">
                <span>组织</span>
                <strong>
                  {organization ? (
                    <a href={`#organizations/${organization.id}`}>
                      <DataValue value={organization.name} />
                    </a>
                  ) : (
                    "未关联组织"
                  )}
                </strong>
              </div>
            </div>
            <Card className="lead-product-summary" aria-label="线索产品兴趣">
              <CardContent>
                <Package2 aria-hidden="true" />
                <div>
                  <span>客户想了解的产品</span>
                  <strong>
                    {interestedProducts.length
                      ? interestedProducts.map((product) => product.name).join(" · ")
                      : "产品待确认"}
                  </strong>
                  {capabilityInterests.length > 0 && (
                    <small>关注能力：{capabilityInterests.join(" · ")}</small>
                  )}
                </div>
                <div className="lead-product-links">
                  {interestedProducts.map((product) => (
                      <a key={product.id} href={`#products/${product.id}`}>
                        查看产品
                      </a>
                  ))}
                  {capabilityInterests.length > 0 && (
                    <Badge variant="outline">需确认具体产品</Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        }
        backRoute="leads"
        tags={
          <>
            <StatusTag
              value={lead.status}
              label={leadStatusLabels[lead.status]}
            />
          </>
        }
        actions={
          <>
            <Select
              disabled={!canWrite}
              aria-label="线索跟进销售"
              value={lead.ownerId}
              onChange={(value) =>
                updateLead(lead.id, { ownerId: String(value) })
              }
              optionList={getAssignableOwnersForDistributor(
                state.users,
                lead.distributorId,
              ).map((user) => ({ value: user.id, label: user.name }))}
            />
            {lead.status === "CONVERTED" ? (
              <StatusTag
                value={lead.status}
                label={leadStatusLabels[lead.status]}
              />
            ) : (
              <Select
                disabled={!canWrite}
                aria-label="线索状态"
                value={lead.status}
                onChange={(value) =>
                  updateLead(lead.id, { status: String(value) as LeadStatus })
                }
                optionList={editableLeadStatusOptions}
              />
            )}
            {lead.status !== "CONVERTED" && (
              <Button
                theme="solid"
                disabled={!canWrite || lead.status !== "QUALIFIED"}
                onClick={() => setConvertOpen(true)}
              >
                转为商机
              </Button>
            )}
          </>
        }
        tabs={
          <RecordTabs
            entityType="LEAD"
            entityId={lead.id}
            contactId={lead.contactId}
            distributorId={lead.distributorId}
            dataTitle="线索资料"
            dataDescription="来源、产品兴趣与生命周期信息。"
            dataPanel={
              <DataList
                rows={[
                  [
                    "线索描述",
                    <DataValue value={lead.description?.trim() || "—"} />,
                  ],
                  ["来源", lead.source],
                  ["状态", leadStatusLabels[lead.status]],
                  ["创建时间", dateTime(lead.createdAt)],
                  ["最后活动", dateTime(lead.lastActivityAt)],
                  ["线索分类", leadCategory?.name || (lead.leadCategoryOtherText ? "其他" : "未补充")],
                  ["关联标准产品", standardProducts.map((item) => item.name).join(" · ") || "—"],
                  ...(lead.leadCategoryOtherText ? [["其他业务类型", lead.leadCategoryOtherText] as [string, string]] : []),
                  ...(!lead.leadCategoryId && !lead.leadCategoryOtherText && lead.productInterest.length ? [["历史产品兴趣", `${lead.productInterest.join(" · ")}（历史兼容数据）`] as [string, string]] : []),
                  [
                    "已转换商机",
                    lead.convertedDealId ? (
                      <a href={`#deals/${lead.convertedDealId}`}>打开商机</a>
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
              title="线索信息"
              onEdit={() => setEditLead(true)}
              editDisabled={!canWrite}
              editLabel="编辑线索信息"
            >
              <DataList
                rows={[
                  ["跟进销售", owner.name],
                  ["归属团队", distributor.name],
                  ["来源", lead.source],
                  ["创建时间", dateTime(lead.createdAt)],
                ]}
              />
            </SideSection>
            {organization ? (
              <>
                <SideSection
                  title="客户联系人（对方）"
                  onEdit={() => setEditContact(true)}
                  editDisabled={!canWrite}
                  editLabel="编辑联系人信息"
                >
                  <DataList
                    rows={[
                      ["姓名", contact.name],
                      ["职位", contact.jobTitle || "—"],
                      ["邮箱", contact.email],
                      ["电话", contact.phone || "—"],
                    ]}
                  />
                </SideSection>
                <SideSection
                  title="组织"
                  onEdit={() => setEditOrganization(true)}
                  editDisabled={!canWrite}
                  editLabel="编辑组织信息"
                >
                  <DataList
                    rows={[
                      [
                        "名称",
                        <a href={`#organizations/${organization.id}`}>
                          {organization.name}
                        </a>,
                      ],
                      ["行业", organization.industry],
                      ["国家", organization.country],
                    ]}
                  />
                </SideSection>
              </>
            ) : (
              <PersonalCustomerCard
                contact={contact}
                canWrite={canWrite}
                onEdit={() => setEditContact(true)}
              />
            )}
          </>
        }
      />
      <ConvertLeadModal
        lead={lead}
        visible={convertOpen}
        onClose={() => setConvertOpen(false)}
      />
      {editLead && (
        <LeadEditSheet
          key={`${lead.id}:edit`}
          lead={lead}
          onClose={() => setEditLead(false)}
          onSave={(patch) => {
            if (updateLead(lead.id, patch)) setEditLead(false);
          }}
        />
      )}
      {editContact && (
        <ContactEditSheet
          key={`${contact.id}:edit`}
          record={contact}
          visible
          onClose={() => setEditContact(false)}
          onSave={(patch) => {
            if (updateContact(contact.id, patch)) setEditContact(false);
          }}
        />
      )}
      {editOrganization && organization && (
        <OrganizationEditSheet
          key={`${organization.id}:edit`}
          record={organization}
          visible
          onClose={() => setEditOrganization(false)}
          onSave={(patch) => {
            if (updateOrganization(organization.id, patch))
              setEditOrganization(false);
          }}
        />
      )}
    </>
  );
}

function PersonalCustomerCard({
  contact,
  canWrite,
  onEdit,
}: {
  contact: Contact;
  canWrite: boolean;
  onEdit: () => void;
}) {
  return (
    <Card className="personal-customer-card" aria-label="个人客户卡片">
      <CardHeader className="personal-customer-card-header">
        <div className="personal-customer-identity">
          <Avatar size="lg">
            <AvatarFallback>{initials(contact.name)}</AvatarFallback>
          </Avatar>
          <div>
            <CardTitle>
              <DataValue value={contact.name} />
            </CardTitle>
            <CardDescription>
              {contact.jobTitle ? (
                <DataValue value={contact.jobTitle} />
              ) : (
                <span>客户联系人（对方）</span>
              )}
              <Badge variant="outline">个人客户</Badge>
            </CardDescription>
          </div>
        </div>
        <Button
          aria-label="编辑联系人信息"
          disabled={!canWrite}
          theme="borderless"
          size="small"
          icon={<Pencil />}
          onClick={onEdit}
        />
      </CardHeader>
      <CardContent className="personal-customer-card-content">
        <DataList
          rows={[
            ["邮箱", <DataValue value={contact.email} />],
            ["电话", <DataValue value={contact.phone || "—"} />],
            ["国家/地区", <DataValue value={contact.country || "—"} />],
            ["组织", "未关联组织"],
          ]}
        />
      </CardContent>
    </Card>
  );
}

function LeadDetailSkeleton() {
  return (
    <div className="page detail-page" aria-label="线索详情加载中">
      <Skeleton className="h-8 w-24" />
      <div className="lead-detail-skeleton-header">
        <div>
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-3 h-8 w-80 max-w-full" />
          <div className="lead-detail-skeleton-context mt-3 flex gap-2">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-8 w-40" />
          </div>
        </div>
        <Skeleton className="h-9 w-72 max-w-full" />
      </div>
      <div className="detail-grid">
        <Card className="record-tab-card">
          <CardHeader>
            <Skeleton className="h-8 w-80 max-w-full" />
          </CardHeader>
          <CardContent className="grid gap-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </CardContent>
        </Card>
        <Card className="personal-customer-card">
          <CardHeader className="personal-customer-card-header">
            <div className="personal-customer-identity">
              <Skeleton className="size-10 rounded-full" />
              <div>
                <Skeleton className="h-4 w-28" />
                <Skeleton className="mt-2 h-3 w-20" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function LeadEditSheet({
  lead,
  onClose,
  onSave,
}: {
  lead: Lead;
  onClose: () => void;
  onSave: (patch: Partial<Lead>) => void;
}) {
  const { state, isHq, getLeadCategories } = useCrm();
  const organizations = state.organizations.filter(
    (item) => item.distributorId === lead.distributorId,
  );
  const productOptions = state.products
    .filter((product) => product.status === "ACTIVE")
    .map((product) => ({ value: product.id, label: `${product.name} · ${product.code}` }));
  const leadCategories = getLeadCategories();
  const [subjectType, setSubjectType] = useState<LeadSubjectType>(
    lead.organizationId ? "BUSINESS" : "PERSONAL",
  );
  const [submitted, setSubmitted] = useState(false);
  const [sourceChoice, setSourceChoice] = useState(
    standardLeadSources.has(lead.source) ? lead.source : "OTHER",
  );
  const [customSource, setCustomSource] = useState(
    standardLeadSources.has(lead.source) ? "" : lead.source,
  );
  const [form, setForm] = useState({
    description: lead.description || lead.name,
    organizationId: lead.organizationId,
    contactId: lead.contactId,
    ownerId: lead.ownerId,
    status: lead.status,
    productInterest: lead.productInterest, leadCategoryId: lead.leadCategoryId || (lead.leadCategoryOtherText ? "OTHER" : ""), leadCategoryOtherText: lead.leadCategoryOtherText || "", standardProductIds: lead.standardProductIds || [],
  });
  const save = () => {
    setSubmitted(true);
    const description = form.description.trim();
    const source =
      sourceChoice === "OTHER" ? customSource.trim() : sourceChoice;
    if (
      !description ||
      (subjectType === "BUSINESS" && !form.organizationId) ||
      !form.contactId ||
      !form.leadCategoryId ||
      (form.leadCategoryId === "OTHER" && !form.leadCategoryOtherText.trim()) ||
      (leadCategories.find((item) => item.id === form.leadCategoryId)?.code === "STANDARD_SOFTWARE" && !form.standardProductIds.length) ||
      !source
    )
      return;
    onSave({
      ...form,
      name: leadInternalName(description),
      description,
      organizationId:
        subjectType === "BUSINESS" ? form.organizationId : undefined,
      source, productInterest: lead.productInterest, leadCategoryId: form.leadCategoryId === "OTHER" ? null : form.leadCategoryId,
    });
  };
  const contacts = state.contacts.filter(
    (item) =>
      (isHq || item.distributorId === lead.distributorId) &&
      (subjectType === "PERSONAL" ||
        Boolean(form.organizationId && contactHasActiveOrganization(state, item.id, form.organizationId))),
  );
  return (
    <FormSideSheet
      visible
      title="编辑线索信息"
      width={680}
      okText="保存"
      cancelText="取消"
      onCancel={onClose}
      onOk={save}
    >
      <div className="form-grid">
        <Field className="wide">
          <FieldLabel>线索对象</FieldLabel>
          <RadioGroup
            value={subjectType}
            onValueChange={(value) => {
              const next = value as LeadSubjectType;
              setSubjectType(next);
              setForm((current) => ({
                ...current,
                organizationId: next === "PERSONAL" ? undefined : "",
                contactId: "",
              }));
            }}
            className="crm-choice-card-group"
          >
            <FieldLabel
              htmlFor="edit-lead-personal"
              className="crm-choice-card"
            >
              <Field orientation="horizontal">
                <CircleUserRound className="size-4" />
                <FieldContent>
                  <FieldTitle>个人客户</FieldTitle>
                  <FieldDescription>不要求关联组织。</FieldDescription>
                </FieldContent>
                <RadioGroupItem id="edit-lead-personal" value="PERSONAL" />
              </Field>
            </FieldLabel>
            <FieldLabel
              htmlFor="edit-lead-business"
              className="crm-choice-card"
            >
              <Field orientation="horizontal">
                <Building2 className="size-4" />
                <FieldContent>
                  <FieldTitle>企业客户</FieldTitle>
                  <FieldDescription>联系人必须属于所选组织。</FieldDescription>
                </FieldContent>
                <RadioGroupItem id="edit-lead-business" value="BUSINESS" />
              </Field>
            </FieldLabel>
          </RadioGroup>
        </Field>
        <Field
          className="crm-form-field wide"
          data-invalid={submitted && !form.description.trim()}
        >
          <FieldLabel htmlFor="lead-edit-description">线索描述</FieldLabel>
          <TextArea
            id="lead-edit-description"
            aria-invalid={submitted && !form.description.trim()}
            value={form.description}
            onChange={(description) =>
              setForm((current) => ({ ...current, description }))
            }
            placeholder="简要记录客户需求、购买场景或下一步计划"
            autosize={{ minRows: 2, maxRows: 4 }}
          />
          <FieldError>
            {submitted && !form.description.trim()
              ? "请输入线索描述"
              : undefined}
          </FieldError>
        </Field>
        {subjectType === "BUSINESS" && (
          <Field
            className="crm-form-field"
            data-invalid={submitted && !form.organizationId}
          >
            <FieldLabel>组织</FieldLabel>
            <Select
              aria-label="线索组织"
              aria-invalid={submitted && !form.organizationId}
              filter
              value={form.organizationId}
              onChange={(value) => {
                const organizationId = String(value);
                setForm((current) => ({
                  ...current,
                  organizationId,
                  contactId: "",
                }));
              }}
              optionList={organizations.map((item) => ({
                value: item.id,
                label: item.name,
              }))}
            />
            <FieldError>
              {submitted && !form.organizationId ? "请选择组织" : undefined}
            </FieldError>
          </Field>
        )}
        <Field
          className="crm-form-field"
          data-invalid={submitted && !form.contactId}
        >
          <FieldLabel>客户联系人（对方）</FieldLabel>
          <Select
            aria-label="客户联系人（对方）"
            aria-invalid={submitted && !form.contactId}
            filter
            value={form.contactId}
            onChange={(value) =>
              setForm((current) => ({ ...current, contactId: String(value) }))
            }
            optionList={contacts.map((item) => ({
              value: item.id,
              label: `${item.name}${item.jobTitle ? ` · ${item.jobTitle}` : ""}`,
            }))}
          />
          <FieldError>
            {submitted && !form.contactId ? "请选择客户联系人" : undefined}
          </FieldError>
        </Field>
        <Field>
          <FieldLabel>跟进销售</FieldLabel>
          <Select
            aria-label="线索跟进销售"
            value={form.ownerId}
            onChange={(value) =>
              setForm((current) => ({ ...current, ownerId: String(value) }))
            }
            optionList={getAssignableOwnersForDistributor(
              state.users,
              lead.distributorId,
            ).map((item) => ({ value: item.id, label: item.name }))}
          />
        </Field>
        <label>
          状态
          <Select
            aria-label="线索状态"
            disabled={lead.status === "CONVERTED"}
            value={form.status}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                status: String(value) as LeadStatus,
              }))
            }
            optionList={editableLeadStatusOptions}
          />
        </label>
        <Field className="crm-form-field wide"><FieldLabel>线索分类</FieldLabel><Select value={form.leadCategoryId} onChange={(value) => setForm((current) => ({ ...current, leadCategoryId: String(value), standardProductIds: [], leadCategoryOtherText: "" }))} optionList={[...leadCategories.filter((item) => item.status === "ACTIVE" || item.id === lead.leadCategoryId).map((item) => ({ value: item.id, label: item.name })), { value: "OTHER", label: "其他" }]} /></Field>
        {leadCategories.find((item) => item.id === form.leadCategoryId)?.code === "STANDARD_SOFTWARE" && <Field className="crm-form-field wide"><FieldLabel>关联标准产品</FieldLabel><Select filter multiple value={form.standardProductIds} onChange={(value) => setForm((current) => ({ ...current, standardProductIds: value as string[] }))} optionList={productOptions} /></Field>}
        {form.leadCategoryId === "OTHER" && <Field className="crm-form-field wide"><FieldLabel>其他业务类型</FieldLabel><Input value={form.leadCategoryOtherText} onChange={(leadCategoryOtherText) => setForm((current) => ({ ...current, leadCategoryOtherText }))} /></Field>}
        <Field
          className="crm-form-field wide"
          data-invalid={
            submitted && sourceChoice === "OTHER" && !customSource.trim()
          }
        >
          <FieldLabel>来源</FieldLabel>
          <Select
            aria-label="线索来源"
            aria-invalid={
              submitted && sourceChoice === "OTHER" && !customSource.trim()
            }
            value={sourceChoice}
            onChange={(value) => setSourceChoice(String(value))}
            optionList={[...leadSourceOptions]}
          />
          {sourceChoice === "OTHER" && (
            <>
              <Input
                aria-label="自定义来源"
                value={customSource}
                onChange={setCustomSource}
                placeholder="输入具体来源，例如 WhatsApp 社群"
              />
              <FieldError>
                {submitted && !customSource.trim()
                  ? "请输入自定义来源"
                  : undefined}
              </FieldError>
            </>
          )}
        </Field>
      </div>
    </FormSideSheet>
  );
}

function ConvertLeadModal({
  lead,
  visible,
  onClose,
}: {
  lead: Lead;
  visible: boolean;
  onClose: () => void;
}) {
  const { state, convertLead, isHq, getLeadCategories } = useCrm();
  const category = getLeadCategories().find((item) => item.id === lead.leadCategoryId);
  const isStandardSoftware = category?.code === "STANDARD_SOFTWARE";
  const initialProductId = lead.standardProductIds?.find((id) => state.products.some((item) => item.id === id && item.status === "ACTIVE")) ||
    state.products.find(
      (item) =>
        item.status === "ACTIVE" && lead.productInterest.includes(item.name),
    )?.id || "";
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    name: lead.name,
    organizationId: lead.organizationId,
    primaryContactId: lead.contactId,
    ownerId: lead.ownerId,
    productId: initialProductId,
    capabilityIds: [] as string[],
    expectedClose: new Date(Date.now() + 30 * 86_400_000)
      .toISOString()
      .slice(0, 10),
    stage: "DISCOVERY" as DealStage,
    priority: "MEDIUM" as DealPriority,
    requirementSummary: lead.name,
    requirementDetail: "",
    conversionNote: "",
  });
  const product = state.products.find((item) => item.id === form.productId)!;
  const assignedTeam = state.distributors.find(
    (item) => item.id === lead.distributorId,
  );
  const submit = () => {
    setSubmitted(true);
    if (
      !form.name.trim() ||
      !form.primaryContactId ||
      (isStandardSoftware && !form.productId) ||
      !form.requirementSummary.trim() ||
      !form.expectedClose ||
      !Number.isFinite(Date.parse(form.expectedClose))
    )
      return;
    try {
      const deal = convertLead(lead.id, {
        ...form,
        expectedClose: new Date(form.expectedClose).toISOString(),
      });
      onClose();
      navigate(`deals/${deal.id}`);
    } catch {
      /* Preserve form; the Store has already displayed its business error. */
    }
  };
  const contactOptions = state.contacts.filter(
    (item) =>
      (isHq || item.distributorId === lead.distributorId) &&
      (!form.organizationId || contactHasActiveOrganization(state, item.id, form.organizationId)),
  );
  const nameInvalid = submitted && !form.name.trim();
  const contactInvalid = submitted && !form.primaryContactId;
  const productInvalid = submitted && isStandardSoftware && !form.productId;
  const summaryInvalid = submitted && !form.requirementSummary.trim();
  const closeInvalid =
    submitted &&
    (!form.expectedClose || !Number.isFinite(Date.parse(form.expectedClose)));
  return (
    <FormSideSheet
      visible={visible}
      title="将线索转为商机"
      width={760}
      okText="转换"
      cancelText="取消"
      onCancel={onClose}
      onOk={submit}
    >
      <div className="form-grid">
        <Field className="wide" data-invalid={nameInvalid}>
          <FieldLabel htmlFor="convert-deal-name">商机名称</FieldLabel>
          <Input
            id="convert-deal-name"
            aria-invalid={nameInvalid}
            value={form.name}
            onChange={(name) => setForm((current) => ({ ...current, name }))}
          />
          <FieldError>{nameInvalid ? "请输入商机名称" : undefined}</FieldError>
        </Field>
        <Field>
          <FieldLabel>客户类型</FieldLabel>
          <Select
            aria-label="转换客户类型"
            value={form.organizationId || "PERSONAL"}
            onChange={(value) => {
              const organizationId =
                String(value) === "PERSONAL" ? undefined : String(value);
              setForm((current) => ({
                ...current,
                organizationId,
                primaryContactId: organizationId ? "" : lead.contactId,
              }));
            }}
            optionList={[
              { value: "PERSONAL", label: "个人客户（无组织）" },
              ...state.organizations
                .filter((item) => item.distributorId === lead.distributorId)
                .map((item) => ({ value: item.id, label: item.name })),
            ]}
          />
        </Field>
        <Field>
          <FieldLabel>归属团队</FieldLabel>
          <Input
            aria-label="转换归属团队"
            value={assignedTeam?.name || "—"}
            disabled
          />
        </Field>
        <Field data-invalid={contactInvalid}>
          <FieldLabel>客户联系人（对方）</FieldLabel>
          <Select
            aria-label="转换客户联系人"
            aria-invalid={contactInvalid}
            filter
            value={form.primaryContactId}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                primaryContactId: String(value),
              }))
            }
            optionList={contactOptions.map((item) => ({
              value: item.id,
              label: `${item.name}${item.jobTitle ? ` · ${item.jobTitle}` : ""}`,
            }))}
          />
          <FieldError>
            {contactInvalid ? "请选择客户联系人" : undefined}
          </FieldError>
        </Field>
        <Field>
          <FieldLabel>跟进销售</FieldLabel>
          <Select
            aria-label="转换跟进销售"
            value={form.ownerId}
            onChange={(value) =>
              setForm((current) => ({ ...current, ownerId: String(value) }))
            }
            optionList={getAssignableOwnersForDistributor(
              state.users,
              lead.distributorId,
            ).map((item) => ({ value: item.id, label: item.name }))}
          />
        </Field>
        {isStandardSoftware && <Field data-invalid={productInvalid}>
          <FieldLabel>产品</FieldLabel>
          <Select
            aria-label="转换产品"
            aria-invalid={productInvalid}
            value={form.productId}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                productId: String(value),
                capabilityIds: [],
              }))
            }
            optionList={state.products
              .filter((item) => item.status === "ACTIVE")
              .map((item) => ({ value: item.id, label: item.name }))}
          />
          <FieldError>{productInvalid ? "请选择产品" : undefined}</FieldError>
        </Field>}
        <Field>
          <FieldLabel>优先级</FieldLabel>
          <Select
            aria-label="商机优先级"
            value={form.priority}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                priority: String(value) as DealPriority,
              }))
            }
            optionList={[
              { value: "HIGH", label: "高" },
              { value: "MEDIUM", label: "中" },
              { value: "LOW", label: "低" },
            ]}
          />
        </Field>
        <Field data-invalid={closeInvalid}>
          <FieldLabel htmlFor="convert-close-date">预计成交日期</FieldLabel>
          <Input
            id="convert-close-date"
            aria-label="转换预计成交日期"
            aria-invalid={closeInvalid}
            type="date"
            value={form.expectedClose}
            onChange={(expectedClose) =>
              setForm((current) => ({ ...current, expectedClose }))
            }
          />
          <FieldError>{closeInvalid ? "请选择有效日期" : undefined}</FieldError>
        </Field>
        <Field>
          <FieldLabel>初始阶段</FieldLabel>
          <Select
            aria-label="商机初始阶段"
            value={form.stage}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                stage: String(value) as DealStage,
              }))
            }
            optionList={(["DISCOVERY", "SOLUTION"] as DealStage[]).map(
              (value) => ({ value, label: dealStageLabels[value] }),
            )}
          />
        </Field>
        <Field className="wide" data-invalid={summaryInvalid}>
          <FieldLabel htmlFor="convert-requirement-summary">
            项目需求简述
          </FieldLabel>
          <Input
            id="convert-requirement-summary"
            aria-invalid={summaryInvalid}
            value={form.requirementSummary}
            onChange={(requirementSummary) =>
              setForm((current) => ({ ...current, requirementSummary }))
            }
          />
          <FieldError>
            {summaryInvalid ? "请填写项目需求简述" : undefined}
          </FieldError>
        </Field>
        <Field className="wide">
          <FieldLabel htmlFor="convert-requirement-detail">需求整理</FieldLabel>
          <TextArea
            id="convert-requirement-detail"
            value={form.requirementDetail}
            onChange={(requirementDetail) =>
              setForm((current) => ({ ...current, requirementDetail }))
            }
            placeholder="记录客户场景、范围、交付要求与关键约束"
            autosize={{ minRows: 3, maxRows: 6 }}
          />
        </Field>
        <Field className="wide">
          <FieldLabel>附加能力（可选）</FieldLabel>
          <Select
            aria-label="转换附加能力"
            multiple
            value={form.capabilityIds}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                capabilityIds: value as string[],
              }))
            }
            optionList={(product?.capabilities || [])
              .filter((item) => item.enabled)
              .map((item) => ({ value: item.id, label: item.name }))}
          />
        </Field>
        <Field className="wide">
          <FieldLabel htmlFor="convert-note">转换备注（可选）</FieldLabel>
          <TextArea
            id="convert-note"
            value={form.conversionNote}
            onChange={(conversionNote) =>
              setForm((current) => ({ ...current, conversionNote }))
            }
            placeholder="记录本次确认或转换原因"
            autosize={{ minRows: 2, maxRows: 4 }}
          />
        </Field>
      </div>
    </FormSideSheet>
  );
}
