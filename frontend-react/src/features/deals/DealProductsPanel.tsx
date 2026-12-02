import { useMemo, useState } from "react";
import { Button, Input, Modal, Select, Table, Tag } from "@/components/crm/ui";
import { DataList, FormSideSheet, PageHeader, StatusTag, SummaryStrip, TableEntity } from "@/components/CrmUi";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { useOptionalLanguage } from "@/i18n/LanguageProvider";
import { getActiveLocale } from "@/i18n/locale";
import { useCrm } from "@/stores/crm-store";
import type { Deal, DealProduct, Product } from "@/types/crm";
import { dateTime, matchesSearch } from "@/utils/format";
import { Plus, Search } from "lucide-react";

type Configuration = { productId: string; planId: string; capabilityIds: string[] };

export function DealProductsPanel({ deal }: { deal: Deal }) {
  const { canEditDeal, canEditOrganization, createSubscriptionDraftsFromDeal, getDealProductDetails, previewSubscriptionDraftsFromDeal, selectSubscriptionsByDealId, updateDealProduct, removeDealProduct } = useCrm();
  const en = (useOptionalLanguage()?.locale ?? getActiveLocale()) === "en-US";
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<DealProduct>();
  const [subscriptionPreviewOpen, setSubscriptionPreviewOpen] = useState(false);
  const details = getDealProductDetails(deal.id);
  const subscriptionPreview = previewSubscriptionDraftsFromDeal(deal.id);
  const subscriptions = selectSubscriptionsByDealId(deal.id);
  const canManage = canEditDeal(deal.id);
  const canCreateSubscriptions = Boolean(deal.organizationId && canEditOrganization(deal.organizationId));
  const labels = en ? { title: "Opportunity Products", add: "Add Products", product: "Product", code: "Product Code", family: "Product Family", plan: "Plan", addons: "Add-ons", status: "Status", modified: "Last Modified", edit: "Edit", remove: "Remove", empty: "No products are associated with this opportunity.", unresolved: "Historical product cannot be resolved", pending: "Plan pending" } : { title: "商机产品", add: "添加产品", product: "产品", code: "产品编码", family: "产品分类", plan: "销售版本", addons: "附加能力", status: "状态", modified: "最后修改", edit: "编辑", remove: "移除", empty: "当前商机尚未关联产品。", unresolved: "历史产品无法解析", pending: "待配置版本" };
  const columns = [
    { title: labels.product, render: (_: unknown, row: typeof details[number]) => row.product ? <TableEntity name={row.product.name} detail={row.product.brand} route={`products/${row.product.id}`} /> : <div><strong>{labels.unresolved}</strong><small className="block text-muted-foreground">{row.relation.productId}</small></div> },
    { title: labels.code, width: 150, render: (_: unknown, row: typeof details[number]) => row.product?.code || "—" },
    { title: labels.family, width: 160, render: (_: unknown, row: typeof details[number]) => row.product?.category || "—" },
    { title: labels.plan, width: 180, render: (_: unknown, row: typeof details[number]) => row.plan ? <div><strong>{row.plan.name}</strong><small className="block text-muted-foreground">{row.plan.code}</small></div> : <Tag color="amber">{labels.pending}</Tag> },
    { title: labels.addons, render: (_: unknown, row: typeof details[number]) => row.capabilities.length ? <div className="flex flex-wrap gap-1">{row.capabilities.map((item) => <Tag key={item.id} size="small">{item.name}</Tag>)}</div> : "—" },
    { title: labels.status, width: 150, render: (_: unknown, row: typeof details[number]) => <div className="flex flex-wrap gap-1"><StatusTag value={row.product?.status || "UNRESOLVED"} label={row.product?.status || "UNRESOLVED"} />{row.plan && <StatusTag value={row.plan.status} label={row.plan.status} />}</div> },
    { title: labels.modified, width: 170, render: (_: unknown, row: typeof details[number]) => dateTime(row.relation.updatedAt) },
    ...(canManage ? [{ title: en ? "Actions" : "操作", width: 150, render: (_: unknown, row: typeof details[number]) => <div className="table-row-actions"><Button size="small" disabled={!row.product || row.product.status !== "ACTIVE"} onClick={() => setEditing(row.relation)}>{labels.edit}</Button><Button size="small" type="danger" onClick={() => Modal.confirm({ title: en ? "Remove opportunity product?" : "移除商机产品？", content: en ? "Only this relationship will be removed. Product catalog and subscriptions remain unchanged." : "只移除当前商机产品关系，不会删除产品目录、销售版本、附加能力或客户订阅。", okText: labels.remove, onOk: () => { removeDealProduct(row.relation.id); } })}>{labels.remove}</Button></div> }] : []),
  ];
  const previewColumns = [
    { title: en ? "Product" : "产品", render: (_: unknown, row: typeof subscriptionPreview.rows[number]) => row.product?.name || row.relation.productId },
    { title: en ? "Plan" : "销售版本", render: (_: unknown, row: typeof subscriptionPreview.rows[number]) => row.plan?.name || "—" },
    { title: en ? "Add-ons" : "附加能力", render: (_: unknown, row: typeof subscriptionPreview.rows[number]) => row.capabilities.map((item) => item.name).join(" · ") || "—" },
    { title: en ? "Result" : "处理结果", width: 180, render: (_: unknown, row: typeof subscriptionPreview.rows[number]) => <div><StatusTag value={row.status} label={row.status === "READY" ? (en ? "Ready" : "待生成") : row.status === "ALREADY_CREATED" ? (en ? "Already Created" : "已生成") : (en ? "Unavailable" : "无法生成")} /><small className="block text-muted-foreground">{row.reason}</small></div> },
  ];
  return <section className="data-panel p-5">
    <PageHeader title={labels.title} actions={canManage && <Button theme="solid" icon={<Plus />} onClick={() => setAddOpen(true)}>{labels.add}</Button>} />
    <Table rowKey={(row) => row.relation.id} columns={columns} dataSource={details} pagination={false} empty={<div className="p-8 text-center text-muted-foreground">{labels.empty}</div>} />
    <section className="mt-5 border-t pt-5">
      <PageHeader title={en ? "Subscription Generation" : "订阅生成"} actions={<Button disabled={deal.stage !== "WON" || !canCreateSubscriptions || subscriptionPreview.total === 0} onClick={() => setSubscriptionPreviewOpen(true)}>{en ? "Create Subscription Drafts" : "生成订阅草稿"}</Button>} />
      <SummaryStrip items={[{ label: en ? "Opportunity Products" : "商机产品", value: subscriptionPreview.total }, { label: en ? "Created" : "已生成订阅", value: subscriptions.length }, { label: en ? "Ready" : "待生成", value: subscriptionPreview.ready }, { label: en ? "Unavailable" : "无法生成", value: subscriptionPreview.invalid }]} />
      <p className="mt-3 text-sm text-muted-foreground">{deal.stage !== "WON" ? (en ? "Subscription drafts are available only after the opportunity is Won." : "商机赢单后才可以生成订阅草稿。") : !canCreateSubscriptions ? (en ? "You do not have permission to manage subscriptions for this customer." : "当前用户没有该客户的订阅管理权限。") : (en ? "Drafts require confirmation and service dates before activation." : "生成结果为草稿，补充服务日期并确认后才能激活。")}</p>
    </section>
    <AddDealProductsSheet deal={deal} open={addOpen} onClose={() => setAddOpen(false)} />
    {editing && <EditDealProductSheet relation={editing} open onClose={() => setEditing(undefined)} onSave={(patch) => { if (updateDealProduct(editing.id, patch)) setEditing(undefined); }} />}
    <Modal visible={subscriptionPreviewOpen} width={900} title={en ? "Create Subscription Drafts" : "生成订阅草稿"} okText={en ? "Create Drafts" : "确认生成草稿"} okButtonProps={{ disabled: subscriptionPreview.ready === 0 }} onCancel={() => setSubscriptionPreviewOpen(false)} onOk={() => { createSubscriptionDraftsFromDeal(deal.id); setSubscriptionPreviewOpen(false); }}>
      <div className="space-y-4"><SummaryStrip items={[{ label: en ? "Total" : "总关联数", value: subscriptionPreview.total }, { label: en ? "Ready" : "可生成", value: subscriptionPreview.ready }, { label: en ? "Already Created" : "已生成", value: subscriptionPreview.existing }, { label: en ? "Unavailable" : "无法生成", value: subscriptionPreview.invalid }]} /><Table rowKey={(row) => row.relation.id} columns={previewColumns} dataSource={subscriptionPreview.rows} pagination={false} /></div>
    </Modal>
  </section>;
}

function AddDealProductsSheet({ deal, open, onClose }: { deal: Deal; open: boolean; onClose: () => void }) {
  const { state, getDealProducts, addDealProducts } = useCrm();
  const en = (useOptionalLanguage()?.locale ?? getActiveLocale()) === "en-US";
  const [step, setStep] = useState(1); const [keyword, setKeyword] = useState(""); const [brand, setBrand] = useState(""); const [category, setCategory] = useState(""); const [configs, setConfigs] = useState<Configuration[]>([]); const [submitted, setSubmitted] = useState(false);
  const existing = getDealProducts(deal.id);
  const activeProducts = state.products.filter((item) => item.status === "ACTIVE" && matchesSearch(keyword, item) && (!brand || item.brand === brand) && (!category || item.category === category));
  const availablePlans = (product: Product) => product.plans.filter((plan) => plan.status === "ACTIVE" && !existing.some((item) => item.productId === product.id && item.planId === plan.id));
  const toggle = (product: Product) => setConfigs((current) => current.some((item) => item.productId === product.id) ? current.filter((item) => item.productId !== product.id) : [...current, { productId: product.id, planId: availablePlans(product)[0]?.id || "", capabilityIds: [] }]);
  const reset = () => { setStep(1); setKeyword(""); setBrand(""); setCategory(""); setConfigs([]); setSubmitted(false); };
  const close = () => { reset(); onClose(); };
  const next = () => { setSubmitted(true); if (step === 1 && !configs.length || step === 2 && configs.some((item) => !item.planId)) return; setSubmitted(false); setStep((value) => value + 1); };
  const save = () => { setSubmitted(true); if (!configs.length || configs.some((item) => !item.planId)) return; try { addDealProducts(deal.id, configs.map((item) => ({ ...item, planId: item.planId }))); close(); } catch { /* Store already presents the atomic business error. */ } };
  const stepNames = en ? ["Select Products", "Configure Plans", "Confirm"] : ["选择产品", "配置销售版本", "确认添加"];
  const productColumns = [
    { title: en ? "Product" : "产品", render: (_: unknown, product: Product) => <div><strong>{product.name}</strong><small className="block text-muted-foreground">{product.code} · {product.brand}</small></div> },
    { title: en ? "Product Family" : "产品分类", dataIndex: "category", width: 180 },
    { title: en ? "Active Plans" : "有效版本", width: 110, render: (_: unknown, product: Product) => availablePlans(product).length },
    { title: en ? "Selection" : "选择", width: 120, render: (_: unknown, product: Product) => { const selected = configs.some((item) => item.productId === product.id); const disabled = !availablePlans(product).length; return <Button size="small" disabled={disabled} theme={selected ? "solid" : "light"} onClick={() => toggle(product)}>{disabled ? (en ? "No available plan" : "无可用版本") : selected ? (en ? "Selected" : "已选择") : (en ? "Select" : "选择")}</Button>; } },
  ];
  return <FormSideSheet visible={open} width={900} title={en ? "Add Opportunity Products" : "添加商机产品"} onCancel={close} footer={<><Button onClick={close}>{en ? "Cancel" : "取消"}</Button>{step > 1 && <Button onClick={() => { setSubmitted(false); setStep((value) => value - 1); }}>{en ? "Back" : "上一步"}</Button>}{step < 3 ? <Button theme="solid" onClick={next}>{en ? "Next" : "下一步"}</Button> : <Button theme="solid" onClick={save}>{en ? "Add Products" : "确认添加"}</Button>}</>}>
    <div className="space-y-5"><ol className="grid grid-cols-3 gap-2">{stepNames.map((name, index) => <li key={name} className={`rounded-md border px-3 py-2 text-sm ${step === index + 1 ? "border-primary bg-primary/5 font-medium text-primary" : "text-muted-foreground"}`}><span className="mr-2">{index + 1}</span>{name}</li>)}</ol>
      {step === 1 && <><div className="table-toolbar"><Input prefix={<Search />} value={keyword} onChange={setKeyword} showClear placeholder={en ? "Search product name or code" : "搜索产品名称或编码"} /><Select aria-label={en ? "Filter brand" : "筛选品牌"} value={brand} onChange={(value) => setBrand(String(value))} optionList={[{ value: "", label: en ? "All brands" : "全部品牌" }, ...[...new Set(state.products.map((item) => item.brand))].map((value) => ({ value, label: value }))]} /><Select aria-label={en ? "Filter product family" : "筛选产品分类"} value={category} onChange={(value) => setCategory(String(value))} optionList={[{ value: "", label: en ? "All product families" : "全部产品分类" }, ...[...new Set(state.products.map((item) => item.category))].map((value) => ({ value, label: value }))]} /></div><Table rowKey="id" columns={productColumns} dataSource={activeProducts} pagination={false} />{submitted && !configs.length && <p className="text-sm text-destructive">{en ? "Select at least one product." : "请至少选择一个产品。"}</p>}</>}
      {step === 2 && <div className="space-y-4">{configs.map((config) => { const product = state.products.find((item) => item.id === config.productId)!; return <section key={product.id} className="rounded-md border p-4"><div className="mb-3"><strong>{product.name}</strong><small className="ml-2 text-muted-foreground">{product.code} · {product.category}</small></div><div className="form-grid"><Field data-invalid={submitted && !config.planId}><FieldLabel>{en ? "Product Plan" : "销售版本"}</FieldLabel><Select aria-label={`${product.name} ${en ? "plan" : "销售版本"}`} value={config.planId} onChange={(value) => setConfigs((current) => current.map((item) => item.productId === product.id ? { ...item, planId: String(value) } : item))} optionList={availablePlans(product).map((plan) => ({ value: plan.id, label: `${plan.name} · ${plan.code}` }))} /><FieldDescription>{product.plans.find((item) => item.id === config.planId)?.description || product.plans.find((item) => item.id === config.planId)?.audience}</FieldDescription><FieldError>{submitted && !config.planId ? (en ? "Select an active plan." : "请选择有效销售版本。") : undefined}</FieldError></Field><Field><FieldLabel>{en ? "Add-ons" : "附加能力"}</FieldLabel><Select multiple aria-label={`${product.name} ${en ? "add-ons" : "附加能力"}`} value={config.capabilityIds} onChange={(value) => setConfigs((current) => current.map((item) => item.productId === product.id ? { ...item, capabilityIds: value as string[] } : item))} optionList={product.capabilities.filter((item) => item.enabled).map((item) => ({ value: item.id, label: item.name }))} /></Field></div></section>; })}</div>}
      {step === 3 && <div className="space-y-3">{configs.map((config) => { const product = state.products.find((item) => item.id === config.productId)!; const plan = product.plans.find((item) => item.id === config.planId); return <section key={product.id} className="rounded-md border p-4"><DataList rows={[[en ? "Product" : "产品", product.name], [en ? "Product Code" : "产品编码", product.code], [en ? "Plan" : "销售版本", plan?.name || "—"], [en ? "Add-ons" : "附加能力", product.capabilities.filter((item) => config.capabilityIds.includes(item.id)).map((item) => item.name).join(" · ") || "—"]]} /></section>; })}</div>}
    </div>
  </FormSideSheet>;
}

function EditDealProductSheet({ relation, open, onClose, onSave }: { relation: DealProduct; open: boolean; onClose: () => void; onSave: (patch: Pick<DealProduct, "planId" | "capabilityIds">) => void }) {
  const { state, getDealProducts } = useCrm(); const en = (useOptionalLanguage()?.locale ?? getActiveLocale()) === "en-US"; const product = state.products.find((item) => item.id === relation.productId)!;
  const [form, setForm] = useState({ planId: relation.planId || "", capabilityIds: relation.capabilityIds }); const [submitted, setSubmitted] = useState(false);
  const rows = getDealProducts(relation.dealId); const plans = useMemo(() => product.plans.filter((plan) => plan.status === "ACTIVE" && !rows.some((item) => item.id !== relation.id && item.productId === product.id && item.planId === plan.id)), [product, relation.id, rows]);
  const submit = () => { setSubmitted(true); if (!form.planId) return; onSave({ planId: form.planId, capabilityIds: form.capabilityIds }); };
  return <FormSideSheet visible={open} title={en ? "Edit Opportunity Product" : "编辑商机产品"} okText={en ? "Save" : "保存"} onCancel={onClose} onOk={submit}><div className="form-stack"><Field><FieldLabel>{en ? "Product" : "产品"}</FieldLabel><Input value={`${product.name} · ${product.code}`} disabled /></Field><Field data-invalid={submitted && !form.planId}><FieldLabel>{en ? "Product Plan" : "销售版本"}</FieldLabel><Select aria-label={en ? "Edit product plan" : "编辑销售版本"} value={form.planId} onChange={(value) => setForm((current) => ({ ...current, planId: String(value) }))} optionList={plans.map((plan) => ({ value: plan.id, label: `${plan.name} · ${plan.code}` }))} /><FieldDescription>{product.plans.find((item) => item.id === form.planId)?.description || product.plans.find((item) => item.id === form.planId)?.audience}</FieldDescription><FieldError>{submitted && !form.planId ? (en ? "Select an active plan." : "请选择有效销售版本。") : undefined}</FieldError></Field><Field><FieldLabel>{en ? "Add-ons" : "附加能力"}</FieldLabel><Select multiple aria-label={en ? "Edit add-ons" : "编辑附加能力"} value={form.capabilityIds} onChange={(value) => setForm((current) => ({ ...current, capabilityIds: value as string[] }))} optionList={product.capabilities.filter((item) => item.enabled).map((item) => ({ value: item.id, label: item.name }))} /></Field></div></FormSideSheet>;
}
