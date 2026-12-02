import { useMemo, useState } from "react";
import {
  Button,
  Input,
  Modal,
  RadioGroup,
  Radio,
  Select,
  SideSheet,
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
import { DealHistoryPanel } from "@/features/deals/DealHistoryPanel";
import { DealProductsPanel } from "@/features/deals/DealProductsPanel";
import { dealStageLabels, useCrm } from "@/stores/crm-store";
import {
  contactHasActiveOrganization,
  getAssignableOwnersForDistributor,
  isTerminalDeal,
} from "@/stores/crm-model";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import type { Contact, Deal, DealAccessLevel, DealContactRole, DealPriority, DealStage, DealTeamMember, SalesTeamRole } from "@/types/crm";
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
  const { state, currentUser, isHq, canWrite, scoped, loading, updateDeal, getDealTeamMembers, canEditDeal } = useCrm();
  const [view, setView] = useState<"list" | "kanban">("list");
  const [filters, setFilters] = useState({
    keyword: "",
    stage: "all",
    distributorId: "all",
    productId: "all",
    team: "all",
  });
  const myTeamDealIds = new Set(getDealTeamMembers(undefined, currentUser.id).map((item) => item.dealId));
  const rows = useMemo(
    () =>
      scoped(state.deals, filters.distributorId).filter(
        (deal) =>
          matchesSearch(
            filters.keyword,
            deal,
            state.organizations.find((item) => item.id === deal.organizationId),
            scoped(state.contacts).find((item) => item.id === deal.primaryContactId),
            state.products.find((item) => item.id === deal.productId),
            state.users.find((item) => item.id === deal.ownerId),
            state.distributors.find((item) => item.id === deal.distributorId),
          ) &&
          (filters.stage === "all" || deal.stage === filters.stage) &&
          (filters.productId === "all" || deal.productId === filters.productId) &&
          (filters.team === "all" || myTeamDealIds.has(deal.id)),
      ),
    [filters, myTeamDealIds, scoped, state],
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
          disabled={!canWrite || !canEditDeal(deal.id) || isTerminalDeal(deal)}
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
          <Select
            aria-label="商机团队筛选"
            value={filters.team}
            onChange={(value) => setFilters((current) => ({ ...current, team: String(value) }))}
            optionList={[{ value: "all", label: "全部商机" }, { value: "my-teams", label: "我的商机团队" }]}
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
  const { state, updateDeal, canWrite, canEditDeal } = useCrm();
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
              canEditDeal(deal.id) &&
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
                    draggable={canWrite && canEditDeal(deal.id) && !isTerminalDeal(deal)}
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

function DealContactRoleEditSheet({ record, deal, onClose }: { record: DealContactRole; deal: Deal; onClose: () => void }) {
  const { state, scoped, getDealContactRoleOptions, updateDealContactRole } = useCrm();
  const contacts = scoped(state.contacts);
  const options = getDealContactRoleOptions();
  const [form, setForm] = useState({ contactId: record.contactId, role: record.role || "", isPrimary: record.isPrimary });
  const save = (allowDuplicate = false) => {
    const ok = updateDealContactRole(record.id, { contactId: form.contactId, role: form.role || null, isPrimary: form.isPrimary }, allowDuplicate);
    if (ok) onClose();
  };
  return <SideSheet visible title="编辑商机联系人角色" width={560} onCancel={onClose} footer={<div className="sheet-footer"><Button onClick={onClose}>取消</Button><Button theme="solid" onClick={() => save()}>保存</Button></div>}><div className="form-stack">
    <label>联系人<Select filter aria-label="角色联系人" value={form.contactId} onChange={(value) => setForm((current) => ({ ...current, contactId: String(value) }))} optionList={contacts.map((contact) => ({ value: contact.id, label: `${contact.name} · ${contact.email}` }))} /></label>
    <label>商机角色<Select aria-label="商机角色" value={form.role || "NONE"} onChange={(value) => setForm((current) => ({ ...current, role: String(value) === "NONE" ? "" : String(value) }))} optionList={[{ value: "NONE", label: "未指定角色" }, ...options.filter((option) => option.active || option.name === record.role).map((option) => ({ value: option.name, label: `${option.name}${option.active ? "" : " · 已停用"}` }))]} /></label>
    <label className="crm-checkbox-row"><input type="checkbox" checked={form.isPrimary} onChange={(event) => setForm((current) => ({ ...current, isPrimary: event.target.checked }))} />主要联系人</label>
    {state.dealContactRoles?.some((item) => item.id !== record.id && item.dealId === deal.id && item.contactId === form.contactId) && <Button type="tertiary" onClick={() => Modal.confirm({ title: "确认重复关联？", content: "该联系人已关联当前商机。通常应编辑已有角色；继续会建立另一条独立角色记录。", okText: "仍然保存", onOk: () => save(true) })}>确认后允许重复关联</Button>}
  </div></SideSheet>;
}

function AddDealContactRolesSheet({ deal, onClose }: { deal: Deal; onClose: () => void }) {
  const { state, scoped, getContactOrganizationRelationships, getDealContactRoles, getDealContactRoleOptions, addDealContactRoles } = useCrm();
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<Record<string, { role: string; isPrimary: boolean }>>({});
  const relationships = getContactOrganizationRelationships(undefined, deal.organizationId);
  const relatedIds = new Set(relationships.filter((item) => item.status === "ACTIVE").map((item) => item.contactId));
  const existingIds = new Set(getDealContactRoles(deal.id).map((item) => item.contactId));
  const contacts = scoped(state.contacts).filter((contact) => matchesSearch(keyword, contact)).sort((left, right) => Number(relatedIds.has(right.id)) - Number(relatedIds.has(left.id)) || left.name.localeCompare(right.name));
  const options = getDealContactRoleOptions().filter((option) => option.active);
  const toggle = (contact: Contact) => setSelected((current) => { const next = { ...current }; if (next[contact.id]) delete next[contact.id]; else next[contact.id] = { role: "", isPrimary: false }; return next; });
  const save = (allowDuplicate = false) => {
    const inputs = Object.entries(selected).map(([contactId, value]) => ({ contactId, role: value.role || null, isPrimary: value.isPrimary }));
    if (!inputs.length) return;
    if (inputs.filter((item) => item.isPrimary).length > 1) return;
    try { addDealContactRoles(deal.id, inputs, allowDuplicate); onClose(); } catch { /* Preserve selection after a rejected batch. */ }
  };
  const duplicates = Object.keys(selected).some((contactId) => existingIds.has(contactId));
  return <SideSheet visible title="添加商机联系人角色" width={760} onCancel={onClose} footer={<div className="sheet-footer"><span>{Object.keys(selected).length} / 200</span><span className="sheet-footer-spacer" /><Button onClick={onClose}>取消</Button><Button theme="solid" disabled={!Object.keys(selected).length || Object.keys(selected).length > 200 || Object.values(selected).filter((item) => item.isPrimary).length > 1} onClick={() => duplicates ? Modal.confirm({ title: "确认重复关联？", content: "选择中包含已关联当前商机的联系人。通常应编辑已有角色；继续会创建重复角色记录。", okText: "仍然添加", onOk: () => save(true) }) : save()}>添加所选联系人</Button></div>}>
    <div className="deal-contact-role-picker"><Input prefix={<IconSearch />} value={keyword} onChange={setKeyword} showClear placeholder="搜索联系人姓名、邮箱或手机号" />{Object.values(selected).filter((item) => item.isPrimary).length > 1 && <p className="form-error">一次只能选择一个主要联系人。</p>}<div className="deal-contact-role-contact-list">{contacts.map((contact) => { const value = selected[contact.id]; const primaryRelationship = relationships.find((item) => item.contactId === contact.id && item.isPrimary); return <article key={contact.id} className={value ? "is-selected" : ""}><label className="deal-contact-role-contact"><input type="checkbox" checked={Boolean(value)} onChange={() => toggle(contact)} /><span><strong>{contact.name}{existingIds.has(contact.id) ? " · 已关联" : ""}</strong><small>{contact.email} · {contact.phone || "—"}</small><small>{relatedIds.has(contact.id) ? `当前企业联系人 · ${primaryRelationship?.jobTitle || contact.jobTitle || "—"}` : "其他可访问联系人"}</small></span></label>{value && <div className="deal-contact-role-fields"><Select aria-label={`${contact.name} 商机角色`} value={value.role || "NONE"} onChange={(next) => setSelected((current) => ({ ...current, [contact.id]: { ...current[contact.id], role: String(next) === "NONE" ? "" : String(next) } }))} optionList={[{ value: "NONE", label: "未指定角色" }, ...options.map((option) => ({ value: option.name, label: option.name }))]} /><label className="crm-checkbox-row"><input type="checkbox" checked={value.isPrimary} onChange={(event) => setSelected((current) => ({ ...current, [contact.id]: { ...current[contact.id], isPrimary: event.target.checked } }))} />Primary</label></div>}</article>; })}</div></div>
  </SideSheet>;
}

function DealContactRoleOptionsSheet({ onClose }: { onClose: () => void }) {
  const { getDealContactRoleOptions, getDealContactRoles, addDealContactRoleOption, updateDealContactRoleOption } = useCrm();
  const options = getDealContactRoleOptions(); const roles = getDealContactRoles(); const [name, setName] = useState("");
  return <SideSheet visible title="商机联系人角色配置" width={620} onCancel={onClose} footer={<div className="sheet-footer"><Button onClick={onClose}>完成</Button></div>}><div className="role-option-manager"><div className="table-toolbar"><Input value={name} onChange={setName} placeholder="新增角色名称" /><Button theme="solid" onClick={() => { if (name.trim()) { addDealContactRoleOption(name); setName(""); } }}>新增角色</Button></div>{options.map((option) => <article key={option.id}><Input aria-label={`${option.name} 名称`} defaultValue={option.name} onEnterPress={(event) => updateDealContactRoleOption(option.id, { name: event.currentTarget.value })} /><Input aria-label={`${option.name} 排序`} type="number" defaultValue={String(option.sortOrder)} onBlur={(event) => updateDealContactRoleOption(option.id, { sortOrder: Number(event.currentTarget.value) })} /><Select aria-label={`${option.name} 状态`} value={option.active ? "ACTIVE" : "INACTIVE"} onChange={(value) => updateDealContactRoleOption(option.id, { active: String(value) === "ACTIVE" })} optionList={[{ value: "ACTIVE", label: "启用" }, { value: "INACTIVE", label: "停用" }]} /><span>{roles.filter((role) => role.role === option.name).length} 条使用</span></article>)}</div></SideSheet>;
}

function DealContactRolesPanel({ deal }: { deal: Deal }) {
  const { state, isHq, canEditDeal, getDealContactRoles, deleteDealContactRole } = useCrm();
  const canWrite = canEditDeal(deal.id);
  const roles = getDealContactRoles(deal.id); const [adding, setAdding] = useState(false); const [configuring, setConfiguring] = useState(false); const [editing, setEditing] = useState<DealContactRole | null>(null);
  const columns = [
    { title: "联系人", render: (_: unknown, role: DealContactRole) => { const contact = state.contacts.find((item) => item.id === role.contactId); return contact ? <a href={`#contacts/${contact.id}`}>{contact.name}</a> : "—"; } },
    { title: "商机角色", dataIndex: "role", render: (value: string | null) => value || "未指定角色" },
    { title: "主要联系人", dataIndex: "isPrimary", render: (value: boolean) => value ? <Tag color="green">Primary</Tag> : "—" },
    { title: "联系人企业", render: (_: unknown, role: DealContactRole) => { const contact = state.contacts.find((item) => item.id === role.contactId); const organization = state.organizations.find((item) => item.id === contact?.organizationId); return organization ? <a href={`#organizations/${organization.id}`}>{organization.name}</a> : "个人联系人"; } },
    ...(canWrite ? [{ title: "操作", render: (_: unknown, role: DealContactRole) => <div className="table-row-actions"><Button size="small" onClick={() => setEditing(role)}>编辑</Button><Button size="small" type="danger" onClick={() => Modal.confirm({ title: "移除商机联系人角色？", content: "只移除当前商机角色，不会删除联系人、商机或企业关联。", okText: "移除", onOk: () => { deleteDealContactRole(role.id); } })}>移除</Button></div> }] : []),
  ];
  return <section className="deal-contact-roles"><PageHeader title="商机联系人角色" description="联系人在当前商机中的独立角色；不会改变其企业任职关系。" actions={<div className="button-row">{isHq && <Button onClick={() => setConfiguring(true)}>管理角色选项</Button>}{canWrite && <Button theme="solid" onClick={() => setAdding(true)}>添加联系人角色</Button>}</div>} />{roles.length ? <Table rowKey="id" columns={columns} dataSource={roles} pagination={false} scroll={{ x: 820 }} /> : <EmptyBlock title="暂无商机联系人角色" action={canWrite ? () => setAdding(true) : undefined} />}{adding && <AddDealContactRolesSheet deal={deal} onClose={() => setAdding(false)} />}{editing && <DealContactRoleEditSheet record={editing} deal={deal} onClose={() => setEditing(null)} />}{configuring && <DealContactRoleOptionsSheet onClose={() => setConfiguring(false)} />}</section>;
}

const dealAccessLabels: Record<DealAccessLevel, string> = { READ: "只读", EDIT: "读写" };

function AddDealTeamMembersSheet({ deal, onClose }: { deal: Deal; onClose: () => void }) {
  const { state, getEligibleDealTeamUsers, getDealTeamMembers, getSalesTeamRoles, addDealTeamMembers } = useCrm();
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<Record<string, { teamRoleId: string; dealAccessLevel: DealAccessLevel }>>({});
  const existing = new Set(getDealTeamMembers(deal.id).map((item) => item.userId));
  const roles = getSalesTeamRoles().filter((role) => role.isActive && !role.isSystem);
  const users = getEligibleDealTeamUsers(deal.id).filter((user) => matchesSearch(keyword, user, state.distributors.find((item) => item.id === user.distributorId)));
  const toggle = (userId: string) => setSelected((current) => { const next = { ...current }; if (next[userId]) delete next[userId]; else next[userId] = { teamRoleId: roles[0]?.id || "", dealAccessLevel: "READ" }; return next; });
  const save = () => {
    const inputs = Object.entries(selected).map(([userId, value]) => ({ userId, ...value }));
    if (!inputs.length || inputs.some((item) => !item.teamRoleId)) return;
    try { addDealTeamMembers(deal.id, inputs); onClose(); } catch { /* Store preserves an invalid selection for correction. */ }
  };
  return <SideSheet visible title="添加商机团队成员" width={760} onCancel={onClose} footer={<div className="sheet-footer"><span>{Object.keys(selected).length} / 200</span><span className="sheet-footer-spacer" /><Button onClick={onClose}>取消</Button><Button theme="solid" disabled={!Object.keys(selected).length || Object.keys(selected).length > 200 || Object.values(selected).some((item) => !item.teamRoleId)} onClick={save}>添加所选成员</Button></div>}>
    <div className="deal-team-picker"><Input prefix={<IconSearch />} value={keyword} onChange={setKeyword} showClear placeholder="搜索员工姓名、邮箱或分销商" /><div className="deal-team-user-list">{users.map((user) => { const value = selected[user.id]; return <article key={user.id} className={value ? "is-selected" : ""}><label className="deal-team-user"><input type="checkbox" checked={Boolean(value)} disabled={existing.has(user.id)} onChange={() => toggle(user.id)} /><span><strong>{user.name}{existing.has(user.id) ? " · 已在团队中" : ""}</strong><small>{user.email} · {user.title}</small><small>{state.distributors.find((item) => item.id === user.distributorId)?.name}</small></span></label>{value && <div className="deal-team-fields"><Select aria-label={`${user.name} 团队角色`} value={value.teamRoleId} onChange={(teamRoleId) => setSelected((current) => ({ ...current, [user.id]: { ...current[user.id], teamRoleId: String(teamRoleId) } }))} optionList={roles.map((role) => ({ value: role.id, label: role.name }))} /><Select aria-label={`${user.name} 商机访问级别`} value={value.dealAccessLevel} onChange={(access) => setSelected((current) => ({ ...current, [user.id]: { ...current[user.id], dealAccessLevel: String(access) as DealAccessLevel } }))} optionList={[{ value: "READ", label: "只读" }, { value: "EDIT", label: "读写" }]} /></div>}</article>; })}</div></div>
  </SideSheet>;
}

function DealTeamMemberEditSheet({ member, onClose }: { member: DealTeamMember; onClose: () => void }) {
  const { state, getSalesTeamRoles, updateDealTeamMember } = useCrm(); const user = state.users.find((item) => item.id === member.userId);
  const roles = getSalesTeamRoles().filter((role) => role.isActive && !role.isSystem || role.id === member.teamRoleId);
  const [form, setForm] = useState({ teamRoleId: member.teamRoleId, dealAccessLevel: member.dealAccessLevel });
  return <SideSheet visible title="编辑商机团队成员" width={520} onCancel={onClose} footer={<div className="sheet-footer"><Button onClick={onClose}>取消</Button><Button theme="solid" onClick={() => { if (updateDealTeamMember(member.id, form)) onClose(); }}>保存</Button></div>}><div className="form-stack"><DataList rows={[["员工", user?.name || member.userId], ["邮箱", user?.email || "—"]]} /><label>团队角色<Select value={form.teamRoleId} onChange={(value) => setForm((current) => ({ ...current, teamRoleId: String(value) }))} optionList={roles.map((role) => ({ value: role.id, label: `${role.name}${role.isActive ? "" : " · 已停用"}` }))} /></label><label>商机访问级别<Select value={form.dealAccessLevel} onChange={(value) => setForm((current) => ({ ...current, dealAccessLevel: String(value) as DealAccessLevel }))} optionList={[{ value: "READ", label: "只读" }, { value: "EDIT", label: "读写" }]} /></label></div></SideSheet>;
}

function SalesTeamRolesSheet({ onClose }: { onClose: () => void }) {
  const { getSalesTeamRoles, getDealTeamMembers, getUserDefaultDealTeamMembers, getOrganizationTeamMembers, getUserDefaultOrganizationTeamMembers, addSalesTeamRole, updateSalesTeamRole } = useCrm(); const roles = getSalesTeamRoles(); const dealMembers = getDealTeamMembers(); const defaults = getUserDefaultDealTeamMembers(); const organizationMembers = getOrganizationTeamMembers(); const organizationDefaults = getUserDefaultOrganizationTeamMembers(); const [name, setName] = useState("");
  return <SideSheet visible title="销售团队角色配置" width={650} onCancel={onClose} footer={<div className="sheet-footer"><Button onClick={onClose}>完成</Button></div>}><div className="role-option-manager"><div className="table-toolbar"><Input value={name} onChange={setName} placeholder="新增销售团队角色" /><Button theme="solid" onClick={() => { if (name.trim()) { addSalesTeamRole(name); setName(""); } }}>新增角色</Button></div>{roles.map((role) => <article key={role.id}><Input aria-label={`${role.name} 名称`} defaultValue={role.name} disabled={role.isSystem} onEnterPress={(event) => updateSalesTeamRole(role.id, { name: event.currentTarget.value })} /><Input aria-label={`${role.name} 排序`} type="number" defaultValue={String(role.sortOrder)} disabled={role.isSystem} onBlur={(event) => updateSalesTeamRole(role.id, { sortOrder: Number(event.currentTarget.value) })} /><Select aria-label={`${role.name} 状态`} value={role.isActive ? "ACTIVE" : "INACTIVE"} disabled={role.isSystem} onChange={(value) => updateSalesTeamRole(role.id, { isActive: String(value) === "ACTIVE" })} optionList={[{ value: "ACTIVE", label: "启用" }, { value: "INACTIVE", label: "停用" }]} /><span>{dealMembers.filter((item) => item.teamRoleId === role.id).length + defaults.filter((item) => item.teamRoleId === role.id).length + organizationMembers.filter((item) => item.teamRoleId === role.id).length + organizationDefaults.filter((item) => item.teamRoleId === role.id).length} 条使用</span></article>)}</div></SideSheet>;
}

function DealTeamPanel({ deal }: { deal: Deal }) {
  const { state, isHq, canEditDeal, getDealTeamMembers, getSalesTeamRoles, deleteDealTeamMember, previewDealOwnerDefaultTeam, applyDealOwnerDefaultTeam } = useCrm();
  const members = getDealTeamMembers(deal.id); const roles = getSalesTeamRoles(); const owner = state.users.find((item) => item.id === deal.ownerId); const canWrite = canEditDeal(deal.id);
  const [adding, setAdding] = useState(false); const [editing, setEditing] = useState<DealTeamMember | null>(null); const [configuring, setConfiguring] = useState(false);
  const rows: Array<DealTeamMember | { id: string; userId: string; owner: true }> = [{ id: `owner-${deal.id}`, userId: deal.ownerId, owner: true }, ...members];
  const columns = [
    { title: "员工", render: (_: unknown, row: typeof rows[number]) => { const user = state.users.find((item) => item.id === row.userId); return <div><strong>{user?.name || "—"}</strong><small className="table-secondary">{user?.email} · {user?.title}</small></div>; } },
    { title: "团队角色", render: (_: unknown, row: typeof rows[number]) => "owner" in row ? "Opportunity Owner" : roles.find((role) => role.id === row.teamRoleId)?.name || "—" },
    { title: "商机访问", render: (_: unknown, row: typeof rows[number]) => "owner" in row ? <Tag color="green">完整权限</Tag> : dealAccessLabels[row.dealAccessLevel] },
    { title: "成员类型", render: (_: unknown, row: typeof rows[number]) => "owner" in row ? <Tag color="green">负责人</Tag> : "团队成员" },
    ...(isHq ? [{ title: "分销商", render: (_: unknown, row: typeof rows[number]) => state.distributors.find((item) => item.id === state.users.find((user) => user.id === row.userId)?.distributorId)?.name || "—" }] : []),
    ...(canWrite ? [{ title: "操作", render: (_: unknown, row: typeof rows[number]) => "owner" in row ? <span className="table-secondary">系统成员</span> : <div className="table-row-actions"><Button size="small" onClick={() => setEditing(row)}>编辑</Button><Button size="small" type="danger" onClick={() => Modal.confirm({ title: "移除商机团队成员？", content: "只移除该员工在当前商机中的团队身份，不会删除用户或其他业务记录。", okText: "移除", onOk: () => { deleteDealTeamMember(row.id); } })}>移除</Button></div> }] : []),
  ];
  const addDefault = () => { const preview = previewDealOwnerDefaultTeam(deal.id); const names = (ids: string[]) => [...new Set(ids)].map((id) => state.users.find((user) => user.id === id)?.name || id).join("、") || "无"; Modal.confirm({ title: "添加负责人的默认商机团队？", content: <div className="form-stack"><p>将使用 {owner?.name || "当前负责人"} 的默认团队，不会产生重复成员。</p><p><strong>新增成员：</strong>{names(preview.additions.map((item) => item.userId))}（{preview.additions.length} 条）</p><p><strong>更新角色或访问级别：</strong>{names(preview.updates.map((item) => item.userId))}（{preview.updates.length} 条）</p><p><strong>跳过：</strong>{names(preview.skippedUserIds)}</p></div>, okText: "确认应用", onOk: () => { applyDealOwnerDefaultTeam(deal.id); } }); };
  return <section className="deal-team-panel"><PageHeader title="商机团队" description="内部员工协作团队；客户联系人请在商机联系人角色中维护。" actions={<div className="button-row">{isHq && <Button onClick={() => setConfiguring(true)}>管理团队角色</Button>}{canWrite && <Button onClick={addDefault}>添加默认团队</Button>}{canWrite && <Button theme="solid" onClick={() => setAdding(true)}>添加团队成员</Button>}</div>} /><Table rowKey="id" columns={columns} dataSource={rows} pagination={false} scroll={{ x: 880 }} />{adding && <AddDealTeamMembersSheet deal={deal} onClose={() => setAdding(false)} />}{editing && <DealTeamMemberEditSheet member={editing} onClose={() => setEditing(null)} />}{configuring && <SalesTeamRolesSheet onClose={() => setConfiguring(false)} />}</section>;
}

function DealDetail({ id }: { id: string }) {
  const { state, currentUser, scoped, updateDeal, canWrite, canEditDeal } = useCrm();
  const locale = useOptionalLanguage()?.locale ?? getActiveLocale();
  const [editOpen, setEditOpen] = useState(false);
  const deal = scoped(state.deals).find((item) => item.id === id);
  if (!deal)
    return (
      <div className="page">
        <EmptyBlock title="Deal 不存在" action={() => navigate("deals")} />
      </div>
    );
  const organization = state.organizations.find(
    (item) => item.id === deal.organizationId,
  );
  const contact = scoped(state.contacts).find(
    (item) => item.id === deal.primaryContactId,
  )!;
  const owner = state.users.find((item) => item.id === deal.ownerId)!;
  const distributor = state.distributors.find(
    (item) => item.id === deal.distributorId,
  )!;
  const product = state.products.find((item) => item.id === deal.productId);
  const canWriteDeal = canWrite && canEditDeal(deal.id);
  const canTransferOwner = currentUser.role === "HQ_ADMIN" || currentUser.role === "DISTRIBUTOR_MANAGER" || currentUser.id === deal.ownerId;
  if (!owner || !distributor)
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
    .map((id) => product?.capabilities.find((item) => item.id === id)?.name)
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
        subtitle={`${organization?.name || "个人客户"} · ${product?.name || "历史产品无法解析"}`}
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
              disabled={!canWriteDeal || !canTransferOwner}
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
              disabled={!canWriteDeal || isTerminalDeal(deal)}
              aria-label="Deal Stage"
              value={deal.stage}
              onChange={(value) =>
                updateDeal(deal.id, { stage: String(value) as DealStage })
              }
              optionList={stages}
            />
            <Button
              disabled={!canWriteDeal || isTerminalDeal(deal)}
              type="tertiary"
              onClick={() => updateDeal(deal.id, { stage: "LOST" })}
            >
              Mark Lost
            </Button>
            <Button
              disabled={!canWriteDeal || isTerminalDeal(deal)}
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
            contactId={deal.primaryContactId || ""}
            distributorId={deal.distributorId}
            dataTitle="商机资料"
            dataDescription="商机推进、客户需求、产品与来源信息。"
            extraTabs={[{ value: "products", label: locale === "en-US" ? "Products" : "商机产品", content: <DealProductsPanel deal={deal} /> }, { value: "history", label: locale === "en-US" ? "History" : "历史记录", content: <DealHistoryPanel deal={deal} /> }, { value: "contact-roles", label: "商机联系人角色", content: <DealContactRolesPanel deal={deal} /> }, { value: "opportunity-team", label: "商机团队", content: <DealTeamPanel deal={deal} /> }]}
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
                  ["主产品兼容投影", product?.name || `历史产品无法解析（${deal.productId}）`],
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
              editDisabled={!canWriteDeal}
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
            <SideSection title="主产品兼容投影">
              <DataList rows={[["产品", product?.name || `无法解析：${deal.productId}`], ["附加能力", capabilityNames.join(" · ") || "—"], ["维护入口", "请使用商机产品 Tab"]]} />
            </SideSection>
            <SideSection title="主要联系人">
              {contact ? <DataList rows={[["姓名", <a href={`#contacts/${contact.id}`}>{contact.name}</a>], ["职位", contact.jobTitle], ["邮箱", contact.email], ["电话", contact.phone]]} /> : <p className="dashboard-empty-note">尚未设置主要联系人</p>}
            </SideSection>
          </>
        }
      />
      {editOpen && canWriteDeal && (
        <DealEditSheet
          key={`${deal.id}:edit`}
          deal={deal}
          canTransferOwner={canTransferOwner}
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
  canTransferOwner,
  onClose,
  onSave,
}: {
  deal: Deal;
  canTransferOwner: boolean;
  onClose: () => void;
  onSave: (patch: Partial<Deal>) => void;
}) {
  const { state, isHq } = useCrm();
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
  const contactInvalid = false;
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
            value={form.primaryContactId || "NONE"}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                primaryContactId: String(value) === "NONE" ? undefined : String(value),
              }))
            }
            optionList={[{ value: "NONE", label: "未设置主要联系人" }, ...state.contacts
              .filter(
                (item) =>
                  (isHq || item.distributorId === deal.distributorId) &&
                  (!form.organizationId ||
                    contactHasActiveOrganization(state, item.id, form.organizationId)),
              )
              .map((item) => ({
                value: item.id,
                label: `${item.name}${item.jobTitle ? ` · ${item.jobTitle}` : ""}`,
              }))]}
          />
          <FieldError>{contactInvalid ? "请选择客户联系人" : null}</FieldError>
        </Field>
        <Field>
          <FieldLabel>跟进销售</FieldLabel>
          <Select
            aria-label="商机跟进销售"
            disabled={!canTransferOwner}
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
