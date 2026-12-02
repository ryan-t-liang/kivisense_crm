import { useState } from "react";
import {
  Banner,
  Button,
  Empty,
  Modal,
  Select,
  SideSheet,
  Skeleton,
  Switch,
  Table,
} from "@/components/crm/ui";
import { PageHeader, SideSection } from "@/components/CrmUi";
import { useCrm } from "@/stores/crm-store";
import { dealTrackableFields } from "@/stores/crm-model";
import { useMemberOperations } from "@/stores/member-operations-store";
import type { DealTrackableField, DemoUser, RelatedRecordAccessLevel, SalesTeamRole } from "@/types/crm";
import { useOptionalLanguage } from "@/i18n/LanguageProvider";
import { getActiveLocale } from "@/i18n/locale";

export function SettingsPage() {
  const { currentUser, state, reset, isHq } = useCrm();
  const {
    state: memberState,
    resetMemberData,
    recoveryIssue: memberIssue,
  } = useMemberOperations();
  const [lab, setLab] = useState<"normal" | "loading" | "empty" | "error">(
    "normal",
  );
  const [memberResetOpen, setMemberResetOpen] = useState(false);

  return (
    <div className="page">
      <PageHeader
        title="Prototype Settings"
        description="分别管理销售与会员运营 Demo 状态、LocalStorage 和交互状态预览。"
      />
      <div className="settings-grid">
        <DealHistoryTrackingSettings />
        <DefaultOrganizationTeamSettings />
        <DefaultDealTeamSettings />
        <SideSection title="Sales Demo Data">
          <p>
            销售数据使用原有 LocalStorage 键。重置只恢复
            Lead、Deal、Organization、Contact 等销售数据。
          </p>
          {isHq ? (
            <Button
              type="danger"
              onClick={() =>
                Modal.confirm({
                  title: "Reset Sales Demo Data?",
                  content:
                    "此操作会清除当前浏览器中的 Sales Demo 数据并恢复初始数据。会员和营销数据不会受影响。",
                  onOk: () => {
                    reset();
                  },
                })
              }
            >
              Reset Sales Demo Data
            </Button>
          ) : (
            <p>仅 HQ 管理员可重置销售演示数据。</p>
          )}
        </SideSection>
        <SideSection title="Member Operations Data">
          {isHq ? (
            <>
              <p>
                {memberIssue
                  ? "会员数据暂不可读取，数量未知；原始数据已保留。"
                  : `${memberState.customers.length} 个 customer、${memberState.brandUsers.length} 个 brand user、${memberState.userProfiles.length} 个 user_profile、${memberState.purchaseIntents.length} 条 user_purchase_intent，使用独立 LocalStorage。`}
              </p>
              <Button type="danger" onClick={() => setMemberResetOpen(true)}>
                Reset Member Demo Data
              </Button>
            </>
          ) : (
            <p>仅 HQ 管理员可查看和重置会员演示数据。</p>
          )}
        </SideSection>
        <SideSection title="Current Demo User">
          <p>
            <strong>{currentUser.name}</strong>
          </p>
          <p>{currentUser.title}</p>
          <p>
            {
              state.distributors.find(
                (item) => item.id === currentUser.distributorId,
              )?.name
            }
          </p>
        </SideSection>
        <SideSection title="Interaction State Lab">
          <div className="button-row">
            <Button onClick={() => setLab("loading")}>Loading</Button>
            <Button onClick={() => setLab("empty")}>Empty</Button>
            <Button onClick={() => setLab("error")}>Error Mock</Button>
            <Button onClick={() => setLab("normal")}>Normal</Button>
          </div>
          <div className="state-preview">
            {lab === "loading" ? (
              <Skeleton
                placeholder={
                  <>
                    <Skeleton.Title />
                    <Skeleton.Paragraph rows={3} />
                  </>
                }
                loading
                active
              />
            ) : lab === "empty" ? (
              <Empty
                title="暂无数据"
                description="通过明确的下一步操作避免空白页面。"
              />
            ) : lab === "error" ? (
              <Banner
                type="danger"
                title="无法加载 Demo 数据"
                description="这是可恢复的前端错误状态，不会发起失败请求。"
                closeIcon={null}
              />
            ) : (
              <Banner
                type="success"
                title="Prototype ready"
                description="Normal、selected、hover、editing、disabled、confirmation 与 success 状态由各业务模块覆盖。"
                closeIcon={null}
              />
            )}
          </div>
        </SideSection>
      </div>
      <Modal
        visible={memberResetOpen}
        title="Reset Member Demo Data?"
        onCancel={() => setMemberResetOpen(false)}
        onOk={() => {
          resetMemberData();
          setMemberResetOpen(false);
        }}
      >
        此操作会清除当前浏览器中的 Member Demo
        数据并恢复初始数据。销售和营销数据不会受影响。
      </Modal>
    </div>
  );
}

const trackingFieldLabels: Record<DealTrackableField, { zh: string; en: string }> = {
  stage: { zh: "阶段", en: "Stage" }, ownerId: { zh: "负责人", en: "Owner" }, organizationId: { zh: "组织", en: "Organization" }, primaryContactId: { zh: "主要联系人", en: "Primary Contact" }, expectedClose: { zh: "预计成交日期", en: "Expected Close" }, probability: { zh: "成交概率", en: "Probability" }, priority: { zh: "优先级", en: "Priority" }, productId: { zh: "产品", en: "Product" },
};

function DealHistoryTrackingSettings() {
  const { isHq, getDealHistoryTrackingSettings, updateDealHistoryTrackingSettings } = useCrm();
  const en = (useOptionalLanguage()?.locale ?? getActiveLocale()) === "en-US";
  const stored = getDealHistoryTrackingSettings();
  const [enabled, setEnabled] = useState(stored.enabled);
  const [fields, setFields] = useState<DealTrackableField[]>(stored.trackedFields);
  return <SideSection title={en ? "Deal Field History Tracking" : "商机字段历史追踪"}><div className="form-stack"><label className="settings-switch-row"><span><strong>{en ? "Enable field history tracking" : "启用字段历史追踪"}</strong><small>{en ? "Fixed Deal stage snapshots remain active when field tracking is disabled." : "字段追踪停用后，固定的商机核心阶段快照仍会继续记录。"}</small></span><Switch aria-label={en ? "Enable Deal field history" : "启用商机字段历史"} disabled={!isHq} checked={enabled} onChange={setEnabled} /></label><div className="grid gap-2 sm:grid-cols-2">{dealTrackableFields.map((item) => { const checked = fields.includes(item.id); return <label key={item.id} className="settings-switch-row"><span><strong>{en ? trackingFieldLabels[item.id].en : trackingFieldLabels[item.id].zh}</strong><small>{item.dataType}</small></span><Switch aria-label={en ? `Track ${trackingFieldLabels[item.id].en}` : `追踪${trackingFieldLabels[item.id].zh}`} disabled={!isHq || !enabled} checked={checked} onChange={(next) => setFields((current) => next ? [...current, item.id] : current.filter((field) => field !== item.id))} /></label>; })}</div><p>{en ? `${fields.length} of 20 fields selected. New settings affect future successful changes only.` : `已选择 ${fields.length}/20 个字段；新设置只影响之后成功保存的变更，不回填旧历史。`}</p>{isHq ? <Button theme="solid" onClick={() => updateDealHistoryTrackingSettings(enabled, fields)}>{en ? "Save Tracking Settings" : "保存追踪设置"}</Button> : <p>{en ? "Only HQ administrators can change this configuration." : "仅 HQ 管理员可修改此配置。"}</p>}</div></SideSection>;
}

const organizationAccessOptions = [{ value: "READ", label: "只读" }, { value: "EDIT", label: "读写" }];
const relatedAccessOptions = [{ value: "NONE", label: "无权限" }, ...organizationAccessOptions];

function DefaultOrganizationTeamSettings() {
  const { state, currentUser, getUserDefaultOrganizationTeamMembers, getSalesTeamRoles, addUserDefaultOrganizationTeamMember, updateUserDefaultOrganizationTeamMember, deleteUserDefaultOrganizationTeamMember, updateMyDefaultOrganizationTeamSettings, previewMyDefaultTeamForOrganizations, applyMyDefaultTeamToOrganizations } = useCrm();
  const [adding, setAdding] = useState(false);
  const members = getUserDefaultOrganizationTeamMembers(currentUser.id); const roles = getSalesTeamRoles();
  const eligibleUsers = state.users.filter((user) => user.id !== currentUser.id && user.status !== "INACTIVE" && (currentUser.role === "HQ_ADMIN" || user.distributorId === currentUser.distributorId || user.role === "HQ_ADMIN"));
  const names = (ids: string[]) => [...new Set(ids)].map((id) => state.users.find((user) => user.id === id)?.name || id).join("、") || "无";
  const updateExisting = () => { const preview = previewMyDefaultTeamForOrganizations(); const organizations = preview.organizationIds.map((id) => state.organizations.find((item) => item.id === id)?.name || id).join("、") || "无"; Modal.confirm({ title: "更新已有企业客户团队？", content: <div className="form-stack"><p>涉及 {preview.organizationIds.length} 个由你负责的企业；不会修改其他负责人或组织层级。</p><p><strong>企业列表：</strong>{organizations}</p><p><strong>新增成员：</strong>{names(preview.additions.map((item) => item.userId))}（{preview.additions.length} 条）</p><p><strong>更新角色或权限：</strong>{names(preview.updates.map((item) => item.userId))}（{preview.updates.length} 条）</p><p><strong>不可用并跳过：</strong>{names(preview.skippedUserIds)}</p></div>, okText: "确认更新", onOk: () => { applyMyDefaultTeamToOrganizations(); } }); };
  const columns = [
    { title: "员工", render: (_: unknown, member: (typeof members)[number]) => { const user = state.users.find((item) => item.id === member.userId); return <div><strong>{user?.name || member.userId}</strong><small className="table-secondary">{user?.email} · {user?.title}</small></div>; } },
    { title: "团队角色", render: (_: unknown, member: (typeof members)[number]) => <Select aria-label={`${member.userId} 默认企业团队角色`} value={member.teamRoleId} onChange={(value) => updateUserDefaultOrganizationTeamMember(member.id, { teamRoleId: String(value) })} optionList={roles.filter((role) => !role.isSystem && (role.isActive || role.id === member.teamRoleId)).map((role) => ({ value: role.id, label: `${role.name}${role.isActive ? "" : " · 已停用"}` }))} /> },
    { title: "企业访问", render: (_: unknown, member: (typeof members)[number]) => <Select value={member.organizationAccessLevel} onChange={(value) => updateUserDefaultOrganizationTeamMember(member.id, { organizationAccessLevel: String(value) as "READ" | "EDIT" })} optionList={organizationAccessOptions} /> },
    { title: "联系人访问", render: (_: unknown, member: (typeof members)[number]) => <Select value={member.contactAccessLevel} onChange={(value) => updateUserDefaultOrganizationTeamMember(member.id, { contactAccessLevel: String(value) as RelatedRecordAccessLevel })} optionList={relatedAccessOptions} /> },
    { title: "商机访问", render: (_: unknown, member: (typeof members)[number]) => <Select value={member.dealAccessLevel} onChange={(value) => updateUserDefaultOrganizationTeamMember(member.id, { dealAccessLevel: String(value) as RelatedRecordAccessLevel })} optionList={relatedAccessOptions} /> },
    { title: "操作", render: (_: unknown, member: (typeof members)[number]) => <Button size="small" type="danger" onClick={() => Modal.confirm({ title: "移除默认团队成员？", content: "不会修改已存在的企业客户团队。", okText: "移除", onOk: () => { deleteUserDefaultOrganizationTeamMember(member.id); } })}>移除</Button> },
  ];
  return <SideSection title="我的默认企业团队"><div className="default-deal-team-settings"><div className="settings-action-row"><div><strong>默认团队成员</strong><p>企业创建或负责人转交给你时可复用的内部协作团队。</p></div><Button theme="solid" onClick={() => setAdding(true)}>添加成员</Button></div>{members.length ? <Table rowKey="id" columns={columns} dataSource={members} pagination={false} scroll={{ x: 980 }} /> : <Empty title="暂无默认企业团队" description="添加内部员工并分别配置企业、联系人和商机访问级别。" />}<label className="settings-switch-row"><span><strong>自动应用默认企业团队</strong><small>当我创建企业或企业转交给我时应用；已有成员按用户去重更新。</small></span><Switch aria-label="自动应用默认企业团队" checked={Boolean(currentUser.autoAddDefaultOrganizationTeam)} onChange={updateMyDefaultOrganizationTeamSettings} /></label><div className="settings-action-row"><div><strong>更新已有企业</strong><p>执行前预览由你负责的企业、成员新增和权限更新。</p></div><Button disabled={!members.length} onClick={updateExisting}>更新已有企业</Button></div></div>{adding && <AddDefaultOrganizationTeamMemberSheet users={eligibleUsers} roles={roles.filter((role) => role.isActive && !role.isSystem)} existingUserIds={new Set(members.map((item) => item.userId))} onClose={() => setAdding(false)} onSave={(input) => { try { addUserDefaultOrganizationTeamMember(input); setAdding(false); } catch { /* Preserve form. */ } }} />}</SideSection>;
}

function AddDefaultOrganizationTeamMemberSheet({ users, roles, existingUserIds, onClose, onSave }: { users: DemoUser[]; roles: SalesTeamRole[]; existingUserIds: Set<string>; onClose: () => void; onSave: (input: { userId: string; teamRoleId: string; organizationAccessLevel: "READ" | "EDIT"; contactAccessLevel: RelatedRecordAccessLevel; dealAccessLevel: RelatedRecordAccessLevel }) => void }) {
  const available = users.filter((user) => !existingUserIds.has(user.id));
  const [form, setForm] = useState<{ userId: string; teamRoleId: string; organizationAccessLevel: "READ" | "EDIT"; contactAccessLevel: RelatedRecordAccessLevel; dealAccessLevel: RelatedRecordAccessLevel }>({ userId: available[0]?.id || "", teamRoleId: roles[0]?.id || "", organizationAccessLevel: "READ", contactAccessLevel: "NONE", dealAccessLevel: "NONE" });
  return <SideSheet visible title="添加默认企业客户团队成员" width={560} onCancel={onClose} footer={<div className="sheet-footer"><Button onClick={onClose}>取消</Button><Button theme="solid" disabled={!form.userId || !form.teamRoleId} onClick={() => onSave(form)}>添加</Button></div>}><div className="form-stack"><label>员工<Select filter aria-label="默认企业团队员工" value={form.userId} onChange={(value) => setForm((current) => ({ ...current, userId: String(value) }))} optionList={available.map((user) => ({ value: user.id, label: `${user.name} · ${user.email}` }))} /></label><label>团队角色<Select aria-label="默认企业团队角色" value={form.teamRoleId} onChange={(value) => setForm((current) => ({ ...current, teamRoleId: String(value) }))} optionList={roles.map((role) => ({ value: role.id, label: role.name }))} /></label><label>企业访问<Select aria-label="默认企业访问" value={form.organizationAccessLevel} onChange={(value) => setForm((current) => ({ ...current, organizationAccessLevel: String(value) as "READ" | "EDIT" }))} optionList={organizationAccessOptions} /></label><label>联系人访问<Select aria-label="默认联系人访问" value={form.contactAccessLevel} onChange={(value) => setForm((current) => ({ ...current, contactAccessLevel: String(value) as RelatedRecordAccessLevel }))} optionList={relatedAccessOptions} /></label><label>商机访问<Select aria-label="默认商机访问" value={form.dealAccessLevel} onChange={(value) => setForm((current) => ({ ...current, dealAccessLevel: String(value) as RelatedRecordAccessLevel }))} optionList={relatedAccessOptions} /></label></div></SideSheet>;
}

function DefaultDealTeamSettings() {
  const {
    state,
    currentUser,
    getUserDefaultDealTeamMembers,
    getSalesTeamRoles,
    addUserDefaultDealTeamMember,
    updateUserDefaultDealTeamMember,
    deleteUserDefaultDealTeamMember,
    updateMyDefaultDealTeamSettings,
    previewMyDefaultTeamForOpenDeals,
    applyMyDefaultTeamToOpenDeals,
  } = useCrm();
  const [adding, setAdding] = useState(false);
  const members = getUserDefaultDealTeamMembers(currentUser.id);
  const roles = getSalesTeamRoles();
  const roleOptions = roles.filter((role) => role.isActive && !role.isSystem);
  const eligibleUsers = state.users.filter(
    (user) =>
      user.id !== currentUser.id &&
      user.status !== "INACTIVE" &&
      (currentUser.role === "HQ_ADMIN" ||
        user.distributorId === currentUser.distributorId ||
        user.role === "HQ_ADMIN"),
  );
  const updateOpenDeals = () => {
    const preview = previewMyDefaultTeamForOpenDeals();
    const names = (userIds: string[]) => [...new Set(userIds)].map((id) => state.users.find((user) => user.id === id)?.name || id).join("、") || "无";
    Modal.confirm({
      title: "更新已有未关闭商机？",
      content: <div className="form-stack"><p>涉及 {preview.dealIds.length} 个未关闭商机；已关闭商机不会修改。</p><p><strong>新增成员：</strong>{names(preview.additions.map((item) => item.userId))}（{preview.additions.length} 条）</p><p><strong>更新角色或访问级别：</strong>{names(preview.updates.map((item) => item.userId))}（{preview.updates.length} 条）</p><p><strong>当前不可用并跳过：</strong>{names(preview.skippedUserIds)}</p></div>,
      okText: "确认更新",
      onOk: () => {
        applyMyDefaultTeamToOpenDeals();
      },
    });
  };
  const columns = [
    {
      title: "员工",
      render: (_: unknown, member: (typeof members)[number]) => {
        const user = state.users.find((item) => item.id === member.userId);
        return (
          <div>
            <strong>{user?.name || member.userId}</strong>
            <small className="table-secondary">
              {user?.email} · {user?.title}
            </small>
          </div>
        );
      },
    },
    {
      title: "团队角色",
      render: (_: unknown, member: (typeof members)[number]) => (
        <Select
          aria-label={`${member.userId} 默认团队角色`}
          value={member.teamRoleId}
          onChange={(value) =>
            updateUserDefaultDealTeamMember(member.id, {
              teamRoleId: String(value),
            })
          }
          optionList={roles
            .filter(
              (role) =>
                !role.isSystem &&
                (role.isActive || role.id === member.teamRoleId),
            )
            .map((role) => ({
              value: role.id,
              label: `${role.name}${role.isActive ? "" : " · 已停用"}`,
            }))}
        />
      ),
    },
    {
      title: "商机访问",
      render: (_: unknown, member: (typeof members)[number]) => (
        <Select
          aria-label={`${member.userId} 默认访问级别`}
          value={member.dealAccessLevel}
          onChange={(value) =>
            updateUserDefaultDealTeamMember(member.id, {
              dealAccessLevel: String(value) as "READ" | "EDIT",
            })
          }
          optionList={[
            { value: "READ", label: "只读" },
            { value: "EDIT", label: "读写" },
          ]}
        />
      ),
    },
    {
      title: "操作",
      width: 90,
      render: (_: unknown, member: (typeof members)[number]) => (
        <Button
          size="small"
          type="danger"
          onClick={() =>
            Modal.confirm({
              title: "移除默认团队成员？",
              content: "不会修改已存在的商机团队。",
              okText: "移除",
              onOk: () => {
                deleteUserDefaultDealTeamMember(member.id);
              },
            })
          }
        >
          移除
        </Button>
      ),
    },
  ];
  return (
    <SideSection title="我的默认商机团队">
      <div className="default-deal-team-settings">
        <div className="settings-action-row">
          <div>
            <strong>默认团队成员</strong>
            <p>创建或接手商机时可复用的常用内部协作团队。</p>
          </div>
          <Button theme="solid" onClick={() => setAdding(true)}>
            添加成员
          </Button>
        </div>
        {members.length ? (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={members}
            pagination={false}
            scroll={{ x: 720 }}
          />
        ) : (
          <Empty
            title="暂无默认商机团队"
            description="添加内部员工并配置团队角色和商机访问级别。"
          />
        )}
        <label className="settings-switch-row">
          <span>
            <strong>自动添加到我创建的商机</strong>
            <small>创建商机时按当前默认配置添加；已存在成员不会重复。</small>
          </span>
          <Switch
            aria-label="自动添加到我创建的商机"
            checked={Boolean(currentUser.autoAddDefaultDealTeamOnCreate)}
            onChange={(checked) =>
              updateMyDefaultDealTeamSettings({
                autoAddDefaultDealTeamOnCreate: checked,
                autoAddDefaultDealTeamOnTransfer: Boolean(
                  currentUser.autoAddDefaultDealTeamOnTransfer,
                ),
              })
            }
          />
        </label>
        <label className="settings-switch-row">
          <span>
            <strong>自动添加到转交给我的未关闭商机</strong>
            <small>仅在负责人转移时应用，不修改已关闭商机。</small>
          </span>
          <Switch
            aria-label="自动添加到转交给我的未关闭商机"
            checked={Boolean(currentUser.autoAddDefaultDealTeamOnTransfer)}
            onChange={(checked) =>
              updateMyDefaultDealTeamSettings({
                autoAddDefaultDealTeamOnCreate: Boolean(
                  currentUser.autoAddDefaultDealTeamOnCreate,
                ),
                autoAddDefaultDealTeamOnTransfer: checked,
              })
            }
          />
        </label>
        <div className="settings-action-row">
          <div>
            <strong>更新已有未关闭商机</strong>
            <p>执行前预览新增和更新数量，并要求二次确认。</p>
          </div>
          <Button disabled={!members.length} onClick={updateOpenDeals}>
            更新已有商机
          </Button>
        </div>
      </div>
      {adding && (
        <AddDefaultDealTeamMemberSheet
          users={eligibleUsers}
          roles={roleOptions}
          existingUserIds={new Set(members.map((item) => item.userId))}
          onClose={() => setAdding(false)}
          onSave={(input) => {
            try {
              addUserDefaultDealTeamMember(input);
              setAdding(false);
            } catch {
              /* Keep the sheet open after validation failure. */
            }
          }}
        />
      )}
    </SideSection>
  );
}

function AddDefaultDealTeamMemberSheet({
  users,
  roles,
  existingUserIds,
  onClose,
  onSave,
}: {
  users: DemoUser[];
  roles: SalesTeamRole[];
  existingUserIds: Set<string>;
  onClose: () => void;
  onSave: (input: {
    userId: string;
    teamRoleId: string;
    dealAccessLevel: "READ" | "EDIT";
  }) => void;
}) {
  const availableUsers = users.filter((user) => !existingUserIds.has(user.id));
  const [form, setForm] = useState({
    userId: "",
    teamRoleId: roles[0]?.id || "",
    dealAccessLevel: "READ" as "READ" | "EDIT",
  });
  return (
    <SideSheet
      visible
      title="添加默认商机团队成员"
      width={520}
      onCancel={onClose}
      footer={
        <div className="sheet-footer">
          <Button onClick={onClose}>取消</Button>
          <Button
            theme="solid"
            disabled={!form.userId || !form.teamRoleId}
            onClick={() => onSave(form)}
          >
            添加
          </Button>
        </div>
      }
    >
      <div className="form-stack">
        <label>
          内部员工
          <Select
            filter
            aria-label="默认团队员工"
            value={form.userId}
            onChange={(value) =>
              setForm((current) => ({ ...current, userId: String(value) }))
            }
            optionList={availableUsers.map((user) => ({
              value: user.id,
              label: `${user.name} · ${user.email}`,
            }))}
          />
        </label>
        <label>
          团队角色
          <Select
            aria-label="默认团队角色"
            value={form.teamRoleId}
            onChange={(value) =>
              setForm((current) => ({ ...current, teamRoleId: String(value) }))
            }
            optionList={roles.map((role) => ({
              value: role.id,
              label: role.name,
            }))}
          />
        </label>
        <label>
          商机访问
          <Select
            aria-label="默认团队访问级别"
            value={form.dealAccessLevel}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                dealAccessLevel: String(value) as "READ" | "EDIT",
              }))
            }
            optionList={[
              { value: "READ", label: "只读" },
              { value: "EDIT", label: "读写" },
            ]}
          />
        </label>
      </div>
    </SideSheet>
  );
}
