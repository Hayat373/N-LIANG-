"use client";
import { motion, type HTMLMotionProps } from "motion/react";
import { useId, type ReactNode } from "react";
import { pressSpring, rise, screen } from "@/lib/motion";

/** Woven tibeb border: the app's signature detail, drawn as a repeating SVG band. */
export function Tibeb({ className = "" }: { className?: string }) {
  const id = `tibeb-${useId().replace(/:/g, "")}`;
  return (
    <svg className={`block h-2.5 w-full ${className}`} aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <pattern id={id} width="24" height="10" patternUnits="userSpaceOnUse">
          <rect width="24" height="10" fill="var(--color-plum)" />
          <path d="M0 5 L6 1 L12 5 L6 9 Z" fill="var(--color-clay)" />
          <path d="M12 5 L18 1 L24 5 L18 9 Z" fill="var(--color-sage)" />
          <circle cx="6" cy="5" r="1.2" fill="var(--color-paper)" />
          <circle cx="18" cy="5" r="1.2" fill="var(--color-paper)" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Wraps a whole tab so it enters/exits with the shared screen transition. */
export function Screen({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={screen} initial="initial" animate="animate" exit="exit" className={`space-y-5 px-5 pb-6 pt-5 ${className}`}>
      {children}
    </motion.div>
  );
}

/** A block inside a Screen that takes part in the stagger. */
export function Rise({ children, className = "", ...rest }: { children: ReactNode; className?: string } & HTMLMotionProps<"div">) {
  return (
    <motion.div variants={rise} className={className} {...rest}>
      {children}
    </motion.div>
  );
}

export function Title({ eyebrow, children, lead }: { eyebrow?: string; children: ReactNode; lead?: ReactNode }) {
  return (
    <Rise>
      {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-clay">{eyebrow}</p>}
      <h1 className="font-display text-[1.6rem] font-semibold leading-tight text-ink">{children}</h1>
      {lead && <p className="mt-1.5 text-[15px] text-ink-2">{lead}</p>}
    </Rise>
  );
}

type Tone = "primary" | "soft" | "ghost" | "danger" | "sage";
const TONES: Record<Tone, string> = {
  primary: "bg-plum text-white shadow-[0_8px_20px_-10px_rgb(91_42_110/0.8)] hover:bg-plum-2",
  soft: "bg-plum-soft text-plum hover:bg-[#e6d8eb]",
  ghost: "bg-transparent text-ink-2 hover:bg-paper-2 border border-line",
  danger: "bg-danger text-white shadow-[0_8px_20px_-10px_rgb(180_35_24/0.8)]",
  sage: "bg-sage text-white hover:bg-[#285c4b]",
};

export function Button({ tone = "primary", className = "", children, ...rest }: { tone?: Tone } & HTMLMotionProps<"button">) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      transition={pressSpring}
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2.5 font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-45 ${TONES[tone]} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

export function Card({ children, className = "", ...rest }: { children: ReactNode; className?: string } & HTMLMotionProps<"div">) {
  return (
    <motion.div variants={rise} className={`rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)] ${className}`} {...rest}>
      {children}
    </motion.div>
  );
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "danger" | "sage" | "clay" | "plum" }) {
  const t = {
    neutral: "bg-paper-2 text-ink-2",
    danger: "bg-danger-soft text-danger",
    sage: "bg-sage-soft text-sage",
    clay: "bg-clay-soft text-clay",
    plum: "bg-plum-soft text-plum",
  }[tone];
  return <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${t}`}>{children}</span>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-ink">{label}</span>
      {hint && <span className="block text-xs text-ink-3">{hint}</span>}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

export const inputCls =
  "w-full rounded-2xl border border-line bg-white px-3.5 py-3 text-[16px] text-ink placeholder:text-ink-3 transition-colors duration-200 focus:border-plum focus:outline-none focus:ring-4 focus:ring-plum/10";
