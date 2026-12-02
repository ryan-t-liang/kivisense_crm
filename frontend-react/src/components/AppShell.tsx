import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  Avatar,
  Button,
  Dropdown,
  Modal,
  Select,
  Typography,
} from "@/components/crm/ui";
import {
  Building2 as IconApartment,
  PanelsTopLeft as IconApps,
  BriefcaseBusiness as IconBriefcase,
  ChevronDown as IconChevronDown,
  LayoutGrid as IconGridView,
  House as IconHome,
  Layers3 as IconLayers,
  UsersRound as IconUserGroup,
  ContactRound as IconUserList,
} from "lucide-react";
import { useCrm } from "@/stores/crm-store";
import { useMemberOperations } from "@/stores/member-operations-store";
import { brandScopeLabels } from "@/utils/brand-display";
import { initials, navigate } from "@/utils/format";
import { LanguageToggle } from "@/components/LanguageToggle";
import { AppSidebar, type AppSidebarGroup } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function AppShell({
  route,
  children,
  onLogout,
}: {
  route: string;
  children: ReactNode;
  onLogout: () => void;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window === "undefined" || window.innerWidth > 1120);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1120px)");
    const sync = () => setSidebarOpen(!media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const {
    state,
    currentUser,
    isHq,
    setCurrentUser,
    scoped,
    reset,
    recoveryIssue: salesIssue,
  } = useCrm();
  const {
    state: memberState,
    resetMemberData,
    recoveryIssue: memberIssue,
  } = useMemberOperations();
  const knownSalesCount = (size: number) => (salesIssue ? undefined : size);
  const knownMemberCount = (size: number) => (memberIssue ? undefined : size);
  const activeTop = route.split("/")[0];
  const isMemberWorkspace = route === "dashboard/members" || ["member-customers", "brand-members", "purchase-intents", "marketing"].includes(activeTop);
  const canManageUsers = ["HQ_ADMIN", "DISTRIBUTOR_MANAGER"].includes(currentUser.role);
  const salesGroups: AppSidebarGroup[] = [
    {
      label: "OVERVIEW",
      items: [{ label: "数据概览", route: "dashboard", icon: <IconHome /> }],
    },
    {
      label: "SALES",
      items: [
        {
          label: "线索",
          route: "leads",
          icon: <IconLayers />,
          count: knownSalesCount(scoped(state.leads).length),
        },
        {
          label: "Deals",
          route: "deals",
          icon: <IconBriefcase />,
          count: knownSalesCount(scoped(state.deals).length),
        },
        {
          label: "联系人",
          route: "contacts",
          icon: <IconUserGroup />,
          count: knownSalesCount(scoped(state.contacts).length),
        },
        {
          label: "组织",
          route: "organizations",
          icon: <IconApartment />,
          count: knownSalesCount(scoped(state.organizations).length),
        },
        {
          label: "产品",
          route: "products",
          icon: <IconGridView />,
          count: state.products.filter((item) => item.status === "ACTIVE")
            .length,
        },
      ],
    },
    {
      label: "MANAGEMENT",
      items: canManageUsers ? [
        {
          label: "分销商",
          route: "distributors",
          icon: <IconApps />,
          count: isHq ? state.distributors.filter((item) => item.id !== "dist-hq").length : 1,
        },
        {
          label: "用户",
          route: "users",
          icon: <IconUserList />,
          count: isHq ? state.users.length : state.users.filter((item) => item.distributorId === currentUser.distributorId).length,
        },
      ] : [],
    },
  ];
  const memberGroups: AppSidebarGroup[] = [
    {
      label: "MEMBER MARKETING CRM",
      items: [
        {
          label: "数据概览",
          route: "dashboard/members",
          icon: <IconHome />,
          hqOnly: true,
        },
        {
          label: "集团客户",
          route: "member-customers",
          icon: <IconUserGroup />,
          count: knownMemberCount(memberState.customers.length),
          hqOnly: true,
        },
        {
          label: "品牌会员",
          route: "brand-members",
          icon: <IconUserList />,
          count: knownMemberCount(memberState.brandUsers.length),
          hqOnly: true,
        },
        {
          label: "购买意向",
          route: "purchase-intents",
          icon: <IconLayers />,
          count: knownMemberCount(memberState.purchaseIntents.length),
          hqOnly: true,
        },
        {
          label: "营销活动",
          route: "marketing",
          icon: <IconApps />,
          hqOnly: true,
        },
      ],
    },
  ];
  const groups = isMemberWorkspace && isHq ? memberGroups : salesGroups;
  const roleLabel =
    currentUser.role === "HQ_ADMIN"
      ? "Kivisense Super Admin"
      : currentUser.role === "DISTRIBUTOR_MANAGER"
        ? "Distributor Manager"
        : currentUser.role === "DISTRIBUTOR_SALES"
          ? "Distributor Sales"
          : "Viewer · Read only";
  return (
    <TooltipProvider>
      <SidebarProvider className="app-shell" open={sidebarOpen} onOpenChange={setSidebarOpen} style={{ "--sidebar-width": "220px", "--sidebar-width-icon": "58px" } as CSSProperties}>
      <AppSidebar groups={groups} activeRoute={route} isHq={isHq} homeRoute={isMemberWorkspace ? "dashboard/members" : "dashboard"} />
      <SidebarInset className="app-main">
        <header className="topbar">
          <div className="topbar-leading">
            <SidebarTrigger aria-label="切换侧栏" />
            <Tabs className="crm-workspace-tabs" value={isMemberWorkspace ? "member" : "sales"} onValueChange={(value) => navigate(value === "member" ? "dashboard/members" : "dashboard")}>
              <TabsList aria-label="CRM 工作区">
                <TabsTrigger value="sales">销售 CRM</TabsTrigger>
                {isHq && <TabsTrigger value="member">会员营销 CRM</TabsTrigger>}
              </TabsList>
            </Tabs>
            <Breadcrumb><BreadcrumbList><BreadcrumbItem>Kivisense CRM</BreadcrumbItem><BreadcrumbSeparator /><BreadcrumbItem><BreadcrumbPage>{groups.flatMap((group) => group.items).find((item) => item.route === route || item.route === activeTop)?.label || "详情"}</BreadcrumbPage></BreadcrumbItem></BreadcrumbList></Breadcrumb>
          </div>
          <div className="topbar-actions">
            <LanguageToggle />
            {isHq && (
              <span className="scope-pill">
                {isMemberWorkspace
                  ? `会员运营 · ${memberState.brandScope === "ALL" ? "全品牌" : brandScopeLabels[memberState.brandScope]}`
                  : "HQ · 全局视图"}
              </span>
            )}
            <Select
              className="demo-user-select"
              value={currentUser.id}
              onChange={(value) => {
                const selected = state.users.find((user) => user.id === String(value));
                setCurrentUser(String(value));
                if (selected?.role !== "HQ_ADMIN" && isMemberWorkspace) navigate("dashboard");
              }}
              optionList={state.users.filter((user) => user.status !== "INACTIVE").map((user) => ({
                value: user.id,
                label: `${user.name} · ${user.title}`,
              }))}
              aria-label="切换 Demo User"
            />
            <Dropdown
              trigger="click"
              render={
                <Dropdown.Menu>
                  <Dropdown.Item onClick={() => navigate("settings")}>
                    Prototype 设置
                  </Dropdown.Item>
                  {isHq && (
                    <>
                      <Dropdown.Item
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
                      </Dropdown.Item>
                      <Dropdown.Item
                        onClick={() =>
                          Modal.confirm({
                            title: "Reset Member Demo Data?",
                            content:
                              "此操作会清除当前浏览器中的 Member Demo 数据并恢复初始数据。销售和营销数据不会受影响。",
                            onOk: () => {
                              resetMemberData();
                            },
                          })
                        }
                      >
                        Reset Member Demo Data
                      </Dropdown.Item>
                    </>
                  )}
                  <Dropdown.Item onClick={onLogout}>退出登录</Dropdown.Item>
                </Dropdown.Menu>
              }
            >
              <Button theme="borderless" className="user-menu">
                <Avatar size="small" color={currentUser.avatarColor as "green"}>
                  {initials(currentUser.name)}
                </Avatar>
                <span className="user-menu-copy">
                  <Typography.Text strong>{currentUser.name}</Typography.Text>
                  <small>{roleLabel}</small>
                </span>
                <IconChevronDown />
              </Button>
            </Dropdown>
          </div>
        </header>
        <div className="page-scroll">{children}</div>
      </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
