import React from "react";
import { motion } from "framer-motion";
import { ExternalLink } from "lucide-react";

export type TestimonialItem = {
  quote: string;
  name: string;
  role: string;
  href: string;
};

function initialsFor(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function TestimonialsColumn(props: {
  className?: string;
  testimonials: TestimonialItem[];
  duration?: number;
}) {
  return (
    <div className={props.className}>
      <motion.div
        animate={{ translateY: "-50%" }}
        transition={{
          duration: props.duration ?? 18,
          repeat: Infinity,
          ease: "linear",
          repeatType: "loop",
        }}
        className="flex flex-col gap-5"
      >
        {[...new Array(2)].map((_, dupIdx) => (
          <React.Fragment key={dupIdx}>
            {props.testimonials.map((t, i) => (
              <article
                key={`${dupIdx}-${i}`}
                className="p-6 md:p-7 rounded-2xl border border-border bg-card shadow-sm hover:shadow-md transition-shadow max-w-xs w-full"
              >
                <p className="text-sm leading-relaxed text-foreground/90 before:content-['“'] after:content-['”']">
                  {t.quote}
                </p>
                <div className="mt-5 pt-4 border-t border-border flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                    {initialsFor(t.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm leading-tight">
                      {t.name}
                    </div>
                    <div className="text-xs text-muted-foreground leading-snug mt-0.5">
                      {t.role}
                    </div>
                    <a
                      href={t.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-link hover:underline"
                    >
                      Source: YouTube <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </React.Fragment>
        ))}
      </motion.div>
    </div>
  );
}
