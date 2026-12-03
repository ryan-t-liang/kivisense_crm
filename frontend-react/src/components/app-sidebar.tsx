import type { ReactNode } from "react";
import { navigate } from "@/utils/format";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

export type AppSidebarItem = {
  label: string;
  route: string;
  icon: ReactNode;
  count?: number;
  hqOnly?: boolean;
  indent?: boolean;
};
export type AppSidebarGroup = { label: string; items: AppSidebarItem[] };

export function AppSidebar({
  activeRoute,
  groups,
  isHq,
  homeRoute,
}: {
  activeRoute: string;
  groups: AppSidebarGroup[];
  isHq: boolean;
  homeRoute: string;
}) {
  return (
    <Sidebar collapsible="icon" className="crm-app-sidebar">
      <SidebarHeader className="crm-sidebar-header">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Kivisense CRM"
              onClick={() => navigate(homeRoute)}
              className="crm-sidebar-brand"
            >
              <span className="brand-mark">
                <img src="./kivisense-logo.svg" alt="" />
              </span>
              <span className="crm-sidebar-brand-copy">
                <strong>KIVISENSE</strong>
                <small>CRM PROTOTYPE</small>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent
        className="crm-sidebar-content"
        role="navigation"
        aria-label="主导航"
      >
        {groups.map((group) => {
          const items = group.items.filter((item) => !item.hqOnly || isHq);
          if (!items.length) return null;
          return (
            <SidebarGroup key={group.label} className="crm-sidebar-group">
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => (
                    <SidebarMenuItem key={item.route}>
                      <SidebarMenuButton
                        isActive={activeRoute === item.route || (!item.indent && !items.some((candidate) => candidate.route === activeRoute) && activeRoute.split("/")[0] === item.route)}
                        tooltip={item.label}
                        onClick={() => navigate(item.route)}
                        className={item.indent ? "crm-sidebar-submenu" : undefined}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                      {item.count !== undefined && (
                        <SidebarMenuBadge>{item.count}</SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
