import { Button, Input, Modal, Select, TabPane, Table, Tabs, Tag } from "@/components/crm/ui";
import { Search as IconSearch } from "lucide-react";
import { useState } from "react";
import { DataList, DataValue, DetailWorkspace, EmptyBlock, PageHeader, SideSection, StatusTag, TableEntity } from "@/components/CrmUi";
import { useCrm } from "@/stores/crm-store";
import type { DemoUser, Distributor, UserRole } from "@/types/crm";
import { matchesSearch, navigate } from "@/utils/format";
import { buildCurrentDistributorMetrics } from "@/features/dashboard/dashboard-model";
import { canonicalDistributorCountry, distributorGeography, regionsForCountry } from "@/mock/distributor-geography";
import { Input as ShadcnInput } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select as ShadcnSelect, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function DistributorsPage({ id }: { id?: string }) { return id ? <DistributorDetail id={id} /> : <DistributorList />; }

function DistributorList() {
  const { state, currentUser, isHq, addDistributor, updateDistributor, deleteDistributor } = useCrm();
  const [keyword, setKeyword] = useState("");
  const [editing, setEditing] = useState<Distributor | "new" | null>(null);
  const now = Date.now();
  const metrics = (item: Distributor) => buildCurrentDistributorMetrics(state, currentUser, item.id, now);
  const columns = [{ title: "分销商", dataIndex: "name", width: 240, render: (_: unknown, item: Distributor) => <TableEntity name={item.name} detail={item.code} route={`distributors/${item.id}`} /> }, { title: "国家", dataIndex: "country" }, { title: "分销商经理", render: (_: unknown, item: Distributor) => state.users.find((user) => user.distributorId === item.id && user.role === "DISTRIBUTOR_MANAGER")?.name || "—" }, { title: "用户", render: (_: unknown, item: Distributor) => state.users.filter((user) => user.distributorId === item.id).length }, { title: "当前线索", render: (_: unknown, item: Distributor) => metrics(item).leads.length }, { title: "当前商机", render: (_: unknown, item: Distributor) => metrics(item).deals.length }, { title: "当前已成交商机", render: (_: unknown, item: Distributor) => metrics(item).wonDeals.length }, { title: "状态", dataIndex: "status", render: (value: Distributor["status"]) => <StatusTag value={value} label={value} /> }, ...(isHq ? [{ title: "操作", width: 150, render: (_: unknown, item: Distributor) => <div className="table-row-actions"><Button size="small" onClick={() => setEditing(item)}>编辑</Button><Button size="small" type="danger" onClick={() => Modal.confirm({ title: "删除分销商？", content: `将删除 ${item.name}。仍关联用户或业务记录的分销商不会被删除。`, okText: "删除", onOk: () => { deleteDistributor(item.id); } })}>删除</Button></div> }] : [])];
  const rows = state.distributors.filter((item) => item.id !== "dist-hq" && (isHq || item.id === currentUser.distributorId) && matchesSearch(keyword, item, state.users.filter((user) => user.distributorId === item.id), metrics(item)));
  return <div className="page"><PageHeader title="Distributors" description="当前渠道存量，不受概览页面创建期筛选影响；已知未来记录不纳入。" actions={isHq && <Button theme="solid" onClick={() => setEditing("new")}>新增分销商</Button>} /><section className="data-surface"><div className="table-toolbar"><Input prefix={<IconSearch />} value={keyword} onChange={setKeyword} showClear placeholder="搜索全部分销商字段" /></div><Table rowKey="id" columns={columns} dataSource={rows} pagination={false} /></section>{editing && <DistributorModal distributor={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSave={(input) => { if (editing === "new") { try { addDistributor(input); setEditing(null); } catch { /* Store reports validation errors. */ } } else if (updateDistributor(editing.id, input)) setEditing(null); }} />}</div>;
}

function DistributorModal({ distributor, onClose, onSave }: { distributor?: Distributor; onClose: () => void; onSave: (input: Omit<Distributor, "id">) => void }) {
  const [form, setForm] = useState<Omit<Distributor, "id">>(distributor ? { name: distributor.name, code: distributor.code, country: canonicalDistributorCountry(distributor.country), region: distributor.region, status: distributor.status } : { name: "", code: "", country: "", region: "", status: "ACTIVE" });
  const regions = regionsForCountry(form.country);
  const valid = Boolean(form.name.trim() && form.code.trim() && form.country && form.region);
  return <Modal visible title={distributor ? "编辑分销商" : "新增分销商"} okText={distributor ? "保存" : "创建"} okButtonProps={{ disabled: !valid }} onCancel={onClose} onOk={() => onSave(form)}>
    <div className="form-stack distributor-create-form">
      <div className="distributor-form-field"><Label htmlFor="distributor-name">分销商名称</Label><ShadcnInput id="distributor-name" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></div>
      <div className="distributor-form-field"><Label htmlFor="distributor-code">分销商代码</Label><ShadcnInput id="distributor-code" value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} /></div>
      <div className="distributor-form-field"><Label id="distributor-country-label">国家</Label><ShadcnSelect value={form.country} onValueChange={(country) => setForm((current) => ({ ...current, country, region: "" }))}><SelectTrigger className="w-full" aria-labelledby="distributor-country-label"><SelectValue placeholder="选择国家" /></SelectTrigger><SelectContent>{distributorGeography.map((item) => <SelectItem key={item.country} value={item.country}>{item.country}</SelectItem>)}</SelectContent></ShadcnSelect></div>
      <div className="distributor-form-field"><Label id="distributor-region-label">区域</Label><ShadcnSelect value={form.region} disabled={!form.country} onValueChange={(region) => setForm((current) => ({ ...current, region }))}><SelectTrigger className="w-full" aria-labelledby="distributor-region-label"><SelectValue placeholder={form.country ? "选择区域" : "请先选择国家"} /></SelectTrigger><SelectContent>{regions.map((region) => <SelectItem key={region} value={region}>{region}</SelectItem>)}</SelectContent></ShadcnSelect></div>
      <div className="distributor-form-field"><Label id="distributor-status-label">状态</Label><ShadcnSelect value={form.status} onValueChange={(status) => setForm((current) => ({ ...current, status: status as Distributor["status"] }))}><SelectTrigger className="w-full" aria-labelledby="distributor-status-label"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ACTIVE">ACTIVE</SelectItem><SelectItem value="INACTIVE">INACTIVE</SelectItem></SelectContent></ShadcnSelect></div>
    </div>
  </Modal>;
}

function DistributorDetail({ id }: { id: string }) {
  const { state, currentUser, isHq } = useCrm(); const item = state.distributors.find((distributor) => distributor.id === id && (isHq || distributor.id === currentUser.distributorId)); if (!item) return <div className="page"><EmptyBlock title="分销商不存在或不在当前授权范围" action={() => navigate("distributors")} /></div>;
  const metrics = buildCurrentDistributorMetrics(state, currentUser, id, Date.now());
  const users = state.users.filter((user) => user.distributorId === id); const { leads, deals } = metrics; const products = state.products.map((product) => ({ product, count: deals.filter((deal) => deal.productId === product.id).length }));
  const rows = (items: Array<{ id: string; name: string }>, route: string) => <div className="related-list">{items.map((current) => <a key={current.id} href={`#${route}/${current.id}`}>{current.name}</a>)}</div>;
  return <DetailWorkspace eyebrow="Management / Distributors" title={<DataValue value={item.name} />} subtitle={`${item.country} · ${item.code}`} backRoute="distributors" tags={<StatusTag value={item.status} label={item.status} />} tabs={<Tabs className="record-tabs">
    <TabPane tab="Overview" itemKey="overview"><div className="metric-strip"><div><span>当前 Users</span><strong>{users.length}</strong></div><div><span>当前 Leads</span><strong>{leads.length}</strong></div><div><span>当前 Open Deals</span><strong>{metrics.openDeals.length}</strong></div><div><span>当前 Won Deals</span><strong>{metrics.wonDeals.length}</strong></div></div></TabPane>
    <TabPane tab="Users" itemKey="users"><div className="related-list">{users.map((user) => <span key={user.id}>{user.name} · {user.title}</span>)}</div></TabPane>
    <TabPane tab="Leads" itemKey="leads">{rows(leads, "leads")}</TabPane><TabPane tab="Deals" itemKey="deals">{rows(deals, "deals")}</TabPane>
    <TabPane tab="Products / Interests" itemKey="products"><div className="related-list">{products.map(({ product, count }) => <span key={product.id}>{product.name}<Tag size="small">{count} Deals</Tag></span>)}</div></TabPane>
    <TabPane tab="Performance" itemKey="performance"><section className="data-panel"><PageHeader title="Performance" description="当前存量，截至当前；不受概览创建期筛选影响。缺失创建时间保留当前口径，已知未来记录排除。" /><DataList rows={[["当前 Lead → Deal", metrics.conversionRate], ["当前已结案 Deal Win Rate", metrics.winRate], ["当前转换数据待核验", String(metrics.conversion.conflicts.length)]]} /><p>转化：双向关联唯一且分销商一致的 Lead / 当前全部 Lead；胜率：WON / (WON + LOST)。分母为 0 显示 —。</p></section></TabPane>
  </Tabs>} sidebar={<SideSection title="Distributor"><DataList rows={[["Code", item.code], ["Country", item.country], ["Region", item.region], ["Manager", users.find((user) => user.role === "DISTRIBUTOR_MANAGER")?.name]]} /></SideSection>} />;
}

export function UsersPage() {
  const { state, currentUser, isHq, addUser, updateUser, deleteUser } = useCrm();
  const [keyword, setKeyword] = useState("");
  const [editing, setEditing] = useState<DemoUser | "new" | null>(null);
  const managedUsers = state.users.filter((user) => isHq || user.distributorId === currentUser.distributorId);
  const rows = managedUsers.filter((user) => matchesSearch(keyword, user, state.distributors.find((item) => item.id === user.distributorId)));
  const columns = [
    { title: "User", dataIndex: "name", render: (_: unknown, user: DemoUser) => <TableEntity name={user.name} detail={user.email} /> },
    { title: "Role", dataIndex: "role", render: (value: string) => <Tag>{value.replaceAll("_", " ")}</Tag> },
    { title: "Title", dataIndex: "title" },
    { title: "Distributor", dataIndex: "distributorId", render: (value: string) => state.distributors.find((item) => item.id === value)?.name },
    { title: "状态", dataIndex: "status", render: (value: DemoUser["status"]) => <StatusTag value={value || "ACTIVE"} label={value === "INACTIVE" ? "INACTIVE" : "ACTIVE"} /> },
    { title: "操作", width: 150, render: (_: unknown, user: DemoUser) => <div className="table-row-actions"><Button size="small" onClick={() => setEditing(user)}>编辑</Button><Button size="small" type="danger" disabled={user.id === currentUser.id} onClick={() => Modal.confirm({ title: "删除用户？", content: `将删除 ${user.name}。仍被业务记录引用的用户不会被删除。`, okText: "删除", onOk: () => { deleteUser(user.id); } })}>删除</Button></div> },
  ];
  return <div className="page">
    <PageHeader title="Users" description="Demo User 与角色范围。切换身份后，全应用数据范围同步变化。" actions={<Button theme="solid" onClick={() => setEditing("new")}>新增用户</Button>} />
    <section className="data-surface"><div className="table-toolbar"><Input prefix={<IconSearch />} value={keyword} onChange={setKeyword} showClear placeholder="搜索全部用户字段" /></div><Table rowKey="id" columns={columns} dataSource={rows} pagination={{ pageSize: 10 }} /></section>
    {editing && <UserModal user={editing === "new" ? undefined : editing} currentUser={currentUser} isHq={isHq} distributors={state.distributors} onClose={() => setEditing(null)} onCreate={(input) => { try { addUser(input); setEditing(null); } catch { /* Store already reports the validation error. */ } }} onUpdate={(userId, patch) => { if (updateUser(userId, patch)) setEditing(null); }} />}
  </div>;
}

function UserModal({ user, currentUser, isHq, distributors, onClose, onCreate, onUpdate }: {
  user?: DemoUser;
  currentUser: DemoUser;
  isHq: boolean;
  distributors: Distributor[];
  onClose: () => void;
  onCreate: (input: Omit<DemoUser, "id">) => void;
  onUpdate: (userId: string, patch: Partial<DemoUser>) => void;
}) {
  const defaultDistributorId = isHq ? distributors.find((item) => item.id !== "dist-hq")?.id || currentUser.distributorId : currentUser.distributorId;
  const [form, setForm] = useState<Omit<DemoUser, "id">>(() => user ? { name: user.name, email: user.email, role: user.role, distributorId: user.distributorId, title: user.title, avatarColor: user.avatarColor, status: user.status || "ACTIVE", autoAddDefaultDealTeamOnCreate: user.autoAddDefaultDealTeamOnCreate, autoAddDefaultDealTeamOnTransfer: user.autoAddDefaultDealTeamOnTransfer } : { name: "", email: "", role: "DISTRIBUTOR_SALES", distributorId: defaultDistributorId, title: "", avatarColor: "green", status: "ACTIVE", autoAddDefaultDealTeamOnCreate: false, autoAddDefaultDealTeamOnTransfer: false });
  const roleOptions: UserRole[] = isHq ? ["HQ_ADMIN", "DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES", "VIEWER"] : ["DISTRIBUTOR_MANAGER", "DISTRIBUTOR_SALES", "VIEWER"];
  const distributorOptions = distributors.filter((item) => isHq ? (form.role === "HQ_ADMIN" ? item.id === "dist-hq" : item.id !== "dist-hq") : item.id === currentUser.distributorId);
  const setRole = (role: UserRole) => setForm((current) => ({ ...current, role, distributorId: role === "HQ_ADMIN" ? "dist-hq" : current.distributorId === "dist-hq" ? defaultDistributorId : current.distributorId }));
  const valid = Boolean(form.name.trim() && form.email.trim() && form.title.trim() && form.distributorId);
  return <Modal visible title={user ? "编辑用户" : "新增用户"} okText={user ? "保存" : "创建"} okButtonProps={{ disabled: !valid }} onCancel={onClose} onOk={() => user ? onUpdate(user.id, form) : onCreate(form)}>
    <div className="form-stack">
      <label>姓名<Input value={form.name} onChange={(name) => setForm((current) => ({ ...current, name }))} /></label>
      <label>Email<Input value={form.email} onChange={(email) => setForm((current) => ({ ...current, email }))} /></label>
      <label>职位<Input value={form.title} onChange={(title) => setForm((current) => ({ ...current, title }))} /></label>
      <label>角色<Select value={form.role} onChange={(value) => setRole(String(value) as UserRole)} optionList={roleOptions.map((role) => ({ value: role, label: role.replaceAll("_", " ") }))} /></label>
      <label>所属分销商<Select value={form.distributorId} disabled={!isHq} onChange={(value) => setForm((current) => ({ ...current, distributorId: String(value) }))} optionList={distributorOptions.map((item) => ({ value: item.id, label: item.name }))} /></label>
      <label>状态<Select value={form.status || "ACTIVE"} disabled={user?.id === currentUser.id} onChange={(value) => setForm((current) => ({ ...current, status: String(value) as DemoUser["status"] }))} optionList={[{ value: "ACTIVE", label: "ACTIVE" }, { value: "INACTIVE", label: "INACTIVE" }]} /></label>
    </div>
  </Modal>;
}
