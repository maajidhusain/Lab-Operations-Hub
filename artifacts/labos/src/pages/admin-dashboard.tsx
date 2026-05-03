import { useMemo, useState } from "react";
import {
  useGetAdminDashboard,
  useAdvanceCase,
  getGetAdminDashboardQueryKey,
} from "@workspace/api-client-react";
import type { CaseListItem, StageEvent } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  DollarSign,
  Flag,
  MessageSquare,
  RefreshCw,
  Timer,
} from "lucide-react";

const STAGE_ORDER = [
  "received",
  "awaiting_clarification",
  "in_production",
  "qa",
  "shipped",
];

const STAGE_LABEL: Record<string, string> = {
  received: "received",
  awaiting_clarification: "clarification",
  in_production: "production",
  qa: "qa",
  shipped: "shipped",
  delivered: "delivered",
};

function nextStage(stage: string): string | null {
  const idx = STAGE_ORDER.indexOf(stage);
  if (idx === -1 || idx === STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[idx + 1];
}

function formatDue(dueIso: string): { label: string; tone: "ok" | "warn" | "bad" } {
  const due = new Date(dueIso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDue = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const diffDays = Math.round(
    (startOfDue.getTime() - startOfToday.getTime()) / (24 * 60 * 60 * 1000),
  );
  if (diffDays < 0) return { label: "Overdue", tone: "bad" };
  if (diffDays === 0) return { label: "Today", tone: "warn" };
  if (diffDays === 1) return { label: "Tomorrow", tone: "warn" };
  if (diffDays <= 3) return { label: `${diffDays}d`, tone: "warn" };
  return { label: `${diffDays}d`, tone: "ok" };
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

function describeEvent(ev: StageEvent): string {
  if (ev.fromStage) return `moved a case → ${STAGE_LABEL[ev.toStage] ?? ev.toStage}`;
  return `received case at ${STAGE_LABEL[ev.toStage] ?? ev.toStage}`;
}

export function AdminDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: dashboard, isLoading, isFetching, refetch } = useGetAdminDashboard();
  const [advancingId, setAdvancingId] = useState<number | null>(null);

  const advanceMutation = useAdvanceCase({
    mutation: {
      onSuccess: () => {
        toast({ title: "Case advanced", description: "Stage updated." });
        queryClient.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() });
      },
      onError: (error) => {
        toast({
          title: "Could not advance case",
          description: (error instanceof Error ? error.message : null) ?? "Try again.",
          variant: "destructive",
        });
      },
      onSettled: () => setAdvancingId(null),
    },
  });

  const needsAttention = useMemo<CaseListItem[]>(() => {
    if (!dashboard) return [];
    const seen = new Set<number>();
    const merged: CaseListItem[] = [];
    for (const c of dashboard.clarificationCases) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        merged.push(c);
      }
    }
    for (const c of dashboard.dueSoon) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        merged.push(c);
      }
    }
    return merged.slice(0, 8);
  }, [dashboard]);

  if (isLoading || !dashboard) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-full max-w-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  function handleAdvance(c: CaseListItem) {
    const next = nextStage(c.stage);
    if (!next) return;
    setAdvancingId(c.id);
    advanceMutation.mutate({ id: c.id, data: { toStage: next } });
  }

  const millingCount =
    dashboard.stageCounts.find((s) => s.stage === "in_production")?.count ?? 0;
  const fitRatePct = Math.round((dashboard.firstPassFitRate || 0) * 1000) / 10;
  const revenueLabel =
    dashboard.revenueThisMonth >= 1000
      ? `$${(dashboard.revenueThisMonth / 1000).toFixed(1)}k`
      : `$${Math.round(dashboard.revenueThisMonth).toLocaleString()}`;
  const dueOverdue = dashboard.dueToday + dashboard.overdue;
  const now = new Date();
  const clockLabel = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Status strip */}
      <header className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-sm bg-card border border-border shadow-sm">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-sm bg-success/10 border border-success/20">
            <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
            <span className="text-success font-medium text-[11px] uppercase tracking-wider">
              System Nominal
            </span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-sm bg-background border border-border">
            <span className="text-muted-foreground text-[11px] uppercase tracking-wider">
              Production
            </span>
            <span className="font-mono text-xs font-semibold">{millingCount} active</span>
          </div>
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-sm bg-background border border-border">
            <span className="text-muted-foreground text-[11px] uppercase tracking-wider">
              Lab
            </span>
            <span className="font-medium text-xs truncate max-w-[16rem]">
              {dashboard.labName}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-muted-foreground"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh"
            data-testid="button-refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
          <span className="text-[11px] text-muted-foreground font-mono px-2 py-1 rounded-sm bg-secondary/40 border border-border">
            {clockLabel}
          </span>
          <Button asChild size="sm" className="h-8">
            <Link href="/cases/new">New Case</Link>
          </Button>
        </div>
      </header>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 md:gap-4">
        <KpiTile
          label="Total Open"
          value={dashboard.totalOpenCases}
          icon={<Activity className="w-3 h-3 mr-1" />}
          tone="muted"
          sub="Active production"
          testId="kpi-total-open"
        />
        <KpiTile
          label="Pending Reply"
          value={dashboard.clarificationsPending}
          icon={<AlertCircle className="w-3 h-3 mr-1" />}
          tone={dashboard.clarificationsPending > 0 ? "warn" : "muted"}
          sub="Awaiting dentist"
          testId="kpi-clarifications"
        />
        <KpiTile
          label="Due / Overdue"
          value={dueOverdue}
          icon={<AlertTriangle className="w-3 h-3 mr-1" />}
          tone={dueOverdue > 0 ? "bad" : "muted"}
          sub={`${dashboard.dueToday} today · ${dashboard.overdue} late`}
          testId="kpi-due"
        />
        <KpiTile
          label="SLA Overdue"
          value={dashboard.slaOverdue}
          icon={<AlertTriangle className="w-3 h-3 mr-1" />}
          tone={dashboard.slaOverdue > 0 ? "bad" : "muted"}
          sub="Past turnaround target"
          testId="kpi-sla-overdue"
        />
        <KpiTile
          label="SLA At Risk"
          value={dashboard.slaAtRisk}
          icon={<Timer className="w-3 h-3 mr-1" />}
          tone={dashboard.slaAtRisk > 0 ? "warn" : "muted"}
          sub="Approaching deadline"
          testId="kpi-sla-at-risk"
        />
        <KpiTile
          label="MTD Revenue"
          value={revenueLabel}
          icon={<DollarSign className="w-3 h-3 mr-1" />}
          tone="ok"
          sub={fitRatePct ? `${fitRatePct}% fit rate` : "No outcomes yet"}
          testId="kpi-revenue"
        />
      </div>

      {/* SLA Alerts */}
      {dashboard.slaAlertCases.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center text-destructive">
              <Timer className="w-4 h-4 mr-2" /> SLA Alerts
            </h2>
            <div className="flex items-center gap-3">
              {dashboard.slaOverdue > 0 && (
                <Badge variant="destructive" className="text-[10px] font-mono px-2">
                  {dashboard.slaOverdue} overdue
                </Badge>
              )}
              {dashboard.slaAtRisk > 0 && (
                <Badge className="text-[10px] font-mono px-2 bg-amber-100 text-amber-800 hover:bg-amber-100 border border-amber-300">
                  {dashboard.slaAtRisk} at risk
                </Badge>
              )}
              <Button variant="ghost" size="sm" asChild className="h-7 text-xs">
                <Link href="/cases?slaStatus=overdue">
                  View all <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>
          <div className="bg-card border border-destructive/20 rounded-sm overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-destructive/5 border-b border-destructive/15 text-[11px] text-muted-foreground uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">SLA</th>
                    <th className="px-4 py-2.5 font-semibold">Case</th>
                    <th className="px-4 py-2.5 font-semibold">Dentist</th>
                    <th className="px-4 py-2.5 font-semibold">Product</th>
                    <th className="px-4 py-2.5 font-semibold">Stage</th>
                    <th className="px-4 py-2.5 font-semibold">Reason</th>
                    <th className="px-4 py-2.5 font-semibold">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dashboard.slaAlertCases.map((c) => {
                    const due = formatDue(c.dueDate);
                    const isOverdue = c.slaStatus === "overdue";
                    return (
                      <tr
                        key={c.id}
                        className="hover:bg-muted/60 cursor-pointer transition-colors"
                        onClick={() => window.location.href = `/cases/${c.id}`}
                      >
                        <td className="px-4 py-2.5">
                          <Badge
                            className={`text-[10px] uppercase font-semibold rounded-sm ${
                              isOverdue
                                ? "bg-destructive/10 text-destructive border border-destructive/30"
                                : "bg-amber-100 text-amber-800 border border-amber-300"
                            }`}
                          >
                            {isOverdue ? "Overdue" : "At Risk"}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-medium">
                          <Link href={`/cases/${c.id}`} className="hover:text-primary">
                            {c.caseNumber}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium">{c.dentistName}</div>
                          <div className="text-[11px] text-muted-foreground">{c.practiceName}</div>
                        </td>
                        <td className="px-4 py-2.5 text-sm">{c.productName}</td>
                        <td className="px-4 py-2.5">
                          <Badge variant="outline" className="rounded-sm font-normal text-[10px] uppercase">
                            {STAGE_LABEL[c.stage] ?? c.stage}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-[200px] truncate">
                          {c.slaReason ?? "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`font-medium text-xs uppercase tracking-wider ${
                            due.tone === "bad" ? "text-destructive" : due.tone === "warn" ? "text-warning" : "text-muted-foreground"
                          }`}>
                            {due.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Flagged practices */}
      {dashboard.flaggedPractices.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center text-destructive">
              <Flag className="w-4 h-4 mr-2" /> Elevated Remake Rate
            </h2>
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-mono">
              {dashboard.flaggedPractices.length} {dashboard.flaggedPractices.length === 1 ? "practice" : "practices"} flagged
            </span>
          </div>
          <div className="bg-card border border-destructive/30 rounded-sm overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-destructive/5 border-b border-destructive/20 text-[11px] text-muted-foreground uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Practice</th>
                    <th className="px-4 py-2.5 font-semibold text-right">90d Rate</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Lab Avg</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Multiplier</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Remakes / Cases</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dashboard.flaggedPractices.map((p) => (
                    <tr key={p.dentistClientId} className="hover:bg-muted/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium">{p.practiceName}</div>
                        <div className="text-[11px] text-muted-foreground">{p.dentistName}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-destructive">
                        {(p.practiceRate * 100).toFixed(1)}%
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {(p.labRate * 100).toFixed(1)}%
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant="destructive" className="text-[10px] font-mono">
                          {(p.practiceRate / p.labRate).toFixed(1)}×
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs">
                        {p.remakeCount} / {p.totalCases}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" asChild>
                          <Link href={`/dentists/${p.dentistClientId}`}>
                            View scorecard →
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Needs attention */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center">
            <Activity className="w-4 h-4 mr-2 text-primary" /> Needs Attention
          </h2>
          <div className="flex items-center gap-3">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-mono">
              {needsAttention.length} cases
            </span>
            <Button variant="ghost" size="sm" asChild className="h-7 text-xs">
              <Link href="/cases">
                View all <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="bg-card border border-border rounded-sm overflow-hidden shadow-sm">
          {needsAttention.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <CheckCircle2 className="w-8 h-8 text-success mx-auto mb-3" />
              <div className="text-sm font-medium">Floor is clear.</div>
              <div className="text-xs text-muted-foreground mt-1">
                No clarifications pending and nothing due in the next week.
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-secondary/60 border-b border-border text-[11px] text-muted-foreground uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Case</th>
                    <th className="px-4 py-2.5 font-semibold">Dentist</th>
                    <th className="px-4 py-2.5 font-semibold">Product</th>
                    <th className="px-4 py-2.5 font-semibold">Patient</th>
                    <th className="px-4 py-2.5 font-semibold">Stage</th>
                    <th className="px-4 py-2.5 font-semibold">Due</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {needsAttention.map((c, i) => {
                    const due = formatDue(c.dueDate);
                    const isClarification = c.hasPendingClarification;
                    const next = nextStage(c.stage);
                    return (
                      <tr
                        key={c.id}
                        className={`hover:bg-muted/60 transition-colors group ${
                          i % 2 === 1 ? "bg-secondary/15" : ""
                        }`}
                        data-testid={`row-case-${c.id}`}
                      >
                        <td className="px-4 py-2.5 font-mono text-xs">
                          <Link href={`/cases/${c.id}`} className="hover:text-primary">
                            {c.caseNumber}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium">{c.dentistName}</div>
                          <div className="text-[11px] text-muted-foreground truncate max-w-[12rem]">
                            {c.practiceName}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">{c.productName}</td>
                        <td className="px-4 py-2.5 font-mono text-xs">{c.patientInitials}</td>
                        <td className="px-4 py-2.5">
                          <Badge
                            variant="outline"
                            className="rounded-sm font-normal text-[10px] uppercase bg-background"
                          >
                            {STAGE_LABEL[c.stage] ?? c.stage}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`font-medium text-xs uppercase tracking-wider ${
                              due.tone === "bad"
                                ? "text-destructive"
                                : due.tone === "warn"
                                  ? "text-warning"
                                  : "text-muted-foreground"
                            }`}
                          >
                            {due.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {isClarification ? (
                            <Badge
                              variant="secondary"
                              className="rounded-sm bg-warning/10 text-warning hover:bg-warning/20 font-normal border border-warning/20"
                            >
                              <MessageSquare className="w-3 h-3 mr-1" />
                              Awaiting Reply
                            </Badge>
                          ) : next ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-muted-foreground group-hover:text-foreground"
                              onClick={() => handleAdvance(c)}
                              disabled={advancingId === c.id}
                              data-testid={`button-advance-${c.id}`}
                            >
                              {advancingId === c.id
                                ? "Advancing…"
                                : `→ ${STAGE_LABEL[next] ?? next}`}
                              <ChevronRight className="w-3.5 h-3.5 ml-1" />
                            </Button>
                          ) : (
                            <Badge
                              variant="outline"
                              className="rounded-sm font-normal text-[10px] uppercase"
                            >
                              Final
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Live ops feed */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center">
            <Clock className="w-4 h-4 mr-2 text-primary" /> Live Operations Feed
          </h2>
          <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-mono">
            {dashboard.recentActivity.length} events
          </span>
        </div>

        <div className="bg-card border border-border rounded-sm p-4 shadow-sm">
          {dashboard.recentActivity.length === 0 ? (
            <div className="text-center py-6 text-sm text-muted-foreground">
              No activity yet today.
            </div>
          ) : (
            <div className="space-y-1.5">
              {dashboard.recentActivity.map((act) => (
                <div
                  key={act.id}
                  className="flex items-start gap-3 text-sm p-2.5 rounded-sm hover:bg-muted/50 transition-colors"
                  data-testid={`activity-${act.id}`}
                >
                  <span className="font-mono text-[11px] text-muted-foreground w-14 pt-0.5 shrink-0">
                    {formatTime(act.at)}
                  </span>
                  <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <span className="font-medium">{act.byUserName}</span>{" "}
                    <span className="text-muted-foreground">{describeEvent(act)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function KpiTile({
  label,
  value,
  icon,
  tone,
  sub,
  testId,
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  tone: "muted" | "warn" | "bad" | "ok";
  sub?: string;
  testId?: string;
}) {
  const toneColor =
    tone === "warn"
      ? "text-warning"
      : tone === "bad"
        ? "text-destructive"
        : tone === "ok"
          ? "text-success"
          : "text-muted-foreground";
  const accentBorder =
    tone === "warn"
      ? "border-l-2 border-l-warning"
      : tone === "bad"
        ? "border-l-2 border-l-destructive"
        : tone === "ok"
          ? "border-l-2 border-l-success"
          : "";

  return (
    <div
      className={`bg-card border border-border rounded-sm p-3 shadow-sm hover:shadow-md transition-shadow ${accentBorder}`}
      data-testid={testId}
    >
      <span
        className={`text-[10px] uppercase tracking-wider font-semibold flex items-center ${toneColor}`}
      >
        {icon} {label}
      </span>
      <span className="text-2xl md:text-3xl font-mono tracking-tight mt-1 block">
        {value}
      </span>
      {sub && (
        <span className="text-[11px] text-muted-foreground mt-1 block truncate">{sub}</span>
      )}
    </div>
  );
}
