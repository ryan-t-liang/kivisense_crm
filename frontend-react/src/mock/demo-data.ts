import type {
  Activity,
  Contact,
  CrmState,
  CrmTask,
  CustomerSubscription,
  Deal,
  DemoUser,
  Distributor,
  EmailMessage,
  Lead,
  Organization,
  Product,
} from "@/types/crm";
import { DEFAULT_LEAD_CATEGORIES } from "@/stores/lead-categories";

const isoDaysAgo = (days: number, hour = 10) => {
  const date = new Date();
  date.setHours(hour, 20, 0, 0);
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

const isoDaysAhead = (days: number) => {
  const date = new Date();
  date.setHours(18, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date.toISOString();
};

const distributors: Distributor[] = [
  {
    id: "dist-hq",
    name: "Kivisense HQ",
    code: "HQ",
    country: "Global",
    region: "Global",
    status: "ACTIVE",
  },
  {
    id: "dist-cn",
    name: "Shanghai Partner",
    code: "CN-SH",
    country: "China",
    region: "Shanghai",
    status: "ACTIVE",
  },
  {
    id: "dist-sg",
    name: "Singapore Partner",
    code: "SG",
    country: "Singapore",
    region: "Southeast Asia",
    status: "ACTIVE",
  },
  {
    id: "dist-kr",
    name: "Korea Partner",
    code: "KR",
    country: "Korea",
    region: "Seoul",
    status: "ACTIVE",
  },
  {
    id: "dist-jp",
    name: "Japan Partner",
    code: "JP",
    country: "Japan",
    region: "Tokyo",
    status: "ACTIVE",
  },
];

const users: DemoUser[] = [
  {
    id: "user-kivisense-admin",
    name: "Kivisense Admin",
    email: "admin@kivisense.com",
    role: "HQ_ADMIN",
    distributorId: "dist-hq",
    title: "Kivisense Administrator",
    avatarColor: "green",
  },
  {
    id: "user-kivisense-sales",
    name: "Kivisense Sales",
    email: "sales@kivisense.com",
    role: "DISTRIBUTOR_SALES",
    distributorId: "dist-hq",
    title: "Kivisense Sales",
    avatarColor: "blue",
  },
  {
    id: "user-ryan",
    name: "Ryan",
    email: "ryan@kivisense.com",
    role: "HQ_ADMIN",
    distributorId: "dist-hq",
    title: "Kivisense Super Admin",
    avatarColor: "green",
  },
  {
    id: "user-mia",
    name: "Mia",
    email: "mia@kivisense.com",
    role: "HQ_ADMIN",
    distributorId: "dist-hq",
    title: "Channel Operations",
    avatarColor: "blue",
  },
  {
    id: "user-jason",
    name: "Jason",
    email: "jason@shanghai-partner.com",
    role: "DISTRIBUTOR_MANAGER",
    distributorId: "dist-cn",
    title: "Distributor Manager",
    avatarColor: "amber",
  },
  {
    id: "user-lina",
    name: "Lina",
    email: "lina@shanghai-partner.com",
    role: "DISTRIBUTOR_SALES",
    distributorId: "dist-cn",
    title: "Distributor Sales",
    avatarColor: "pink",
  },
  {
    id: "user-emma",
    name: "Emma",
    email: "emma@singapore-partner.com",
    role: "DISTRIBUTOR_MANAGER",
    distributorId: "dist-sg",
    title: "Distributor Manager",
    avatarColor: "cyan",
  },
  {
    id: "user-noah",
    name: "Noah",
    email: "noah@singapore-partner.com",
    role: "DISTRIBUTOR_SALES",
    distributorId: "dist-sg",
    title: "Distributor Sales",
    avatarColor: "violet",
  },
  {
    id: "user-minjun",
    name: "Min-jun",
    email: "minjun@korea-partner.com",
    role: "DISTRIBUTOR_MANAGER",
    distributorId: "dist-kr",
    title: "Distributor Manager",
    avatarColor: "red",
  },
  {
    id: "user-soyeon",
    name: "So-yeon",
    email: "soyeon@korea-partner.com",
    role: "DISTRIBUTOR_SALES",
    distributorId: "dist-kr",
    title: "Distributor Sales",
    avatarColor: "grey",
  },
  {
    id: "user-haruto",
    name: "Haruto",
    email: "haruto@japan-partner.com",
    role: "DISTRIBUTOR_MANAGER",
    distributorId: "dist-jp",
    title: "Distributor Manager",
    avatarColor: "light-blue",
  },
  {
    id: "user-aoi",
    name: "Aoi",
    email: "aoi@japan-partner.com",
    role: "DISTRIBUTOR_SALES",
    distributorId: "dist-jp",
    title: "Distributor Sales",
    avatarColor: "lime",
  },
];

const capabilityNames = [
  "Image AR",
  "World AR",
  "Face AR",
  "Body AR",
  "Landmark AR",
  "Cloud Recognition",
  "WebAR Domain",
  "AI Capabilities",
];
const capabilities = capabilityNames.map((name, index) => ({
  id: `cap-${index + 1}`,
  name,
  description: `${name} product capability`,
  enabled: true,
}));
const products: Product[] = [
  {
    id: "product-kivicube",
    name: "Kivicube",
    brand: "Kivicube",
    code: "KVC-WEBAR",
    category: "AR Creation Platform",
    deliveryModel: "SAAS",
    market: "Global",
    description:
      "No-code WebAR creation, publishing and developer-integration platform.",
    status: "ACTIVE",
    capabilities,
    customFields: [
      {
        id: "field-kvc-scenes",
        key: "sceneQuota",
        label: "Scene Quota",
        group: "Usage Limits",
        type: "TEXT",
        unit: "scenes",
        required: true,
        options: [],
      },
      {
        id: "field-kvc-recognition",
        key: "recognitionQuota",
        label: "Recognition Quota",
        group: "Usage Limits",
        type: "TEXT",
        unit: "successful recognitions/year",
        required: true,
        options: [],
      },
      {
        id: "field-kvc-qps",
        key: "sceneQps",
        label: "Scene Concurrency",
        group: "Performance",
        type: "NUMBER",
        unit: "QPS",
        required: true,
        options: [],
      },
      {
        id: "field-kvc-watermark",
        key: "watermarkPolicy",
        label: "Watermark Policy",
        group: "Commercial Rights",
        type: "SELECT",
        unit: "",
        required: true,
        options: ["Included", "Partial", "Add-on Removal"],
      },
      {
        id: "field-kvc-support",
        key: "supportLevel",
        label: "Support Level",
        group: "Service",
        type: "SELECT",
        unit: "",
        required: true,
        options: [
          "Community",
          "72-hour Email",
          "48-hour Email",
          "Dedicated 1:1",
        ],
      },
    ],
    plans: [
      {
        id: "plan-kvc-basic",
        name: "Basic",
        code: "KVC-BASIC",
        status: "ACTIVE",
        audience: "Personal learning and research",
        billingCycle: "FREE",
        pricingMode: "FIXED",
        currency: "CNY",
        unitPrice: 0,
        customValues: {
          sceneQuota: "2",
          recognitionQuota: "500",
          sceneQps: 2,
          watermarkPolicy: "Included",
          supportLevel: "Community",
        },
      },
      {
        id: "plan-kvc-personal",
        name: "Personal",
        code: "KVC-PERSONAL-Y",
        status: "ACTIVE",
        audience: "Individual AR creators",
        billingCycle: "ANNUAL",
        pricingMode: "FIXED",
        currency: "CNY",
        unitPrice: 79.9,
        customValues: {
          sceneQuota: "4 (expandable)",
          recognitionQuota: "5,000",
          sceneQps: 2,
          watermarkPolicy: "Included",
          supportLevel: "72-hour Email",
        },
      },
      {
        id: "plan-kvc-advanced",
        name: "Advanced",
        code: "KVC-ADVANCED-Y",
        status: "ACTIVE",
        audience: "Commercial no-code projects",
        billingCycle: "ANNUAL",
        pricingMode: "FIXED",
        currency: "CNY",
        unitPrice: 5300,
        customValues: {
          sceneQuota: "10 (expandable)",
          recognitionQuota: "100,000",
          sceneQps: 50,
          watermarkPolicy: "Partial",
          supportLevel: "48-hour Email",
        },
      },
      {
        id: "plan-kvc-enterprise",
        name: "Enterprise",
        code: "KVC-ENTERPRISE-Y",
        status: "ACTIVE",
        audience: "Enterprise commercial projects",
        billingCycle: "ANNUAL",
        pricingMode: "FIXED",
        currency: "CNY",
        unitPrice: 10600,
        customValues: {
          sceneQuota: "Unlimited",
          recognitionQuota: "1,000,000",
          sceneQps: 50,
          watermarkPolicy: "Add-on Removal",
          supportLevel: "Dedicated 1:1",
        },
      },
    ],
  },
  {
    id: "product-kiviview",
    name: "Kiviview",
    brand: "Kivisense",
    code: "KVS-KIVIVIEW",
    category: "3D Commerce Viewer",
    deliveryModel: "LICENSE",
    market: "Global",
    description: "High-fidelity 3D product visualization for commerce.",
    status: "ACTIVE",
    capabilities: capabilities.filter((_, index) =>
      [0, 1, 5, 6].includes(index),
    ),
    customFields: [
      {
        id: "field-kvv-domains",
        key: "authorizedDomains",
        label: "Authorized Domains",
        group: "Deployment",
        type: "NUMBER",
        unit: "domains",
        required: true,
        options: [],
      },
      {
        id: "field-kvv-models",
        key: "modelQuota",
        label: "Published Model Quota",
        group: "Usage Limits",
        type: "NUMBER",
        unit: "models",
        required: true,
        options: [],
      },
      {
        id: "field-kvv-analytics",
        key: "commerceAnalytics",
        label: "Commerce Analytics",
        group: "Capabilities",
        type: "BOOLEAN",
        unit: "",
        required: true,
        options: [],
      },
    ],
    plans: [
      {
        id: "plan-kvv-growth",
        name: "Growth",
        code: "KVV-GROWTH-Y",
        status: "ACTIVE",
        audience: "Growing commerce teams",
        billingCycle: "ANNUAL",
        pricingMode: "CONTACT",
        currency: "USD",
        customValues: {
          authorizedDomains: 2,
          modelQuota: 100,
          commerceAnalytics: true,
        },
      },
      {
        id: "plan-kvv-enterprise",
        name: "Enterprise",
        code: "KVV-ENTERPRISE-Y",
        status: "ACTIVE",
        audience: "Multi-brand commerce organizations",
        billingCycle: "ANNUAL",
        pricingMode: "CONTACT",
        currency: "USD",
        customValues: {
          authorizedDomains: 20,
          modelQuota: 2000,
          commerceAnalytics: true,
        },
      },
    ],
  },
  {
    id: "product-kivistudio",
    name: "KiviStudio",
    brand: "Kivisense",
    code: "KVS-STUDIO",
    category: "AI Content Workspace",
    deliveryModel: "SAAS",
    market: "Global",
    description: "AI-assisted spatial content production workspace.",
    status: "ACTIVE",
    capabilities: capabilities.filter((_, index) =>
      [2, 3, 4, 7].includes(index),
    ),
    customFields: [
      {
        id: "field-kvs-seats",
        key: "includedSeats",
        label: "Included Seats",
        group: "Workspace",
        type: "NUMBER",
        unit: "seats",
        required: true,
        options: [],
      },
      {
        id: "field-kvs-generation",
        key: "generationCredits",
        label: "AI Generation Credits",
        group: "Usage Limits",
        type: "NUMBER",
        unit: "credits/month",
        required: true,
        options: [],
      },
      {
        id: "field-kvs-review",
        key: "brandReview",
        label: "Brand Review Workflow",
        group: "Workflow",
        type: "BOOLEAN",
        unit: "",
        required: true,
        options: [],
      },
    ],
    plans: [
      {
        id: "plan-kvs-team",
        name: "Team",
        code: "KVS-TEAM-M",
        status: "ACTIVE",
        audience: "Creative production teams",
        billingCycle: "MONTHLY",
        pricingMode: "CONTACT",
        currency: "USD",
        customValues: {
          includedSeats: 5,
          generationCredits: 500,
          brandReview: true,
        },
      },
      {
        id: "plan-kvs-enterprise",
        name: "Enterprise",
        code: "KVS-ENTERPRISE-Y",
        status: "ACTIVE",
        audience: "Global content operations",
        billingCycle: "ANNUAL",
        pricingMode: "CONTACT",
        currency: "USD",
        customValues: {
          includedSeats: 50,
          generationCredits: 10000,
          brandReview: true,
        },
      },
    ],
  },
];

const companySeeds = [
  ["Nike China", "Sportswear", "China"],
  ["Samsung Electronics", "Consumer Electronics", "Korea"],
  ["L'Oréal APAC", "Beauty", "Singapore"],
  ["BMW China", "Automotive", "China"],
  ["Shiseido", "Beauty", "Japan"],
  ["LEGO Asia", "Toys", "Singapore"],
  ["Hyundai", "Automotive", "Korea"],
  ["Uniqlo", "Fashion", "Japan"],
  ["Starbucks China", "Retail", "China"],
  ["Decathlon APAC", "Sports Retail", "Singapore"],
  ["Sony Interactive", "Entertainment", "Japan"],
  ["Amorepacific", "Beauty", "Korea"],
] as const;
const distributorCycle = [
  "dist-cn",
  "dist-kr",
  "dist-sg",
  "dist-cn",
  "dist-jp",
  "dist-sg",
  "dist-kr",
  "dist-jp",
  "dist-cn",
  "dist-sg",
  "dist-jp",
  "dist-kr",
];
const ownerByDistributor: Record<string, string[]> = {
  "dist-cn": ["user-jason", "user-lina"],
  "dist-sg": ["user-emma", "user-noah"],
  "dist-kr": ["user-minjun", "user-soyeon"],
  "dist-jp": ["user-haruto", "user-aoi"],
};

const organizations: Organization[] = companySeeds.map(
  ([name, industry, country], index) => {
    const distributorId = distributorCycle[index];
    return {
      id: `org-${index + 1}`,
      name,
      industry,
      country,
      distributorId,
      ownerId: ownerByDistributor[distributorId][index % 2],
      lastActivityAt: isoDaysAgo(index % 18),
    };
  },
);

const firstNames = [
  "Bob",
  "Sofia",
  "Daniel",
  "Alicia",
  "Ethan",
  "Hana",
  "Leo",
  "Grace",
  "Lucas",
  "Yuna",
  "Oliver",
  "Mei",
  "Henry",
  "Chloe",
  "Kenji",
  "Nora",
  "Marcus",
  "Ava",
  "Jisoo",
  "Theo",
  "Mina",
  "Felix",
  "Iris",
  "Kai",
];
const lastNames = [
  "Martinez",
  "Chen",
  "Kim",
  "Tan",
  "Li",
  "Sato",
  "Wang",
  "Lim",
  "Zhang",
  "Park",
  "Ito",
  "Lee",
];
const contacts: Contact[] = firstNames.map((firstName, index) => {
  const organization = organizations[index % organizations.length];
  const name = `${firstName} ${lastNames[index % lastNames.length]}`;
  return {
    id: `contact-${index + 1}`,
    name,
    organizationId: organization.id,
    jobTitle: [
      "Marketing Director",
      "Innovation Lead",
      "Digital Commerce Manager",
      "Product Manager",
    ][index % 4],
    email: `${firstName.toLowerCase()}.${lastNames[index % lastNames.length].toLowerCase()}@example.com`,
    phone: `+${index % 3 === 0 ? "86" : index % 3 === 1 ? "65" : "81"} 138 0000 ${String(1000 + index)}`,
    linkedin: `linkedin.com/in/${firstName.toLowerCase()}-${index + 1}`,
    whatsapp: `+65 9000 ${String(1000 + index)}`,
    wechat: `kivi_${firstName.toLowerCase()}${index + 1}`,
    country: organization.country,
    ownerId: organization.ownerId,
    distributorId: organization.distributorId,
    lastActivityAt: isoDaysAgo(index % 21),
  };
});

const leadStatuses: Lead["status"][] = [
  "NEW",
  "CONTACTED",
  "NURTURING",
  "QUALIFIED",
  "CONVERTED",
  "UNQUALIFIED",
];
const sources = [
  "Website",
  "Event / Trade Show",
  "Partner Referral",
  "Customer Referral",
  "Paid Search / Social",
  "Outbound Sales",
];
const interestSets = [
  ["Kivicube"],
  ["Kiviview"],
  ["KiviStudio"],
  ["Kivicube", "Kiviview"],
];
const leads: Lead[] = Array.from({ length: 36 }, (_, index) => {
  const contact = contacts[index % contacts.length];
  const organization = organizations.find(
    (item) => item.id === contact.organizationId,
  )!;
  return {
    id: `lead-${index + 1}`,
    name:
      index === 0
        ? "China AR Campaign Inquiry"
        : `${organization.name} ${interestSets[index % interestSets.length][0]} Inquiry ${index + 1}`,
    description:
      index === 0
        ? "了解高级版本、交付范围与演示安排"
        : `了解 ${interestSets[index % interestSets.length][0]} 的适用版本与交付范围`,
    organizationId: organization.id,
    contactId: contact.id,
    productInterest: interestSets[index % interestSets.length],
    status: leadStatuses[index % leadStatuses.length],
    ownerId: contact.ownerId,
    distributorId: contact.distributorId,
    source: sources[index % sources.length],
    createdAt: isoDaysAgo(index % 42, 9),
    lastActivityAt: isoDaysAgo(index % 17, 14),
    ...(index % leadStatuses.length === 4
      ? {
          convertedDealId: `deal-${Math.floor(index / leadStatuses.length) + 1}`,
        }
      : {}),
  };
});

const dealStages: Deal["stage"][] = [
  "DISCOVERY",
  "SOLUTION",
  "QUOTATION",
  "NEGOTIATION",
  "WON",
  "LOST",
];
const deals: Deal[] = Array.from({ length: 24 }, (_, index) => {
  const sourceLead =
    index < 6
      ? leads.find((item) => item.convertedDealId === `deal-${index + 1}`)
      : undefined;
  const organization = sourceLead
    ? organizations.find((item) => item.id === sourceLead.organizationId)!
    : organizations[index % organizations.length];
  const contact = sourceLead
    ? contacts.find((item) => item.id === sourceLead.contactId)!
    : contacts.find((item) => item.organizationId === organization.id)!;
  const product = sourceLead
    ? products.find((item) => sourceLead.productInterest.includes(item.name))!
    : products[index % products.length];
  return {
    id: `deal-${index + 1}`,
    name:
      index === 0
        ? "Nike China - AR Campaign"
        : `${organization.name} - ${product.name} Program ${index + 1}`,
    organizationId: organization.id,
    primaryContactId: contact.id,
    productId: product.id,
    capabilityIds: product.capabilities
      .slice(0, 2 + (index % 3))
      .map((item) => item.id),
    stage: dealStages[index % dealStages.length],
    ownerId: organization.ownerId,
    distributorId: organization.distributorId,
    expectedClose: isoDaysAhead(7 + index * 3),
    probability: [20, 40, 60, 75, 100, 0][index % 6],
    priority: (["HIGH", "MEDIUM", "LOW"] as const)[index % 3],
    requirementSummary: `${product.name} customer project requirement`,
    requirementDetail: `Confirm the ${product.name} edition, delivery scope, usage quota and launch schedule with the customer.`,
    conversionNote:
      index % 2 === 0 ? "Converted after qualification review." : "",
    sourceLeadId: sourceLead?.id,
    createdAt: isoDaysAgo((index * 2) % 60),
    lastActivityAt: isoDaysAgo(index % 14, 15),
  };
});

const customerSubscriptions: CustomerSubscription[] = [
  {
    id: "subscription-1",
    organizationId: "org-1",
    contactId: "contact-1",
    productId: "product-kivicube",
    planId: "plan-kvc-enterprise",
    sourceDealId: "deal-1",
    ownerId: "user-jason",
    distributorId: "dist-cn",
    startedAt: isoDaysAgo(351),
    expiresAt: isoDaysAhead(14),
    status: "ACTIVE",
    renewalStage: "CONTACTED",
    autoRenew: false,
    notes: "Confirm next-year cloud-recognition volume before proposal.",
    createdAt: isoDaysAgo(351),
    lastActivityAt: isoDaysAgo(2),
  },
  {
    id: "subscription-2",
    organizationId: "org-2",
    contactId: "contact-2",
    productId: "product-kiviview",
    planId: "plan-kvv-enterprise",
    ownerId: "user-minjun",
    distributorId: "dist-kr",
    startedAt: isoDaysAgo(337),
    expiresAt: isoDaysAhead(28),
    status: "ACTIVE",
    renewalStage: "NOT_STARTED",
    autoRenew: false,
    notes: "Annual enterprise viewer license.",
    createdAt: isoDaysAgo(337),
    lastActivityAt: isoDaysAgo(7),
  },
  {
    id: "subscription-3",
    organizationId: "org-3",
    contactId: "contact-3",
    productId: "product-kivistudio",
    planId: "plan-kvs-team",
    ownerId: "user-emma",
    distributorId: "dist-sg",
    startedAt: isoDaysAgo(370),
    expiresAt: isoDaysAhead(-5),
    status: "ACTIVE",
    renewalStage: "PROPOSAL",
    autoRenew: false,
    notes: "Proposal shared; awaiting procurement confirmation.",
    createdAt: isoDaysAgo(370),
    lastActivityAt: isoDaysAgo(1),
  },
  {
    id: "subscription-4",
    organizationId: "org-6",
    contactId: "contact-6",
    productId: "product-kivicube",
    planId: "plan-kvc-advanced",
    ownerId: "user-noah",
    distributorId: "dist-sg",
    startedAt: isoDaysAgo(245),
    expiresAt: isoDaysAhead(120),
    status: "ACTIVE",
    renewalStage: "NOT_STARTED",
    autoRenew: true,
    notes: "Standard annual renewal.",
    createdAt: isoDaysAgo(245),
    lastActivityAt: isoDaysAgo(12),
  },
];

const activities: Activity[] = [
  ...leads.flatMap((lead, index) => [
    {
      id: `activity-lead-${index + 1}-1`,
      entityType: "LEAD" as const,
      entityId: lead.id,
      type: "SYSTEM" as const,
      actorId: lead.ownerId,
      title: "线索已创建",
      detail: `${lead.source} · ${lead.productInterest.join(" · ")}`,
      createdAt: lead.createdAt,
    },
    {
      id: `activity-lead-${index + 1}-2`,
      entityType: "LEAD" as const,
      entityId: lead.id,
      type: "CALL" as const,
      actorId: lead.ownerId,
      title: "电话记录已添加",
      detail: "已沟通产品匹配情况与下一步演示安排。",
      createdAt: lead.lastActivityAt,
    },
  ]),
  ...deals.flatMap((deal, index) => [
    {
      id: `activity-deal-${index + 1}-1`,
      entityType: "DEAL" as const,
      entityId: deal.id,
      type: "SYSTEM" as const,
      actorId: deal.ownerId,
      title: "商机已创建",
      detail: "由已确认线索转换。",
      createdAt: deal.createdAt,
    },
    {
      id: `activity-deal-${index + 1}-2`,
      entityType: "DEAL" as const,
      entityId: deal.id,
      type: "STAGE_CHANGE" as const,
      actorId: deal.ownerId,
      title: "商机阶段已变更",
      detail: `已进入${deal.stage === "DISCOVERY" ? "需求确认" : deal.stage === "SOLUTION" ? "方案阶段" : deal.stage === "QUOTATION" ? "报价阶段" : deal.stage === "NEGOTIATION" ? "商务推进" : deal.stage === "WON" ? "成交" : "丢单"}。`,
      createdAt: deal.lastActivityAt,
    },
  ]),
];

const emails: EmailMessage[] = leads.slice(0, 12).map((lead, index) => {
  const contact = contacts.find((item) => item.id === lead.contactId)!;
  return {
    id: `email-${index + 1}`,
    entityType: "LEAD",
    entityId: lead.id,
    threadId: `thread-${lead.id}`,
    from: contact.email,
    to: [users.find((item) => item.id === lead.ownerId)!.email],
    cc: [],
    bcc: [],
    subject: `Re: ${lead.name}`,
    body: "Hi, thanks for following up. We would like to see a focused product demo next week.",
    attachmentNames: [],
    sentAt: isoDaysAgo(index % 10, 11),
  };
});

const tasks: CrmTask[] = Array.from({ length: 18 }, (_, index) => {
  const lead = leads[index % leads.length];
  return {
    id: `task-${index + 1}`,
    title: [
      "Prepare product demo",
      "Confirm stakeholders",
      "Share technical checklist",
      "Schedule discovery call",
    ][index % 4],
    relationType: index % 3 === 0 ? "DEAL" : "LEAD",
    relationId: index % 3 === 0 ? deals[index % deals.length].id : lead.id,
    ownerId: lead.ownerId,
    distributorId: lead.distributorId,
    dueAt: isoDaysAhead((index % 9) - 2),
    priority: index % 5 === 0 ? "HIGH" : "MEDIUM",
    status: index % 7 === 0 ? "DONE" : "OPEN",
    description: "Keep the next action clear and reviewable.",
  };
});

export function createDemoState(): CrmState {
  return {
    version: 1,
    currentUserId: "user-ryan",
    distributors: structuredClone(distributors),
    users: structuredClone(users),
    products: structuredClone(products),
    customerSubscriptions: structuredClone(customerSubscriptions),
    organizations: structuredClone(organizations),
    contacts: structuredClone(contacts),
    contactOrganizationRelationships: contacts.flatMap((contact) => contact.organizationId ? [{
      id: `contact-org-${contact.id}-${contact.organizationId}`,
      contactId: contact.id,
      organizationId: contact.organizationId,
      relationshipType: "EMPLOYEE" as const,
      jobTitle: contact.jobTitle,
      department: "",
      isPrimary: true,
      startDate: "2025-01-01",
      status: "ACTIVE" as const,
      notes: "",
      createdAt: isoDaysAgo(120),
      updatedAt: isoDaysAgo(120),
    }] : []),
    leads: structuredClone(leads),
    deals: structuredClone(deals),
    dealContactRoles: deals.flatMap((deal) => deal.primaryContactId ? [{ id: `deal-contact-role-${deal.id}-${deal.primaryContactId}`, dealId: deal.id, contactId: deal.primaryContactId, role: null, isPrimary: true, createdAt: deal.createdAt, updatedAt: deal.lastActivityAt }] : []),
    dealContactRoleOptions: ["Decision Maker", "Evaluator", "Business User", "Executive Sponsor", "Economic Buyer", "Technical Buyer", "Other"].map((name, index) => ({ id: `deal-contact-role-option-${index + 1}`, name, active: true, sortOrder: index + 1 })),
    dealTeamMembers: [],
    userDefaultDealTeamMembers: [],
    organizationTeamMembers: [],
    userDefaultOrganizationTeamMembers: [],
    salesTeamRoles: [
      { id: "sales-team-role-owner", name: "Opportunity Owner", sortOrder: 0, isActive: true, isSystem: true },
      ...["Account Manager", "Sales Manager", "Sales Representative", "Executive Sponsor", "Solution Engineer", "Sales Support"].map((name, index) => ({ id: `sales-team-role-${index + 1}`, name, sortOrder: index + 1, isActive: true, isSystem: false })),
    ],
    activities: structuredClone(activities),
    emails: structuredClone(emails),
    comments: [],
    calls: [],
    tasks: structuredClone(tasks),
    crmTasks: [],
    crmEvents: [],
    notes: [],
    attachments: [],
  };
}

/** Runtime clean-room baseline. Reference configuration remains available, while all
 * customer and transactional records start empty for an end-to-end workflow. */
export function createCleanSalesState(): CrmState {
  const state = createDemoState();
  return {
    ...state,
    currentUserId: "user-kivisense-admin",
    distributors: state.distributors.filter((item) => item.id === "dist-hq"),
    users: state.users.filter((item) => ["user-kivisense-admin", "user-kivisense-sales"].includes(item.id)),
    customerSubscriptions: [],
    productAudits: [],
    organizations: [],
    contacts: [],
    contactOrganizationRelationships: [],
    leads: [],
    leadCategories: structuredClone(DEFAULT_LEAD_CATEGORIES),
    deals: [],
    dealProducts: [],
    dealHistories: [],
    dealFieldHistories: [],
    dealContactRoles: [],
    dealTeamMembers: [],
    userDefaultDealTeamMembers: [],
    organizationTeamMembers: [],
    userDefaultOrganizationTeamMembers: [],
    activities: [],
    emails: [],
    comments: [],
    calls: [],
    tasks: [],
    crmTasks: [],
    crmEvents: [],
    notes: [],
    attachments: [],
  };
}
