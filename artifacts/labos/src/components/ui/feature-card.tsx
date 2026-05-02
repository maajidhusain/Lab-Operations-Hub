import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export type FeatureCardColor =
  | "spearmint"
  | "amber"
  | "emerald"
  | "navy"
  | "coral";

type DivPropsWithoutConflicts = Omit<
  React.HTMLAttributes<HTMLDivElement>,
  | "title"
  | "onDrag"
  | "onDragStart"
  | "onDragEnd"
  | "onAnimationStart"
  | "onAnimationEnd"
  | "onAnimationIteration"
>;

interface AnimatedFeatureCardProps extends DivPropsWithoutConflicts {
  index: string;
  tag: string;
  title: React.ReactNode;
  body?: React.ReactNode;
  icon: React.ReactNode;
  color: FeatureCardColor;
}

const colorVariants: Record<FeatureCardColor, React.CSSProperties> = {
  spearmint: {
    "--feature-color": "hsl(175, 70%, 32%)",
    "--feature-color-light": "hsl(175, 60%, 86%)",
    "--feature-color-dark": "hsl(175, 50%, 96%)",
  } as React.CSSProperties,
  amber: {
    "--feature-color": "hsl(38, 92%, 45%)",
    "--feature-color-light": "hsl(41, 100%, 85%)",
    "--feature-color-dark": "hsl(41, 100%, 96%)",
  } as React.CSSProperties,
  emerald: {
    "--feature-color": "hsl(160, 70%, 32%)",
    "--feature-color-light": "hsl(160, 55%, 85%)",
    "--feature-color-dark": "hsl(160, 50%, 96%)",
  } as React.CSSProperties,
  navy: {
    "--feature-color": "hsl(222, 59%, 25%)",
    "--feature-color-light": "hsl(222, 45%, 85%)",
    "--feature-color-dark": "hsl(222, 40%, 96%)",
  } as React.CSSProperties,
  coral: {
    "--feature-color": "hsl(8, 80%, 50%)",
    "--feature-color-light": "hsl(8, 80%, 87%)",
    "--feature-color-dark": "hsl(8, 80%, 97%)",
  } as React.CSSProperties,
};

export const AnimatedFeatureCard = React.forwardRef<
  HTMLDivElement,
  AnimatedFeatureCardProps
>(({ className, index, tag, title, body, icon, color, ...props }, ref) => {
  const cardStyle = colorVariants[color];

  return (
    <motion.div
      ref={ref}
      style={cardStyle}
      className={cn(
        "relative flex min-h-[420px] w-full flex-col justify-end overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-sm",
        className,
      )}
      whileHover="hover"
      initial="initial"
      variants={{
        initial: { y: 0 },
        hover: { y: -8 },
      }}
      transition={{ type: "spring", stiffness: 200, damping: 18 }}
      {...props}
    >
      {/* Background radial gradient */}
      <div
        className="absolute inset-0 z-0 opacity-60 dark:opacity-25"
        style={{
          background:
            "radial-gradient(circle at 50% 28%, var(--feature-color-light) 0%, transparent 70%)",
        }}
      />

      {/* Index */}
      <div
        className="absolute top-5 left-6 font-mono text-xs font-semibold tracking-widest"
        style={{ color: "var(--feature-color)" }}
      >
        {index}
      </div>

      {/* Centerpiece icon */}
      <motion.div
        className="absolute inset-0 z-10 flex items-start justify-center pt-16"
        variants={{
          initial: { scale: 1, y: 0 },
          hover: { scale: 1.15, y: -8 },
        }}
        transition={{ type: "spring", stiffness: 200, damping: 18 }}
      >
        <div
          className="flex h-28 w-28 items-center justify-center rounded-3xl border shadow-md"
          style={{
            backgroundColor: "var(--feature-color-dark)",
            color: "var(--feature-color)",
            borderColor: "var(--feature-color-light)",
          }}
        >
          <div className="[&>svg]:h-10 [&>svg]:w-10">{icon}</div>
        </div>
      </motion.div>

      {/* Content panel */}
      <div className="relative z-20 rounded-xl border border-border bg-background/85 p-4 backdrop-blur-sm dark:bg-background/70">
        <span
          className="mb-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest"
          style={{
            backgroundColor: "var(--feature-color-dark)",
            color: "var(--feature-color)",
          }}
        >
          {tag}
        </span>
        <h3 className="font-semibold text-base leading-snug text-card-foreground">
          {title}
        </h3>
        {body && (
          <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
            {body}
          </p>
        )}
      </div>
    </motion.div>
  );
});
AnimatedFeatureCard.displayName = "AnimatedFeatureCard";
