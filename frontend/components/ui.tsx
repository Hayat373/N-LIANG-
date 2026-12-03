"use client";
import { motion, type HTMLMotionProps } from "motion/react";
import type { ReactNode } from "react";
import { pressSpring, rise, screen } from "@/lib/motion";

export type OrbState = "idle" | "listening" | "thinking";

/**
 * Ehit's presence: a soft lavender orb. It breathes slowly when idle, sends out rings while
 * she is listening to a voice message, and shimmers while she is thinking. The app's one
 * signature motion; everything else stays quiet. Reduced motion freezes it (MotionConfig).
 */
export function Orb({ size = 56, state = "idle", className = "" }: { size?: number; state?: OrbState; className?: string }) {
  return (
    <span aria-hidden="true" className={`relative inline-grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }}>
      {state === "listening" &&
        [0, 1].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full border-2 border-plum/45"
            initial={{ scale: 1, opacity: 0 }}
            animate={{ scale: [1, 1.75], opacity: [0.7, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.8, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
      <motion.span
        className="absolute inset-0 rounded-full"
        style={{
          background: "radial-gradient(circle at 34% 28%, #ffffff 0%, #e2d6f8 20%, #a585de 55%, #6d4bb3 100%)",
          boxShadow: "0 10px 24px -8px rgb(109 75 179 / 0.55), inset 0 -4px 10px rgb(74 40 140 / 0.25)",
        }}
        animate={state === "thinking" ? { scale: [1, 0.93, 1] } : { scale: [1, 1.06, 1] }}
        transition={{ duration: state === "thinking" ? 1.1 : 4.5, repeat: Infinity, ease: "easeInOut" }}
      />
      {state === "thinking" && (
        <motion.span
          className="absolute inset-[2px] rounded-full"
          style={{ background: "conic-gradient(from 0deg, transparent 0 62%, rgb(255 255 255 / 0.6) 82%, transparent 96%)" }}
          animate={{ rotate: 360 }}
          transition={{ duration: 1.3, repeat: Infinity, ease: "linear" }}
        />
      )}
    </span>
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

export function Title({ children, lead }: { children: ReactNode; lead?: ReactNode }) {
  return (
    <Rise>
      <h1 className="font-display text-[1.7rem] font-semibold leading-tight text-ink [text-wrap:balance]">{children}</h1>
      {lead && <p className="mt-2 text-[15px] text-ink-2">{lead}</p>}
    </Rise>
  );
}

type Tone = "primary" | "soft" | "ghost" | "danger" | "sage";
const TONES: Record<Tone, string> = {
  primary: "bg-plum text-white shadow-[0_8px_18px_-8px_rgb(109_75_179/0.7)] hover:bg-plum-2",
  soft: "bg-plum-soft text-plum hover:bg-lilac",
  ghost: "bg-white text-ink-2 hover:bg-paper-2 border border-line",
  danger: "bg-danger text-white shadow-[0_8px_18px_-8px_rgb(192_53_43/0.7)]",
  sage: "bg-sage text-white hover:bg-[#21603f]",
};

export function Button({ tone = "primary", className = "", children, ...rest }: { tone?: Tone } & HTMLMotionProps<"button">) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      transition={pressSpring}
      className={`inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2.5 font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-45 ${TONES[tone]} ${className}`}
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
  "w-full rounded-2xl border border-line bg-paper-2 px-3.5 py-3 text-[16px] text-ink placeholder:text-ink-3 transition-colors duration-200 focus:border-plum focus:bg-white focus:outline-none focus:ring-4 focus:ring-plum/10";
