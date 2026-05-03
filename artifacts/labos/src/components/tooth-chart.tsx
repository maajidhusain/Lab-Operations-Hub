/**
 * ToothChart — anatomical SVG of an adult dentition (FDI numbering).
 *
 * Highlights the teeth in `selected`. Three sizes:
 *   - "sm"  ~ 120 × 60   (case rows, slider cards)
 *   - "md"  ~ 240 × 120  (case detail card hero)
 *   - "lg"  ~ 380 × 200  (full case detail tab)
 */
import { useId } from "react";

const INK = "#003A30";
const MINT = "#A1D0A1";
const MINT_DARK = "#6FB36F";

const UPPER: number[] = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
];
const LOWER: number[] = [
  48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
];

type Size = "sm" | "md" | "lg";

const SIZES: Record<
  Size,
  {
    w: number;
    h: number;
    toothW: number;
    toothH: number;
    gap: number;
    rowGap: number;
    fontSize: number;
    showLabels: boolean;
  }
> = {
  sm: {
    w: 144,
    h: 64,
    toothW: 7,
    toothH: 18,
    gap: 1.5,
    rowGap: 6,
    fontSize: 0,
    showLabels: false,
  },
  md: {
    w: 280,
    h: 130,
    toothW: 14,
    toothH: 30,
    gap: 2,
    rowGap: 12,
    fontSize: 7,
    showLabels: true,
  },
  lg: {
    w: 420,
    h: 210,
    toothW: 22,
    toothH: 48,
    gap: 3,
    rowGap: 18,
    fontSize: 10,
    showLabels: true,
  },
};

export function ToothChart({
  selected,
  size = "md",
  className,
  ariaLabel,
}: {
  selected: number[];
  size?: Size;
  className?: string;
  ariaLabel?: string;
}) {
  const cfg = SIZES[size];
  const id = useId();
  const sel = new Set(selected);

  // Compute jaw arch geometry. Each row is 16 teeth wrapped on a shallow arc.
  const rowWidth = cfg.toothW * 16 + cfg.gap * 15;
  const padX = (cfg.w - rowWidth) / 2;
  const upperBaselineY = cfg.h / 2 - cfg.rowGap / 2;
  const lowerBaselineY = cfg.h / 2 + cfg.rowGap / 2;
  const arcDepth = size === "sm" ? 6 : size === "md" ? 14 : 22;

  const teethLabel =
    selected.length === 0
      ? "no teeth selected"
      : selected.length === 1
        ? `tooth #${selected[0]}`
        : `${selected.length} teeth: ${selected.join(", ")}`;

  function archY(i: number, arch: "upper" | "lower") {
    // i is 0..15 across the row. Curve teeth toward the middle (centre = 7.5).
    const t = (i - 7.5) / 7.5; // -1 .. 1
    const offset = arcDepth * (1 - t * t); // peak in middle
    return arch === "upper"
      ? upperBaselineY - offset - cfg.toothH
      : lowerBaselineY + offset;
  }

  function renderRow(arch: "upper" | "lower", numbers: number[]) {
    return numbers.map((num, i) => {
      const x = padX + i * (cfg.toothW + cfg.gap);
      const y = archY(i, arch);
      const isSel = sel.has(num);
      return (
        <g key={num}>
          <rect
            x={x}
            y={y}
            width={cfg.toothW}
            height={cfg.toothH}
            rx={Math.min(cfg.toothW / 2, 4)}
            ry={Math.min(cfg.toothW / 2, 4)}
            fill={isSel ? MINT : "#F4F8F5"}
            stroke={isSel ? MINT_DARK : `${INK}26`}
            strokeWidth={isSel ? 1.2 : 0.8}
          />
          {cfg.showLabels && (
            <text
              x={x + cfg.toothW / 2}
              y={
                arch === "upper"
                  ? y - 2
                  : y + cfg.toothH + cfg.fontSize + 1
              }
              fontSize={cfg.fontSize}
              fontFamily="ui-sans-serif, system-ui, sans-serif"
              textAnchor="middle"
              fill={isSel ? INK : `${INK}80`}
              fontWeight={isSel ? 600 : 400}
            >
              {num}
            </text>
          )}
        </g>
      );
    });
  }

  return (
    <svg
      viewBox={`0 0 ${cfg.w} ${cfg.h}`}
      width="100%"
      height="100%"
      className={className}
      role="img"
      aria-labelledby={`${id}-title`}
      preserveAspectRatio="xMidYMid meet"
    >
      <title id={`${id}-title`}>{ariaLabel ?? `Tooth chart — ${teethLabel}`}</title>
      {/* Subtle midline */}
      <line
        x1={cfg.w / 2}
        y1={2}
        x2={cfg.w / 2}
        y2={cfg.h - 2}
        stroke={`${INK}14`}
        strokeWidth={0.6}
        strokeDasharray="2 2"
      />
      {renderRow("upper", UPPER)}
      {renderRow("lower", LOWER)}
    </svg>
  );
}

export function ToothChartSummary({ selected }: { selected: number[] }) {
  if (!selected.length)
    return <span className="text-[12px]">No teeth specified</span>;
  if (selected.length === 1)
    return (
      <span className="text-[12px]">
        Tooth <span className="font-mono font-semibold">#{selected[0]}</span>
      </span>
    );
  return (
    <span className="text-[12px]">
      <span className="font-semibold">{selected.length}</span> teeth:{" "}
      <span className="font-mono">{selected.join(", ")}</span>
    </span>
  );
}
