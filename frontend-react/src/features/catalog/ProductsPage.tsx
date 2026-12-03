import { useMemo, useState, type ReactNode } from "react";
import { Button, Input, Modal, Select, Table, Tag, TextArea } from "@/components/crm/ui";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BellRing, Boxes, Plus as IconPlus, Search as IconSearch, Settings2 } from "lucide-react";
import { DataList, DataValue, DetailWorkspace, FormSideSheet, PageHeader, SideSection, StatusTag, SummaryStrip, TableEntity } from "@/components/CrmUi";
import { normalizeProduct } from "@/stores/crm-model";
import { useCrm } from "@/stores/crm-store";
import type { CustomerSubscription, Product, ProductBillingCycle, ProductCustomFieldDefinition, ProductCustomValue, ProductDeliveryModel, ProductPlan, ProductPricingMode, RenewalStage } from "@/types/crm";
import { date, matchesSearch, uid } from "@/utils/format";
import { getActiveLocale } from "@/i18n/locale";
import { ProductCreateWizard } from "@/features/catalog/ProductCreateWizard";
import { CustomerSubscriptionsPanel } from "@/features/catalog/CustomerSubscriptionsPanel";

const deliveryOptions = [
  { value: "SAAS", label: "SaaS" },
  { value: "LICENSE", label: "License" },
  { value: "SERVICE", label: "Service" },
  { value: "HYBRID", label: "Hybrid" },
];
const billingOptions = [
  { value: "FREE", label: "Free" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "ANNUAL", label: "Annual" },
  { value: "ONE_TIME", label: "One-time" },
  { value: "CUSTOM", label: "Custom" },
];
const pricingOptions = [
  { value: "FIXED", label: "Fixed Price" },
  { value: "CONTACT", label: "Contact for Quote" },
];
const fieldTypeOptions = [
  { value: "TEXT", label: "Text" },
  { value: "NUMBER", label: "Number" },
  { value: "BOOLEAN", label: "Yes / No" },
  { value: "SELECT", label: "Select" },
];
const renewalStageOptions = [
  { value: "NOT_STARTED", label: "未开始" },
  { value: "CONTACTED", label: "已联系" },
  { value: "PROPOSAL", label: "已提案" },
  { value: "RENEWED", label: "已续费" },
  { value: "NOT_RENEWING", label: "不续费" },
];

const daysUntil = (value?: string) => value ? Math.ceil((Date.parse(value) - Date.now()) / 86_400_000) : Number.POSITIVE_INFINITY;
const renewalState = (item: CustomerSubscription) => item.status !== "ACTIVE" ? item.status : daysUntil(item.expiresAt) < 0 ? "EXPIRED" : daysUntil(item.expiresAt) <= 30 ? "DUE_SOON" : "ACTIVE";
const renewalLabels: Record<string, string> = { ACTIVE: "有效", DUE_SOON: "即将到期", EXPIRED: "已到期", SUSPENDED: "已暂停", CANCELED: "已取消" };
const formatMoney = (plan: ProductPlan) => plan.pricingMode === "CONTACT" ? "Contact for Quote" : new Intl.NumberFormat(getActiveLocale(), { style: "currency", currency: plan.currency, maximumFractionDigits: 2 }).format(plan.unitPrice || 0);
const productDemoZh: Record<string, string> = {
  "AR Creation Platform": "AR 创作平台", "3D Commerce Viewer": "3D 电商展示器", "AI Content Workspace": "AI 内容工作台",
  SAAS: "软件订阅", LICENSE: "授权许可", SERVICE: "专业服务", HYBRID: "混合交付",
  "No-code WebAR creation, publishing and developer-integration platform.": "无代码 WebAR 创作、发布与开发接入平台。",
  "High-fidelity 3D product visualization for commerce.": "面向电商的高保真 3D 产品展示。", "AI-assisted spatial content production workspace.": "AI 辅助的空间内容生产工作台。",
  Basic: "基础版", Personal: "个人版", Advanced: "高级版", Enterprise: "企业版", Growth: "成长版", Team: "团队版",
  "Personal learning and research": "个人学习与研究", "Individual AR creators": "个人 AR 创作者", "Commercial no-code projects": "商业无代码项目", "Enterprise commercial projects": "企业商业项目",
  "Growing commerce teams": "成长型电商团队", "Multi-brand commerce organizations": "多品牌电商组织", "Creative production teams": "创意生产团队", "Global content operations": "全球内容运营团队",
  "Scene Quota": "场景配额", "Recognition Quota": "识别次数", "Scene Concurrency": "场景并发", "Watermark Policy": "水印策略", "Support Level": "支持等级",
  "Authorized Domains": "授权域名", "Published Model Quota": "已发布模型配额", "Commerce Analytics": "电商分析", "Included Seats": "包含席位", "AI Generation Credits": "AI 生成额度", "Brand Review Workflow": "品牌审核流程",
  "Usage Limits": "使用限制", Performance: "性能", "Commercial Rights": "商业权益", Service: "服务", Deployment: "部署", Capabilities: "能力", Workspace: "工作区", Workflow: "工作流", "Product Specifications": "产品规格",
  Included: "包含", Partial: "部分", "Add-on Removal": "可加购去除", Community: "社区支持", "72-hour Email": "72 小时邮件支持", "48-hour Email": "48 小时邮件支持", "Dedicated 1:1": "专属一对一支持",
  scenes: "个场景", "successful recognitions/year": "次成功识别/年", domains: "个域名", models: "个模型", seats: "个席位", "credits/month": "点/月", Yes: "是", No: "否", Unlimited: "不限",
};
const productText = (value: string) => getActiveLocale() === "zh-CN" ? productDemoZh[value] || value : value;

export function ProductsPage({ id }: { id?: string }) {
  if (id === "renewals") return <ProductList view="renewals" />;
  if (id === "subscriptions") return <ProductList view="subscriptions" />;
  return id ? <ProductDetail id={id} /> : <ProductList view="catalog" />;
}

function ProductList({ view }: { view: "catalog" | "renewals" | "subscriptions" }) {
  const { state, currentUser, isHq, updateProduct, createRenewalTask, getCustomerSubscriptions } = useCrm();
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [brand, setBrand] = useState("ALL");
  const [category, setCategory] = useState("ALL");
  const [delivery, setDelivery] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const products = state.products.map(normalizeProduct);
  const subscriptions = getCustomerSubscriptions();
  const visibleProducts = products.filter((product) =>
    (brand === "ALL" || product.brand === brand) && (category === "ALL" || product.category === category) && (delivery === "ALL" || product.deliveryModel === delivery) && (status === "ALL" || product.status === status) && matchesSearch(
      keyword,
      product,
      subscriptions.filter((item) => item.productId === product.id),
    ),
  );
  const renewalAlerts = subscriptions.filter((item) => item.status === "ACTIVE" && item.renewalStage !== "RENEWED" && daysUntil(item.expiresAt) <= 30).sort((a, b) => (a.expiresAt || "").localeCompare(b.expiresAt || ""));
  const columns = [
    { title: "品牌 / 产品", dataIndex: "name", width: 260, render: (_: unknown, product: Product) => <TableEntity name={product.name} detail={`${product.brand} · ${product.code}`} route={`products/${product.id}`} /> },
    { title: "类别", dataIndex: "category", width: 190, render: (value: string, product: Product) => <div><strong>{productText(value)}</strong><small className="block text-muted-foreground">{productText(product.deliveryModel)} · {product.market}</small></div> },
    { title: "有效版本", dataIndex: "plans", width: 110, render: (plans: ProductPlan[]) => plans.filter((item) => item.status === "ACTIVE").length },
    { title: "附加能力", dataIndex: "capabilities", width: 110, render: (items: Product["capabilities"]) => items.filter((item) => item.enabled).length },
    { title: "状态", dataIndex: "status", width: 100, render: (value: Product["status"]) => <StatusTag value={value} label={value} /> },
    { title: "最后更新", dataIndex: "lastModifiedAt", width: 130, render: (value: string | undefined) => value ? date(value) : "—" },
    ...(isHq ? [{ title: "操作", width: 120, render: (_: unknown, product: Product) => <Button size="small" type="tertiary" onClick={() => updateProduct(product.id, { status: product.status === "ACTIVE" ? "DISABLED" : "ACTIVE" })}>{product.status === "ACTIVE" ? "停用" : product.status === "DRAFT" ? "发布" : "重新启用"}</Button> }] : []),
  ];
  const alertColumns = [
    { title: "客户", render: (_: unknown, item: CustomerSubscription) => { const organization = state.organizations.find((value) => value.id === item.organizationId); const contact = state.contacts.find((value) => value.id === item.contactId); return <TableEntity name={organization?.name || contact?.name || "—"} detail={contact?.name} route={organization ? `organizations/${organization.id}` : `contacts/${contact?.id}`} />; } },
    { title: "产品版本", render: (_: unknown, item: CustomerSubscription) => { const product = products.find((value) => value.id === item.productId); return `${product?.name || "—"} · ${productText(product?.plans.find((plan) => plan.id === item.planId)?.name || "—")}`; } },
    { title: "到期日期", dataIndex: "expiresAt", width: 150, render: (value: string | undefined, item: CustomerSubscription) => <div><strong>{value ? date(value) : "永久 / 未设置"}</strong>{value && <small className="block text-muted-foreground">{getActiveLocale() === "en-US" ? daysUntil(value) < 0 ? `Overdue by ${Math.abs(daysUntil(value))} days` : `${daysUntil(value)} days remaining` : daysUntil(value) < 0 ? `已逾期 ${Math.abs(daysUntil(value))} 天` : `剩余 ${daysUntil(value)} 天`}</small>}{renewalState(item) === "EXPIRED" && <Tag color="red" size="small">已到期</Tag>}</div> },
    { title: "续费阶段", dataIndex: "renewalStage", width: 130, render: (value: RenewalStage) => renewalStageOptions.find((item) => item.value === value)?.label || value },
    { title: "负责人", dataIndex: "ownerId", width: 120, render: (value: string) => state.users.find((user) => user.id === value)?.name || "—" },
    { title: "操作", width: 160, render: (_: unknown, item: CustomerSubscription) => { const taskExists = state.tasks.some((task) => task.status === "OPEN" && task.description.includes(`Renewal subscription: ${item.id}`)); const readOnly = currentUser.role === "VIEWER"; return <Button size="small" disabled={taskExists || readOnly} title={readOnly ? "当前角色为只读" : undefined} onClick={() => createRenewalTask(item.id)}>{taskExists ? "已创建跟进任务" : "创建续费任务"}</Button>; } },
  ];
  if (view === "renewals") return <div className="page">
    <PageHeader title="续费提醒" description="查看当前授权范围内到期前 30 天或已到期、且尚未完成续费的客户订阅。" />
    <SummaryStrip items={[{ label: "需跟进", value: renewalAlerts.length }, { label: "已到期", value: renewalAlerts.filter((item) => renewalState(item) === "EXPIRED").length }, { label: "30 天内到期", value: renewalAlerts.filter((item) => renewalState(item) === "DUE_SOON").length }]} />
    <section className="data-surface"><Table rowKey="id" columns={alertColumns} dataSource={renewalAlerts} pagination={{ pageSize: 10 }} empty={<div className="p-6 text-center text-muted-foreground">当前没有需要跟进的续费记录</div>} /></section>
  </div>;
  if (view === "subscriptions") return <div className="page">
    <PageHeader title="客户订阅" description="按当前角色和分销商权限查看客户的产品版本、服务周期与续费状态。" />
    <CustomerSubscriptionsPanel subscriptions={subscriptions} />
  </div>;
  return <div className="page">
    <PageHeader title="产品" description="统一管理产品主档、可售版本与产品专属字段。" actions={isHq && <Button theme="solid" icon={<IconPlus />} onClick={() => setOpen(true)}>创建产品</Button>} />
    <SummaryStrip items={[{ label: "产品", value: products.length }, { label: "可售版本", value: products.flatMap((item) => item.plans).filter((item) => item.status === "ACTIVE").length }, { label: "有效客户订阅", value: subscriptions.filter((item) => item.status === "ACTIVE" && daysUntil(item.expiresAt) >= 0).length }, { label: "30 天内需跟进", value: renewalAlerts.length }]} />
    <section className="data-surface"><div className="table-toolbar"><Input prefix={<IconSearch />} value={keyword} onChange={setKeyword} showClear placeholder="搜索全部产品字段" /><Select aria-label="筛选品牌" value={brand} onChange={(value) => setBrand(String(value))} optionList={[{ value: "ALL", label: "全部品牌" }, ...[...new Set(products.map((item) => item.brand))].map((value) => ({ value, label: value }))]} /><Select aria-label="筛选类别" value={category} onChange={(value) => setCategory(String(value))} optionList={[{ value: "ALL", label: "全部类别" }, ...[...new Set(products.map((item) => item.category))].map((value) => ({ value, label: productText(value) }))]} /><Select aria-label="筛选交付模式" value={delivery} onChange={(value) => setDelivery(String(value))} optionList={[{ value: "ALL", label: "全部交付模式" }, ...deliveryOptions]} /><Select aria-label="筛选产品状态" value={status} onChange={(value) => setStatus(String(value))} optionList={[{ value: "ALL", label: "全部状态" }, { value: "DRAFT", label: "DRAFT" }, { value: "ACTIVE", label: "ACTIVE" }, { value: "DISABLED", label: "DISABLED" }]} /></div><Table rowKey="id" columns={columns} dataSource={visibleProducts} pagination={{ pageSize: 10 }} /></section>
    <ProductCreateWizard open={open} onClose={() => setOpen(false)} onCreated={(product) => { setOpen(false); window.location.hash = `products/${product.id}`; }} />
  </div>;
}

function RequiredField({ id, label, value, invalid, onChange }: { id: string; label: string; value: string; invalid: boolean; onChange: (value: string) => void }) {
  return <Field data-invalid={invalid}><FieldLabel htmlFor={id}>{label}</FieldLabel><Input id={id} aria-invalid={invalid} value={value} onChange={onChange} /><FieldError>{invalid ? `请输入${label}` : undefined}</FieldError></Field>;
}

function ProductDetail({ id }: { id: string }) {
  const { state, currentUser, isHq, updateProduct, getProductAudits, addCustomerSubscription, selectSubscriptionsByProductId } = useCrm();
  const rawProduct = state.products.find((item) => item.id === id);
  const [editOpen, setEditOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<ProductPlan>();
  const [fieldOpen, setFieldOpen] = useState(false);
  const [subscriptionOpen, setSubscriptionOpen] = useState(false);
  const [newCapability, setNewCapability] = useState("");
  if (!rawProduct) return null;
  const product = normalizeProduct(rawProduct);
  const subscriptions = selectSubscriptionsByProductId(product.id);
  const audits = getProductAudits(product.id);
  const savePlan = (plan: ProductPlan) => {
    const plans = product.plans.some((item) => item.id === plan.id) ? product.plans.map((item) => item.id === plan.id ? plan : item) : [...product.plans, plan];
    if (updateProduct(product.id, { plans })) { setPlanOpen(false); setEditingPlan(undefined); }
  };
  const deletePlan = (plan: ProductPlan) => {
    if (subscriptions.some((item) => item.planId === plan.id)) return;
    Modal.confirm({ title: "删除销售版本？", content: `将删除 ${plan.name}（${plan.code}）。此操作不会删除产品。`, okText: "删除", onOk: () => { updateProduct(product.id, { plans: product.plans.filter((item) => item.id !== plan.id) }); } });
  };
  const addCapability = () => { if (!newCapability.trim()) return; const code = newCapability.trim().replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").toUpperCase(); updateProduct(product.id, { capabilities: [...product.capabilities, { id: uid("cap"), code, name: newCapability.trim(), description: `${newCapability.trim()} capability`, enabled: true }] }); setNewCapability(""); };
  return <>
    <DetailWorkspace
      eyebrow="销售 / 产品"
      title={<DataValue value={product.name} />}
      subtitle={`${product.brand} · ${productText(product.category)} · ${product.code}`}
      backRoute="products"
      tags={<StatusTag value={product.status} label={product.status} />}
      actions={isHq && <><Button onClick={() => setEditOpen(true)}>编辑产品</Button><Button onClick={() => updateProduct(product.id, { status: product.status === "ACTIVE" ? "DISABLED" : "ACTIVE" })}>{product.status === "ACTIVE" ? "停用产品" : product.status === "DRAFT" ? "发布产品" : "重新启用"}</Button></>}
      summary={<SummaryStrip items={[{ label: "品牌", value: product.brand }, { label: "产品编码", value: product.code }, { label: "可售版本", value: product.plans.filter((item) => item.status === "ACTIVE").length }, { label: "客户订阅", value: subscriptions.length }]} />}
      tabs={<Tabs defaultValue="overview" className="record-tabs"><TabsList variant="line"><TabsTrigger value="overview">概览</TabsTrigger><TabsTrigger value="plans">版本与目录价</TabsTrigger><TabsTrigger value="fields">产品规格</TabsTrigger><TabsTrigger value="addons">附加能力</TabsTrigger><TabsTrigger value="subscriptions">客户订阅</TabsTrigger></TabsList>
        <TabsContent value="overview"><div className="space-y-4"><section className="data-panel p-5"><PageHeader title="通用产品字段" description="所有品牌和产品共用的主档结构。" /><DataList rows={[["品牌", product.brand], ["产品名称", product.name], ["产品编码", product.code], ["类别", productText(product.category)], ["交付模式", productText(product.deliveryModel)], ["销售市场", product.market], ["说明", productText(product.description) || "—"]]} /></section><section className="data-panel p-5"><PageHeader title="产品变更记录" description="记录产品发布、状态变化以及销售版本维护。" /><DataList rows={audits.slice(0, 8).map((item) => [`${date(item.createdAt)} · ${item.action}`, item.detail])} /></section></div></TabsContent>
        <TabsContent value="plans"><section className="data-panel p-5"><PageHeader title="销售版本与目录价" description="目录价仅属于产品版本，不进入商机金额字段。" actions={isHq && <Button icon={<IconPlus />} onClick={() => { setEditingPlan(undefined); setPlanOpen(true); }}>新增版本</Button>} /><div className="grid gap-3 md:grid-cols-2">{product.plans.map((plan) => <PlanCard key={plan.id} product={product} plan={plan} canManage={isHq} referenced={subscriptions.some((item) => item.planId === plan.id)} onEdit={() => { setEditingPlan(plan); setPlanOpen(true); }} onToggle={() => updateProduct(product.id, { plans: product.plans.map((item) => item.id === plan.id ? { ...item, status: item.status === "ACTIVE" ? "DISABLED" : "ACTIVE" } : item) })} onDelete={() => deletePlan(plan)} />)}{product.plans.length === 0 && <EmptyCard icon={<Boxes />} text="尚未配置销售版本" />}</div></section></TabsContent>
        <TabsContent value="addons"><section className="data-panel p-5"><PageHeader title="附加能力" description="可随产品版本选择的扩展能力。" actions={isHq && <div className="inline-create"><Input aria-label="新增附加能力" value={newCapability} onChange={setNewCapability} placeholder="新增附加能力" /><Button icon={<IconPlus />} onClick={addCapability}>添加</Button></div>} /><div className="capability-grid">{product.capabilities.map((capability) => <article key={capability.id}><div><strong>{capability.name}</strong><p>{capability.code} · {capability.description}</p></div><Tag color={capability.enabled ? "green" : "grey"}>{capability.enabled ? "已启用" : "已停用"}</Tag>{isHq && <Button size="small" onClick={() => updateProduct(product.id, { capabilities: product.capabilities.map((item) => item.id === capability.id ? { ...item, enabled: !item.enabled } : item) })}>{capability.enabled ? "停用" : "启用"}</Button>}</article>)}</div></section></TabsContent>
        <TabsContent value="fields"><section className="data-panel p-5"><PageHeader title="产品规格" description="规格定义只属于当前产品；销售版本按定义保存自己的规格值。" actions={isHq && <Button icon={<Settings2 />} onClick={() => setFieldOpen(true)}>新增规格</Button>} /><div className="grid gap-3 md:grid-cols-2">{product.customFields.map((field) => <Card key={field.id} className="gap-0 shadow-none"><CardHeader><CardTitle className="text-sm">{productText(field.label)}</CardTitle><CardDescription>{productText(field.group)} · {field.key}</CardDescription></CardHeader><CardContent className="flex flex-wrap gap-2"><Tag size="small">{field.type}</Tag>{field.unit && <Tag size="small">{productText(field.unit)}</Tag>}<Tag size="small" color={field.required ? "amber" : "grey"}>{field.required ? "必填" : "可选"}</Tag>{field.options.map((option) => <Tag size="small" key={option}>{productText(option)}</Tag>)}</CardContent></Card>)}{product.customFields.length === 0 && <EmptyCard icon={<Settings2 />} text="当前产品还没有规格字段" />}</div></section></TabsContent>
        <TabsContent value="subscriptions"><div className="space-y-4"><section className="data-panel p-5"><PageHeader title="客户订阅与续费" description="记录产品、版本、Add-ons、服务周期、来源商机和续费阶段。" actions={isHq && product.status === "ACTIVE" && <Button icon={<IconPlus />} onClick={() => setSubscriptionOpen(true)}>记录客户购买</Button>} /></section><CustomerSubscriptionsPanel subscriptions={subscriptions} title="购买该产品的客户订阅" titleVariant="product" showFilters={false} /></div></TabsContent>
      </Tabs>}
      sidebar={<><SideSection title="产品"><DataList rows={[["品牌", product.brand], ["类别", productText(product.category)], ["交付模式", productText(product.deliveryModel)], ["市场", product.market], ["状态", product.status]]} /></SideSection><SideSection title="商业使用"><DataList rows={[["销售版本", product.plans.length], ["自定义字段", product.customFields.length], ["Add-ons", product.capabilities.length], ["关联商机", state.deals.filter((deal) => deal.productId === product.id).length], ["客户订阅", subscriptions.length]]} /></SideSection></>}
    />
    <ProductEditSheet product={product} open={editOpen} onClose={() => setEditOpen(false)} onSave={(patch) => { if (updateProduct(product.id, patch)) setEditOpen(false); }} />
    <PlanSheet key={`${editingPlan?.id || "new"}-${planOpen}`} product={product} plan={editingPlan} open={planOpen} onClose={() => { setPlanOpen(false); setEditingPlan(undefined); }} onSave={savePlan} />
    <CustomFieldSheet product={product} open={fieldOpen} onClose={() => setFieldOpen(false)} onSave={(field) => { if (updateProduct(product.id, { customFields: [...product.customFields, field] })) setFieldOpen(false); }} />
    <SubscriptionSheet product={product} open={subscriptionOpen} onClose={() => setSubscriptionOpen(false)} organizations={state.organizations} contacts={state.contacts} users={state.users} currentUserId={currentUser.id} onSave={(input) => { try { addCustomerSubscription(input); setSubscriptionOpen(false); } catch { /* Store displays the business error. */ } }} />
  </>;
}

function EmptyCard({ icon, text }: { icon: ReactNode; text: string }) {
  return <Card className="gap-0 border-dashed shadow-none"><CardContent className="flex min-h-32 flex-col items-center justify-center gap-2 text-muted-foreground">{icon}<span>{text}</span></CardContent></Card>;
}

function PlanCard({ product, plan, canManage, referenced, onEdit, onToggle, onDelete }: { product: Product; plan: ProductPlan; canManage: boolean; referenced: boolean; onEdit: () => void; onToggle: () => void; onDelete: () => void }) {
  return <Card className="gap-0 shadow-none"><CardHeader><div className="flex items-start justify-between gap-3"><div><CardTitle>{productText(plan.name)}</CardTitle><CardDescription>{plan.code} · {productText(plan.description || plan.audience)}</CardDescription></div><StatusTag value={plan.status} label={plan.status} /></div></CardHeader><CardContent><div className="mb-3 text-xl font-semibold">{formatMoney(plan)} <small className="text-sm font-normal text-muted-foreground">· {billingOptions.find((item) => item.value === plan.billingCycle)?.label}</small></div><DataList rows={product.customFields.map((field) => [productText(field.label), `${formatCustomValue(plan.customValues[field.key])}${field.unit ? ` ${productText(field.unit)}` : ""}`])} />{canManage && <div className="table-row-actions mt-4"><Button size="small" onClick={onEdit}>编辑</Button><Button size="small" onClick={onToggle}>{plan.status === "ACTIVE" ? "停用" : "启用"}</Button><Button size="small" type="danger" disabled={referenced} onClick={onDelete}>{referenced ? "已被订阅引用" : "删除"}</Button></div>}</CardContent></Card>;
}

function formatCustomValue(value: ProductCustomValue | undefined) {
  if (value === true) return productText("Yes");
  if (value === false) return productText("No");
  return value === undefined || value === null || value === "" ? "—" : productText(String(value));
}

function ProductEditSheet({ product, open, onClose, onSave }: { product: Product; open: boolean; onClose: () => void; onSave: (patch: Partial<Product>) => void }) {
  const [form, setForm] = useState(() => ({ name: product.name, brand: product.brand, code: product.code, category: product.category, deliveryModel: product.deliveryModel, market: product.market, description: product.description }));
  const [submitted, setSubmitted] = useState(false);
  const submit = () => { setSubmitted(true); if ([form.name, form.brand, form.code, form.category, form.market].some((value) => !value.trim())) return; onSave(form); };
  return <FormSideSheet visible={open} title="编辑产品" onCancel={onClose} onOk={submit}><div className="form-grid"><RequiredField id="edit-product-brand" label="品牌" value={form.brand} invalid={submitted && !form.brand.trim()} onChange={(brand) => setForm((current) => ({ ...current, brand }))} /><RequiredField id="edit-product-name" label="产品名称" value={form.name} invalid={submitted && !form.name.trim()} onChange={(name) => setForm((current) => ({ ...current, name }))} /><RequiredField id="edit-product-code" label="产品编码" value={form.code} invalid={submitted && !form.code.trim()} onChange={(code) => setForm((current) => ({ ...current, code }))} /><RequiredField id="edit-product-category" label="产品类别" value={form.category} invalid={submitted && !form.category.trim()} onChange={(category) => setForm((current) => ({ ...current, category }))} /><Field><FieldLabel>交付模式</FieldLabel><Select aria-label="交付模式" value={form.deliveryModel} onChange={(value) => setForm((current) => ({ ...current, deliveryModel: String(value) as ProductDeliveryModel }))} optionList={deliveryOptions} /></Field><RequiredField id="edit-product-market" label="销售市场" value={form.market} invalid={submitted && !form.market.trim()} onChange={(market) => setForm((current) => ({ ...current, market }))} /><Field className="wide"><FieldLabel htmlFor="edit-product-description">产品说明</FieldLabel><TextArea id="edit-product-description" value={form.description} onChange={(description) => setForm((current) => ({ ...current, description }))} /></Field></div></FormSideSheet>;
}

function PlanSheet({ product, plan, open, onClose, onSave }: { product: Product; plan?: ProductPlan; open: boolean; onClose: () => void; onSave: (plan: ProductPlan) => void }) {
  const defaults = useMemo<Record<string, ProductCustomValue>>(() => Object.fromEntries(product.customFields.map((field) => [field.key, field.type === "BOOLEAN" ? false : field.type === "NUMBER" ? 0 : field.type === "SELECT" ? field.options[0] || "" : ""])), [product.customFields]);
  const [form, setForm] = useState({ name: plan?.name || "", code: plan?.code || "", audience: plan?.description || plan?.audience || "", billingCycle: plan?.billingCycle || "ANNUAL" as ProductBillingCycle, pricingMode: plan?.pricingMode || "CONTACT" as ProductPricingMode, currency: plan?.currency || "USD", unitPrice: plan?.unitPrice === undefined ? "" : String(plan.unitPrice), customValues: plan?.customValues || defaults });
  const [submitted, setSubmitted] = useState(false);
  const invalidCustom = (field: ProductCustomFieldDefinition) => field.required && (form.customValues[field.key] === "" || form.customValues[field.key] === null || form.customValues[field.key] === undefined);
  const duplicate = product.plans.some((item) => item.id !== plan?.id && item.code.trim().toLowerCase() === form.code.trim().toLowerCase());
  const submit = () => { setSubmitted(true); if (!form.name.trim() || !form.code.trim() || duplicate || !form.audience.trim() || !form.currency.trim() || (form.pricingMode === "FIXED" && (form.unitPrice === "" || Number(form.unitPrice) < 0)) || product.customFields.some(invalidCustom)) return; onSave({ id: plan?.id || uid("plan"), name: form.name.trim(), code: form.code.trim().toUpperCase(), description: form.audience.trim(), audience: form.audience.trim(), billingCycle: form.billingCycle, pricingMode: form.pricingMode, currency: form.currency.trim().toUpperCase(), unitPrice: form.pricingMode === "FIXED" ? Number(form.unitPrice) : undefined, customValues: form.customValues, status: plan?.status || "ACTIVE" }); };
  return <FormSideSheet visible={open} title={plan ? "编辑销售版本" : "新增销售版本"} okText={plan ? "保存版本" : "新增版本"} onCancel={onClose} onOk={submit}><div className="form-grid"><RequiredField id="plan-name" label="版本名称" value={form.name} invalid={submitted && !form.name.trim()} onChange={(name) => setForm((current) => ({ ...current, name }))} /><Field data-invalid={submitted && (!form.code.trim() || duplicate)}><FieldLabel htmlFor="plan-code">版本编码</FieldLabel><Input id="plan-code" aria-invalid={submitted && (!form.code.trim() || duplicate)} value={form.code} onChange={(code) => setForm((current) => ({ ...current, code }))} /><FieldError>{duplicate ? "版本编码在当前产品内必须唯一" : submitted && !form.code.trim() ? "请输入版本编码" : undefined}</FieldError></Field><Field className="wide" data-invalid={submitted && !form.audience.trim()}><FieldLabel htmlFor="plan-audience">版本说明 / 适用客户</FieldLabel><Input id="plan-audience" aria-invalid={submitted && !form.audience.trim()} value={form.audience} onChange={(audience) => setForm((current) => ({ ...current, audience }))} /><FieldError>{submitted && !form.audience.trim() ? "请输入版本说明或适用客户" : undefined}</FieldError></Field><Field><FieldLabel>计费周期</FieldLabel><Select aria-label="计费周期" value={form.billingCycle} onChange={(value) => setForm((current) => ({ ...current, billingCycle: String(value) as ProductBillingCycle }))} optionList={billingOptions} /></Field><Field><FieldLabel>定价方式</FieldLabel><Select aria-label="定价方式" value={form.pricingMode} onChange={(value) => setForm((current) => ({ ...current, pricingMode: String(value) as ProductPricingMode }))} optionList={pricingOptions} /></Field><RequiredField id="plan-currency" label="币种" value={form.currency} invalid={submitted && !form.currency.trim()} onChange={(currency) => setForm((current) => ({ ...current, currency }))} />{form.pricingMode === "FIXED" && <Field data-invalid={submitted && (form.unitPrice === "" || Number(form.unitPrice) < 0)}><FieldLabel htmlFor="plan-price">目录价</FieldLabel><Input id="plan-price" type="number" aria-invalid={submitted && form.unitPrice === ""} value={form.unitPrice} onChange={(unitPrice) => setForm((current) => ({ ...current, unitPrice }))} /><FieldError>{submitted && form.unitPrice === "" ? "请输入目录价" : undefined}</FieldError></Field>}<div className="wide border-t pt-4"><h3 className="mb-1 font-medium">{product.name} 专属规格</h3><p className="mb-4 text-sm text-muted-foreground">以下字段来自当前产品自己的字段定义。</p><div className="form-grid">{product.customFields.map((field) => <CustomValueControl key={field.id} field={field} value={form.customValues[field.key]} invalid={submitted && invalidCustom(field)} onChange={(value) => setForm((current) => ({ ...current, customValues: { ...current.customValues, [field.key]: value } }))} />)}</div></div></div></FormSideSheet>;
}

function CustomValueControl({ field, value, invalid, onChange }: { field: ProductCustomFieldDefinition; value: ProductCustomValue | undefined; invalid: boolean; onChange: (value: ProductCustomValue) => void }) {
  if (field.type === "BOOLEAN") return <Field orientation="horizontal"><div className="flex-1"><FieldLabel>{field.label}</FieldLabel><FieldDescription>{field.group}</FieldDescription></div><Switch aria-label={field.label} checked={Boolean(value)} onCheckedChange={onChange} /></Field>;
  if (field.type === "SELECT") return <Field data-invalid={invalid}><FieldLabel>{field.label}</FieldLabel><Select aria-label={field.label} aria-invalid={invalid} value={String(value ?? "")} onChange={(next) => onChange(String(next))} optionList={field.options.map((option) => ({ value: option, label: option }))} /><FieldError>{invalid ? `请选择${field.label}` : undefined}</FieldError></Field>;
  return <Field data-invalid={invalid}><FieldLabel>{field.label}{field.unit ? ` (${field.unit})` : ""}</FieldLabel><Input aria-label={field.label} type={field.type === "NUMBER" ? "number" : "text"} aria-invalid={invalid} value={String(value ?? "")} onChange={(next) => onChange(field.type === "NUMBER" ? Number(next) : next)} /><FieldError>{invalid ? `请输入${field.label}` : undefined}</FieldError></Field>;
}

function CustomFieldSheet({ product, open, onClose, onSave }: { product: Product; open: boolean; onClose: () => void; onSave: (field: ProductCustomFieldDefinition) => void }) {
  const [form, setForm] = useState({ label: "", key: "", group: "Product Specifications", type: "TEXT" as ProductCustomFieldDefinition["type"], unit: "", required: false, options: "" });
  const [submitted, setSubmitted] = useState(false);
  const duplicate = product.customFields.some((field) => field.key === form.key.trim());
  const submit = () => { setSubmitted(true); const options = form.options.split(",").map((item) => item.trim()).filter(Boolean); if (!form.label.trim() || !form.key.trim() || !form.group.trim() || duplicate || (form.type === "SELECT" && options.length === 0)) return; onSave({ id: uid("field"), label: form.label.trim(), key: form.key.trim(), group: form.group.trim(), type: form.type, unit: form.unit.trim(), required: product.plans.length ? false : form.required, options }); };
  return <FormSideSheet visible={open} title="新增产品专属字段" okText="新增字段" onCancel={onClose} onOk={submit}><div className="form-stack"><RequiredField id="field-label" label="字段名称" value={form.label} invalid={submitted && !form.label.trim()} onChange={(label) => setForm((current) => ({ ...current, label, key: current.key || label.trim().replace(/[^a-zA-Z0-9]+(.)/g, (_, char: string) => char.toUpperCase()).replace(/^[A-Z]/, (char) => char.toLowerCase()) }))} /><Field data-invalid={submitted && (!form.key.trim() || duplicate)}><FieldLabel htmlFor="field-key">字段 Key</FieldLabel><Input id="field-key" aria-invalid={submitted && (!form.key.trim() || duplicate)} value={form.key} onChange={(key) => setForm((current) => ({ ...current, key }))} /><FieldDescription>稳定的技术标识；同一产品内不可重复。</FieldDescription><FieldError>{duplicate ? "字段 Key 已存在" : submitted && !form.key.trim() ? "请输入字段 Key" : undefined}</FieldError></Field><Field data-invalid={submitted && !form.group.trim()}><FieldLabel htmlFor="field-group">字段分组</FieldLabel><Input id="field-group" aria-invalid={submitted && !form.group.trim()} value={form.group} onChange={(group) => setForm((current) => ({ ...current, group }))} /><FieldError>{submitted && !form.group.trim() ? "请输入字段分组" : undefined}</FieldError></Field><Field><FieldLabel>字段类型</FieldLabel><Select aria-label="字段类型" value={form.type} onChange={(value) => setForm((current) => ({ ...current, type: String(value) as ProductCustomFieldDefinition["type"] }))} optionList={fieldTypeOptions} /></Field><Field><FieldLabel htmlFor="field-unit">单位（可选）</FieldLabel><Input id="field-unit" value={form.unit} onChange={(unit) => setForm((current) => ({ ...current, unit }))} /></Field>{form.type === "SELECT" && <Field data-invalid={submitted && !form.options.trim()}><FieldLabel htmlFor="field-options">选项</FieldLabel><Input id="field-options" aria-invalid={submitted && !form.options.trim()} value={form.options} onChange={(options) => setForm((current) => ({ ...current, options }))} placeholder="Basic, Pro, Enterprise" /><FieldDescription>使用英文逗号分隔。</FieldDescription><FieldError>{submitted && !form.options.trim() ? "请输入至少一个选项" : undefined}</FieldError></Field>}<Field orientation="horizontal"><div className="flex-1"><FieldLabel>销售版本必填</FieldLabel><FieldDescription>{product.plans.length ? "已有销售版本时，新字段先作为可选字段，避免破坏现有版本数据。" : "启用后，每个新销售版本都必须填写此字段。"}</FieldDescription></div><Switch aria-label="销售版本必填" checked={product.plans.length ? false : form.required} disabled={product.plans.length > 0} onCheckedChange={(required) => setForm((current) => ({ ...current, required }))} /></Field></div></FormSideSheet>;
}

function SubscriptionTable({ product, subscriptions, state, onStage, onTask }: { product: Product; subscriptions: CustomerSubscription[]; state: ReturnType<typeof useCrm>["state"]; onStage: (id: string, stage: RenewalStage) => void; onTask: (id: string) => unknown }) {
  const columns = [
    { title: "客户", render: (_: unknown, item: CustomerSubscription) => { const organization = state.organizations.find((value) => value.id === item.organizationId); const contact = state.contacts.find((value) => value.id === item.contactId); return <TableEntity name={organization?.name || contact?.name || "—"} detail={contact?.name} route={organization ? `organizations/${organization.id}` : `contacts/${contact?.id}`} />; } },
    { title: "版本", dataIndex: "planId", width: 150, render: (value: string) => productText(product.plans.find((plan) => plan.id === value)?.name || "—") },
    { title: "到期日期", dataIndex: "expiresAt", width: 150, render: (value: string, item: CustomerSubscription) => <div><strong>{date(value)}</strong><small className="block text-muted-foreground">{renewalLabels[renewalState(item)]}</small></div> },
    { title: "续费阶段", dataIndex: "renewalStage", width: 160, render: (value: RenewalStage, item: CustomerSubscription) => <Select size="small" aria-label={`续费阶段 ${item.id}`} value={value} onChange={(next) => onStage(item.id, String(next) as RenewalStage)} optionList={renewalStageOptions} /> },
    { title: "负责人", dataIndex: "ownerId", width: 120, render: (value: string) => state.users.find((user) => user.id === value)?.name || "—" },
    { title: "操作", width: 150, render: (_: unknown, item: CustomerSubscription) => { const taskExists = state.tasks.some((task) => task.status === "OPEN" && task.description.includes(`Renewal subscription: ${item.id}`)); return <Button size="small" disabled={taskExists} icon={<BellRing />} onClick={() => onTask(item.id)}>{taskExists ? "任务已创建" : "创建续费任务"}</Button>; } },
  ];
  return <Table rowKey="id" columns={columns} dataSource={subscriptions} pagination={false} empty={<div className="p-6 text-center text-muted-foreground">尚未记录客户购买</div>} />;
}

function SubscriptionSheet({ product, open, onClose, organizations, contacts, users, currentUserId, onSave }: { product: Product; open: boolean; onClose: () => void; organizations: ReturnType<typeof useCrm>["state"]["organizations"]; contacts: ReturnType<typeof useCrm>["state"]["contacts"]; users: ReturnType<typeof useCrm>["state"]["users"]; currentUserId: string; onSave: (input: Omit<CustomerSubscription, "id" | "createdAt" | "lastActivityAt">) => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const nextYear = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
  const [form, setForm] = useState({ organizationId: "", contactId: "", planId: product.plans[0]?.id || "", ownerId: currentUserId, startedAt: today, expiresAt: nextYear, autoRenew: false, notes: "" });
  const [submitted, setSubmitted] = useState(false);
  const contactOptions = contacts.filter((item) => form.organizationId ? item.organizationId === form.organizationId : !item.organizationId);
  const selectedContact = contacts.find((item) => item.id === form.contactId);
  const submit = () => { setSubmitted(true); if (!form.contactId || !form.planId || !form.ownerId || !form.startedAt || !form.expiresAt || Date.parse(form.expiresAt) <= Date.parse(form.startedAt) || !selectedContact) return; onSave({ organizationId: form.organizationId || undefined, contactId: form.contactId, productId: product.id, planId: form.planId, ownerId: form.ownerId, distributorId: selectedContact.distributorId, startedAt: new Date(`${form.startedAt}T00:00:00`).toISOString(), expiresAt: new Date(`${form.expiresAt}T23:59:59`).toISOString(), status: "ACTIVE", renewalStage: "NOT_STARTED", autoRenew: form.autoRenew, notes: form.notes }); };
  return <FormSideSheet visible={open} title="记录客户购买" okText="保存订阅" onCancel={onClose} onOk={submit}><div className="form-grid"><Field><FieldLabel>客户类型</FieldLabel><Select aria-label="客户类型" value={form.organizationId ? "BUSINESS" : "PERSONAL"} onChange={(value) => setForm((current) => ({ ...current, organizationId: String(value) === "PERSONAL" ? "" : organizations[0]?.id || "", contactId: "" }))} optionList={[{ value: "PERSONAL", label: "个人客户" }, { value: "BUSINESS", label: "企业客户" }]} /></Field>{form.organizationId && <Field><FieldLabel>组织</FieldLabel><Select aria-label="订阅组织" filter value={form.organizationId} onChange={(value) => setForm((current) => ({ ...current, organizationId: String(value), contactId: "" }))} optionList={organizations.map((item) => ({ value: item.id, label: item.name }))} /></Field>}<Field data-invalid={submitted && !form.contactId}><FieldLabel>客户联系人（对方）</FieldLabel><Select aria-label="订阅客户联系人" aria-invalid={submitted && !form.contactId} filter value={form.contactId} onChange={(value) => { const contactId = String(value); const contact = contacts.find((item) => item.id === contactId); setForm((current) => ({ ...current, contactId, ownerId: contact?.ownerId || current.ownerId })); }} optionList={contactOptions.map((item) => ({ value: item.id, label: `${item.name} · ${item.email}` }))} /><FieldError>{submitted && !form.contactId ? "请选择客户联系人" : undefined}</FieldError></Field><Field data-invalid={submitted && !form.planId}><FieldLabel>销售版本</FieldLabel><Select aria-label="销售版本" aria-invalid={submitted && !form.planId} value={form.planId} onChange={(value) => setForm((current) => ({ ...current, planId: String(value) }))} optionList={product.plans.filter((item) => item.status === "ACTIVE").map((item) => ({ value: item.id, label: `${productText(item.name)} · ${formatMoney(item)}` }))} /><FieldError>{submitted && !form.planId ? "请选择销售版本" : undefined}</FieldError></Field><Field><FieldLabel>负责人（我方）</FieldLabel><Select aria-label="订阅负责人" value={form.ownerId} onChange={(value) => setForm((current) => ({ ...current, ownerId: String(value) }))} optionList={users.filter((item) => !selectedContact || item.distributorId === selectedContact.distributorId).map((item) => ({ value: item.id, label: item.name }))} /></Field><Field data-invalid={submitted && !form.startedAt}><FieldLabel>开始日期</FieldLabel><Input aria-label="订阅开始日期" type="date" value={form.startedAt} onChange={(startedAt) => setForm((current) => ({ ...current, startedAt }))} /></Field><Field data-invalid={submitted && (!form.expiresAt || Date.parse(form.expiresAt) <= Date.parse(form.startedAt))}><FieldLabel>到期日期</FieldLabel><Input aria-label="订阅到期日期" type="date" value={form.expiresAt} onChange={(expiresAt) => setForm((current) => ({ ...current, expiresAt }))} /><FieldError>{submitted && Date.parse(form.expiresAt) <= Date.parse(form.startedAt) ? "到期日期必须晚于开始日期" : undefined}</FieldError></Field><Field className="wide" orientation="horizontal"><div className="flex-1"><FieldLabel>自动续费</FieldLabel><FieldDescription>仅记录合同设置；不会自动扣款。</FieldDescription></div><Switch aria-label="自动续费" checked={form.autoRenew} onCheckedChange={(autoRenew) => setForm((current) => ({ ...current, autoRenew }))} /></Field><Field className="wide"><FieldLabel htmlFor="subscription-notes">备注</FieldLabel><TextArea id="subscription-notes" value={form.notes} onChange={(notes) => setForm((current) => ({ ...current, notes }))} /></Field></div></FormSideSheet>;
}
