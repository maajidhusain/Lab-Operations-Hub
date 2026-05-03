import { useEffect, useState } from "react";
import type { StageEvent } from "@workspace/api-client-react";

const NORMAL_FLOW = [
  "received",
  "awaiting_clarification",
  "in_production",
  "qa",
  "shipped",
  "invoiced",
] as const;

const STAGE_LABEL: Record<string, string> = {
  received: "Received",
  awaiting_clarification: "Awaiting Clarification",
  in_production: "In Production",
  qa: "Quality Check",
  shipped: "Shipped",
  invoiced: "Delivered / Invoiced",
  remake: "Remake Requested",
  cancelled: "Cancelled",
};

const TERMINAL_DONE = new Set(["invoiced", "cancelled"]);

function formatTimestamp(at: string): string {
  return new Date(at).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / 60000);
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  if (days > 0) return `${days}d ${totalHours % 24}h`;
  if (totalHours > 0) return `${totalHours}h`;
  return `${totalMinutes}m`;
}

type TimelineNode = {
  stage: string;
  label: string;
  at: string;
  durationMs: number | null;
  isCurrent: boolean;
  isCompleted: boolean;
  isUpcoming: boolean;
  isSpecial: boolean;
};

function buildTimeline(
  currentStage: string,
  stageHistory: StageEvent[],
  now: number,
): TimelineNode[] {
  const sorted = [...stageHistory]
    .filter((e) => e.fromStage === null || e.fromStage !== e.toStage)
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const reachedStages = new Set(sorted.map((e) => e.toStage));

  const isSpecialTerminal =
    currentStage === "cancelled" || currentStage === "remake";

  const normalFlow = NORMAL_FLOW.filter(
    (s) => s !== "awaiting_clarification" || reachedStages.has(s),
  );

  const firstReachedIdx = normalFlow.findIndex((s) => reachedStages.has(s));
  const startIdx = firstReachedIdx >= 0 ? firstReachedIdx : 0;

  let displayStages: string[];

  if (isSpecialTerminal) {
    const lastNormalReachedIdx = normalFlow.reduce(
      (best, s, i) => (reachedStages.has(s) ? i : best),
      -1,
    );
    displayStages = [
      ...normalFlow.slice(startIdx, lastNormalReachedIdx + 1),
      currentStage,
    ];
  } else {
    displayStages = normalFlow.slice(startIdx);
  }

  const nodes: TimelineNode[] = displayStages.map((stage) => {
    let eventIdx: number;
    if (stage === currentStage) {
      eventIdx = sorted.reduce(
        (best, e, i) => (e.toStage === stage ? i : best),
        -1,
      );
    } else {
      eventIdx = sorted.findIndex((e) => e.toStage === stage);
    }
    const event = eventIdx >= 0 ? sorted[eventIdx] : null;
    const nextEvent =
      eventIdx >= 0
        ? (sorted.slice(eventIdx + 1).find((e) => e.toStage !== stage) ?? null)
        : null;

    const isCurrent = stage === currentStage && !TERMINAL_DONE.has(stage);
    const isCompleted = event !== null && !isCurrent;
    const isUpcoming = event === null && !isCurrent;
    const isSpecial = stage === "remake" || stage === "cancelled";

    let durationMs: number | null = null;
    if (event) {
      const start = new Date(event.at).getTime();
      const end = nextEvent
        ? new Date(nextEvent.at).getTime()
        : isCurrent
          ? now
          : null;
      if (end !== null) durationMs = end - start;
    }

    return {
      stage,
      label: STAGE_LABEL[stage] ?? stage,
      at: event?.at ?? "",
      durationMs,
      isCurrent,
      isCompleted,
      isUpcoming,
      isSpecial,
    };
  });

  return nodes;
}

function useNow(intervalMs = 60000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

interface StageTimelineProps {
  currentStage: string;
  stageHistory: StageEvent[];
}

export function StageTimeline({ currentStage, stageHistory }: StageTimelineProps) {
  const now = useNow();
  const nodes = buildTimeline(currentStage, stageHistory, now);

  return (
    <div className="relative">
      <ol className="relative space-y-0">
        {nodes.map((node, i) => {
          const isLast = i === nodes.length - 1;

          let dotClass: string;
          let labelClass: string;
          let connectorClass: string;

          if (node.isCurrent) {
            dotClass =
              "w-3 h-3 rounded-full bg-primary ring-4 ring-primary/20 animate-pulse mt-0.5";
            labelClass = "text-foreground font-semibold";
            connectorClass = "border-dashed border-border";
          } else if (node.isSpecial && !node.isUpcoming) {
            const isCancel = node.stage === "cancelled";
            dotClass = isCancel
              ? "w-3 h-3 rounded-full bg-destructive mt-0.5"
              : "w-3 h-3 rounded-full bg-orange-500 mt-0.5";
            labelClass = isCancel
              ? "text-destructive font-semibold"
              : "text-orange-600 font-semibold";
            connectorClass = "border-dashed border-border";
          } else if (node.isCompleted) {
            dotClass = "w-3 h-3 rounded-full bg-primary mt-0.5";
            labelClass = "text-foreground";
            connectorClass = "border-primary/50";
          } else {
            dotClass =
              "w-3 h-3 rounded-full border-2 border-border bg-background mt-0.5";
            labelClass = "text-muted-foreground";
            connectorClass = "border-dashed border-border";
          }

          return (
            <li key={node.stage} className="flex gap-4">
              <div className="flex flex-col items-center">
                <div className={dotClass} />
                {!isLast && (
                  <div
                    className={`flex-1 w-0 border-l-2 ml-[5px] min-h-[28px] ${connectorClass}`}
                  />
                )}
              </div>
              <div className="pb-5 min-w-0">
                <div className={`text-sm leading-tight ${labelClass}`}>
                  {node.label}
                </div>
                {node.at ? (
                  <div className="text-[11px] text-muted-foreground mt-0.5 font-mono">
                    {formatTimestamp(node.at)}
                    {node.durationMs !== null && (
                      <>
                        {" "}
                        <span className="text-border">·</span>{" "}
                        {node.isCurrent ? (
                          <span className="text-primary">
                            In this stage for {formatDuration(node.durationMs)}
                          </span>
                        ) : (
                          <span>{formatDuration(node.durationMs)}</span>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="text-[11px] text-muted-foreground/50 mt-0.5">
                    {node.isCurrent ? "In progress" : "Upcoming"}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const COMPACT_STAGES = ["received", "in_production", "qa", "shipped", "invoiced"] as const;

const COMPACT_STAGE_INDEX: Record<string, number> = {
  received: 0,
  awaiting_clarification: 0,
  in_production: 1,
  qa: 2,
  shipped: 3,
  invoiced: 4,
  remake: 3,
  cancelled: -1,
};

const COMPACT_LABEL: Record<string, string> = {
  received: "Received",
  awaiting_clarification: "Clarification",
  in_production: "In Production",
  qa: "QA",
  shipped: "Shipped",
  invoiced: "Delivered",
  cancelled: "Cancelled",
  remake: "Remake",
};

interface CompactStageTimelineProps {
  stage: string;
}

export function CompactStageTimeline({ stage }: CompactStageTimelineProps) {
  const currentIdx = COMPACT_STAGE_INDEX[stage] ?? 0;
  const isCancelled = stage === "cancelled";
  const isRemake = stage === "remake";
  const isInvoiced = stage === "invoiced";
  const label = COMPACT_LABEL[stage] ?? stage;

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-0.5">
        {COMPACT_STAGES.map((s, i) => {
          let dotClass: string;
          if (isCancelled) {
            dotClass = "w-2 h-2 rounded-full bg-muted-foreground/20";
          } else if (isRemake) {
            dotClass =
              i < currentIdx
                ? "w-2 h-2 rounded-full bg-orange-400"
                : i === currentIdx
                  ? "w-2 h-2 rounded-full bg-orange-400 ring-2 ring-orange-300 animate-pulse"
                  : "w-2 h-2 rounded-full bg-muted-foreground/20";
          } else if (isInvoiced) {
            dotClass = "w-2 h-2 rounded-full bg-primary";
          } else if (i < currentIdx) {
            dotClass = "w-2 h-2 rounded-full bg-primary";
          } else if (i === currentIdx) {
            dotClass =
              "w-2 h-2 rounded-full bg-primary ring-2 ring-primary/25 animate-pulse";
          } else {
            dotClass = "w-2 h-2 rounded-full bg-muted-foreground/20";
          }
          return <span key={s} className={dotClass} />;
        })}
      </div>
      <span
        className={`text-[11px] font-mono uppercase tracking-wide ${
          isCancelled
            ? "text-destructive"
            : isRemake
              ? "text-orange-600"
              : "text-foreground"
        }`}
      >
        {label}
      </span>
    </div>
  );
}
