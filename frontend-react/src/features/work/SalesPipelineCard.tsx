import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dealOutcome } from "@/features/shared/sales-metrics";
import type { Deal, Lead } from "@/types/crm";
import { navigate } from "@/utils/format";

export function SalesPipelineCard({ leads, deals }: { leads: Lead[]; deals: Deal[] }) {
  const openLeads = leads.filter((lead) => !["CONVERTED", "UNQUALIFIED"].includes(lead.status));
  const openDeals = deals.filter((deal) => dealOutcome(deal) === "OPEN");
  const wonDeals = deals.filter((deal) => dealOutcome(deal) === "WON");
  const recentDeals = [...openDeals, ...wonDeals]
    .sort((a, b) => Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt))
    .slice(0, 3);

  return <Card className="min-w-0 gap-0 self-start shadow-none">
    <CardHeader className="border-b"><CardTitle className="text-sm">我的销售链路</CardTitle></CardHeader>
    <CardContent className="p-0">
      <div className="grid grid-cols-3 divide-x border-b text-center">
        <div className="px-2 py-4"><span className="block text-2xl font-semibold tabular-nums">{openLeads.length}</span><span className="text-xs text-muted-foreground">待推进线索</span></div>
        <div className="px-2 py-4"><span className="block text-2xl font-semibold tabular-nums">{openDeals.length}</span><span className="text-xs text-muted-foreground">进行中商机</span></div>
        <div className="px-2 py-4"><span className="block text-2xl font-semibold tabular-nums">{wonDeals.length}</span><span className="text-xs text-muted-foreground">赢单商机</span></div>
      </div>
      <div className="px-4 py-3">
        <p className="mb-2 text-xs font-medium text-muted-foreground">最近商机</p>
        {recentDeals.length ? <ul className="space-y-1">{recentDeals.map((deal) => <li key={deal.id}>
          <Button variant="ghost" className="h-auto w-full min-w-0 justify-between px-2 py-2 text-left" onClick={() => navigate(`deals/${deal.id}`)}>
            <span className="min-w-0 truncate">{deal.name}</span><span className="ml-2 shrink-0 text-xs text-muted-foreground">{dealOutcome(deal) === "WON" ? "已赢单" : "推进中"} <ArrowUpRight className="inline size-3" /></span>
          </Button>
        </li>)}</ul> : <p className="text-sm text-muted-foreground">暂无商机</p>}
      </div>
    </CardContent>
  </Card>;
}
