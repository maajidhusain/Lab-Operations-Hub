import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import {
  useGetAdminDashboard,
  useGetMe,
  useLogout,
  useAdvanceCase,
  getGetAdminDashboardQueryKey,
} from "@workspace/api-client-react";
import type { CaseListItem, StageEvent } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  Activity,
  Clock,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  MessageSquare,
  AlertTriangle,
  LogOut,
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
  if (idx === -1) return null;
  if (idx === STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[idx + 1];
}

function formatDue(dueIso: string): { label: string; tone: "ok" | "warn" | "bad" } {
  const due = new Date(dueIso);
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const startOfDue = new Date(
    due.getFullYear(),
    due.getMonth(),
    due.getDate(),
  );
  const diffDays = Math.round(
    (startOfDue.getTime() - startOfToday.getTime()) / (24 * 60 * 60 * 1000),
  );

  if (diffDays < 0) return { label: "Overdue", tone: "bad" };
  if (diffDays === 0) return { label: "Today", tone: "warn" };
  if (diffDays === 1) return { label: "Tomorrow", tone: "warn" };
  if (diffDays <= 3)
    return { label: `${diffDays}d`, tone: "warn" };
  return { label: `${diffDays}d`, tone: "ok" };
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function formatRelative(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  return `${day}d ago`;
}

function describeEvent(ev: StageEvent): string {
  if (ev.fromStage) {
    return `moved a case → ${STAGE_LABEL[ev.toStage] ?? ev.toStage}`;
  }
  return `received case at ${STAGE_LABEL[ev.toStage] ?? ev.toStage}`;
}

export function Dashboard() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: me } = useGetMe();
  const {
    data: dashboard,
    isLoading,
    isFetching,
    refetch,
  } = useGetAdminDashboard();

  const [advancingId, setAdvancingId] = useState<number | null>(null);

  const logoutMutation = useLogout({
    mutation: {
      onSuccess: () => {
        queryClient.clear();
        setLocation("/login");
      },
    },
  });

  const advanceMutation = useAdvanceCase({
    mutation: {
      onSuccess: () => {
        toast({
          title: "Case advanced",
          description: "Stage updated.",
        });
        queryClient.invalidateQueries({
          queryKey: getGetAdminDashboardQueryKey(),
        });
      },
      onError: (error) => {
        toast({
          title: "Could not advance case",
          description:
            (error instanceof Error ? error.message : null) ?? "Try again.",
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
    // SLA alert cases first (overdue → at_risk)
    for (const c of (dashboard.slaAlertCases ?? [])) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        merged.push(c);
      }
    }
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
    return merged.slice(0, 12);
  }, [dashboard]);

  const initials =
    me?.name
      ?.split(/\s+/)
      .map((s) => s[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() ?? "—";

  const now = new Date();
  const clockLabel = now.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  function handleAdvance(c: CaseListItem) {
    const next = nextStage(c.stage);
    if (!next) return;
    setAdvancingId(c.id);
    advanceMutation.mutate({
      id: c.id,
      data: { toStage: next },
    });
  }

  if (isLoading || !dashboard) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-xs uppercase tracking-wider text-muted-foreground font-mono">
            Loading cockpit
          </span>
        </div>
      </div>
    );
  }

  const millingCount =
    dashboard.stageCounts.find((s) => s.stage === "in_production")?.count ?? 0;
  const fitRatePct = Math.round((dashboard.firstPassFitRate || 0) * 1000) / 10;
  const revenueLabel =
    dashboard.revenueThisMonth >= 1000
      ? `$${(dashboard.revenueThisMonth / 1000).toFixed(1)}k`
      : `$${Math.round(dashboard.revenueThisMonth).toLocaleString()}`;

  return (
    <div className="min-h-[100dvh] flex bg-background text-foreground antialiased selection:bg-primary/20">
      {/* Left rail */}
      <aside className="w-64 flex flex-col h-[100dvh] sticky top-0 shrink-0 border-r border-border bg-card shadow-[1px_0_3px_rgba(11,19,43,0.04)]">
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-semibold tracking-widest text-muted-foreground uppercase mb-1">
              Station 01
            </span>
            <span className="text-sm font-medium truncate">
              {dashboard.labName}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-4 space-y-6">
          <Button
            className="w-full justify-start bg-primary text-primary-foreground hover:bg-primary/90 rounded-sm shadow-md hover:shadow-lg ring-1 ring-primary/30 transition-shadow h-10"
            onClick={() =>
              toast({
                title: "Case intake",
                description:
                  "New cases are submitted by dentists in the portal.",
              })
            }
            data-testid="button-new-case"
          >
            <Plus className="mr-2 h-4 w-4" /> New Case
          </Button>

          <div className="space-y-3 pt-4">
            <div
              className="flex flex-col space-y-1 bg-card border border-border rounded-sm p-3 shadow-sm hover:shadow-md transition-shadow"
              data-testid="kpi-total-open"
            >
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                Total Open
              </span>
              <span className="text-3xl font-mono tracking-tight">
                {dashboard.totalOpenCases}
              </span>
            </div>

            <div
              className={`flex flex-col space-y-1 bg-card border border-border rounded-sm p-3 shadow-sm hover:shadow-md transition-shadow ${
                dashboard.clarificationsPending > 0
                  ? "border-l-2 border-l-warning"
                  : ""
              }`}
              data-testid="kpi-clarifications"
            >
              <span
                className={`text-[10px] uppercase tracking-wider font-semibold flex items-center ${
                  dashboard.clarificationsPending > 0
                    ? "text-warning"
                    : "text-muted-foreground"
                }`}
              >
                <AlertCircle className="w-3 h-3 mr-1" /> Pending Reply
              </span>
              <span className="text-3xl font-mono tracking-tight">
                {dashboard.clarificationsPending}
              </span>
            </div>

            <div
              className={`flex flex-col space-y-1 bg-card border border-border rounded-sm p-3 shadow-sm hover:shadow-md transition-shadow ${
                dashboard.dueToday + dashboard.overdue > 0
                  ? "border-l-2 border-l-destructive"
                  : ""
              }`}
              data-testid="kpi-due"
            >
              <span
                className={`text-[10px] uppercase tracking-wider font-semibold flex items-center ${
                  dashboard.dueToday + dashboard.overdue > 0
                    ? "text-destructive"
                    : "text-muted-foreground"
                }`}
              >
                <AlertTriangle className="w-3 h-3 mr-1" /> Due / Overdue
              </span>
              <span className="text-3xl font-mono tracking-tight">
                {dashboard.dueToday + dashboard.overdue}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono">
                {dashboard.dueToday} today · {dashboard.overdue} late
              </span>
            </div>

            <div
              className={`flex flex-col space-y-1 bg-card border border-border rounded-sm p-3 shadow-sm hover:shadow-md transition-shadow ${
                dashboard.slaOverdue > 0
                  ? "border-l-2 border-l-destructive"
                  : dashboard.slaAtRisk > 0
                    ? "border-l-2 border-l-warning"
                    : ""
              }`}
              data-testid="kpi-sla"
            >
              <span
                className={`text-[10px] uppercase tracking-wider font-semibold flex items-center ${
                  dashboard.slaOverdue > 0
                    ? "text-destructive"
                    : dashboard.slaAtRisk > 0
                      ? "text-warning"
                      : "text-muted-foreground"
                }`}
              >
                <Timer className="w-3 h-3 mr-1" /> SLA Health
              </span>
              <span className="text-3xl font-mono tracking-tight">
                {dashboard.slaOverdue + dashboard.slaAtRisk}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono">
                {dashboard.slaOverdue} overdue · {dashboard.slaAtRisk} at risk
              </span>
            </div>

            <div
              className="flex flex-col space-y-1 bg-card border border-border border-l-2 border-l-success rounded-sm p-3 shadow-sm hover:shadow-md transition-shadow"
              data-testid="kpi-revenue"
            >
              <span className="text-[10px] uppercase tracking-wider font-semibold flex items-center text-success">
                <CheckCircle2 className="w-3 h-3 mr-1" /> MTD Revenue
              </span>
              <span className="text-3xl font-mono tracking-tight">
                {revenueLabel}
              </span>
              <span className="text-xs text-muted-foreground mt-1">
                {fitRatePct ? `${fitRatePct}% Fit Rate` : "No outcomes yet"}
              </span>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-sm bg-secondary flex items-center justify-center text-xs font-medium text-secondary-foreground shadow-sm ring-1 ring-border shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium truncate">
                {me?.name ?? "—"}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono truncate">
                {me?.role === "lab_admin" ? "Lab Admin" : me?.role ?? "—"}
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 shrink-0"
            onClick={() => logoutMutation.mutate()}
            data-testid="button-logout"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </aside>

      {/* Main canvas */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Status strip */}
        <header className="h-14 flex items-center px-6 justify-between shrink-0 border-b border-border bg-card shadow-[0_1px_3px_rgba(11,19,43,0.06)] z-10">
          <div className="flex items-center space-x-3 text-sm">
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-sm bg-success/10 border border-success/20 shadow-sm">
              <div className="w-2 h-2 rounded-full bg-success animate-pulse shadow-[0_0_6px_rgba(34,197,94,0.6)]"></div>
              <span className="text-success font-medium text-xs uppercase tracking-wider">
                System Nominal
              </span>
            </div>
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-sm bg-card border border-border shadow-sm">
              <span className="text-muted-foreground text-xs uppercase tracking-wider">
                Production
              </span>
              <span className="font-mono text-sm font-semibold">
                {millingCount} active
              </span>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-muted-foreground"
              onClick={() => refetch()}
              disabled={isFetching}
              data-testid="button-refresh"
              title="Refresh"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`}
              />
            </Button>
            <span className="text-xs text-muted-foreground font-mono px-2 py-1 rounded-sm bg-secondary/40 border border-border">
              {clockLabel}
            </span>
            <div className="w-8 h-8 rounded bg-secondary flex items-center justify-center text-xs font-medium text-secondary-foreground shadow-sm ring-1 ring-border">
              {initials}
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 p-8 overflow-y-auto">
          <div className="max-w-6xl mx-auto space-y-8">
            {/* Needs attention */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground flex items-center">
                  <Activity className="w-4 h-4 mr-2 text-primary" /> Needs
                  Attention
                </h2>
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-mono">
                  {needsAttention.length} cases
                </span>
              </div>

              <div className="bg-card border border-border rounded-sm overflow-hidden shadow-md ring-1 ring-black/[0.02]">
                {needsAttention.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <CheckCircle2 className="w-8 h-8 text-success mx-auto mb-3" />
                    <div className="text-sm font-medium">
                      Floor is clear.
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      No clarifications pending and nothing due in the next
                      week.
                    </div>
                  </div>
                ) : (
                  <table className="w-full text-sm text-left">
                    <thead className="bg-secondary/60 border-b-2 border-border text-xs text-muted-foreground uppercase tracking-wider shadow-[inset_0_-1px_0_rgba(11,19,43,0.04)]">
                      <tr>
                        <th className="px-4 py-3 font-semibold border-r border-border/50">
                          Case
                        </th>
                        <th className="px-4 py-3 font-semibold border-r border-border/50">
                          Dentist
                        </th>
                        <th className="px-4 py-3 font-semibold border-r border-border/50">
                          Product
                        </th>
                        <th className="px-4 py-3 font-semibold border-r border-border/50">
                          Patient
                        </th>
                        <th className="px-4 py-3 font-semibold border-r border-border/50">
                          Stage
                        </th>
                        <th className="px-4 py-3 font-semibold border-r border-border/50">
                          Due
                        </th>
                        <th className="px-4 py-3 font-semibold border-r border-border/50">
                          SLA
                        </th>
                        <th className="px-4 py-3 font-semibold text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {needsAttention.map((c, i) => {
                        const due = formatDue(c.dueDate);
                        const isClarification = c.hasPendingClarification;
                        const next = nextStage(c.stage);
                        const slaRowClass =
                          c.slaStatus === "overdue"
                            ? "bg-destructive/5 hover:bg-destructive/10"
                            : c.slaStatus === "at_risk"
                              ? "bg-amber-50/70 hover:bg-amber-50"
                              : i % 2 === 1
                                ? "bg-secondary/15"
                                : "";
                        return (
                          <tr
                            key={c.id}
                            className={`hover:shadow-[inset_3px_0_0_hsl(var(--primary))] transition-all group ${slaRowClass}`}
                            data-testid={`row-case-${c.id}`}
                          >
                            <td className="px-4 py-3 font-mono text-xs border-r border-border/40">
                              {c.caseNumber}
                            </td>
                            <td className="px-4 py-3 border-r border-border/40">
                              <div className="font-medium">{c.dentistName}</div>
                              <div className="text-[11px] text-muted-foreground truncate max-w-[12rem]">
                                {c.practiceName}
                              </div>
                            </td>
                            <td className="px-4 py-3 border-r border-border/40">
                              {c.productName}
                            </td>
                            <td className="px-4 py-3 border-r border-border/40 font-mono text-xs">
                              {c.patientInitials}
                            </td>
                            <td className="px-4 py-3 border-r border-border/40">
                              <Badge
                                variant="outline"
                                className="rounded-sm font-normal text-[10px] uppercase bg-background shadow-sm border-border"
                              >
                                {STAGE_LABEL[c.stage] ?? c.stage}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 border-r border-border/40">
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
                            <td className="px-4 py-3 border-r border-border/40">
                              {c.slaStatus === "overdue" && (
                                <Badge className="bg-destructive/10 text-destructive border border-destructive/30 text-[10px] uppercase rounded-sm font-semibold">
                                  <AlertTriangle className="w-2.5 h-2.5 mr-1" /> Overdue
                                </Badge>
                              )}
                              {c.slaStatus === "at_risk" && (
                                <Badge className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] uppercase rounded-sm font-semibold">
                                  <Timer className="w-2.5 h-2.5 mr-1" /> At Risk
                                </Badge>
                              )}
                              {(!c.slaStatus || c.slaStatus === "on_track") && (
                                <span className="text-muted-foreground text-xs">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {isClarification ? (
                                <Badge
                                  variant="secondary"
                                  className="rounded-sm bg-warning/10 text-warning hover:bg-warning/20 font-normal shadow-sm border border-warning/20"
                                >
                                  <MessageSquare className="w-3 h-3 mr-1" />
                                  Awaiting Reply
                                </Badge>
                              ) : next ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 px-2 text-muted-foreground group-hover:text-foreground border border-transparent group-hover:border-border group-hover:bg-card group-hover:shadow-sm transition-all"
                                  onClick={() => handleAdvance(c)}
                                  disabled={advancingId === c.id}
                                  data-testid={`button-advance-${c.id}`}
                                >
                                  {advancingId === c.id
                                    ? "Advancing…"
                                    : `→ ${STAGE_LABEL[next] ?? next}`}
                                  <ChevronRight className="w-4 h-4 ml-1" />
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
                )}
              </div>
            </section>

            {/* Live ops feed */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground flex items-center">
                  <Clock className="w-4 h-4 mr-2 text-primary" /> Live
                  Operations Feed
                </h2>
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-mono">
                  {dashboard.recentActivity.length} events
                </span>
              </div>

              <div className="bg-card border border-border rounded-sm p-4 shadow-md ring-1 ring-black/[0.02]">
                {dashboard.recentActivity.length === 0 ? (
                  <div className="text-center py-8 text-sm text-muted-foreground">
                    No activity yet today.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {dashboard.recentActivity.map((act) => (
                      <div
                        key={act.id}
                        className="flex items-start space-x-3 text-sm p-3 rounded-sm bg-background/50 border border-border/60 shadow-sm hover:shadow-md hover:border-border transition-all"
                        data-testid={`activity-${act.id}`}
                      >
                        <span
                          className="font-mono text-xs text-muted-foreground w-16 pt-0.5 shrink-0 border-r border-border pr-3"
                          title={formatRelative(act.at)}
                        >
                          {formatTime(act.at)}
                        </span>
                        <div className="flex items-center space-x-2 min-w-0 flex-1">
                          <div className="w-2 h-2 rounded-full bg-primary ring-2 ring-primary/20 shrink-0"></div>
                          <span className="truncate">
                            <span className="font-medium text-foreground">
                              {act.byUserName}
                            </span>{" "}
                            <span className="text-muted-foreground">
                              {describeEvent(act)}
                            </span>
                          </span>
                        </div>
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono shrink-0">
                          {formatRelative(act.at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
