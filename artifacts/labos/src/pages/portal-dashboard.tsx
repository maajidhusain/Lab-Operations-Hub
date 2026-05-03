import {
  useGetPortalDashboard,
  getGetPortalDashboardQueryKey,
  useGetMe,
  useListPortalPreferences,
  getListPortalPreferencesQueryKey,
} from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { useEffect, useMemo, useRef } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  TrendingUp,
  TrendingDown,
  Minus,
  BookOpen,
  Sparkles,
} from "lucide-react";
import { CompactStageTimeline } from "@/components/stage-timeline";
import { ToothChart } from "@/components/tooth-chart";

const INK = "#003A30";
const MINT = "#A1D0A1";
const MINT_DARK = "#92c692";
const LINK = "#158915";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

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

  const greet = useMemo(() => greeting(), []);

  if (isMeLoading || isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-2 space-y-8">
        <Skeleton className="h-16 w-72 rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-3xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    );
  }

  if (!me || me.role !== "dentist" || !dashboard) return null;

  const firstName = (me.name || "").split(" ")[0] || me.name;
  const fitRatePct =
    Math.round((dashboard.lifetimeStats.firstPassFitRate || 0) * 1000) / 10;

  const actionCount =
    dashboard.fitPromptCases.length + (dashboard.clarificationsPending > 0 ? 1 : 0);

  return (
    <div
      className="max-w-6xl mx-auto px-2 space-y-10 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500"
      style={{ color: INK }}
    >
      {/* Greeting */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pt-2">
        <div>
          <p
            className="text-[13px] uppercase tracking-[0.18em]"
            style={{ color: `${INK}99` }}
          >
            {dashboard.practiceName}
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight mt-1.5">
            {greet}, {firstName}.
          </h1>
        </div>
        <Link
          href="/portal/submit"
          className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full font-medium text-white text-[15px] transition-colors shadow-[0_2px_12px_rgba(161,208,161,0.45)]"
          style={{ background: MINT }}
          onMouseEnter={(e) => (e.currentTarget.style.background = MINT_DARK)}
          onMouseLeave={(e) => (e.currentTarget.style.background = MINT)}
          data-testid="button-submit-case"
        >
          <Plus className="h-4 w-4" /> Submit a new case
        </Link>
      </header>

      {/* KPI tiles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiTile
          label="In production"
          value={dashboard.openCases}
          sub="Active cases at your lab"
          icon={<Clock className="h-4 w-4" />}
          tone="muted"
        />
        <KpiTile
          label="Lab needs your reply"
          value={dashboard.clarificationsPending}
          sub="Awaiting your response"
          icon={<AlertCircle className="h-4 w-4" />}
          tone={dashboard.clarificationsPending > 0 ? "warn" : "muted"}
        />
        <KpiTile
          label="Ready for review"
          value={dashboard.readyToReview}
          sub="Report fit outcome"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone={dashboard.readyToReview > 0 ? "ok" : "muted"}
        />
      </div>

      {/* Action required slider */}
      <Section
        eyebrow={`${actionCount} ${actionCount === 1 ? "item" : "items"}`}
        title="Action required"
        icon={<AlertTriangle className="h-4 w-4" style={{ color: "#B45309" }} />}
      >
        {actionCount === 0 ? (
          <EmptyCard
            icon={<CheckCircle2 className="h-8 w-8" style={{ color: MINT_DARK }} />}
            title="All caught up."
            body="Nothing requires your attention right now."
          />
        ) : (
          <CardSlider testId="slider-action-required">
            {dashboard.fitPromptCases.map((c) => (
              <ActionCard
                key={c.id}
                href={`/portal/cases/${c.id}`}
                badge="Review outcomes"
                badgeTone="primary"
                caseNumber={c.caseNumber}
                title={`${c.patientInitials} — ${c.productName}`}
                body="Shipped — please report fit outcome."
                cta="Report fit"
              />
            ))}
            {dashboard.clarificationsPending > 0 && (
              <ActionCard
                href="/portal/cases"
                badge="Clarification needed"
                badgeTone="warn"
                caseNumber={`${dashboard.clarificationsPending} pending`}
                title="The lab needs details to proceed"
                body={`${dashboard.clarificationsPending} case${
                  dashboard.clarificationsPending > 1 ? "s have" : " has"
                } open questions.`}
                cta="Resolve"
              />
            )}
          </CardSlider>
        )}
      </Section>

      {/* Monthly volume */}
      <MonthlyVolumeCard
        volume={dashboard.monthlyVolume}
        practiceName={dashboard.practiceName}
      />

      {/* Recent cases slider */}
      <Section
        eyebrow={`${dashboard.recentCases.length} ${
          dashboard.recentCases.length === 1 ? "case" : "cases"
        }`}
        title="Active cases"
        icon={<Sparkles className="h-4 w-4" style={{ color: LINK }} />}
        rightLink={{ href: "/portal/cases", label: "View all cases" }}
      >
        {dashboard.recentCases.length === 0 ? (
          <EmptyCard
            icon={<Plus className="h-8 w-8" style={{ color: MINT_DARK }} />}
            title="You haven't submitted any cases yet."
            body="Start by submitting your first case."
            ctaHref="/portal/submit"
            ctaLabel="Submit your first case"
          />
        ) : (
          <CardSlider testId="slider-recent-cases">
            {dashboard.recentCases.slice(0, 12).map((c) => (
              <RecentCaseCard
                key={c.id}
                href={`/portal/cases/${c.id}`}
                caseNumber={c.caseNumber}
                patient={c.patientInitials}
                product={c.productName}
                stage={c.stage}
                dueDate={c.dueDate}
                toothNumbers={c.toothNumbers}
              />
            ))}
          </CardSlider>
        )}

        {(dashboard.lifetimeStats.totalCases > 0 ||
          dashboard.lifetimeStats.firstPassFitRate > 0) && (
          <div
            className="mt-4 flex items-center gap-3 text-[12px] tracking-wide"
            style={{ color: `${INK}80` }}
          >
            <span>{dashboard.lifetimeStats.totalCases} lifetime cases</span>
            <span style={{ color: `${INK}30` }}>·</span>
            <span>{fitRatePct}% first-pass fit</span>
          </div>
        )}
      </Section>

      {/* Preferences */}
      <PreferencesPanel
        preferences={preferences ?? []}
        isLoading={isPrefsLoading}
      />
    </div>
  );
}

/* ============================================================
   Layout primitives
   ============================================================ */

function Section({
  eyebrow,
  title,
  icon,
  rightLink,
  children,
}: {
  eyebrow?: string;
  title: string;
  icon?: React.ReactNode;
  rightLink?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-end justify-between mb-4 px-1">
        <div>
          {eyebrow && (
            <p
              className="text-[11px] uppercase tracking-[0.18em]"
              style={{ color: `${INK}80` }}
            >
              {eyebrow}
            </p>
          )}
          <h2 className="text-[20px] font-semibold tracking-tight flex items-center gap-2 mt-1">
            {icon}
            {title}
          </h2>
        </div>
        {rightLink && (
          <Link
            href={rightLink.href}
            className="inline-flex items-center gap-1 text-[13px] hover:underline underline-offset-4"
            style={{ color: LINK }}
          >
            {rightLink.label} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function CardSlider({
  children,
  testId,
}: {
  children: React.ReactNode;
  testId?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  const scroll = (dir: "left" | "right") => {
    const el = ref.current;
    if (!el) return;
    const amount = Math.max(280, el.clientWidth * 0.8);
    el.scrollBy({ left: dir === "left" ? -amount : amount, behavior: "smooth" });
  };

  return (
    <div className="relative group">
      <div
        ref={ref}
        data-testid={testId}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 -mx-1 px-1
                   [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <button
        type="button"
        aria-label="Scroll left"
        onClick={() => scroll("left")}
        className="hidden md:flex absolute left-1 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white shadow-md items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ color: INK }}
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        aria-label="Scroll right"
        onClick={() => scroll("right")}
        className="hidden md:flex absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white shadow-md items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ color: INK }}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}

function EmptyCard({
  icon,
  title,
  body,
  ctaHref,
  ctaLabel,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <div
      className="rounded-3xl bg-white px-6 py-12 text-center shadow-[0_2px_18px_rgba(0,58,48,0.05)] ring-1"
      style={{ borderColor: `${INK}10`, ["--tw-ring-color" as never]: `${INK}10` }}
    >
      <div className="flex justify-center mb-3">{icon}</div>
      <div className="text-[15px] font-medium">{title}</div>
      <div className="text-[13px] mt-1" style={{ color: `${INK}99` }}>
        {body}
      </div>
      {ctaHref && ctaLabel && (
        <Link
          href={ctaHref}
          className="inline-block mt-4 text-[13px] hover:underline underline-offset-4"
          style={{ color: LINK }}
        >
          {ctaLabel} →
        </Link>
      )}
    </div>
  );
}

/* ============================================================
   Cards
   ============================================================ */

function KpiTile({
  label,
  value,
  sub,
  icon,
  tone,
}: {
  label: string;
  value: number | string;
  sub?: string;
  icon: React.ReactNode;
  tone: "muted" | "warn" | "ok";
}) {
  const dot =
    tone === "warn" ? "#D97706" : tone === "ok" ? "#0F8A5F" : `${INK}60`;
  return (
    <div
      className="rounded-3xl bg-white p-6 shadow-[0_2px_18px_rgba(0,58,48,0.05)] ring-1 transition-shadow hover:shadow-[0_4px_24px_rgba(0,58,48,0.08)]"
      style={{ ["--tw-ring-color" as never]: `${INK}0d` }}
    >
      <div className="flex items-center justify-between">
        <span
          className="inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.14em]"
          style={{ color: `${INK}99` }}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: dot }}
          />
          {label}
        </span>
        <span style={{ color: `${INK}55` }}>{icon}</span>
      </div>
      <div className="text-4xl font-semibold tracking-tight mt-3">{value}</div>
      {sub && (
        <div className="text-[12px] mt-1" style={{ color: `${INK}88` }}>
          {sub}
        </div>
      )}
    </div>
  );
}

function ActionCard({
  href,
  badge,
  badgeTone,
  caseNumber,
  title,
  body,
  cta,
}: {
  href: string;
  badge: string;
  badgeTone: "primary" | "warn";
  caseNumber: string;
  title: string;
  body: string;
  cta: string;
}) {
  const tone =
    badgeTone === "warn"
      ? { fg: "#92400E", bg: "#FEF3C7" }
      : { fg: INK, bg: `${MINT}55` };
  return (
    <Link
      href={href}
      className="group snap-start shrink-0 w-[300px] sm:w-[340px] rounded-3xl bg-white p-5 shadow-[0_2px_18px_rgba(0,58,48,0.05)] ring-1 transition-all hover:shadow-[0_6px_28px_rgba(0,58,48,0.1)] hover:-translate-y-0.5"
      style={{ ["--tw-ring-color" as never]: `${INK}10`, color: INK }}
    >
      <div className="flex items-center justify-between">
        <span
          className="text-[10px] uppercase tracking-[0.14em] font-semibold px-2.5 py-1 rounded-full"
          style={{ color: tone.fg, background: tone.bg }}
        >
          {badge}
        </span>
        <span
          className="text-[11px] font-mono"
          style={{ color: `${INK}80` }}
        >
          {caseNumber}
        </span>
      </div>
      <div className="mt-4 text-[16px] font-medium leading-snug">{title}</div>
      <div className="text-[13px] mt-1.5" style={{ color: `${INK}99` }}>
        {body}
      </div>
      <div
        className="mt-5 inline-flex items-center gap-1 text-[13px] font-medium"
        style={{ color: LINK }}
      >
        {cta}
        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}

function RecentCaseCard({
  href,
  caseNumber,
  patient,
  product,
  stage,
  dueDate,
  toothNumbers,
}: {
  href: string;
  caseNumber: string;
  patient: string;
  product: string;
  stage: string;
  dueDate: string;
  toothNumbers: number[];
}) {
  const dueLabel = new Date(dueDate).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const toothLabel =
    toothNumbers.length === 0
      ? "—"
      : toothNumbers.length === 1
        ? `Tooth #${toothNumbers[0]}`
        : `${toothNumbers.length} teeth · ${toothNumbers.join(", ")}`;
  return (
    <Link
      href={href}
      className="group snap-start shrink-0 w-[280px] sm:w-[320px] rounded-3xl bg-white p-5 shadow-[0_2px_18px_rgba(0,58,48,0.05)] ring-1 transition-all hover:shadow-[0_6px_28px_rgba(0,58,48,0.1)] hover:-translate-y-0.5"
      style={{ ["--tw-ring-color" as never]: `${INK}10`, color: INK }}
    >
      <div className="flex items-center justify-between">
        <span
          className="text-[11px] font-mono"
          style={{ color: `${INK}80` }}
        >
          {caseNumber}
        </span>
        <span
          className="text-[11px] uppercase tracking-[0.14em]"
          style={{ color: `${INK}80` }}
        >
          Due {dueLabel}
        </span>
      </div>
      <div className="mt-4 text-[16px] font-medium leading-snug">
        {patient}
      </div>
      <div className="text-[13px] mt-0.5" style={{ color: `${INK}99` }}>
        {product}
      </div>
      <div
        className="mt-4 rounded-2xl p-2"
        style={{ background: `${MINT}14` }}
      >
        <ToothChart selected={toothNumbers} size="sm" />
        <div
          className="mt-1 text-center text-[11px] truncate"
          style={{ color: `${INK}99` }}
          title={toothLabel}
        >
          {toothLabel}
        </div>
      </div>
      <div className="mt-4">
        <CompactStageTimeline stage={stage} />
      </div>
      <div
        className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium opacity-0 transition-opacity group-hover:opacity-100"
        style={{ color: LINK }}
      >
        Open case
        <ChevronRight className="h-4 w-4" />
      </div>
    </Link>
  );
}

/* ============================================================
   Monthly volume
   ============================================================ */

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
  const monthLabel = new Date().toLocaleDateString(undefined, {
    month: "long",
  });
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
      dir:
        diff > 0.5
          ? ("up" as const)
          : diff < -0.5
            ? ("down" as const)
            : ("flat" as const),
    };
  };
  const casesDelta = delta(volume.casesThisMonth, volume.casesLastMonth);
  const amountDelta = delta(volume.amountThisMonth, volume.amountLastMonth);

  const DeltaPill = ({
    d,
  }: {
    d: { pct: number; dir: "up" | "down" | "flat" };
  }) => {
    const Icon =
      d.dir === "up" ? TrendingUp : d.dir === "down" ? TrendingDown : Minus;
    const tone =
      d.dir === "up"
        ? { fg: "#0F8A5F", bg: "#E6F7EF" }
        : d.dir === "down"
          ? { fg: "#B91C1C", bg: "#FEE2E2" }
          : { fg: `${INK}99`, bg: `${INK}0a` };
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
        style={{ color: tone.fg, background: tone.bg }}
      >
        <Icon className="w-3 h-3" />
        {d.dir === "flat" ? "—" : `${d.pct}%`}
      </span>
    );
  };

  return (
    <section
      className="rounded-3xl bg-white p-6 sm:p-7 shadow-[0_2px_18px_rgba(0,58,48,0.05)] ring-1"
      style={{ ["--tw-ring-color" as never]: `${INK}0d`, color: INK }}
    >
      <div className="flex items-end justify-between mb-5">
        <div>
          <p
            className="text-[11px] uppercase tracking-[0.18em]"
            style={{ color: `${INK}80` }}
          >
            vs last month
          </p>
          <h2 className="text-[20px] font-semibold tracking-tight mt-1">
            {monthLabel} for {practiceName}
          </h2>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div
          className="rounded-2xl p-5"
          style={{ background: `${MINT}1f` }}
        >
          <div
            className="text-[11px] uppercase tracking-[0.14em]"
            style={{ color: `${INK}99` }}
          >
            Cases sent
          </div>
          <div className="flex items-baseline gap-3 mt-2">
            <span className="text-3xl sm:text-4xl font-semibold tracking-tight">
              {volume.casesThisMonth}
            </span>
            <DeltaPill d={casesDelta} />
          </div>
          <div className="text-[12px] mt-1" style={{ color: `${INK}88` }}>
            {volume.casesLastMonth} last month
          </div>
        </div>
        <div
          className="rounded-2xl p-5"
          style={{ background: `${MINT}1f` }}
        >
          <div
            className="text-[11px] uppercase tracking-[0.14em]"
            style={{ color: `${INK}99` }}
          >
            Amount invoiced
          </div>
          <div className="flex items-baseline gap-3 mt-2">
            <span className="text-3xl sm:text-4xl font-semibold tracking-tight">
              {usd(volume.amountThisMonth)}
            </span>
            <DeltaPill d={amountDelta} />
          </div>
          <div className="text-[12px] mt-1" style={{ color: `${INK}88` }}>
            {usd(volume.amountLastMonth)} last month
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   Preferences
   ============================================================ */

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
    <Section
      eyebrow={isLoading ? "loading…" : `${preferences.length} on file`}
      title="Your preferences"
      icon={<BookOpen className="h-4 w-4" style={{ color: LINK }} />}
    >
      {isLoading ? (
        <div className="rounded-3xl bg-white p-6 ring-1 space-y-3"
             style={{ ["--tw-ring-color" as never]: `${INK}10` }}>
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      ) : preferences.length === 0 ? (
        <EmptyCard
          icon={<BookOpen className="h-8 w-8" style={{ color: MINT_DARK }} />}
          title="No preferences on file yet."
          body="Mention anything you'd like noted on your next case — your lab will add it here."
        />
      ) : (
        <CardSlider testId="slider-preferences">
          {preferences.map((p) => (
            <div
              key={p.id}
              className="snap-start shrink-0 w-[260px] sm:w-[300px] rounded-3xl bg-white p-5 shadow-[0_2px_18px_rgba(0,58,48,0.05)] ring-1"
              style={{
                ["--tw-ring-color" as never]: `${INK}10`,
                color: INK,
              }}
            >
              <span
                className="text-[10px] uppercase tracking-[0.14em] font-semibold px-2.5 py-1 rounded-full inline-block"
                style={{ color: INK, background: `${MINT}55` }}
              >
                {p.category}
              </span>
              <div className="mt-3 text-[14px] leading-snug">{p.rule}</div>
              <div
                className="mt-3 text-[12px]"
                style={{ color: `${INK}88` }}
              >
                Applies to:{" "}
                {p.appliesTo?.restorationType ? (
                  <span className="font-mono">
                    {p.appliesTo.restorationType}
                  </span>
                ) : (
                  "All cases"
                )}
              </div>
            </div>
          ))}
        </CardSlider>
      )}

      <p className="mt-3 text-[12px] px-1" style={{ color: `${INK}80` }}>
        Read-only — contact the lab if anything looks out of date.
      </p>
    </Section>
  );
}
