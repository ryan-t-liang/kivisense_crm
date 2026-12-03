import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Button,
  Input,
  Modal,
  Radio,
  RadioGroup,
  Select,
  SideSheet,
  TabPane,
  Table,
  Tabs,
  Tag,
  TextArea,
  Toast,
} from "@/components/crm/ui";
import {
  ArrowUpRight,
  Building2,
  ChevronDown,
  ChevronRight,
  Mail,
  Phone,
  Plus as IconPlus,
  Search as IconSearch,
} from "lucide-react";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import {
  DataList,
  DataValue,
  DetailWorkspace,
  EmptyBlock,
  FormSideSheet,
  PageHeader,
  SideSection,
  SummaryStrip,
  TableEntity,
} from "@/components/CrmUi";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  EntityAttachments,
  EntityNotes,
} from "@/features/communication/RecordTabs";
import { useCrm } from "@/stores/crm-store";
import { CustomerSubscriptionsPanel } from "@/features/catalog/CustomerSubscriptionsPanel";
import { getOrganizationAncestors, getOrganizationHierarchy, organizationIdForEntity, type OrganizationCustomer360Selection, type OrganizationHierarchyNode, type OrganizationScopeMode } from "@/stores/crm-model";
import type { Activity, Attachment, Contact, ContactOrganizationRelationship, ContactOrganizationRelationshipStatus, ContactOrganizationRelationshipType, CrmState, Organization, OrganizationTeamMember, RelatedRecordAccessLevel } from "@/types/crm";
import { dateTime, initials, matchesSearch, navigate } from "@/utils/format";
import { Country } from "country-state-city";
import { getActiveLocale } from "@/i18n/locale";

export function OrganizationsPage({ id }: { id?: string }) {
  return id ? <OrganizationDetail id={id} /> : <OrganizationList />;
}
export function ContactsPage({ id }: { id?: string }) {
  return id ? <ContactDetail id={id} /> : <ContactList />;
}

function ContactCards({
  contacts,
  compact = false,
}: {
  contacts: Contact[];
  compact?: boolean;
}) {
  if (!contacts.length)
    return <p className="contact-cards-empty">暂无联系人</p>;
  return (
    <div className={`contact-card-grid${compact ? " is-compact" : ""}`}>
      {contacts.map((contact) => (
        <Card className="contact-card" key={contact.id}>
          <CardContent className="contact-card-content">
            <a
              href={`#contacts/${contact.id}`}
              aria-label={`打开联系人 ${contact.name}`}
            >
              <Avatar size={compact ? "default" : "lg"}>
                <AvatarFallback>{initials(contact.name)}</AvatarFallback>
              </Avatar>
              <span className="contact-card-body">
                <strong>{contact.name}</strong>
                <small>{contact.jobTitle || "—"}</small>
                {!compact && (
                  <span>
                    <Mail />
                    {contact.email || "—"}
                  </span>
                )}
                {!compact && (
                  <span>
                    <Phone />
                    {contact.phone || "—"}
                  </span>
                )}
              </span>
              <ArrowUpRight className="contact-card-arrow" aria-hidden="true" />
            </a>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ContactCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className="contact-card-grid"
      aria-label="联系人加载中"
      aria-busy="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <Card className="contact-card" key={index}>
          <CardContent className="contact-card-skeleton">
            <Skeleton className="size-10 rounded-full" />
            <div>
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-full" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

const relationshipTypeOptions = ["EMPLOYEE", "CONSULTANT", "BOARD_MEMBER", "ADVISOR", "PARTNER", "OTHER"].map((value) => ({ value, label: value }));
const relationshipStatusOptions = [{ value: "ACTIVE", label: "Active" }, { value: "FORMER", label: "Former" }];

function ContactRelationshipSheet({ contactId, record, organizationId, visible, onClose }: { contactId?: string; record?: ContactOrganizationRelationship; organizationId?: string; visible: boolean; onClose: () => void }) {
  const { state, scoped, addContactOrganizationRelationship, updateContactOrganizationRelationship, deleteContactOrganizationRelationship, getContactOrganizationRelationships } = useCrm();
  const organizations = scoped(state.organizations);
  const contacts = scoped(state.contacts);
  const [selectedContactId, setSelectedContactId] = useState(contactId || record?.contactId || "");
  const activeAlternatives = getContactOrganizationRelationships(selectedContactId).filter((item) => item.status === "ACTIVE" && item.id !== record?.id);
  const [replacementId, setReplacementId] = useState("");
  const [form, setForm] = useState({
    organizationId: record?.organizationId || organizationId || "",
    relationshipType: (record?.relationshipType || "EMPLOYEE") as ContactOrganizationRelationshipType,
    jobTitle: record?.jobTitle || "",
    department: record?.department || "",
    isPrimary: record?.isPrimary || false,
    startDate: record?.startDate || new Date().toISOString().slice(0, 10),
    endDate: record?.endDate || "",
    status: (record?.status || "ACTIVE") as ContactOrganizationRelationshipStatus,
    notes: record?.notes || "",
  });
  const save = () => {
    if (!selectedContactId || !form.organizationId) return Toast.warning("请选择联系人和关联企业");
    const input = { ...form, endDate: form.endDate || undefined };
    try {
      if (record) {
        if (updateContactOrganizationRelationship(record.id, input, replacementId || undefined)) onClose();
      } else {
        addContactOrganizationRelationship(selectedContactId, input); onClose();
      }
    } catch { /* Store presents the business error and preserves the form. */ }
  };
  const remove = () => Modal.confirm({ title: "解除企业关联？", content: "只解除联系人与企业的关系；联系人、企业以及已有线索、商机、活动和附件都会保留。", okText: "解除关联", onOk: () => { if (record && deleteContactOrganizationRelationship(record.id, replacementId || undefined)) onClose(); } });
  const needsReplacement = Boolean(record?.isPrimary && activeAlternatives.length && (form.status === "FORMER" || record));
  return <SideSheet visible={visible} title={record ? "编辑企业关联" : "添加企业关联"} width={620} onCancel={onClose} footer={<div className="sheet-footer">{record && <Button type="danger" onClick={remove}>解除关联</Button>}<span className="sheet-footer-spacer" /><Button onClick={onClose}>取消</Button><Button theme="solid" onClick={save}>保存</Button></div>}>
    <div className="form-grid">
      {!contactId && !record && <label className="wide">已有联系人<Select filter aria-label="已有联系人" value={selectedContactId} onChange={(value) => setSelectedContactId(String(value))} optionList={contacts.map((item) => ({ value: item.id, label: `${item.name} · ${item.email}` }))} /></label>}
      <label className="wide">关联企业<Select filter aria-label="关联企业" disabled={Boolean(record || organizationId)} value={form.organizationId} onChange={(value) => setForm((current) => ({ ...current, organizationId: String(value) }))} optionList={organizations.map((item) => ({ value: item.id, label: item.name }))} /></label>
      <label>关系类型<Select aria-label="关系类型" value={form.relationshipType} onChange={(value) => setForm((current) => ({ ...current, relationshipType: String(value) as ContactOrganizationRelationshipType }))} optionList={relationshipTypeOptions} /></label>
      <label>关系状态<Select aria-label="关系状态" value={form.status} onChange={(value) => setForm((current) => ({ ...current, status: String(value) as ContactOrganizationRelationshipStatus, endDate: String(value) === "ACTIVE" ? "" : current.endDate }))} optionList={relationshipStatusOptions} /></label>
      <label>职位<Input aria-label="关联职位" value={form.jobTitle} onChange={(jobTitle) => setForm((current) => ({ ...current, jobTitle }))} /></label>
      <label>部门<Input aria-label="关联部门" value={form.department} onChange={(department) => setForm((current) => ({ ...current, department }))} /></label>
      <label>开始日期<Input aria-label="关系开始日期" type="date" value={form.startDate} onChange={(startDate) => setForm((current) => ({ ...current, startDate }))} /></label>
      <label>结束日期<Input aria-label="关系结束日期" type="date" disabled={form.status === "ACTIVE"} value={form.endDate} onChange={(endDate) => setForm((current) => ({ ...current, endDate }))} /></label>
      {form.status === "ACTIVE" && <label className="wide crm-checkbox-row"><input type="checkbox" checked={form.isPrimary} onChange={(event) => setForm((current) => ({ ...current, isPrimary: event.target.checked }))} />设为主要任职企业</label>}
      {needsReplacement && <label className="wide">新的主要任职企业<Select aria-label="新的主要任职企业" value={replacementId} onChange={(value) => setReplacementId(String(value))} optionList={activeAlternatives.map((item) => ({ value: item.id, label: organizations.find((organization) => organization.id === item.organizationId)?.name || item.organizationId }))} /></label>}
      <label className="wide">关系备注<TextArea aria-label="关系备注" rows={4} value={form.notes} onChange={(notes) => setForm((current) => ({ ...current, notes }))} /></label>
    </div>
  </SideSheet>;
}

function ContactRelationshipsPanel({ contactId, organizationId }: { contactId?: string; organizationId?: string }) {
  const { state, currentUser, canWrite, getContactOrganizationRelationships } = useCrm();
  const [editing, setEditing] = useState<ContactOrganizationRelationship | null>(null);
  const [creating, setCreating] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState(organizationId ? "ACTIVE" : "all");
  const relationships = getContactOrganizationRelationships(contactId, organizationId).filter((item) => (type === "all" || item.relationshipType === type) && (status === "all" || item.status === status) && matchesSearch(keyword, item, state.contacts.find((contact) => contact.id === item.contactId), state.organizations.find((organization) => organization.id === item.organizationId)));
  const columns = [
    contactId ? { title: "企业", render: (_: unknown, row: ContactOrganizationRelationship) => <a href={`#organizations/${row.organizationId}`}>{state.organizations.find((item) => item.id === row.organizationId)?.name}</a> } : { title: "联系人", render: (_: unknown, row: ContactOrganizationRelationship) => <a href={`#contacts/${row.contactId}`}>{state.contacts.find((item) => item.id === row.contactId)?.name}</a> },
    { title: "职位", dataIndex: "jobTitle" }, { title: "部门", dataIndex: "department" },
    { title: "关系类型", dataIndex: "relationshipType", render: (value: string) => <Tag>{value}</Tag> },
    { title: "状态", dataIndex: "status", render: (value: string) => <Tag color={value === "ACTIVE" ? "green" : "grey"}>{value}</Tag> },
    { title: "主要任职企业", dataIndex: "isPrimary", render: (value: boolean) => value ? <Tag color="green">主要</Tag> : "—" },
    { title: "任职时间", render: (_: unknown, row: ContactOrganizationRelationship) => `${row.startDate || "—"} — ${row.endDate || "至今"}` },
    ...(canWrite && currentUser.role !== "VIEWER" ? [{ title: "操作", render: (_: unknown, row: ContactOrganizationRelationship) => <Button size="small" onClick={() => setEditing(row)}>编辑</Button> }] : []),
  ];
  return <section className="relationship-panel"><div className="table-toolbar"><Input prefix={<IconSearch />} value={keyword} onChange={setKeyword} showClear placeholder="搜索企业关联" /><Select aria-label="按关系类型筛选" value={type} onChange={(value) => setType(String(value))} optionList={[{ value: "all", label: "全部关系类型" }, ...relationshipTypeOptions]} /><Select aria-label="按关系状态筛选" value={status} onChange={(value) => setStatus(String(value))} optionList={[{ value: "all", label: "全部关系状态" }, ...relationshipStatusOptions]} />{canWrite && <Button theme="solid" icon={<IconPlus />} onClick={() => setCreating(true)}>{contactId ? "添加企业关联" : "关联已有联系人"}</Button>}</div>{relationships.length ? <Table rowKey="id" columns={columns} dataSource={relationships} pagination={{ pageSize: 10 }} scroll={{ x: 1050 }} /> : <EmptyBlock title="暂无企业关联" action={canWrite ? () => setCreating(true) : undefined} />}{(creating || editing) && <ContactRelationshipSheet key={editing?.id || `new-${contactId || organizationId}`} contactId={contactId} organizationId={organizationId} record={editing || undefined} visible onClose={() => { setCreating(false); setEditing(null); }} />}</section>;
}

const NO_PARENT = "__no_parent__";
export const organizationIndustryOptions = [
  "Apparel", "Automotive", "Beauty", "Banking", "Biotechnology", "Chemicals", "Communications", "Construction", "Consulting", "Consumer Electronics", "Consumer Goods", "Education", "Energy", "Engineering", "Entertainment", "Finance", "Food & Beverage", "Government", "Healthcare", "Hospitality", "Insurance", "Manufacturing", "Media", "Nonprofit", "Pharmaceuticals", "Professional Services", "Real Estate", "Retail", "Software", "Sportswear", "Technology", "Telecommunications", "Transportation", "Other",
];
export const countryOptions = Country.getAllCountries().map((country) => country.name);
const industryZh: Record<string, string> = {
  Apparel: "服装", Automotive: "汽车", Beauty: "美妆", Banking: "银行", Biotechnology: "生物技术", Chemicals: "化工", Communications: "通信", Construction: "建筑", Consulting: "咨询", "Consumer Electronics": "消费电子", "Consumer Goods": "消费品", Education: "教育", Energy: "能源", Engineering: "工程", Entertainment: "娱乐", Finance: "金融", "Food & Beverage": "食品与饮料", Government: "政府", Healthcare: "医疗健康", Hospitality: "酒店与服务业", Insurance: "保险", Manufacturing: "制造业", Media: "媒体", Nonprofit: "非营利组织", Pharmaceuticals: "制药", "Professional Services": "专业服务", "Real Estate": "房地产", Retail: "零售", Software: "软件", Sportswear: "运动服饰", Technology: "科技", Telecommunications: "电信", Transportation: "交通运输", Other: "其他",
};
export const industryLabel = (value: string) => getActiveLocale() === "zh-CN" ? industryZh[value] || value : value;
export const countryLabel = (value: string) => {
  if (getActiveLocale() !== "zh-CN") return value;
  const iso = Country.getAllCountries().find((item) => item.name === value)?.isoCode;
  return iso ? new Intl.DisplayNames(["zh-CN"], { type: "region" }).of(iso) || value : value;
};
const uniqueOptions = (values: Array<string | undefined>) => [...new Set(values.filter((value): value is string => Boolean(value?.trim())))].sort((a, b) => a.localeCompare(b));

function organizationParentOptions(state: ReturnType<typeof useCrm>["state"], isHq: boolean, distributorId: string, record?: Organization) {
  return state.organizations
    .filter((candidate) => isHq || candidate.distributorId === distributorId)
    .filter((candidate) => candidate.id !== record?.id)
    .filter((candidate) => !record || !getOrganizationAncestors(state.organizations, candidate.id).some((ancestor) => ancestor.id === record.id))
    .map((candidate) => ({
      value: candidate.id,
      label: isHq
        ? `${candidate.name} · ${state.distributors.find((item) => item.id === candidate.distributorId)?.name || candidate.distributorId}`
        : candidate.name,
    }));
}

function OrganizationTreeNode({ node, state, visibleIds, expanded, setExpanded, keyword, path = [] }: {
  node: OrganizationHierarchyNode;
  state: ReturnType<typeof useCrm>["state"];
  visibleIds: Set<string>;
  expanded: Set<string>;
  setExpanded: (next: Set<string>) => void;
  keyword: string;
  path?: Organization[];
}) {
  const { organization, children } = node;
  const open = expanded.has(organization.id);
  const nextPath = [...path, organization];
  const matched = Boolean(keyword.trim()) && matchesSearch(keyword, organization);
  const restrictedParent = Boolean(organization.parentOrganizationId && !visibleIds.has(organization.parentOrganizationId));
  const owner = state.users.find((item) => item.id === organization.ownerId);
  return <li className="organization-tree-item" id={`organization-tree-${organization.id}`}>
    <div className={`organization-tree-node${matched ? " is-match" : ""}`}>
      <button type="button" className="organization-tree-toggle" disabled={!children.length} aria-label={open ? `收起 ${organization.name}` : `展开 ${organization.name}`} aria-expanded={children.length ? open : undefined} onClick={() => { const next = new Set(expanded); if (open) next.delete(organization.id); else next.add(organization.id); setExpanded(next); }}>
        {children.length ? (open ? <ChevronDown /> : <ChevronRight />) : <span className="organization-tree-leaf" />}
      </button>
      <Building2 aria-hidden="true" />
      <div className="organization-tree-content">
        <a href={`#organizations/${organization.id}`}>{organization.name}</a>
        <span>{industryLabel(organization.industry)} · {countryLabel(organization.country)} · {owner?.name || "—"}</span>
        <small>{restrictedParent ? "受限上级组织 / " : ""}{nextPath.map((item) => item.name).join(" / ")}</small>
      </div>
      <Tag>{children.length} 个下级</Tag>
    </div>
    {children.length > 0 && open && <ul className="organization-tree-children">{children.map((child) => <OrganizationTreeNode key={child.organization.id} node={child} state={state} visibleIds={visibleIds} expanded={expanded} setExpanded={setExpanded} keyword={keyword} path={nextPath} />)}</ul>}
  </li>;
}

function OrganizationHierarchyView({ organizations, state, keyword, focusId }: { organizations: Organization[]; state: ReturnType<typeof useCrm>["state"]; keyword: string; focusId?: string }) {
  const fullTree = useMemo(() => getOrganizationHierarchy(organizations), [organizations]);
  const containsOrganization = (node: OrganizationHierarchyNode, id: string): boolean => node.organization.id === id || node.children.some((child) => containsOrganization(child, id));
  const tree = useMemo(() => focusId ? fullTree.filter((node) => containsOrganization(node, focusId)) : fullTree, [focusId, fullTree]);
  const visibleIds = useMemo(() => new Set(organizations.map((item) => item.id)), [organizations]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(tree.map((node) => node.organization.id)));
  useEffect(() => {
    const matches = organizations.filter((item) => matchesSearch(keyword, item));
    if (!keyword.trim() && !focusId) return;
    const next = new Set(expanded);
    for (const item of matches) for (const ancestor of getOrganizationAncestors(organizations, item.id)) next.add(ancestor.id);
    if (focusId) for (const ancestor of getOrganizationAncestors(organizations, focusId)) next.add(ancestor.id);
    setExpanded(next);
    const target = focusId || matches[0]?.id;
    if (target) window.setTimeout(() => document.getElementById(`organization-tree-${target}`)?.scrollIntoView({ block: "nearest" }), 0);
  // Expansion reacts only to a new search/focus target; including the Set would loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId, keyword, organizations]);
  if (!organizations.length) return <EmptyBlock title="没有可查看的组织层级" />;
  if (keyword.trim() && !organizations.some((item) => matchesSearch(keyword, item))) return <EmptyBlock title="没有匹配的组织" />;
  return <div className="organization-hierarchy" role="tree" aria-label="企业组织层级"><ul>{tree.map((node) => <OrganizationTreeNode key={node.organization.id} node={node} state={state} visibleIds={visibleIds} expanded={expanded} setExpanded={setExpanded} keyword={keyword} />)}</ul></div>;
}

function OrganizationList() {
  const { state, scoped, isHq, addOrganization, currentUser, getOrganizationTeamMembers } = useCrm();
  const [keyword, setKeyword] = useState("");
  const [teamFilter, setTeamFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("list");
  const [focusId, setFocusId] = useState<string>();
  const visibleOrganizations = useMemo(() => scoped(state.organizations), [scoped, state.organizations]);
  const visibleIds = useMemo(() => new Set(visibleOrganizations.map((item) => item.id)), [visibleOrganizations]);
  const rows = useMemo(
    () =>
      visibleOrganizations.filter((item) => (teamFilter !== "mine" || item.ownerId === currentUser.id || getOrganizationTeamMembers(item.id, currentUser.id).length > 0) &&
        matchesSearch(
          keyword,
          item,
          state.organizations.find((organization) => organization.id === item.parentOrganizationId && visibleIds.has(organization.id)),
          state.users.find((user) => user.id === item.ownerId),
          state.distributors.find((distributor) => distributor.id === item.distributorId),
          state.contacts.filter((contact) => contact.organizationId === item.id),
          state.leads.filter((lead) => lead.organizationId === item.id),
          state.deals.filter((deal) => deal.organizationId === item.id),
        ),
      ),
    [currentUser.id, getOrganizationTeamMembers, keyword, state, teamFilter, visibleIds, visibleOrganizations],
  );
  const columns = [
    {
      title: "Organization",
      dataIndex: "name",
      width: 230,
      render: (_: unknown, item: Organization) => (
        <TableEntity
          name={item.name}
          detail={industryLabel(item.industry)}
          route={`organizations/${item.id}`}
        />
      ),
    },
    { title: "Industry", dataIndex: "industry", width: 150, render: (value: string) => industryLabel(value) },
    { title: "Country", dataIndex: "country", width: 120, render: (value: string) => countryLabel(value) },
    {
      title: "Parent Organization",
      width: 180,
      render: (_: unknown, item: Organization) => {
        if (!item.parentOrganizationId) return "—";
        const parent = state.organizations.find((organization) => organization.id === item.parentOrganizationId);
        if (!parent || !visibleIds.has(parent.id)) return <Tag>受限上级组织</Tag>;
        return <a href={`#organizations/${parent.id}`}>{parent.name}</a>;
      },
    },
    {
      title: "Child Organizations",
      width: 110,
      render: (_: unknown, item: Organization) => visibleOrganizations.filter((organization) => organization.parentOrganizationId === item.id).length,
    },
    {
      title: "Organization Hierarchy",
      width: 120,
      render: (_: unknown, item: Organization) => <Button size="small" theme="borderless" onClick={() => { setFocusId(item.id); setKeyword(item.name); setView("hierarchy"); }}>查看层级</Button>,
    },
    {
      title: "Contacts",
      width: 88,
      render: (_: unknown, item: Organization) =>
        state.contacts.filter((contact) => contact.organizationId === item.id)
          .length,
    },
    {
      title: "Open Leads",
      width: 90,
      render: (_: unknown, item: Organization) =>
        state.leads.filter(
          (lead) =>
            lead.organizationId === item.id &&
            !["CONVERTED", "UNQUALIFIED"].includes(lead.status),
        ).length,
    },
    {
      title: "Open Deals",
      width: 90,
      render: (_: unknown, item: Organization) =>
        state.deals.filter(
          (deal) =>
            deal.organizationId === item.id &&
            !["WON", "LOST"].includes(deal.stage),
        ).length,
    },
    {
      title: "Owner",
      dataIndex: "ownerId",
      width: 120,
      render: (value: string) =>
        state.users.find((user) => user.id === value)?.name,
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
      title: "Last Activity",
      dataIndex: "lastActivityAt",
      width: 130,
      render: (value: string) => dateTime(value),
    },
  ];
  return (
    <div className="page">
      <PageHeader
        title="Organizations"
        description="客户公司与机构的 Customer 360 主档。"
        actions={
          currentUser.role !== "VIEWER" && (
            <Button
              theme="solid"
              icon={<IconPlus />}
              onClick={() => setOpen(true)}
            >
              Create Organization
            </Button>
          )
        }
      />
      <section className="data-surface">
        <div className="table-toolbar">
          <Input
            prefix={<IconSearch />}
            value={keyword}
            onChange={setKeyword}
            showClear
            placeholder="搜索全部组织字段"
          />
          <Select aria-label="企业团队筛选" value={teamFilter} onChange={(value) => setTeamFilter(String(value))} optionList={[{ value: "all", label: "全部企业" }, { value: "mine", label: "我参与的企业团队" }]} />
        </div>
        <Tabs activeKey={view} onChange={(key) => { setView(key); if (key === "list") setFocusId(undefined); }} className="organization-view-tabs">
          <TabPane tab="List View" itemKey="list">
            {rows.length ? <Table rowKey="id" columns={columns} dataSource={rows} pagination={{ pageSize: 10 }} scroll={{ x: 1500 }} /> : <EmptyBlock title="没有匹配的组织" action={currentUser.role === "VIEWER" ? undefined : () => setOpen(true)} />}
          </TabPane>
          <TabPane tab="Hierarchy View" itemKey="hierarchy">
            <OrganizationHierarchyView organizations={visibleOrganizations} state={state} keyword={keyword} focusId={focusId} />
          </TabPane>
        </Tabs>
      </section>
      <OrganizationSheet
        visible={open}
        onClose={() => setOpen(false)}
        onSave={(input) => {
          try {
            const created = addOrganization(input);
            setOpen(false);
            navigate(`organizations/${created.id}`);
          } catch {
            /* Store already displays the business error; keep form data. */
          }
        }}
      />
    </div>
  );
}

function OrganizationSheet({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (value: Omit<Organization, "id" | "lastActivityAt">) => void;
}) {
  const { state, currentUser, isHq } = useCrm();
  const defaultDistributorId = isHq ? state.distributors.find((item) => item.id !== "dist-hq")?.id || currentUser.distributorId : currentUser.distributorId;
  const defaultOwnerId = state.users.find((user) => user.distributorId === defaultDistributorId && user.role !== "VIEWER")?.id || currentUser.id;
  const industries = uniqueOptions([...organizationIndustryOptions, ...state.organizations.map((item) => item.industry)]);
  const countries = uniqueOptions([...countryOptions, ...state.organizations.map((item) => item.country)]);
  const [form, setForm] = useState({
    name: "",
    industry: "",
    country: "",
    address: "",
    ownerId: defaultOwnerId,
    distributorId: defaultDistributorId,
    parentOrganizationId: undefined as string | undefined,
  });
  const assignableOwners = state.users.filter((user) => user.distributorId === form.distributorId && user.status !== "INACTIVE" && user.role !== "VIEWER");
  return (
    <SideSheet
      visible={visible}
      title="Create Organization"
      width={560}
      onCancel={onClose}
      footer={
        <div className="sheet-footer">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            theme="solid"
            onClick={() =>
              form.name && form.industry && form.country && form.ownerId
                ? onSave(form)
                : Toast.warning("请完整填写名称、行业、国家和负责人")
            }
          >
            Create
          </Button>
        </div>
      }
    >
      <div className="form-stack">
        <label>
          Name
          <Input
            value={form.name}
            onChange={(value) =>
              setForm((current) => ({ ...current, name: value }))
            }
          />
        </label>
        <label>Industry<Select filter aria-label="Industry" placeholder="Select industry" value={form.industry || undefined} onChange={(value) => setForm((current) => ({ ...current, industry: String(value) }))} optionList={industries.map((value) => ({ value, label: industryLabel(value) }))} /></label>
        <label>Country<Select filter aria-label="Country" placeholder="Select country" value={form.country || undefined} onChange={(value) => setForm((current) => ({ ...current, country: String(value) }))} optionList={countries.map((value) => ({ value, label: countryLabel(value) }))} /></label>
        <label>Organization Address<Input aria-label="Organization Address" value={form.address} onChange={(address) => setForm((current) => ({ ...current, address }))} placeholder="Street, city, postal code" /></label>
        {isHq && (
          <label>
            Distributor
            <Select
              value={form.distributorId}
              onChange={(value) => {
                const distributorId = String(value);
                const owner = state.users.find(
                  (user) => user.distributorId === distributorId && user.status !== "INACTIVE" && user.role !== "VIEWER",
                );
                setForm((current) => ({
                  ...current,
                  distributorId,
                  ownerId: owner?.id || current.ownerId,
                }));
              }}
              optionList={state.distributors
                .filter((item) => item.id !== "dist-hq")
                .map((item) => ({ value: item.id, label: item.name }))}
            />
          </label>
        )}
        <label>
          Owner
          <Select
            value={form.ownerId}
            onChange={(value) =>
              setForm((current) => ({ ...current, ownerId: String(value) }))
            }
            optionList={assignableOwners
              .map((item) => ({ value: item.id, label: item.name }))}
          />
        </label>
        <label>
          Parent Organization
          <Select
            filter
            aria-label="上级组织"
            value={form.parentOrganizationId || NO_PARENT}
            onChange={(value) => setForm((current) => ({ ...current, parentOrganizationId: String(value) === NO_PARENT ? undefined : String(value) }))}
            optionList={[{ value: NO_PARENT, label: "无上级组织" }, ...organizationParentOptions(state, isHq, form.distributorId)]}
          />
        </label>
      </div>
    </SideSheet>
  );
}

function OrganizationScopeFilter({ value, onChange, organizations }: { value: string; onChange: (value: string) => void; organizations: Organization[] }) {
  return <Select aria-label="按组织筛选" value={value} onChange={(next) => onChange(String(next))} optionList={[{ value: "all", label: "全部组织" }, ...organizations.map((item) => ({ value: item.id, label: item.name }))]} />;
}

function entityLink(state: CrmState, type: Activity["entityType"] | Attachment["entityType"], id: string) {
  const route = type === "ORGANIZATION" ? "organizations" : type === "CONTACT" ? "contacts" : type === "LEAD" ? "leads" : "deals";
  const records = type === "ORGANIZATION" ? state.organizations : type === "CONTACT" ? state.contacts : type === "LEAD" ? state.leads : state.deals;
  const record = records.find((item) => item.id === id);
  return <a href={`#${route}/${id}`}>{record?.name || id}</a>;
}

function GroupBusinessTable({ kind, selection, state, organizationFilter, setOrganizationFilter }: { kind: "contacts" | "leads" | "deals"; selection: OrganizationCustomer360Selection; state: CrmState; organizationFilter: string; setOrganizationFilter: (value: string) => void }) {
  const [keyword, setKeyword] = useState("");
  const organizations = new Map(selection.organizations.map((item) => [item.id, item]));
  const source = selection[kind].filter((item) => (organizationFilter === "all" || (kind === "contacts" ? selection.contactRelationships.some((relationship) => relationship.contactId === item.id && relationship.organizationId === organizationFilter) : item.organizationId === organizationFilter)) && matchesSearch(keyword, item, organizations.get(item.organizationId || "")));
  const columns = kind === "contacts" ? [
    { title: "联系人", dataIndex: "name", render: (_: unknown, row: Contact) => <a href={`#contacts/${row.id}`}>{row.name}</a> },
    { title: "关联企业", render: (_: unknown, row: Contact) => <div className="relationship-organization-links">{selection.contactRelationships.filter((relationship) => relationship.contactId === row.id).map((relationship) => <a key={relationship.id} href={`#organizations/${relationship.organizationId}`}>{organizations.get(relationship.organizationId)?.name}</a>)}</div> },
    { title: "职位", dataIndex: "jobTitle" }, { title: "邮箱", dataIndex: "email" },
  ] : kind === "leads" ? [
    { title: "线索", dataIndex: "name", render: (_: unknown, row: { id: string; name: string }) => <a href={`#leads/${row.id}`}>{row.name}</a> },
    { title: "组织", render: (_: unknown, row: { organizationId?: string }) => row.organizationId ? <a href={`#organizations/${row.organizationId}`}>{organizations.get(row.organizationId)?.name || "—"}</a> : "—" },
    { title: "状态", dataIndex: "status", render: (value: string) => <Tag>{value}</Tag> },
  ] : [
    { title: "商机", dataIndex: "name", render: (_: unknown, row: { id: string; name: string }) => <a href={`#deals/${row.id}`}>{row.name}</a> },
    { title: "组织", render: (_: unknown, row: { organizationId: string }) => <a href={`#organizations/${row.organizationId}`}>{organizations.get(row.organizationId)?.name || "—"}</a> },
    { title: "阶段", dataIndex: "stage", render: (value: string) => <Tag>{value}</Tag> },
  ];
  return <section className="group-data-table"><div className="table-toolbar"><Input prefix={<IconSearch />} value={keyword} onChange={setKeyword} showClear placeholder={`搜索${kind === "contacts" ? "联系人" : kind === "leads" ? "线索" : "商机"}`} /><OrganizationScopeFilter value={organizationFilter} onChange={setOrganizationFilter} organizations={selection.organizations} /></div>{source.length ? <Table rowKey="id" columns={columns} dataSource={source} pagination={{ pageSize: 10 }} scroll={{ x: 760 }} /> : <EmptyBlock title="没有匹配的记录" />}</section>;
}

function GroupActivityTable({ selection, state, organizationFilter, setOrganizationFilter }: { selection: OrganizationCustomer360Selection; state: CrmState; organizationFilter: string; setOrganizationFilter: (value: string) => void }) {
  const [type, setType] = useState("all");
  const rows = selection.activities.filter((item) => (type === "all" || item.type === type) && (organizationFilter === "all" || organizationIdForEntity(state, item.entityType, item.entityId) === organizationFilter));
  const columns = [
    { title: "时间", dataIndex: "createdAt", render: (value: string) => dateTime(value) },
    { title: "类型", dataIndex: "type", render: (value: string) => <Tag>{value}</Tag> },
    { title: "活动", dataIndex: "title" },
    { title: "关联对象", render: (_: unknown, row: Activity) => entityLink(state, row.entityType, row.entityId) },
    { title: "组织", render: (_: unknown, row: Activity) => { const organizationId = organizationIdForEntity(state, row.entityType, row.entityId); const organization = state.organizations.find((item) => item.id === organizationId); return organization ? <a href={`#organizations/${organization.id}`}>{organization.name}</a> : "—"; } },
  ];
  return <section className="group-data-table"><div className="table-toolbar"><Select aria-label="按活动类型筛选" value={type} onChange={(value) => setType(String(value))} optionList={[{ value: "all", label: "全部活动类型" }, ...Array.from(new Set(selection.activities.map((item) => item.type))).map((value) => ({ value, label: value }))]} /><OrganizationScopeFilter value={organizationFilter} onChange={setOrganizationFilter} organizations={selection.organizations} /></div>{rows.length ? <Table rowKey="id" columns={columns} dataSource={rows} pagination={{ pageSize: 10 }} scroll={{ x: 960 }} /> : <EmptyBlock title="没有匹配的活动" />}</section>;
}

function GroupAttachmentTable({ selection, state, organizationFilter, setOrganizationFilter }: { selection: OrganizationCustomer360Selection; state: CrmState; organizationFilter: string; setOrganizationFilter: (value: string) => void }) {
  const rows = selection.attachments.filter((item) => organizationFilter === "all" || organizationIdForEntity(state, item.entityType, item.entityId) === organizationFilter);
  const columns = [
    { title: "文件", dataIndex: "name" },
    { title: "关联对象", render: (_: unknown, row: Attachment) => entityLink(state, row.entityType, row.entityId) },
    { title: "组织", render: (_: unknown, row: Attachment) => { const organizationId = organizationIdForEntity(state, row.entityType, row.entityId); const organization = state.organizations.find((item) => item.id === organizationId); return organization ? <a href={`#organizations/${organization.id}`}>{organization.name}</a> : "—"; } },
    { title: "类型", dataIndex: "mimeType" },
    { title: "上传时间", dataIndex: "createdAt", render: (value: string) => dateTime(value) },
    { title: "操作", render: (_: unknown, row: Attachment) => row.objectUrl ? <Button type="tertiary" onClick={() => window.open(row.objectUrl, "_blank")}>下载</Button> : <span>不可下载</span> },
  ];
  return <section className="group-data-table"><div className="table-toolbar"><OrganizationScopeFilter value={organizationFilter} onChange={setOrganizationFilter} organizations={selection.organizations} /></div>{rows.length ? <Table rowKey="id" columns={columns} dataSource={rows} pagination={{ pageSize: 10 }} scroll={{ x: 980 }} /> : <EmptyBlock title="暂无关联附件" />}</section>;
}

function OrganizationBreakdown({ selection, state, onDrillDown }: { selection: OrganizationCustomer360Selection; state: CrmState; onDrillDown: (tab: string, organizationId: string) => void }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const children = new Map<string, typeof selection.breakdown>();
  selection.breakdown.forEach((row) => { const parent = row.organization.parentOrganizationId || "__root__"; children.set(parent, [...(children.get(parent) || []), row]); });
  const root = selection.breakdown[0];
  const renderRow = (row: typeof root): ReactNode => {
    if (!row) return null;
    const childRows = children.get(row.organization.id) || [];
    const open = !collapsed.has(row.organization.id);
    const metric = (tab: string, count: number) => <button type="button" className="organization-breakdown-count" onClick={() => onDrillDown(tab, row.organization.id)}>{count}</button>;
    return <div key={row.organization.id}><div className="organization-breakdown-row" style={{ "--organization-depth": row.depth } as React.CSSProperties}><button type="button" className="organization-tree-toggle" disabled={!childRows.length} aria-expanded={childRows.length ? open : undefined} onClick={() => { const next = new Set(collapsed); if (open) next.add(row.organization.id); else next.delete(row.organization.id); setCollapsed(next); }}>{childRows.length ? open ? <ChevronDown /> : <ChevronRight /> : <span className="organization-tree-leaf" />}</button><a href={`#organizations/${row.organization.id}`}>{row.organization.name}</a><span>{row.organization.country}</span>{metric("contacts", row.contacts.length)}{metric("leads", row.leads.length)}{metric("deals", row.deals.length)}{metric("activity", row.activities.length)}</div>{open && childRows.map(renderRow)}</div>;
  };
  return <section className="organization-breakdown"><header><h3>组织明细</h3><p>各行仅统计该组织的直接记录；顶部合计按记录 ID 去重。</p></header><div className="organization-breakdown-head"><span>组织</span><span>国家/地区</span><span>联系人</span><span>线索</span><span>商机</span><span>活动</span></div>{root && renderRow(root)}</section>;
}

function OrganizationDetail({ id }: { id: string }) {
  const { state, scoped, updateOrganization, canEditOrganization, getCustomerSubscriptions, isHq, selectOrganizationCustomer360 } = useCrm();
  const [editOpen, setEditOpen] = useState(false);
  const [scopeMode, setScopeMode] = useState<OrganizationScopeMode>("CURRENT");
  const [activeTab, setActiveTab] = useState("overview");
  const [organizationFilter, setOrganizationFilter] = useState("all");
  const visibleOrganizations = scoped(state.organizations);
  const visibleIds = new Set(visibleOrganizations.map((organization) => organization.id));
  const item = visibleOrganizations.find(
    (organization) => organization.id === id,
  );
  const descendantSelection = selectOrganizationCustomer360(id, "DESCENDANTS");
  const hasAccessibleDescendants = descendantSelection.organizations.length > 1;
  const selection = scopeMode === "DESCENDANTS" && hasAccessibleDescendants ? descendantSelection : selectOrganizationCustomer360(id, "CURRENT");
  useEffect(() => { setScopeMode("CURRENT"); setActiveTab("overview"); setOrganizationFilter("all"); }, [id]);
  useEffect(() => { if (!hasAccessibleDescendants && scopeMode === "DESCENDANTS") setScopeMode("CURRENT"); }, [hasAccessibleDescendants, scopeMode]);
  if (!item)
    return (
      <div className="page">
        <EmptyBlock
          title="组织不存在"
          action={() => navigate("organizations")}
        />
      </div>
    );
  const { contacts, leads, deals } = selection;
  const selectedOrganizationIds = new Set(selection.organizations.map((organization) => organization.id));
  const subscriptions = getCustomerSubscriptions().filter((subscription) => subscription.organizationId && selectedOrganizationIds.has(subscription.organizationId));
  const groupMode = scopeMode === "DESCENDANTS" && hasAccessibleDescendants;
  const owner = state.users.find((user) => user.id === item.ownerId);
  const distributor = state.distributors.find(
    (current) => current.id === item.distributorId,
  );
  const parent = item.parentOrganizationId ? state.organizations.find((organization) => organization.id === item.parentOrganizationId) : undefined;
  const parentVisible = parent && visibleIds.has(parent.id) ? parent : undefined;
  const restrictedParent = Boolean(item.parentOrganizationId && !parentVisible);
  const ancestors = getOrganizationAncestors(isHq ? state.organizations : visibleOrganizations, item.id);
  const children = visibleOrganizations.filter((organization) => organization.parentOrganizationId === item.id);
  const path = [...ancestors, item];
  const related = (
    rows: Array<{ id: string; name: string }>,
    route: string,
  ) => (
    <div className="related-list">
      {rows.map((row) => (
        <a key={row.id} href={`#${route}/${row.id}`}>
          {row.name}
        </a>
      ))}
    </div>
  );
  return (
    <>
    <DetailWorkspace
      eyebrow="组织 / 客户全景"
      title={<DataValue value={item.name} />}
      subtitle={`${industryLabel(item.industry)} · ${countryLabel(item.country)}`}
      backRoute="organizations"
      tags={<Tag color="green">活跃客户</Tag>}
      summary={
        <div className="organization-scope-summary"><SummaryStrip
          items={[
            { label: "负责人", value: owner?.name },
            { label: "分销商", value: distributor?.name },
            { label: "联系人", value: contacts.length },
            { label: "最后活动", value: dateTime(item.lastActivityAt) },
          ]}
        />{hasAccessibleDescendants && <section className="organization-data-scope" aria-label="数据范围"><div><strong>数据范围</strong><span>集团范围仅汇总当前可访问的下级组织与关联记录。</span></div><RadioGroup type="button" value={scopeMode} onChange={(event) => { setScopeMode(event.target.value as OrganizationScopeMode); setOrganizationFilter("all"); }}><Radio value="CURRENT">当前组织</Radio><Radio value="DESCENDANTS">当前组织及所有下级</Radio></RadioGroup></section>}</div>
      }
      tabs={
        <Tabs className="record-tabs" activeKey={activeTab} onChange={setActiveTab}>
          <TabPane tab="数据概览" itemKey="overview">
            <section className="data-panel">
              <PageHeader
                title="客户全景"
                description="组织关系、联系人与销售进展的统一视图。"
              />
              <div className="metric-strip">
                <div>
                  <span>组织</span>
                  <strong>{selection.organizations.length}</strong>
                </div>
                <div>
                  <span>联系人</span>
                  <strong>{contacts.length}</strong>
                </div>
                <div>
                  <span>线索</span>
                  <strong>{leads.length}</strong>
                </div>
                <div>
                  <span>商机</span>
                  <strong>{deals.length}</strong>
                </div>
                <div>
                  <span>活动</span>
                  <strong>{selection.activities.length}</strong>
                </div>
              </div>
              {groupMode && <><div className="metric-strip organization-deal-status"><div><span>进行中商机</span><strong>{deals.filter((deal) => !["WON", "LOST"].includes(deal.stage)).length}</strong></div><div><span>已赢单</span><strong>{deals.filter((deal) => deal.stage === "WON").length}</strong></div><div><span>已输单</span><strong>{deals.filter((deal) => deal.stage === "LOST").length}</strong></div></div><OrganizationBreakdown selection={selection} state={state} onDrillDown={(tab, organizationId) => { setOrganizationFilter(organizationId); setActiveTab(tab); }} /></>}
              <section className="organization-relationships" aria-label="企业组织关系">
                <header><div><h3>企业组织关系</h3><p>{restrictedParent ? "受限上级组织 / " : ""}{path.map((organization) => organization.name).join(" / ")}</p></div><Tag>{children.length ? `${children.length} 个直接下级` : "末级组织"}</Tag></header>
                <div className="organization-relation-grid">
                  <div><span>上级组织</span>{parentVisible ? <a href={`#organizations/${parentVisible.id}`}>{parentVisible.name}</a> : restrictedParent ? <strong>受限上级组织</strong> : <strong>无 · 顶级组织</strong>}</div>
                  <div><span>集团层级</span><strong>{ancestors.length ? `层级深度：${ancestors.length + 1}` : "集团总部 / 顶级组织"}</strong></div>
                </div>
                <div className="organization-child-list">
                  <h4>下级组织</h4>
                  {children.length ? children.map((child) => {
                    const childOwner = state.users.find((user) => user.id === child.ownerId);
                    const childDistributor = state.distributors.find((entry) => entry.id === child.distributorId);
                    const childCount = visibleOrganizations.filter((entry) => entry.parentOrganizationId === child.id).length;
                    return <a key={child.id} href={`#organizations/${child.id}`}><span><strong>{child.name}</strong><small>{child.country} · {childOwner?.name || "—"}{isHq ? ` · ${childDistributor?.name || "—"}` : ""}</small></span><Tag>{childCount} 个下级</Tag></a>;
                  }) : <p className="dashboard-empty-note">暂无下级组织</p>}
                </div>
              </section>
            </section>
          </TabPane>
          <TabPane tab="集团层级" itemKey="hierarchy">
            <OrganizationHierarchyView organizations={visibleOrganizations} state={state} keyword="" focusId={item.id} />
          </TabPane>
          <TabPane tab="企业团队" itemKey="account-team">
            <OrganizationTeamPanel organization={item} />
          </TabPane>
          <TabPane tab="联系人" itemKey="contacts">
            {groupMode ? <GroupBusinessTable kind="contacts" selection={selection} state={state} organizationFilter={organizationFilter} setOrganizationFilter={setOrganizationFilter} /> : <ContactRelationshipsPanel organizationId={id} />}
          </TabPane>
          <TabPane tab="线索" itemKey="leads">
            {groupMode ? <GroupBusinessTable kind="leads" selection={selection} state={state} organizationFilter={organizationFilter} setOrganizationFilter={setOrganizationFilter} /> : related(leads, "leads")}
          </TabPane>
          <TabPane tab="商机" itemKey="deals">
            {groupMode ? <GroupBusinessTable kind="deals" selection={selection} state={state} organizationFilter={organizationFilter} setOrganizationFilter={setOrganizationFilter} /> : related(deals, "deals")}
          </TabPane>
          <TabPane tab="客户订阅" itemKey="subscriptions">
            <CustomerSubscriptionsPanel subscriptions={subscriptions} title={groupMode ? "集团客户订阅" : "客户订阅"} titleVariant={groupMode ? "group" : "default"} showFilters={groupMode} />
          </TabPane>
          <TabPane tab="活动" itemKey="activity">
            {groupMode ? <GroupActivityTable selection={selection} state={state} organizationFilter={organizationFilter} setOrganizationFilter={setOrganizationFilter} /> : <ActivityTimeline entityType="ORGANIZATION" entityId={id} />}
          </TabPane>
          <TabPane tab="附件" itemKey="attachments">
            {groupMode ? <GroupAttachmentTable selection={selection} state={state} organizationFilter={organizationFilter} setOrganizationFilter={setOrganizationFilter} /> : <EntityAttachments entityType="ORGANIZATION" entityId={id} />}
          </TabPane>
        </Tabs>
      }
      sidebar={
        <>
          <SideSection title="组织信息" onEdit={() => setEditOpen(true)} editDisabled={!canEditOrganization(item.id)}>
            <DataList
              rows={[
                ["行业", industryLabel(item.industry)],
                ["国家/地区", countryLabel(item.country)],
                ["组织地址", item.address || "—"],
                ["负责人", owner?.name],
                ["分销商", distributor?.name],
                ["最后活动", dateTime(item.lastActivityAt)],
              ]}
            />
          </SideSection>
          <SideSection title="关键联系人">
            <ContactCards contacts={contacts.slice(0, 5)} compact />
          </SideSection>
        </>
      }
    />
    {editOpen && <OrganizationEditSheet key={`${item.id}:edit`} record={item} visible onClose={() => setEditOpen(false)} onSave={(patch) => { if (updateOrganization(item.id, patch)) setEditOpen(false); }} />}
    </>
  );
}

const organizationAccessOptions = [{ value: "READ", label: "只读" }, { value: "EDIT", label: "读写" }];
const relatedAccessOptions = [{ value: "NONE", label: "无权限" }, ...organizationAccessOptions];
const accessLabel = (value: RelatedRecordAccessLevel) => value === "EDIT" ? "读写" : value === "READ" ? "只读" : "无权限";

function AddOrganizationTeamMembersSheet({ organization, onClose }: { organization: Organization; onClose: () => void }) {
  const { state, getEligibleOrganizationTeamUsers, getOrganizationTeamMembers, getSalesTeamRoles, addOrganizationTeamMembers } = useCrm();
  const [keyword, setKeyword] = useState("");
  const [distributorFilter, setDistributorFilter] = useState("all");
  const roles = getSalesTeamRoles().filter((role) => role.isActive && !role.isSystem);
  const [selected, setSelected] = useState<Record<string, Omit<OrganizationTeamMember, "id" | "organizationId" | "userId" | "createdAt" | "updatedAt">>>({});
  const existing = new Set(getOrganizationTeamMembers(organization.id).map((item) => item.userId));
  const eligibleUsers = getEligibleOrganizationTeamUsers(organization.id);
  const distributorOptions = [...new Set(eligibleUsers.map((user) => user.distributorId))].map((distributorId) => ({ value: distributorId, label: state.distributors.find((item) => item.id === distributorId)?.name || distributorId }));
  const users = eligibleUsers.filter((user) => (distributorFilter === "all" || user.distributorId === distributorFilter) && matchesSearch(keyword, user, state.distributors.find((item) => item.id === user.distributorId)));
  const toggle = (userId: string) => setSelected((current) => { const next = { ...current }; if (next[userId]) delete next[userId]; else next[userId] = { teamRoleId: roles[0]?.id || "", organizationAccessLevel: "READ", contactAccessLevel: "NONE", dealAccessLevel: "NONE" }; return next; });
  const update = (userId: string, patch: Partial<(typeof selected)[string]>) => setSelected((current) => ({ ...current, [userId]: { ...current[userId], ...patch } }));
  const save = () => {
    const inputs = Object.entries(selected).map(([userId, value]) => ({ userId, ...value }));
    if (!inputs.length || inputs.some((item) => !item.teamRoleId)) return;
    try { addOrganizationTeamMembers(organization.id, inputs); onClose(); } catch { /* Keep selections after a rejected batch. */ }
  };
  return <SideSheet visible title="添加企业客户团队成员" width={900} onCancel={onClose} footer={<div className="sheet-footer"><span>{Object.keys(selected).length} / 200</span><span className="sheet-footer-spacer" /><Button onClick={onClose}>取消</Button><Button theme="solid" disabled={!Object.keys(selected).length || Object.keys(selected).length > 200 || Object.values(selected).some((item) => !item.teamRoleId)} onClick={save}>添加所选成员</Button></div>}>
    <div className="deal-team-picker"><div className="table-toolbar"><Input prefix={<IconSearch />} value={keyword} onChange={setKeyword} showClear placeholder="搜索员工姓名、邮箱或分销商" /><Select aria-label="按分销商筛选团队员工" value={distributorFilter} onChange={(value) => setDistributorFilter(String(value))} optionList={[{ value: "all", label: "全部分销商" }, ...distributorOptions]} /></div><div className="deal-team-user-list">{users.map((user) => { const value = selected[user.id]; return <article key={user.id} className={value ? "is-selected" : ""}><label className="deal-team-user"><input type="checkbox" checked={Boolean(value)} disabled={existing.has(user.id)} onChange={() => toggle(user.id)} /><span><strong>{user.name}{existing.has(user.id) ? " · 已在团队中" : ""}</strong><small>{user.email} · {user.title}</small><small>{state.distributors.find((item) => item.id === user.distributorId)?.name}</small></span></label>{value && <div className="account-team-fields"><Select aria-label={`${user.name} 团队角色`} value={value.teamRoleId} onChange={(next) => update(user.id, { teamRoleId: String(next) })} optionList={roles.map((role) => ({ value: role.id, label: role.name }))} /><Select aria-label={`${user.name} 企业访问`} value={value.organizationAccessLevel} onChange={(next) => update(user.id, { organizationAccessLevel: String(next) as "READ" | "EDIT" })} optionList={organizationAccessOptions} /><Select aria-label={`${user.name} 联系人访问`} value={value.contactAccessLevel} onChange={(next) => update(user.id, { contactAccessLevel: String(next) as RelatedRecordAccessLevel })} optionList={relatedAccessOptions} /><Select aria-label={`${user.name} 商机访问`} value={value.dealAccessLevel} onChange={(next) => update(user.id, { dealAccessLevel: String(next) as RelatedRecordAccessLevel })} optionList={relatedAccessOptions} /></div>}</article>; })}</div></div>
  </SideSheet>;
}

function OrganizationTeamMemberEditSheet({ member, onClose }: { member: OrganizationTeamMember; onClose: () => void }) {
  const { state, getSalesTeamRoles, updateOrganizationTeamMember } = useCrm(); const user = state.users.find((item) => item.id === member.userId);
  const roles = getSalesTeamRoles().filter((role) => !role.isSystem && (role.isActive || role.id === member.teamRoleId));
  const [form, setForm] = useState({ teamRoleId: member.teamRoleId, organizationAccessLevel: member.organizationAccessLevel, contactAccessLevel: member.contactAccessLevel, dealAccessLevel: member.dealAccessLevel });
  return <SideSheet visible title="编辑企业客户团队成员" width={560} onCancel={onClose} footer={<div className="sheet-footer"><Button onClick={onClose}>取消</Button><Button theme="solid" onClick={() => { if (updateOrganizationTeamMember(member.id, form)) onClose(); }}>保存</Button></div>}><div className="form-stack"><DataList rows={[["员工", user?.name || member.userId], ["邮箱", user?.email || "—"]]} /><label>团队角色<Select value={form.teamRoleId} onChange={(value) => setForm((current) => ({ ...current, teamRoleId: String(value) }))} optionList={roles.map((role) => ({ value: role.id, label: `${role.name}${role.isActive ? "" : " · 已停用"}` }))} /></label><label>企业访问<Select value={form.organizationAccessLevel} onChange={(value) => setForm((current) => ({ ...current, organizationAccessLevel: String(value) as "READ" | "EDIT" }))} optionList={organizationAccessOptions} /></label><label>联系人访问<Select value={form.contactAccessLevel} onChange={(value) => setForm((current) => ({ ...current, contactAccessLevel: String(value) as RelatedRecordAccessLevel }))} optionList={relatedAccessOptions} /></label><label>商机访问<Select value={form.dealAccessLevel} onChange={(value) => setForm((current) => ({ ...current, dealAccessLevel: String(value) as RelatedRecordAccessLevel }))} optionList={relatedAccessOptions} /></label></div></SideSheet>;
}

function OrganizationTeamPanel({ organization }: { organization: Organization }) {
  const { state, currentUser, getOrganizationTeamMembers, getSalesTeamRoles, deleteOrganizationTeamMember } = useCrm();
  const members = getOrganizationTeamMembers(organization.id); const roles = getSalesTeamRoles();
  const canManage = currentUser.role === "HQ_ADMIN" || currentUser.distributorId === organization.distributorId && (currentUser.role === "DISTRIBUTOR_MANAGER" || currentUser.id === organization.ownerId);
  const [adding, setAdding] = useState(false); const [editing, setEditing] = useState<OrganizationTeamMember | null>(null);
  const rows: Array<OrganizationTeamMember | { id: string; userId: string; owner: true }> = [{ id: `owner-${organization.id}`, userId: organization.ownerId, owner: true }, ...members];
  const columns = [
    { title: "员工", render: (_: unknown, row: typeof rows[number]) => { const user = state.users.find((item) => item.id === row.userId); return <div><strong>{user?.name || "—"}</strong><small className="table-secondary">{user?.email} · {user?.title}</small></div>; } },
    { title: "团队角色", render: (_: unknown, row: typeof rows[number]) => "owner" in row ? "Account Owner" : roles.find((role) => role.id === row.teamRoleId)?.name || "—" },
    { title: "企业访问", render: (_: unknown, row: typeof rows[number]) => "owner" in row ? <Tag color="green">完整权限</Tag> : accessLabel(row.organizationAccessLevel) },
    { title: "联系人访问", render: (_: unknown, row: typeof rows[number]) => "owner" in row ? <Tag color="green">完整权限</Tag> : accessLabel(row.contactAccessLevel) },
    { title: "商机访问", render: (_: unknown, row: typeof rows[number]) => "owner" in row ? <Tag color="green">完整权限</Tag> : accessLabel(row.dealAccessLevel) },
    { title: "状态", render: (_: unknown, row: typeof rows[number]) => state.users.find((item) => item.id === row.userId)?.status === "INACTIVE" ? <Tag color="red">已停用</Tag> : <Tag color="green">有效</Tag> },
    ...(canManage ? [{ title: "操作", render: (_: unknown, row: typeof rows[number]) => "owner" in row ? <span className="table-secondary">负责人</span> : <div className="table-row-actions"><Button size="small" onClick={() => setEditing(row)}>编辑</Button><Button size="small" type="danger" onClick={() => Modal.confirm({ title: "移除企业客户团队成员？", content: "只移除当前企业的团队身份，不会删除用户、联系人关系或商机团队。", okText: "移除", onOk: () => { deleteOrganizationTeamMember(row.id); } })}>移除</Button></div> }] : []),
  ];
  return <section className="deal-team-panel"><PageHeader title="企业客户团队" description="管理参与当前企业客户协作的内部成员及其访问范围。" actions={canManage && <Button theme="solid" onClick={() => setAdding(true)}>添加团队成员</Button>} /><Table rowKey="id" columns={columns} dataSource={rows} pagination={false} scroll={{ x: 1040 }} />{adding && <AddOrganizationTeamMembersSheet organization={organization} onClose={() => setAdding(false)} />}{editing && <OrganizationTeamMemberEditSheet member={editing} onClose={() => setEditing(null)} />}</section>;
}

export function OrganizationEditSheet({
  record,
  visible,
  onClose,
  onSave,
}: {
  record: Organization;
  visible: boolean;
  onClose: () => void;
  onSave: (patch: Partial<Organization>) => void;
}) {
  const { state, currentUser, isHq } = useCrm();
  const [submitted, setSubmitted] = useState(false);
  const industries = uniqueOptions([...organizationIndustryOptions, ...state.organizations.map((item) => item.industry), record.industry]);
  const countries = uniqueOptions([...countryOptions, ...state.organizations.map((item) => item.country), record.country]);
  const currentParent = record.parentOrganizationId ? state.organizations.find((item) => item.id === record.parentOrganizationId) : undefined;
  const restrictedParent = Boolean(currentParent && !isHq && currentParent.distributorId !== currentUser.distributorId);
  const [form, setForm] = useState({ name: record.name, industry: record.industry, country: record.country, address: record.address || "", ownerId: record.ownerId, parentOrganizationId: record.parentOrganizationId });
  const save = () => {
    setSubmitted(true);
    if (!form.name.trim() || !form.industry.trim() || !form.country.trim()) {
      Toast.warning("请完整填写名称、行业和国家");
      return;
    }
    onSave(form);
  };
  return <FormSideSheet visible={visible} title="编辑组织信息" width={560} okText="保存" cancelText="取消" onCancel={onClose} onOk={save}>
    <div className="form-stack">
      <Field className="crm-form-field" data-invalid={submitted && !form.name.trim()}>
        <FieldLabel htmlFor="organization-edit-name">名称</FieldLabel>
        <Input id="organization-edit-name" aria-invalid={submitted && !form.name.trim()} value={form.name} onChange={(name) => setForm((current) => ({ ...current, name }))} />
        <FieldError>{submitted && !form.name.trim() ? "请输入组织名称" : undefined}</FieldError>
      </Field>
      <Field className="crm-form-field" data-invalid={submitted && !form.industry.trim()}>
        <FieldLabel>行业</FieldLabel>
        <Select filter aria-label="编辑组织行业" aria-invalid={submitted && !form.industry.trim()} value={form.industry} onChange={(value) => setForm((current) => ({ ...current, industry: String(value) }))} optionList={industries.map((value) => ({ value, label: industryLabel(value) }))} />
        <FieldError>{submitted && !form.industry.trim() ? "请输入行业" : undefined}</FieldError>
      </Field>
      <Field className="crm-form-field" data-invalid={submitted && !form.country.trim()}>
        <FieldLabel>国家</FieldLabel>
        <Select filter aria-label="编辑组织国家" aria-invalid={submitted && !form.country.trim()} value={form.country} onChange={(value) => setForm((current) => ({ ...current, country: String(value) }))} optionList={countries.map((value) => ({ value, label: countryLabel(value) }))} />
        <FieldError>{submitted && !form.country.trim() ? "请输入国家" : undefined}</FieldError>
      </Field>
      <label>组织地址<Input aria-label="编辑组织地址" value={form.address} onChange={(address) => setForm((current) => ({ ...current, address }))} placeholder="街道、城市、邮政编码" /></label>
      <label>负责人<Select aria-label="组织负责人" value={form.ownerId} onChange={(value) => setForm((current) => ({ ...current, ownerId: String(value) }))} optionList={state.users.filter((user) => user.distributorId === record.distributorId && user.role !== "VIEWER").map((user) => ({ value: user.id, label: user.name }))} /></label>
      <label>上级组织<Select filter disabled={restrictedParent} aria-label="上级组织" value={form.parentOrganizationId || NO_PARENT} onChange={(value) => setForm((current) => ({ ...current, parentOrganizationId: String(value) === NO_PARENT ? undefined : String(value) }))} optionList={restrictedParent ? [{ value: form.parentOrganizationId!, label: "受限上级组织" }] : [{ value: NO_PARENT, label: "无上级组织" }, ...organizationParentOptions(state, isHq, record.distributorId, record)]} /></label>
      {restrictedParent && <p className="form-hint">跨分销商组织关系只能由 HQ 管理员调整。</p>}
    </div>
  </FormSideSheet>;
}

function ContactList() {
  const { state, scoped, isHq, addContact, currentUser, loading } = useCrm();
  const [keyword, setKeyword] = useState("");
  const [open, setOpen] = useState(false);
  const rows = scoped(state.contacts).filter((item) =>
    matchesSearch(
      keyword,
      item,
      state.organizations.find((organization) => organization.id === item.organizationId),
      state.users.find((user) => user.id === item.ownerId),
      state.distributors.find((distributor) => distributor.id === item.distributorId),
      state.leads.filter((lead) => lead.contactId === item.id),
      state.deals.filter((deal) => deal.primaryContactId === item.id),
    ),
  );
  const columns = [
    {
      title: "Contact",
      dataIndex: "name",
      width: 220,
      render: (_: unknown, item: Contact) => (
        <TableEntity
          name={item.name}
          detail={item.jobTitle}
          route={`contacts/${item.id}`}
        />
      ),
    },
    {
      title: "Organization",
      dataIndex: "organizationId",
      width: 180,
      render: (value: string | undefined) =>
        state.organizations.find((item) => item.id === value)?.name || "个人客户",
    },
    { title: "Email", dataIndex: "email", width: 220 },
    { title: "Phone", dataIndex: "phone", width: 160 },
    { title: "Country", dataIndex: "country", width: 110 },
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
      title: "Last Activity",
      dataIndex: "lastActivityAt",
      width: 130,
      render: (value: string) => dateTime(value),
    },
  ];
  return (
    <div className="page">
      <PageHeader
        title="Contacts"
        description="具体联系人、组织关系与跨销售周期互动。"
        actions={
          currentUser.role !== "VIEWER" && (
            <Button
              theme="solid"
              icon={<IconPlus />}
              onClick={() => setOpen(true)}
            >
              Create Contact
            </Button>
          )
        }
      />
      <section className="data-surface">
        <div className="table-toolbar">
          <Input
            prefix={<IconSearch />}
            value={keyword}
            onChange={setKeyword}
            showClear
            placeholder="搜索全部联系人字段"
          />
        </div>
        {loading ? (
          <div className="contact-loading-surface">
            <ContactCardsSkeleton />
          </div>
        ) : rows.length ? (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={rows}
            pagination={{ pageSize: 10 }}
            scroll={{ x: 1100 }}
          />
        ) : (
          <EmptyBlock
            title="没有匹配的联系人"
            action={
              currentUser.role === "VIEWER" ? undefined : () => setOpen(true)
            }
          />
        )}
      </section>
      <ContactSheet
        visible={open}
        onClose={() => setOpen(false)}
        onSave={(input) => {
          try {
            const created = addContact(input);
            setOpen(false);
            navigate(`contacts/${created.id}`);
          } catch {
            /* Preserve form after rejected action. */
          }
        }}
      />
    </div>
  );
}

function ContactSheet({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (value: Omit<Contact, "id" | "lastActivityAt">) => void;
}) {
  const { state, currentUser, scoped } = useCrm();
  const organizations = scoped(state.organizations);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    name: "",
    organizationId: undefined as string | undefined,
    jobTitle: "",
    email: "",
    phone: "",
    linkedin: "",
    whatsapp: "",
    wechat: "",
    country: "",
    notes: "",
    ownerId: currentUser.id,
    distributorId: currentUser.distributorId,
  });
  return (
    <SideSheet
      visible={visible}
      title="Create Contact"
      width={620}
      onCancel={onClose}
      footer={
        <div className="sheet-footer">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            theme="solid"
            onClick={() => {
              setSubmitted(true);
              if (form.name && form.email) onSave(form);
              else Toast.warning("请填写姓名和 Email");
            }}
          >
            Create
          </Button>
        </div>
      }
    >
      <div className="form-grid">
        <Field
          className="crm-form-field"
          data-invalid={submitted && !form.name}
        >
          <FieldLabel htmlFor="contact-name">联系人姓名</FieldLabel>
          <Input
            id="contact-name"
            aria-invalid={submitted && !form.name}
            value={form.name}
            onChange={(value) =>
              setForm((current) => ({ ...current, name: value }))
            }
          />
          <FieldError>
            {submitted && !form.name ? "请输入联系人姓名" : undefined}
          </FieldError>
        </Field>
        <label>
          主要任职企业
          <Select
            filter
            value={form.organizationId || "PERSONAL"}
            onChange={(value) => {
              const organizationId = String(value) === "PERSONAL" ? undefined : String(value);
              const organization = state.organizations.find(
                (item) => item.id === organizationId,
              );
              setForm((current) => ({
                ...current,
                organizationId,
                ownerId: organization?.ownerId || current.ownerId,
                distributorId:
                  organization?.distributorId || current.distributorId,
                country: organization?.country || current.country,
              }));
            }}
            optionList={[{ value: "PERSONAL", label: "个人客户（无组织）" }, ...organizations.map((item) => ({ value: item.id, label: item.name }))]}
          />
        </label>
        <label>
          组织职位
          <Input
            value={form.jobTitle}
            onChange={(value) =>
              setForm((current) => ({ ...current, jobTitle: value }))
            }
          />
        </label>
        <Field
          className="crm-form-field"
          data-invalid={submitted && !form.email}
        >
          <FieldLabel htmlFor="contact-email">Email</FieldLabel>
          <Input
            id="contact-email"
            aria-invalid={submitted && !form.email}
            value={form.email}
            onChange={(value) =>
              setForm((current) => ({ ...current, email: value }))
            }
          />
          <FieldError>
            {submitted && !form.email ? "请输入 Email" : undefined}
          </FieldError>
        </Field>
        <label>
          电话
          <Input
            value={form.phone}
            onChange={(value) =>
              setForm((current) => ({ ...current, phone: value }))
            }
          />
        </label>
        <label>
          领英主页
          <Input
            value={form.linkedin}
            onChange={(value) =>
              setForm((current) => ({ ...current, linkedin: value }))
            }
          />
        </label>
        <label>
          海外即时通讯账号
          <Input
            value={form.whatsapp}
            onChange={(value) =>
              setForm((current) => ({ ...current, whatsapp: value }))
            }
          />
        </label>
        <label>
          微信号
          <Input
            value={form.wechat}
            onChange={(value) =>
              setForm((current) => ({ ...current, wechat: value }))
            }
          />
        </label>
        <label>
          国家/地区
          <Input
            value={form.country}
            onChange={(value) =>
              setForm((current) => ({ ...current, country: value }))
            }
          />
        </label>
        <label className="wide">
          喜好 / 备注
          <TextArea
            rows={4}
            value={form.notes}
            onChange={(value) =>
              setForm((current) => ({ ...current, notes: value }))
            }
            placeholder="记录沟通偏好、关注点、语言或其他跟进信息"
          />
        </label>
      </div>
    </SideSheet>
  );
}

function ContactDetail({ id }: { id: string }) {
  const { state, scoped, updateContact, canWrite, getContactOrganizationRelationships, getDealContactRoles } = useCrm();
  const [editOpen, setEditOpen] = useState(false);
  const item = scoped(state.contacts).find((contact) => contact.id === id);
  if (!item)
    return (
      <div className="page">
        <EmptyBlock title="联系人不存在" action={() => navigate("contacts")} />
      </div>
    );
  const organization = state.organizations.find(
    (current) => current.id === item.organizationId,
  );
  const organizationRelationships = getContactOrganizationRelationships(id);
  const leads = state.leads.filter((lead) => lead.contactId === id);
  const dealRoles = getDealContactRoles(undefined, id);
  const deals = state.deals.filter((deal) => dealRoles.some((role) => role.dealId === deal.id));
  const tasks = state.tasks.filter(
    (task) => task.relationType === "CONTACT" && task.relationId === id,
  );
  const related = (
    rows: Array<{ id: string; name: string }>,
    route: string,
  ) => (
    <div className="related-list">
      {rows.map((row) => (
        <a key={row.id} href={`#${route}/${row.id}`}>
          {row.name}
        </a>
      ))}
    </div>
  );
  return (
    <>
    <DetailWorkspace
      eyebrow="联系人 / 资料"
      title={<DataValue value={item.name} />}
      subtitle={[item.jobTitle, organization?.name || "个人客户"].filter(Boolean).join(" · ")}
      backRoute="contacts"
      actions={canWrite && <Button onClick={() => setEditOpen(true)}>编辑联系人</Button>}
      tabs={
        <Tabs className="record-tabs">
          <TabPane tab="联系人资料" itemKey="profile">
            <section className="data-panel">
              <PageHeader
                title="联系人资料"
                description="统一的 Person 视图。"
              />
              <DataList
                rows={[
                  ["组织", organization?.name || "个人客户（无组织）"],
                  ["组织职位", item.jobTitle],
                  ["邮箱", item.email],
                  ["电话", item.phone],
                  ["领英主页", item.linkedin],
                  ["海外即时通讯账号", item.whatsapp],
                  ["微信号", item.wechat],
                  ["国家/地区", item.country],
                ["有效企业关联", organizationRelationships.filter((relationship) => relationship.status === "ACTIVE").length],
                  ["喜好 / 备注", item.notes || "—"],
                ]}
              />
            </section>
          </TabPane>
          <TabPane tab="企业关联关系" itemKey="organization-relationships">
            <ContactRelationshipsPanel contactId={id} />
          </TabPane>
          <TabPane tab="活动" itemKey="activity">
            <ActivityTimeline entityType="CONTACT" entityId={id} />
          </TabPane>
          <TabPane tab="线索" itemKey="leads">
            {related(leads, "leads")}
          </TabPane>
          <TabPane tab="商机" itemKey="deals">
            {deals.length ? <Table rowKey="id" columns={[{ title: "商机", dataIndex: "name", render: (_: unknown, deal: typeof deals[number]) => <a href={`#deals/${deal.id}`}>{deal.name}</a> }, { title: "组织", render: (_: unknown, deal: typeof deals[number]) => state.organizations.find((organization) => organization.id === deal.organizationId)?.name || "个人客户" }, { title: "商机角色", render: (_: unknown, deal: typeof deals[number]) => dealRoles.filter((role) => role.dealId === deal.id).map((role) => role.role || "未指定角色").join(" · ") }, { title: "主要联系人", render: (_: unknown, deal: typeof deals[number]) => dealRoles.some((role) => role.dealId === deal.id && role.isPrimary) ? <Tag color="green">Primary</Tag> : "—" }, { title: "阶段", dataIndex: "stage", render: (value: string) => <Tag>{value}</Tag> }]} dataSource={deals} pagination={{ pageSize: 10 }} scroll={{ x: 760 }} /> : <EmptyBlock title="暂无关联商机" />}
          </TabPane>
          <TabPane tab="任务" itemKey="tasks">
            <div className="related-list">
              {tasks.map((task) => (
                <span key={task.id}>{task.title}</span>
              ))}
            </div>
          </TabPane>
          <TabPane tab="笔记" itemKey="notes">
            <EntityNotes entityType="CONTACT" entityId={id} />
          </TabPane>
          <TabPane tab="附件" itemKey="attachments">
            <EntityAttachments entityType="CONTACT" entityId={id} />
          </TabPane>
        </Tabs>
      }
      sidebar={
        <>
          {organization ? <SideSection title="组织信息">
            <DataList
              rows={[
                [
                  "名称",
                  <a href={`#organizations/${organization.id}`}>
                    {organization.name}
                  </a>,
                ],
                ["行业", organization.industry],
                ["国家/地区", organization.country],
              ]}
            />
          </SideSection> : <SideSection title="客户类型"><DataList rows={[["类型", "个人客户"], ["组织", "未关联组织"]]} /></SideSection>}
          <SideSection title="跟进信息" onEdit={() => setEditOpen(true)} editDisabled={!canWrite} editLabel="编辑联系人信息">
            <DataList
              rows={[
                [
                  "跟进销售",
                  state.users.find((user) => user.id === item.ownerId)?.name,
                ],
                [
                  "归属团队",
                  state.distributors.find(
                    (current) => current.id === item.distributorId,
                  )?.name,
                ],
              ]}
            />
          </SideSection>
        </>
      }
    />
    {editOpen && <ContactEditSheet key={`${item.id}:edit`} record={item} visible onClose={() => setEditOpen(false)} onSave={(patch) => { if (updateContact(item.id, patch)) setEditOpen(false); }} />}
    </>
  );
}

export function ContactEditSheet({
  record,
  visible,
  onClose,
  onSave,
}: {
  record: Contact;
  visible: boolean;
  onClose: () => void;
  onSave: (patch: Partial<Contact>) => void;
}) {
  const { state } = useCrm();
  const organizations = state.organizations.filter((item) => item.distributorId === record.distributorId);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    name: record.name,
    organizationId: record.organizationId,
    jobTitle: record.jobTitle,
    email: record.email,
    phone: record.phone,
    linkedin: record.linkedin,
    whatsapp: record.whatsapp,
    wechat: record.wechat,
    country: record.country,
    notes: record.notes || "",
    ownerId: record.ownerId,
  });
  const save = () => {
    setSubmitted(true);
    if (!form.name.trim() || !form.email.trim()) {
      Toast.warning("请填写姓名和 Email");
      return;
    }
    onSave(form);
  };
  return <FormSideSheet visible={visible} title="编辑联系人信息" width={640} okText="保存" cancelText="取消" onCancel={onClose} onOk={save}>
    <div className="form-grid">
      <Field className="crm-form-field" data-invalid={submitted && !form.name.trim()}>
        <FieldLabel htmlFor="contact-edit-name">姓名</FieldLabel>
        <Input id="contact-edit-name" aria-invalid={submitted && !form.name.trim()} value={form.name} onChange={(name) => setForm((current) => ({ ...current, name }))} />
        <FieldError>{submitted && !form.name.trim() ? "请输入联系人姓名" : undefined}</FieldError>
      </Field>
      <label>主要任职企业<Select aria-label="联系人组织" value={form.organizationId || "PERSONAL"} onChange={(value) => { const organizationId = String(value) === "PERSONAL" ? undefined : String(value); const nextOrganization = organizations.find((item) => item.id === organizationId); setForm((current) => ({ ...current, organizationId, country: nextOrganization?.country || current.country })); }} optionList={[{ value: "PERSONAL", label: "个人客户（无组织）" }, ...organizations.map((item) => ({ value: item.id, label: item.name }))]} /></label>
      <label>组织职位<Input aria-label="联系人组织职位" value={form.jobTitle} onChange={(jobTitle) => setForm((current) => ({ ...current, jobTitle }))} /></label>
      <Field className="crm-form-field" data-invalid={submitted && !form.email.trim()}>
        <FieldLabel htmlFor="contact-edit-email">邮箱</FieldLabel>
        <Input id="contact-edit-email" aria-invalid={submitted && !form.email.trim()} value={form.email} onChange={(email) => setForm((current) => ({ ...current, email }))} />
        <FieldError>{submitted && !form.email.trim() ? "请输入 Email" : undefined}</FieldError>
      </Field>
      <label>电话<Input aria-label="联系人电话" value={form.phone} onChange={(phone) => setForm((current) => ({ ...current, phone }))} /></label>
      <label>国家/地区<Input aria-label="联系人国家/地区" value={form.country} onChange={(country) => setForm((current) => ({ ...current, country }))} /></label>
      <label>领英主页<Input aria-label="联系人领英主页" value={form.linkedin} onChange={(linkedin) => setForm((current) => ({ ...current, linkedin }))} /></label>
      <label>海外即时通讯账号<Input aria-label="联系人海外即时通讯账号" value={form.whatsapp} onChange={(whatsapp) => setForm((current) => ({ ...current, whatsapp }))} /></label>
      <label>微信号<Input aria-label="联系人微信号" value={form.wechat} onChange={(wechat) => setForm((current) => ({ ...current, wechat }))} /></label>
      <label className="wide">喜好 / 备注<TextArea aria-label="联系人喜好或备注" rows={4} value={form.notes} onChange={(notes) => setForm((current) => ({ ...current, notes }))} /></label>
      <label>负责人<Select aria-label="联系人负责人" value={form.ownerId} onChange={(value) => setForm((current) => ({ ...current, ownerId: String(value) }))} optionList={state.users.filter((user) => user.distributorId === record.distributorId && user.role !== "VIEWER").map((user) => ({ value: user.id, label: user.name }))} /></label>
    </div>
  </FormSideSheet>;
}
