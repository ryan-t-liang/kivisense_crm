import { useMemo, useState } from "react";
import {
  Button,
  Input,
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
import type { Contact, Organization } from "@/types/crm";
import { dateTime, initials, matchesSearch, navigate } from "@/utils/format";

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

function OrganizationList() {
  const { state, scoped, isHq, addOrganization, currentUser } = useCrm();
  const [keyword, setKeyword] = useState("");
  const [open, setOpen] = useState(false);
  const rows = useMemo(
    () =>
      scoped(state.organizations).filter((item) =>
        matchesSearch(
          keyword,
          item,
          state.users.find((user) => user.id === item.ownerId),
          state.distributors.find((distributor) => distributor.id === item.distributorId),
          state.contacts.filter((contact) => contact.organizationId === item.id),
          state.leads.filter((lead) => lead.organizationId === item.id),
          state.deals.filter((deal) => deal.organizationId === item.id),
        ),
      ),
    [keyword, scoped, state.organizations],
  );
  const columns = [
    {
      title: "Organization",
      dataIndex: "name",
      width: 230,
      render: (_: unknown, item: Organization) => (
        <TableEntity
          name={item.name}
          detail={item.industry}
          route={`organizations/${item.id}`}
        />
      ),
    },
    { title: "Industry", dataIndex: "industry", width: 150 },
    { title: "Country", dataIndex: "country", width: 120 },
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
        </div>
        {rows.length ? (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={rows}
            pagination={{ pageSize: 10 }}
            scroll={{ x: 1100 }}
          />
        ) : (
          <EmptyBlock
            title="没有匹配的组织"
            action={
              currentUser.role === "VIEWER" ? undefined : () => setOpen(true)
            }
          />
        )}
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
  const [form, setForm] = useState({
    name: "",
    industry: "",
    country: "",
    ownerId: currentUser.id,
    distributorId: currentUser.distributorId,
  });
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
              form.name && form.industry
                ? onSave(form)
                : Toast.warning("请填写名称与行业")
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
        <label>
          Industry
          <Input
            value={form.industry}
            onChange={(value) =>
              setForm((current) => ({ ...current, industry: value }))
            }
          />
        </label>
        <label>
          Country
          <Input
            value={form.country}
            onChange={(value) =>
              setForm((current) => ({ ...current, country: value }))
            }
          />
        </label>
        {isHq && (
          <label>
            Distributor
            <Select
              value={form.distributorId}
              onChange={(value) => {
                const distributorId = String(value);
                const owner = state.users.find(
                  (user) => user.distributorId === distributorId,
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
            optionList={state.users
              .filter((user) => user.distributorId === form.distributorId)
              .map((item) => ({ value: item.id, label: item.name }))}
          />
        </label>
      </div>
    </SideSheet>
  );
}

function OrganizationDetail({ id }: { id: string }) {
  const { state, updateOrganization, canWrite } = useCrm();
  const [editOpen, setEditOpen] = useState(false);
  const item = state.organizations.find(
    (organization) => organization.id === id,
  );
  if (!item)
    return (
      <div className="page">
        <EmptyBlock
          title="组织不存在"
          action={() => navigate("organizations")}
        />
      </div>
    );
  const contacts = state.contacts.filter(
    (contact) => contact.organizationId === id,
  );
  const leads = state.leads.filter((lead) => lead.organizationId === id);
  const deals = state.deals.filter((deal) => deal.organizationId === id);
  const owner = state.users.find((user) => user.id === item.ownerId);
  const distributor = state.distributors.find(
    (current) => current.id === item.distributorId,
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
      eyebrow="组织 / 客户全景"
      title={<DataValue value={item.name} />}
      subtitle={`${item.industry} · ${item.country}`}
      backRoute="organizations"
      tags={<Tag color="green">活跃客户</Tag>}
      summary={
        <SummaryStrip
          items={[
            { label: "负责人", value: owner?.name },
            { label: "分销商", value: distributor?.name },
            { label: "联系人", value: contacts.length },
            { label: "最后活动", value: dateTime(item.lastActivityAt) },
          ]}
        />
      }
      tabs={
        <Tabs className="record-tabs">
          <TabPane tab="数据概览" itemKey="overview">
            <section className="data-panel">
              <PageHeader
                title="客户全景"
                description="组织关系、联系人与销售进展的统一视图。"
              />
              <div className="metric-strip">
                <div>
                  <span>联系人</span>
                  <strong>{contacts.length}</strong>
                </div>
                <div>
                  <span>进行中线索</span>
                  <strong>
                    {
                      leads.filter(
                        (lead) =>
                          !["CONVERTED", "UNQUALIFIED"].includes(lead.status),
                      ).length
                    }
                  </strong>
                </div>
                <div>
                  <span>进行中商机</span>
                  <strong>
                    {
                      deals.filter(
                        (deal) => !["WON", "LOST"].includes(deal.stage),
                      ).length
                    }
                  </strong>
                </div>
                <div>
                  <span>已赢单商机</span>
                  <strong>
                    {deals.filter((deal) => deal.stage === "WON").length}
                  </strong>
                </div>
              </div>
            </section>
          </TabPane>
          <TabPane tab="联系人" itemKey="contacts">
            <ContactCards contacts={contacts} />
          </TabPane>
          <TabPane tab="线索" itemKey="leads">
            {related(leads, "leads")}
          </TabPane>
          <TabPane tab="商机" itemKey="deals">
            {related(deals, "deals")}
          </TabPane>
          <TabPane tab="活动" itemKey="activity">
            <ActivityTimeline entityType="ORGANIZATION" entityId={id} />
          </TabPane>
          <TabPane tab="附件" itemKey="attachments">
            <EntityAttachments entityType="ORGANIZATION" entityId={id} />
          </TabPane>
        </Tabs>
      }
      sidebar={
        <>
          <SideSection title="组织信息" onEdit={() => setEditOpen(true)} editDisabled={!canWrite}>
            <DataList
              rows={[
                ["行业", item.industry],
                ["国家/地区", item.country],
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
  const { state } = useCrm();
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: record.name, industry: record.industry, country: record.country, ownerId: record.ownerId });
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
        <FieldLabel htmlFor="organization-edit-industry">行业</FieldLabel>
        <Input id="organization-edit-industry" aria-invalid={submitted && !form.industry.trim()} value={form.industry} onChange={(industry) => setForm((current) => ({ ...current, industry }))} />
        <FieldError>{submitted && !form.industry.trim() ? "请输入行业" : undefined}</FieldError>
      </Field>
      <Field className="crm-form-field" data-invalid={submitted && !form.country.trim()}>
        <FieldLabel htmlFor="organization-edit-country">国家</FieldLabel>
        <Input id="organization-edit-country" aria-invalid={submitted && !form.country.trim()} value={form.country} onChange={(country) => setForm((current) => ({ ...current, country }))} />
        <FieldError>{submitted && !form.country.trim() ? "请输入国家" : undefined}</FieldError>
      </Field>
      <label>负责人<Select aria-label="组织负责人" value={form.ownerId} onChange={(value) => setForm((current) => ({ ...current, ownerId: String(value) }))} optionList={state.users.filter((user) => user.distributorId === record.distributorId && user.role !== "VIEWER").map((user) => ({ value: user.id, label: user.name }))} /></label>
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
          组织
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
  const { state, updateContact, canWrite } = useCrm();
  const [editOpen, setEditOpen] = useState(false);
  const item = state.contacts.find((contact) => contact.id === id);
  if (!item)
    return (
      <div className="page">
        <EmptyBlock title="联系人不存在" action={() => navigate("contacts")} />
      </div>
    );
  const organization = state.organizations.find(
    (current) => current.id === item.organizationId,
  );
  const leads = state.leads.filter((lead) => lead.contactId === id);
  const deals = state.deals.filter((deal) => deal.primaryContactId === id);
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
                  ["喜好 / 备注", item.notes || "—"],
                ]}
              />
            </section>
          </TabPane>
          <TabPane tab="活动" itemKey="activity">
            <ActivityTimeline entityType="CONTACT" entityId={id} />
          </TabPane>
          <TabPane tab="线索" itemKey="leads">
            {related(leads, "leads")}
          </TabPane>
          <TabPane tab="商机" itemKey="deals">
            {related(deals, "deals")}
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
      <label>组织<Select aria-label="联系人组织" value={form.organizationId || "PERSONAL"} onChange={(value) => { const organizationId = String(value) === "PERSONAL" ? undefined : String(value); const nextOrganization = organizations.find((item) => item.id === organizationId); setForm((current) => ({ ...current, organizationId, country: nextOrganization?.country || current.country })); }} optionList={[{ value: "PERSONAL", label: "个人客户（无组织）" }, ...organizations.map((item) => ({ value: item.id, label: item.name }))]} /></label>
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
