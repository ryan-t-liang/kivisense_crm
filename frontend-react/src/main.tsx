import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import { ConfirmHost } from "@/components/crm/ui";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CrmProvider } from "@/stores/crm-store";
import { MemberOperationsProvider } from "@/stores/member-operations-store";
import { MarketingProvider } from "@/stores/marketing-store";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { enableLocalization } from "@/i18n/locale";
import "@/index.css";

enableLocalization();
createRoot(document.getElementById("root")!).render(<StrictMode><LanguageProvider><TooltipProvider><CrmProvider><MemberOperationsProvider><MarketingProvider><App /><ConfirmHost /><Toaster position="top-right" /></MarketingProvider></MemberOperationsProvider></CrmProvider></TooltipProvider></LanguageProvider></StrictMode>);
