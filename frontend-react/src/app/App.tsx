import { useEffect, useState } from "react";
import { Banner } from "@/components/crm/ui";
import { AppShell } from "@/components/AppShell";
import { ProductsPage } from "@/features/catalog/ProductsPage";
import { DistributorsPage, UsersPage } from "@/features/channel/ManagementPages";
import { ContactsPage, OrganizationsPage } from "@/features/customer/CustomerPages";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { DealsPage } from "@/features/deals/DealsPage";
import { LeadsPage } from "@/features/leads/LeadsPage";
import { LeadCategoriesPage } from "@/features/leads/LeadCategoriesPage";
import { BrandMembersPage, MemberCustomersPage, PurchaseIntentsPage } from "@/features/member-operations/MemberOperationsPages";
import { SettingsPage } from "@/features/work/SettingsPage";
import { MarketingPage, MarketingRedemptionSurface } from "@/features/marketing/MarketingPages";
import { useCrm } from "@/stores/crm-store";
import { useMemberOperations } from "@/stores/member-operations-store";
import { LoginPage } from "@/features/auth/LoginPage";
import { clearDemoAuthSession, readDemoAuthSession, saveDemoAuthSession, type DemoAuthSession } from "@/features/auth/auth-session";

const readRoute = () => window.location.hash.replace(/^#\/?/, "") || "dashboard";

export function App() {
  const [route, setRoute] = useState(readRoute);
  const [authSession, setAuthSession] = useState<DemoAuthSession | null>(readDemoAuthSession);
  const { state, currentUser, isHq, setCurrentUser, recoveryIssue: salesIssue } = useCrm();
  const { recoveryIssue: memberIssue } = useMemberOperations();
  useEffect(() => {
    const change = () => setRoute(readRoute());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const [section, id] = route.split("/");
  useEffect(() => {
    if (authSession && currentUser.role !== "HQ_ADMIN" && (["member-customers", "brand-members", "purchase-intents", "marketing"].includes(section) || section === "dashboard" && id === "members")) window.location.hash = "dashboard";
    if (authSession && section === "tasks") window.location.hash = "dashboard";
  }, [authSession, currentUser.role, section, id]);
  useEffect(() => {
    if (!authSession || state.users.some((user) => user.id === authSession.userId && user.status !== "INACTIVE")) return;
    clearDemoAuthSession(); setAuthSession(null); window.location.hash = "login";
  }, [authSession, state.users]);
  const login = (userId: string) => {
    setCurrentUser(userId);
    setAuthSession(saveDemoAuthSession(userId));
    if (section === "login") window.location.hash = "dashboard";
  };
  const logout = () => { clearDemoAuthSession(); setAuthSession(null); window.location.hash = "login"; };
  if (!authSession || section === "login") return <LoginPage users={state.users.filter((user) => user.status !== "INACTIVE")} initialUserId={authSession?.userId ?? currentUser.id} onLogin={login} />;
  // A separate existing staff surface, never rendered inside CRM navigation.
  if (section === "redemption" || section === "marketing" && id === "redemption") return <MarketingRedemptionSurface code={route.split("/").slice(section === "redemption" ? 1 : 2).join("/")} />;
  const scopedDetailRows = section === "leads" && id !== "categories" ? state.leads : section === "deals" ? state.deals : section === "contacts" ? state.contacts : section === "organizations" ? state.organizations : null;
  const detailDenied = Boolean(id && scopedDetailRows && !isHq && !scopedDetailRows.some((row) => row.id === id && row.distributorId === currentUser.distributorId));
  let page: React.ReactNode;
  if (salesIssue && section !== "settings") page = <div className="page"><Banner type="danger" title={salesIssue} description="原有数据不会自动替换成演示数据。请刷新重试，或由 HQ 管理员在设置中确认重置 Sales Demo Data。" closeIcon={null} /></div>;
  else if (memberIssue && ["member-customers", "brand-members", "purchase-intents"].includes(section)) page = <div className="page"><Banner type="danger" title={memberIssue} description="未加载演示数据代替原数据。请刷新重试，或由 HQ 管理员在设置中确认重置 Member Demo Data。" closeIcon={null} /></div>;
  else if (detailDenied) page = <div className="page"><Banner type="warning" title="记录不存在或不在当前角色授权范围" description="返回对应列表查看当前分销商的记录。" closeIcon={null} /></div>;
  else if (section === "leads" && id === "categories") page = <LeadCategoriesPage />;
  else if (section === "leads") page = <LeadsPage id={id} />;
  else if (section === "deals") page = <DealsPage id={id} />;
  else if (section === "contacts") page = <ContactsPage id={id} />;
  else if (section === "organizations") page = <OrganizationsPage id={id} />;
  else if (section === "products") page = <ProductsPage id={id} />;
  else if (section === "marketing" && isHq) page = <MarketingPage path={route.split("/").slice(1)} />;
  else if (section === "member-customers" && isHq) page = <MemberCustomersPage id={id} />;
  else if (section === "brand-members" && isHq) page = <BrandMembersPage id={id} />;
  else if (section === "purchase-intents" && isHq) page = <PurchaseIntentsPage id={id} />;
  else if (section === "distributors" && ["HQ_ADMIN", "DISTRIBUTOR_MANAGER"].includes(currentUser.role)) page = <DistributorsPage id={id} />;
  else if (section === "users" && ["HQ_ADMIN", "DISTRIBUTOR_MANAGER"].includes(currentUser.role)) page = <UsersPage />;
  else if (section === "settings") page = <SettingsPage />;
  else if ((["member-customers", "brand-members", "purchase-intents", "marketing"].includes(section) || section === "dashboard" && id === "members") && !isHq) page = <div className="page"><Banner type="warning" title="当前 Demo User 无权访问会员营销 CRM" description="会员营销 CRM 不复用分销商销售数据范围；请切换为 Kivisense Super Admin。" closeIcon={null} /></div>;
  else if (["distributors", "users"].includes(section)) page = <div className="page"><Banner type="warning" title="当前角色无权管理渠道用户" description="仅 HQ 管理员或分销商经理可以访问管理模块。" closeIcon={null} /></div>;
  else page = <DashboardPage view={section === "dashboard" ? id : undefined} />;
  return <AppShell route={route} onLogout={logout}>{section === "settings" && <>{salesIssue && <Banner type="danger" title={salesIssue} closeIcon={null} />}{isHq && memberIssue && <Banner type="danger" title={memberIssue} closeIcon={null} />}</>}{page}</AppShell>;
}
