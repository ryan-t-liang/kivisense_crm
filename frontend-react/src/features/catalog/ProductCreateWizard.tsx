import { useMemo, useState } from "react";
import { Button, Input, Select, Table, TextArea } from "@/components/crm/ui";
import { FormSideSheet } from "@/components/CrmUi";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useOptionalLanguage } from "@/i18n/LanguageProvider";
import { getActiveLocale } from "@/i18n/locale";
import { useCrm } from "@/stores/crm-store";
import type { Product, ProductBillingCycle, ProductCapability, ProductCustomFieldDefinition, ProductCustomFieldType, ProductCustomValue, ProductDeliveryModel, ProductPlan, ProductPricingMode } from "@/types/crm";
import { uid } from "@/utils/format";

const deliveryOptions = ["SAAS", "LICENSE", "SERVICE", "HYBRID"].map((value) => ({ value, label: value === "SAAS" ? "SaaS" : value[0] + value.slice(1).toLowerCase() }));
const billingOptions = ["FREE", "MONTHLY", "ANNUAL", "ONE_TIME", "CUSTOM"].map((value) => ({ value, label: value.replace("_", " ") }));
const pricingOptions = [{ value: "FIXED", label: "Fixed / List Price" }, { value: "CONTACT", label: "Contact for Quote" }];
const fieldTypeOptions = ["TEXT", "NUMBER", "BOOLEAN", "SELECT"].map((value) => ({ value, label: value }));
const statusOptions = [{ value: "ACTIVE", label: "Active" }, { value: "DISABLED", label: "Disabled" }];

type BasicForm = { name: string; code: string; brand: string; category: string; deliveryModel: ProductDeliveryModel; market: string; description: string };
type PlanForm = { id?: string; name: string; code: string; billingCycle: ProductBillingCycle; pricingMode: ProductPricingMode; currency: string; unitPrice: string; description: string; status: ProductPlan["status"] };
type FieldForm = { label: string; key: string; type: ProductCustomFieldType; required: boolean; defaultValue: string; description: string; options: string };
type CapabilityForm = { name: string; code: string; description: string; enabled: boolean };

const emptyBasic = (): BasicForm => ({ name: "", code: "", brand: "", category: "", deliveryModel: "SAAS", market: "Global", description: "" });
const emptyPlan = (): PlanForm => ({ name: "", code: "", billingCycle: "ANNUAL", pricingMode: "CONTACT", currency: "USD", unitPrice: "", description: "", status: "ACTIVE" });
const emptyField = (): FieldForm => ({ label: "", key: "", type: "TEXT", required: false, defaultValue: "", description: "", options: "" });
const emptyCapability = (): CapabilityForm => ({ name: "", code: "", description: "", enabled: true });

export function ProductCreateWizard({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (product: Product) => void }) {
  const { state, addProduct } = useCrm();
  const en = (useOptionalLanguage()?.locale ?? getActiveLocale()) === "en-US";
  const localizedDeliveryOptions = deliveryOptions.map((item) => ({ ...item, label: en ? item.label : ({ SAAS: "SaaS 订阅", LICENSE: "授权许可", SERVICE: "专业服务", HYBRID: "混合交付" } as Record<string, string>)[item.value] }));
  const localizedBillingOptions = billingOptions.map((item) => ({ ...item, label: en ? item.label : ({ FREE: "免费", MONTHLY: "按月", ANNUAL: "按年", ONE_TIME: "一次性", CUSTOM: "自定义" } as Record<string, string>)[item.value] }));
  const localizedPricingOptions = pricingOptions.map((item) => ({ ...item, label: en ? item.label : item.value === "FIXED" ? "固定目录价" : "联系销售咨询" }));
  const localizedFieldTypeOptions = fieldTypeOptions.map((item) => ({ ...item, label: en ? item.label : ({ TEXT: "文本", NUMBER: "数字", BOOLEAN: "是 / 否", SELECT: "单选" } as Record<string, string>)[item.value] }));
  const localizedStatusOptions = statusOptions.map((item) => ({ ...item, label: en ? item.label : item.value === "ACTIVE" ? "启用" : "停用" }));
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [basic, setBasic] = useState<BasicForm>(emptyBasic);
  const [plans, setPlans] = useState<ProductPlan[]>([]);
  const [planForm, setPlanForm] = useState<PlanForm>(emptyPlan);
  const [fields, setFields] = useState<ProductCustomFieldDefinition[]>([]);
  const [fieldForm, setFieldForm] = useState<FieldForm>(emptyField);
  const [capabilities, setCapabilities] = useState<ProductCapability[]>([]);
  const [capabilityForm, setCapabilityForm] = useState<CapabilityForm>(emptyCapability);
  const productCodeConflict = state.products.some((item) => item.code.trim().toLowerCase() === basic.code.trim().toLowerCase());
  const basicInvalid = !basic.name.trim() || !basic.code.trim() || !basic.brand.trim() || !basic.category.trim() || !basic.market.trim() || productCodeConflict;
  const activePlans = plans.filter((item) => item.status === "ACTIVE").length;
  const stepLabels = en ? ["Basic Information", "Product Plans", "Specifications & Add-ons"] : ["基础信息", "产品销售版本", "产品规格与附加能力"];

  const reset = () => { setStep(1); setSubmitted(false); setBasic(emptyBasic()); setPlans([]); setPlanForm(emptyPlan()); setFields([]); setFieldForm(emptyField()); setCapabilities([]); setCapabilityForm(emptyCapability()); };
  const close = () => { reset(); onClose(); };
  const next = () => { setSubmitted(true); if (step === 1 && basicInvalid) return; setSubmitted(false); setStep((current) => Math.min(3, current + 1)); };
  const addOrUpdatePlan = () => {
    setSubmitted(true);
    const duplicate = plans.some((item) => item.id !== planForm.id && item.code.trim().toLowerCase() === planForm.code.trim().toLowerCase());
    if (!planForm.name.trim() || !planForm.code.trim() || !planForm.currency.trim() || duplicate || planForm.pricingMode === "FIXED" && (planForm.unitPrice === "" || !Number.isFinite(Number(planForm.unitPrice)) || Number(planForm.unitPrice) < 0)) return;
    const plan: ProductPlan = { id: planForm.id || uid("plan"), name: planForm.name.trim(), code: planForm.code.trim().toUpperCase(), billingCycle: planForm.billingCycle, pricingMode: planForm.pricingMode, currency: planForm.currency.trim().toUpperCase(), unitPrice: planForm.pricingMode === "FIXED" ? Number(planForm.unitPrice) : undefined, description: planForm.description.trim(), audience: planForm.description.trim(), status: planForm.status, customValues: {} };
    setPlans((current) => current.some((item) => item.id === plan.id) ? current.map((item) => item.id === plan.id ? plan : item) : [...current, plan]);
    setPlanForm(emptyPlan()); setSubmitted(false);
  };
  const addField = () => {
    setSubmitted(true);
    const options = fieldForm.options.split(",").map((item) => item.trim()).filter(Boolean);
    const duplicate = fields.some((item) => item.key.toLowerCase() === fieldForm.key.trim().toLowerCase());
    if (!fieldForm.label.trim() || !fieldForm.key.trim() || duplicate || fieldForm.type === "SELECT" && !options.length || fieldForm.required && fieldForm.defaultValue === "") return;
    let defaultValue: ProductCustomValue = fieldForm.defaultValue;
    if (fieldForm.type === "NUMBER") defaultValue = Number(fieldForm.defaultValue);
    if (fieldForm.type === "BOOLEAN") defaultValue = fieldForm.defaultValue === "true";
    if (!fieldForm.defaultValue && !fieldForm.required) defaultValue = null;
    setFields((current) => [...current, { id: uid("field"), key: fieldForm.key.trim(), label: fieldForm.label.trim(), group: "Product Specifications", type: fieldForm.type, unit: "", required: fieldForm.required, options, defaultValue, description: fieldForm.description.trim() }]);
    setFieldForm(emptyField()); setSubmitted(false);
  };
  const addCapability = () => {
    setSubmitted(true);
    const duplicate = capabilities.some((item) => item.code?.trim().toLowerCase() === capabilityForm.code.trim().toLowerCase());
    if (!capabilityForm.name.trim() || !capabilityForm.code.trim() || duplicate) return;
    setCapabilities((current) => [...current, { id: uid("cap"), name: capabilityForm.name.trim(), code: capabilityForm.code.trim().toUpperCase(), description: capabilityForm.description.trim(), enabled: capabilityForm.enabled }]);
    setCapabilityForm(emptyCapability()); setSubmitted(false);
  };
  const save = (publish: boolean) => {
    setSubmitted(true);
    if (basicInvalid || publish && activePlans === 0) { if (basicInvalid) setStep(1); else setStep(2); return; }
    const normalizedPlans = plans.map((plan) => ({ ...plan, customValues: Object.fromEntries(fields.map((field) => [field.key, field.defaultValue ?? null])) }));
    const created = addProduct({ ...basic, code: basic.code.trim().toUpperCase(), status: publish ? "ACTIVE" : "DRAFT", plans: normalizedPlans, customFields: fields, capabilities });
    if (created) { reset(); onCreated(created); }
  };
  const planColumns = useMemo(() => [
    { title: en ? "Plan" : "版本", render: (_: unknown, item: ProductPlan) => <div><strong>{item.name}</strong><small className="block text-muted-foreground">{item.code}</small></div> },
    { title: en ? "Billing" : "计费周期", dataIndex: "billingCycle" },
    { title: en ? "List Price" : "目录价", render: (_: unknown, item: ProductPlan) => item.pricingMode === "CONTACT" ? (en ? "Contact for Quote" : "联系销售咨询") : `${item.currency} ${item.unitPrice}` },
    { title: en ? "Status" : "状态", dataIndex: "status" },
    { title: en ? "Actions" : "操作", render: (_: unknown, item: ProductPlan) => <div className="table-row-actions"><Button size="small" onClick={() => setPlanForm({ id: item.id, name: item.name, code: item.code, billingCycle: item.billingCycle, pricingMode: item.pricingMode, currency: item.currency, unitPrice: item.unitPrice === undefined ? "" : String(item.unitPrice), description: item.description || "", status: item.status })}>{en ? "Edit" : "编辑"}</Button><Button size="small" type="danger" onClick={() => setPlans((current) => current.filter((plan) => plan.id !== item.id))}>{en ? "Remove" : "移除"}</Button></div> },
  ], [en]);

  return <FormSideSheet visible={open} width={820} title={en ? "Create Product" : "创建产品"} onCancel={close} footer={<><Button onClick={close}>{en ? "Cancel" : "取消"}</Button><Button onClick={() => save(false)}>{en ? "Save as Draft" : "保存草稿"}</Button>{step > 1 && <Button onClick={() => { setSubmitted(false); setStep((current) => current - 1); }}>{en ? "Back" : "上一步"}</Button>}{step < 3 ? <Button theme="solid" onClick={next}>{en ? "Next" : "下一步"}</Button> : <Button theme="solid" onClick={() => save(true)}>{en ? "Publish Product" : "发布产品"}</Button>}</>}>
    <div className="space-y-5"><ol className="grid grid-cols-3 gap-2" aria-label={en ? "Product creation steps" : "产品创建步骤"}>{stepLabels.map((label, index) => <li key={label} className={`rounded-md border px-3 py-2 text-sm ${step === index + 1 ? "border-primary bg-primary/5 font-medium text-primary" : "text-muted-foreground"}`}><span className="mr-2 tabular-nums">{index + 1}</span>{label}</li>)}</ol>
      {step === 1 && <div className="form-grid"><Required id="wizard-product-name" label={en ? "Product Name" : "产品名称"} value={basic.name} invalid={submitted && !basic.name.trim()} onChange={(name) => setBasic((current) => ({ ...current, name }))} /><Required id="wizard-product-code" label={en ? "Product Code" : "产品编码"} value={basic.code} invalid={submitted && (!basic.code.trim() || productCodeConflict)} error={productCodeConflict ? (en ? "Product code already exists" : "产品编码已存在") : undefined} onChange={(code) => setBasic((current) => ({ ...current, code }))} /><Required id="wizard-product-brand" label={en ? "Brand" : "品牌"} value={basic.brand} invalid={submitted && !basic.brand.trim()} onChange={(brand) => setBasic((current) => ({ ...current, brand }))} /><Required id="wizard-product-category" label={en ? "Category" : "产品类别"} value={basic.category} invalid={submitted && !basic.category.trim()} onChange={(category) => setBasic((current) => ({ ...current, category }))} /><Field><FieldLabel>{en ? "Delivery Model" : "交付模式"}</FieldLabel><Select aria-label={en ? "Delivery Model" : "交付模式"} value={basic.deliveryModel} onChange={(value) => setBasic((current) => ({ ...current, deliveryModel: String(value) as ProductDeliveryModel }))} optionList={localizedDeliveryOptions} /></Field><Required id="wizard-product-market" label={en ? "Market" : "销售市场"} value={basic.market} invalid={submitted && !basic.market.trim()} onChange={(market) => setBasic((current) => ({ ...current, market }))} /><Field className="wide"><FieldLabel htmlFor="wizard-product-description">{en ? "Description" : "产品说明"}</FieldLabel><TextArea id="wizard-product-description" value={basic.description} onChange={(description) => setBasic((current) => ({ ...current, description }))} /></Field><Field className="wide"><FieldDescription>{en ? `Existing brands: ${[...new Set(state.products.map((item) => item.brand))].join(", ")}. Existing categories: ${[...new Set(state.products.map((item) => item.category))].join(", ")}.` : `现有品牌：${[...new Set(state.products.map((item) => item.brand))].join("、")}；现有分类：${[...new Set(state.products.map((item) => item.category))].join("、")}。`}</FieldDescription></Field></div>}
      {step === 2 && <div className="space-y-5"><div className="form-grid"><Required id="wizard-plan-name" label={en ? "Plan Name" : "版本名称"} value={planForm.name} invalid={submitted && !planForm.name.trim()} onChange={(name) => setPlanForm((current) => ({ ...current, name }))} /><Required id="wizard-plan-code" label={en ? "Plan Code" : "版本编码"} value={planForm.code} invalid={submitted && (!planForm.code.trim() || plans.some((item) => item.id !== planForm.id && item.code.toLowerCase() === planForm.code.trim().toLowerCase()))} error={en ? "Plan code must be unique in this product" : "版本编码在当前产品内必须唯一"} onChange={(code) => setPlanForm((current) => ({ ...current, code }))} /><Field><FieldLabel>{en ? "Billing Cycle" : "计费周期"}</FieldLabel><Select aria-label={en ? "Billing Cycle" : "计费周期"} value={planForm.billingCycle} onChange={(value) => setPlanForm((current) => ({ ...current, billingCycle: String(value) as ProductBillingCycle }))} optionList={localizedBillingOptions} /></Field><Field><FieldLabel>{en ? "Pricing Mode" : "定价方式"}</FieldLabel><Select aria-label={en ? "Pricing Mode" : "定价方式"} value={planForm.pricingMode} onChange={(value) => setPlanForm((current) => ({ ...current, pricingMode: String(value) as ProductPricingMode }))} optionList={localizedPricingOptions} /></Field><Required id="wizard-plan-currency" label={en ? "Currency" : "币种"} value={planForm.currency} invalid={submitted && !planForm.currency.trim()} onChange={(currency) => setPlanForm((current) => ({ ...current, currency }))} />{planForm.pricingMode === "FIXED" && <Required id="wizard-plan-price" label={en ? "List Price" : "目录价"} type="number" value={planForm.unitPrice} invalid={submitted && (planForm.unitPrice === "" || Number(planForm.unitPrice) < 0)} onChange={(unitPrice) => setPlanForm((current) => ({ ...current, unitPrice }))} />}<Field><FieldLabel>{en ? "Status" : "状态"}</FieldLabel><Select aria-label={en ? "Plan Status" : "版本状态"} value={planForm.status} onChange={(value) => setPlanForm((current) => ({ ...current, status: String(value) as ProductPlan["status"] }))} optionList={localizedStatusOptions} /></Field><Field className="wide"><FieldLabel htmlFor="wizard-plan-description">{en ? "Description" : "版本说明"}</FieldLabel><TextArea id="wizard-plan-description" value={planForm.description} onChange={(description) => setPlanForm((current) => ({ ...current, description }))} /></Field></div><div className="flex justify-end"><Button onClick={addOrUpdatePlan}>{planForm.id ? (en ? "Update Plan" : "更新版本") : (en ? "Add Plan" : "添加版本")}</Button></div><Table rowKey="id" columns={planColumns} dataSource={plans} pagination={false} empty={<div className="p-6 text-center text-muted-foreground">{en ? "No plans yet. Draft products may be saved without a plan." : "尚未添加版本；草稿产品可以暂时没有版本。"}</div>} /></div>}
      {step === 3 && <div className="space-y-6"><section className="space-y-3"><h3 className="font-medium">{en ? "Product Specifications" : "产品规格"}</h3><div className="form-grid"><Required id="wizard-field-label" label={en ? "Field Name" : "字段名称"} value={fieldForm.label} invalid={submitted && !fieldForm.label.trim()} onChange={(label) => setFieldForm((current) => ({ ...current, label, key: current.key || label.trim().replace(/\W+(.)/gu, (_, char: string) => char.toUpperCase()).replace(/^[A-Z]/u, (char) => char.toLowerCase()) }))} /><Required id="wizard-field-key" label={en ? "Field Key" : "字段 Key"} value={fieldForm.key} invalid={submitted && (!fieldForm.key.trim() || fields.some((item) => item.key.toLowerCase() === fieldForm.key.trim().toLowerCase()))} onChange={(key) => setFieldForm((current) => ({ ...current, key }))} /><Field><FieldLabel>{en ? "Field Type" : "字段类型"}</FieldLabel><Select aria-label={en ? "Field Type" : "字段类型"} value={fieldForm.type} onChange={(value) => setFieldForm((current) => ({ ...current, type: String(value) as ProductCustomFieldType, defaultValue: "" }))} optionList={localizedFieldTypeOptions} /></Field>{fieldForm.type === "SELECT" && <Field><FieldLabel htmlFor="wizard-field-options">{en ? "Options" : "选项"}</FieldLabel><Input id="wizard-field-options" value={fieldForm.options} onChange={(options) => setFieldForm((current) => ({ ...current, options }))} placeholder="Basic, Pro, Enterprise" /></Field>}<Field><FieldLabel htmlFor="wizard-field-default">{en ? "Default Value" : "默认值"}</FieldLabel>{fieldForm.type === "BOOLEAN" ? <Select aria-label={en ? "Default Value" : "默认值"} value={fieldForm.defaultValue || "false"} onChange={(value) => setFieldForm((current) => ({ ...current, defaultValue: String(value) }))} optionList={[{ value: "false", label: en ? "No" : "否" }, { value: "true", label: en ? "Yes" : "是" }]} /> : <Input id="wizard-field-default" type={fieldForm.type === "NUMBER" ? "number" : "text"} value={fieldForm.defaultValue} onChange={(defaultValue) => setFieldForm((current) => ({ ...current, defaultValue }))} />}</Field><Field orientation="horizontal"><div className="flex-1"><FieldLabel>{en ? "Required" : "必填"}</FieldLabel><FieldDescription>{en ? "Required specifications need a default during creation." : "创建时将必填规格的默认值写入全部版本。"}</FieldDescription></div><Switch aria-label={en ? "Required specification" : "必填规格"} checked={fieldForm.required} onCheckedChange={(required) => setFieldForm((current) => ({ ...current, required }))} /></Field><Field className="wide"><FieldLabel htmlFor="wizard-field-description">{en ? "Specification Description" : "规格说明"}</FieldLabel><TextArea id="wizard-field-description" value={fieldForm.description} onChange={(description) => setFieldForm((current) => ({ ...current, description }))} /></Field></div><div className="flex justify-end"><Button onClick={addField}>{en ? "Add Specification" : "添加规格"}</Button></div>{fields.length > 0 && <div className="flex flex-wrap gap-2">{fields.map((field) => <Button key={field.id} size="small" onClick={() => setFields((current) => current.filter((item) => item.id !== field.id))}>{field.label} ×</Button>)}</div>}</section>
        <section className="space-y-3 border-t pt-5"><h3 className="font-medium">{en ? "Capabilities / Add-ons" : "附加能力"}</h3><div className="form-grid"><Required id="wizard-capability-name" label={en ? "Capability Name" : "能力名称"} value={capabilityForm.name} invalid={submitted && !capabilityForm.name.trim()} onChange={(name) => setCapabilityForm((current) => ({ ...current, name }))} /><Required id="wizard-capability-code" label={en ? "Capability Code" : "能力编码"} value={capabilityForm.code} invalid={submitted && (!capabilityForm.code.trim() || capabilities.some((item) => item.code?.toLowerCase() === capabilityForm.code.trim().toLowerCase()))} onChange={(code) => setCapabilityForm((current) => ({ ...current, code }))} /><Field className="wide"><FieldLabel htmlFor="wizard-capability-description">{en ? "Description" : "能力说明"}</FieldLabel><TextArea id="wizard-capability-description" value={capabilityForm.description} onChange={(description) => setCapabilityForm((current) => ({ ...current, description }))} /></Field><Field orientation="horizontal"><div className="flex-1"><FieldLabel>{en ? "Active" : "启用"}</FieldLabel></div><Switch aria-label={en ? "Capability active" : "启用附加能力"} checked={capabilityForm.enabled} onCheckedChange={(enabled) => setCapabilityForm((current) => ({ ...current, enabled }))} /></Field></div><div className="flex justify-end"><Button onClick={addCapability}>{en ? "Add Capability" : "添加能力"}</Button></div>{capabilities.length > 0 && <div className="flex flex-wrap gap-2">{capabilities.map((capability) => <Button key={capability.id} size="small" onClick={() => setCapabilities((current) => current.filter((item) => item.id !== capability.id))}>{capability.name} · {capability.code} ×</Button>)}</div>}</section></div>}
    </div>
  </FormSideSheet>;
}

function Required({ id, label, value, invalid, onChange, error, type = "text" }: { id: string; label: string; value: string; invalid: boolean; onChange: (value: string) => void; error?: string; type?: string }) {
  return <Field data-invalid={invalid}><FieldLabel htmlFor={id}>{label}</FieldLabel><Input id={id} type={type} aria-invalid={invalid} value={value} onChange={onChange} /><FieldError>{invalid ? error || (/[^\u0000-\u007f]/.test(label) ? `请输入${label}` : `${label} is required`) : undefined}</FieldError></Field>;
}
