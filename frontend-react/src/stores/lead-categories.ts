import type { CrmState, LeadCategory } from "@/types/crm";

const createdAt = "2026-12-03T00:00:00.000Z";
const definitions: Array<[string, string, string, string]> = [
  ["STANDARD_SOFTWARE", "标准软件产品", "Standard Software", "KiviCube、Tyron、标准化 SaaS 软件与企业软件"],
  ["CUSTOM_SOFTWARE_DEVELOPMENT", "定制软件开发", "Custom Software Development", "小程序、App、Web、管理后台、CRM/ERP 与 API 开发"],
  ["DESIGN_SERVICE", "设计服务", "Design Services", "UI、UX、品牌视觉、交互与产品原型设计"],
  ["IMPLEMENTATION_INTEGRATION", "技术实施与系统集成", "Implementation & Integration", "部署、配置、集成、迁移与系统对接"],
  ["CONSULTING_SOLUTION", "技术咨询与解决方案", "Consulting & Solutions", "IT、数字化转型、架构、AI 与可行性咨询"],
  ["MAINTENANCE_SUPPORT", "运维与技术支持", "Maintenance & Support", "运维、维护、支持、故障处理与升级"],
  ["TRAINING_ENABLEMENT", "培训与技术赋能", "Training & Enablement", "软件、产品和企业内部技术培训"],
  ["HARDWARE", "硬件及智能设备", "Hardware & Smart Devices", "智能硬件、交互设备、IoT 与配套终端"],
  ["DIGITAL_ASSET", "数字内容及数字资产", "Digital Content & Assets", "数字素材、3D 模型、内容资源与授权资产"],
];

export const DEFAULT_LEAD_CATEGORIES: LeadCategory[] = definitions.map(([code, name, nameEn, description], index) => ({
  id: `lead-category-${code.toLowerCase().replaceAll("_", "-")}`,
  code, name, nameEn, description, sortOrder: (index + 1) * 10,
  status: "ACTIVE", createdAt, updatedAt: createdAt,
}));

export const getLeadCategories = (state: CrmState) => state.leadCategories?.length ? state.leadCategories : DEFAULT_LEAD_CATEGORIES;
const slug = (value: string) => value.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "") || `CUSTOM_${Date.now()}`;
const assertHq = (state: CrmState) => { if (state.users.find((u) => u.id === state.currentUserId)?.role !== "HQ_ADMIN") throw new Error("仅 HQ 管理员可以管理线索分类"); };

export function addLeadCategoryState(state: CrmState, input: Pick<LeadCategory, "name" | "nameEn" | "description" | "sortOrder">, now: string): { state: CrmState; record: LeadCategory } {
  assertHq(state); const rows = getLeadCategories(state); const name = input.name.trim(); const code = slug(input.nameEn || name);
  if (!name) throw new Error("请填写分类名称");
  if (rows.some((row) => row.name.toLowerCase() === name.toLowerCase())) throw new Error("分类名称不能重复");
  if (rows.some((row) => row.code === code)) throw new Error("分类编码不能重复");
  const record: LeadCategory = { id: `lead-category-${Date.now()}`, code, name, nameEn: input.nameEn.trim(), description: input.description.trim(), sortOrder: input.sortOrder, status: "ACTIVE", createdAt: now, updatedAt: now };
  return { state: { ...state, leadCategories: [...rows, record] }, record };
}
export function updateLeadCategoryState(state: CrmState, id: string, patch: Partial<Pick<LeadCategory, "name" | "nameEn" | "description" | "sortOrder" | "status">>, now: string): CrmState {
  assertHq(state); const rows = getLeadCategories(state); const current = rows.find((row) => row.id === id); if (!current) throw new Error("线索分类不存在");
  const next = { ...current, ...patch, name: patch.name?.trim() ?? current.name, updatedAt: now };
  if (!next.name) throw new Error("请填写分类名称");
  if (rows.some((row) => row.id !== id && row.name.toLowerCase() === next.name.toLowerCase())) throw new Error("分类名称不能重复");
  return { ...state, leadCategories: rows.map((row) => row.id === id ? next : row) };
}
