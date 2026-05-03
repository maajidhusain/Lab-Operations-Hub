import {
  useGetPortalDashboard,
  getGetPortalDashboardQueryKey,
  useGetMe,
  useListPortalPreferences,
  getListPortalPreferencesQueryKey,
} from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Plus,
  TrendingUp,
  TrendingDown,
  Minus,
  BookOpen,
} from "lucide-react";
import { CompactStageTimeline } from "@/components/stage-timeline";


export function PortalDashboard() {
  const { data: me, isLoading: isMeLoading } = useGetMe();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isMeLoading) {
      if (!me) setLocation("/portal/login");
      else if (me.role !== "dentist") setLocation("/");
    }
  }, [me, isMeLoading, setLocation]);

  const { data: dashboard, isLoading } = useGetPortalDashboard({
    query: {
      queryKey: getGetPortalDashboardQueryKey(),
      enabled: !!me && me.role === "dentist",
      refetchInterval: 5000,
    },
  });

  const { data: preferences, isLoading: isPrefsLoading } =
    useListPortalPreferences({
      query: {
        queryKey: getListPortalPreferencesQueryKey(),
        enabled: !!me && me.role === "dentist",
      },
    });

  if (isMeLoading || isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-full max-w-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!me || me.role !== "dentist" || !dashboard) return null;

  const now = new Date();
  const clockLabel = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const fitRatePct = Math.round((dashboard.lifetimeStats.firstPassFitRate || 0) * 1000) / 10;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-6xl mx-auto">
      {/* Status strip */}
      <header className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-sm bg-card border border-border shadow-sm">
        <div className="flex items-center gap-3 flex-wrap min-w-0">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-sm bg-background border border-border min-w-0">
            <span className="text-muted-foreground text-[11px] uppercase tracking-wider shrink-0">
              Practice
            </span>
            <span className="font-medium text-xs truncate">{dashboard.practiceName}</span>
          </div>
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-sm bg-background border border-border">
            <span className="text-muted-foreground text-[11px] uppercase tracking-wider">
              Practitioner
            </span>
            <span className="font-medium text-xs">{dashboard.dentistName}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-muted-foreground font-mono px-2 py-1 rounded-sm bg-secondary/40 border border-border">
            {clockLabel}
          </span>
          <Button asChild size="sm" className="h-8">
            <Link href="/portal/submit">
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Submit Case
            </Link>
          </Button>
        </div>
      </header>

      {/* KPI tiles */}
      <div className="grid grid-cols-3 gap-3 md:gap-4">
        <KpiTile
          label="In Production"
          value={dashboard.openCases}
          icon={<Clock className="w-3 h-3 mr-1" />}
          tone="muted"
          sub="Active cases"
        />
        <KpiTile
          label="Lab Needs Reply"
          value={dashboard.clarificationsPending}
          icon={<AlertCircle className="w-3 h-3 mr-1" />}
          tone={dashboard.clarificationsPending > 0 ? "warn" : "muted"}
          sub="Awaiting your response"
        />
        <KpiTile
          label="Ready for Review"
          value={dashboard.readyToReview}
          icon={<CheckCircle2 className="w-3 h-3 mr-1" />}
          tone={dashboard.readyToReview > 0 ? "ok" : "muted"}
          sub="Report fit outcome"
        />
      </div>

      {/* This-month volume widget */}
      <MonthlyVolumeCard volume={dashboard.monthlyVolume} practiceName={dashboard.practiceName} />

      {/* Your preferences (read-only) */}
      <PreferencesPanel
        preferences={preferences ?? []}
        isLoading={isPrefsLoading}
      />

      {/* Action required */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center">
            <AlertTriangle className="w-4 h-4 mr-2 text-warning" /> Action Required
          </h2>
          <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-mono">
            {dashboard.fitPromptCases.length + (dashboard.clarificationsPending > 0 ? 1 : 0)} items
          </span>
        </div>

        {dashboard.fitPromptCases.length === 0 && dashboard.clarificationsPending === 0 ? (
          <div className="bg-card border border-border rounded-sm shadow-sm px-6 py-10 text-center">
            <CheckCircle2 className="w-8 h-8 text-success mx-auto mb-3" />
            <div className="text-sm font-medium">All caught up.</div>
            <div className="text-xs text-muted-foreground mt-1">
              Nothing requires your attention right now.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
            {dashboard.fitPromptCases.map((c) => (
              <Link
                key={c.id}
                href={`/portal/cases/${c.id}`}
                className="bg-card border border-border p-4 rounded-sm shadow-sm hover:border-primary/50 hover:shadow-md transition-all group block"
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className="rounded-sm font-normal text-[10px] uppercase bg-background text-primary border-primary/40"
                    >
                      Review Outcomes
                    </Badge>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {c.caseNumber}
                  </span>
                </div>
                <div className="font-medium">
                  {c.patientInitials} — {c.productName}
                </div>
                <div className="text-sm text-muted-foreground mt-1">
                  Shipped — please report fit outcome.
                </div>
                <div className="mt-3 flex justify-end">
                  <span className="text-xs text-primary group-hover:underline inline-flex items-center">
                    Report Fit <ChevronRight className="w-3.5 h-3.5 ml-1" />
                  </span>
                </div>
              </Link>
            ))}
            {dashboard.clarificationsPending > 0 && (
              <Link
                href="/portal/cases"
                className="bg-card border border-border p-4 rounded-sm shadow-sm hover:border-warning/50 hover:shadow-md transition-all group block"
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className="rounded-sm font-normal text-[10px] uppercase bg-background text-warning border-warning/40"
                    >
                      Clarification Needed
                    </Badge>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {dashboard.clarificationsPending} pending
                  </span>
                </div>
                <div className="font-medium">The lab needs details to proceed</div>
                <div className="text-sm text-muted-foreground mt-1">
                  {dashboard.clarificationsPending} case
                  {dashboard.clarificationsPending > 1 ? "s have" : " has"} open questions.
                </div>
                <div className="mt-3 flex justify-end">
                  <span className="text-xs text-warning group-hover:underline inline-flex items-center">
                    Resolve <ChevronRight className="w-3.5 h-3.5 ml-1" />
                  </span>
                </div>
              </Link>
            )}
          </div>
        )}
      </section>

      {/* Recent cases */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center">
            <FileText className="w-4 h-4 mr-2 text-primary" /> Active Cases
          </h2>
          <Button variant="ghost" size="sm" asChild className="h-7 text-xs">
            <Link href="/portal/cases">
              View all <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        <div className="bg-card border border-border rounded-sm overflow-hidden shadow-sm">
          {dashboard.recentCases.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-muted-foreground">
                You haven't submitted any cases yet.
              </p>
              <Button variant="link" asChild className="mt-1 h-auto p-0">
                <Link href="/portal/submit">Submit your first case</Link>
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-secondary/60 border-b border-border text-[11px] text-muted-foreground uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Case</th>
                    <th className="px-4 py-2.5 font-semibold hidden sm:table-cell">Patient</th>
                    <th className="px-4 py-2.5 font-semibold hidden md:table-cell">Product</th>
                    <th className="px-4 py-2.5 font-semibold">Progress</th>
                    <th className="px-4 py-2.5 font-semibold hidden sm:table-cell">Due</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dashboard.recentCases.slice(0, 8).map((c, i) => (
                    <tr
                      key={c.id}
                      className={`hover:bg-muted/60 transition-colors group ${
                        i % 2 === 1 ? "bg-secondary/15" : ""
                      }`}
                    >
                      <td className="px-4 py-2.5 font-mono text-xs">
                        <Link href={`/portal/cases/${c.id}`} className="hover:text-primary">
                          {c.caseNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs hidden sm:table-cell">{c.patientInitials}</td>
                      <td className="px-4 py-2.5 hidden md:table-cell">{c.productName}</td>
                      <td className="px-4 py-2.5">
                        <CompactStageTimeline stage={c.stage} />
                      </td>
                      <td className="px-4 py-2.5 font-medium hidden sm:table-cell">
                        {new Date(c.dueDate).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-muted-foreground group-hover:text-foreground"
                          asChild
                        >
                          <Link href={`/portal/cases/${c.id}`}>
                            View <ChevronRight className="w-3.5 h-3.5 ml-1" />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {(dashboard.lifetimeStats.totalCases > 0 ||
          dashboard.lifetimeStats.firstPassFitRate > 0) && (
          <div className="mt-3 flex items-center gap-3 text-[11px] text-muted-foreground font-mono uppercase tracking-wider">
            <span>{dashboard.lifetimeStats.totalCases} lifetime cases</span>
            <span className="text-border">·</span>
            <span>{fitRatePct}% first-pass fit</span>
          </div>
        )}
      </section>
    </div>
  );
}

function MonthlyVolumeCard({
  volume,
  practiceName,
}: {
  volume: {
    casesThisMonth: number;
    casesLastMonth: number;
    amountThisMonth: number;
    amountLastMonth: number;
  };
  practiceName: string;
}) {
  const monthLabel = new Date().toLocaleDateString(undefined, { month: "long" });
  const usd = (n: number) =>
    n >= 1000
      ? `$${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`
      : `$${Math.round(n).toLocaleString()}`;
  const delta = (now: number, prev: number) => {
    if (prev === 0 && now === 0) return { pct: 0, dir: "flat" as const };
    if (prev === 0) return { pct: 100, dir: "up" as const };
    const diff = ((now - prev) / prev) * 100;
    return {
      pct: Math.round(Math.abs(diff)),
      dir: diff > 0.5 ? ("up" as const) : diff < -0.5 ? ("down" as const) : ("flat" as const),
    };
  };
  const casesDelta = delta(volume.casesThisMonth, volume.casesLastMonth);
  const amountDelta = delta(volume.amountThisMonth, volume.amountLastMonth);

  const DeltaPill = ({ d }: { d: { pct: number; dir: "up" | "down" | "flat" } }) => {
    const Icon = d.dir === "up" ? TrendingUp : d.dir === "down" ? TrendingDown : Minus;
    const tone =
      d.dir === "up"
        ? "text-success bg-success/10 border-success/30"
        : d.dir === "down"
          ? "text-destructive bg-destructive/10 border-destructive/30"
          : "text-muted-foreground bg-muted border-border";
    return (
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-mono px-1.5 py-0.5 rounded-sm border ${tone}`}
      >
        <Icon className="w-3 h-3" />
        {d.dir === "flat" ? "—" : `${d.pct}%`}
      </span>
    );
  };

  return (
    <section className="bg-card border border-border rounded-sm shadow-sm p-4 md:p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center">
          <TrendingUp className="w-4 h-4 mr-2 text-primary" /> {monthLabel} for {practiceName}
        </h2>
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-mono">
          vs last month
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 md:gap-4">
        <div className="rounded-sm border border-border p-3 bg-background">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">
            Cases sent
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl md:text-3xl font-mono tracking-tight">
              {volume.casesThisMonth}
            </span>
            <DeltaPill d={casesDelta} />
          </div>
          <div className="text-[11px] text-muted-foreground mt-1">
            {volume.casesLastMonth} last month
          </div>
        </div>
        <div className="rounded-sm border border-border p-3 bg-background">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">
            Amount invoiced
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl md:text-3xl font-mono tracking-tight">
              {usd(volume.amountThisMonth)}
            </span>
            <DeltaPill d={amountDelta} />
          </div>
          <div className="text-[11px] text-muted-foreground mt-1">
            {usd(volume.amountLastMonth)} last month
          </div>
        </div>
      </div>
    </section>
  );
}

function KpiTile({
  label,
  value,
  icon,
  tone,
  sub,
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  tone: "muted" | "warn" | "bad" | "ok";
  sub?: string;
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

function PreferencesPanel({
  preferences,
  isLoading,
}: {
  preferences: Array<{
    id: number;
    category: string;
    rule: string;
    appliesTo?: { restorationType?: string } | null;
  }>;
  isLoading: boolean;
}) {
  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center">
          <BookOpen className="w-4 h-4 mr-2 text-primary" /> Your Preferences
        </h2>
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-mono">
          {isLoading ? "loading…" : `${preferences.length} on file`}
        </span>
      </div>

      <div className="bg-card border border-border rounded-sm shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : preferences.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-sm text-muted-foreground">
              Your lab hasn't recorded any preferences for your practice yet.
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">
              Anything you'd like noted? Mention it on your next case and the
              lab will add it here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-secondary/60 border-b border-border text-[11px] text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold">Rule</th>
                  <th className="px-4 py-2.5 font-semibold hidden sm:table-cell">
                    Applies to
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {preferences.map((p, i) => (
                  <tr
                    key={p.id}
                    className={i % 2 === 1 ? "bg-secondary/15" : ""}
                  >
                    <td className="px-4 py-2.5">
                      <Badge
                        variant="outline"
                        className="rounded-sm font-normal text-[10px] uppercase bg-background"
                      >
                        {p.category}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">{p.rule}</td>
                    <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground">
                      {p.appliesTo?.restorationType ? (
                        <span className="font-mono text-xs">
                          {p.appliesTo.restorationType}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/60">All cases</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-4 py-2 bg-secondary/30 border-t border-border text-[11px] text-muted-foreground">
          Read-only — contact the lab if anything looks out of date.
        </div>
      </div>
    </section>
  );
}
