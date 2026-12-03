import { useMemo, useState } from "react";
import { Button, Input, SideSheet, Table, Tag, TextArea } from "@/components/crm/ui";
import { PageHeader } from "@/components/CrmUi";
import { Search } from "lucide-react";
import { useCrm } from "@/stores/crm-store";
import type { LeadCategory } from "@/types/crm";
import { getActiveLocale } from "@/i18n/locale";

type Form = Pick<LeadCategory, "name" | "nameEn" | "description" | "sortOrder">;
const blank = (): Form => ({ name: "", nameEn: "", description: "", sortOrder: 100 });

export function LeadCategoriesPage() {
  const { state, currentUser, getLeadCategories, addLeadCategory, updateLeadCategory } = useCrm();
  const en = getActiveLocale() === "en-US"; const canManage = currentUser.role === "HQ_ADMIN";
  const [query, setQuery] = useState(""); const [editing, setEditing] = useState<LeadCategory | "new" | null>(null);
  const categories = getLeadCategories();
  const rows = useMemo(() => categories.filter((row) => `${row.name} ${row.nameEn} ${row.code} ${row.description}`.toLowerCase().includes(query.trim().toLowerCase())), [categories, query]);
  const columns = [
    { title: en ? "Category" : "分类名称", dataIndex: en ? "nameEn" : "name", render: (_: unknown, row: LeadCategory) => <strong>{en ? row.nameEn || row.name : row.name}</strong> },
    { title: en ? "Chinese Name" : "English Name", dataIndex: en ? "name" : "nameEn" },
    { title: "Code", dataIndex: "code", width: 230 },
    { title: en ? "Description" : "描述", dataIndex: "description" },
    { title: en ? "Usage" : "使用数量", render: (_: unknown, row: LeadCategory) => state.leads.filter((lead) => lead.leadCategoryId === row.id).length, width: 100 },
    { title: en ? "Status" : "状态", dataIndex: "status", render: (value: string) => <Tag color={value === "ACTIVE" ? "green" : "grey"}>{value}</Tag>, width: 120 },
    ...(canManage ? [{ title: en ? "Actions" : "操作", width: 180, render: (_: unknown, row: LeadCategory) => <div className="table-row-actions"><Button size="small" onClick={() => setEditing(row)}>{en ? "Edit" : "编辑"}</Button><Button size="small" onClick={() => updateLeadCategory(row.id, { status: row.status === "ACTIVE" ? "DISABLED" : "ACTIVE" })}>{row.status === "ACTIVE" ? (en ? "Disable" : "停用") : (en ? "Enable" : "启用")}</Button></div> }] : []),
  ];
  return <div className="page"><PageHeader title={en ? "Lead Categories" : "线索分类"} description={en ? "A shared commercial classification dictionary for all distributors." : "集团共享的商业类型字典；“其他”仅在创建线索时提供。"} actions={canManage && <Button theme="solid" onClick={() => setEditing("new")}>{en ? "Create Category" : "创建分类"}</Button>} /><section className="data-surface"><div className="table-toolbar"><Input prefix={<Search />} value={query} onChange={setQuery} showClear placeholder={en ? "Search categories" : "搜索分类"} /></div><Table rowKey="id" columns={columns} dataSource={rows} pagination={false} /></section>{editing && <CategorySheet category={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSave={(form) => { if (editing === "new") addLeadCategory(form); else updateLeadCategory(editing.id, form); setEditing(null); }} />}</div>;
}

function CategorySheet({ category, onClose, onSave }: { category?: LeadCategory; onClose: () => void; onSave: (form: Form) => void }) {
  const en = getActiveLocale() === "en-US"; const [form, setForm] = useState<Form>(category ? { name: category.name, nameEn: category.nameEn, description: category.description, sortOrder: category.sortOrder } : blank());
  return <SideSheet visible title={category ? (en ? "Edit Lead Category" : "编辑线索分类") : (en ? "Create Lead Category" : "创建线索分类")} width={620} onCancel={onClose} footer={<div className="sheet-footer"><span className="sheet-footer-spacer" /><Button onClick={onClose}>{en ? "Cancel" : "取消"}</Button><Button theme="solid" disabled={!form.name.trim()} onClick={() => onSave(form)}>{en ? "Save" : "保存"}</Button></div>}><div className="form-stack"><label>{en ? "Chinese Name" : "中文名称"}<Input value={form.name} onChange={(name) => setForm((v) => ({ ...v, name }))} /></label><label>{en ? "English Name" : "英文名称"}<Input value={form.nameEn} onChange={(nameEn) => setForm((v) => ({ ...v, nameEn }))} /></label><label>{en ? "Description" : "分类描述"}<TextArea value={form.description} onChange={(description) => setForm((v) => ({ ...v, description }))} /></label><label>{en ? "Sort Order" : "排序"}<Input type="number" value={String(form.sortOrder)} onChange={(value) => setForm((v) => ({ ...v, sortOrder: Number(value) || 0 }))} /></label>{category && <label>Code<Input value={category.code} disabled /></label>}</div></SideSheet>;
}
