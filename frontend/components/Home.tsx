"use client";
import { motion } from "motion/react";
import { BellRing, ChevronRight, FileText, Smartphone, HandHeart, LockKeyhole, MessageCircleHeart, Phone, Search, ShieldCheck, Sprout, Vibrate, Wallet } from "lucide-react";
import type { ComponentType } from "react";
import { pressSpring } from "@/lib/motion";
import { useStore, type Tab } from "@/lib/store";
import { Rise, Screen } from "./ui";

type Row = { tab: Tab; label: string; sub: string; Icon: ComponentType<{ className?: string }>; tint: string };

export default function Home() {
  const { t, setTab } = useStore();
  const rows: Row[] = [
    { tab: "report", label: t.reportIncident, sub: t.subReport, Icon: FileText, tint: "bg-plum-soft text-plum" },
    { tab: "evidence", label: t.myVault, sub: t.subVault, Icon: LockKeyhole, tint: "bg-sage-soft text-sage" },
    { tab: "safety", label: t.safetyRow, sub: t.safetySub, Icon: BellRing, tint: "bg-danger-soft text-danger" },
    { tab: "money", label: t.moneyRow, sub: t.moneySub, Icon: Wallet, tint: "bg-sage-soft text-sage" },
    { tab: "help", label: t.findHelp, sub: t.subHelp, Icon: HandHeart, tint: "bg-clay-soft text-clay" },
    { tab: "track", label: t.trackCase, sub: t.subTrack, Icon: Search, tint: "bg-paper-2 text-ink-2" },
    { tab: "phone", label: t.phoneRow, sub: t.phoneRowSub, Icon: Smartphone, tint: "bg-paper-2 text-ink-2" },
  ];

  return (
    <Screen>
      <Rise>
        <p className="text-sm text-ink-3">{t.tagline}</p>
        <h1 className="font-display mt-1 text-[1.75rem] font-semibold leading-snug text-ink">{t.homeGreeting}</h1>
      </Rise>

      {/* Lead action: talking to Ehit */}
      <Rise>
        <motion.button
          whileTap={{ scale: 0.98 }}
          transition={pressSpring}
          onClick={() => setTab("ehit")}
          className="group relative w-full cursor-pointer overflow-hidden rounded-[1.6rem] bg-plum p-5 text-left text-white shadow-[var(--shadow-lift)]"
        >
          {/* slow ambient glow: tells her this is the living part of the app */}
          <motion.span
            aria-hidden="true"
            className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-[#8e4fa5] blur-2xl"
            animate={{ scale: [1, 1.12, 1], opacity: [0.55, 0.8, 0.55] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          />
          <span className="relative flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15">
              <MessageCircleHeart className="h-6 w-6" />
            </span>
            <span className="flex-1">
              <span className="font-display block text-xl font-semibold">{t.talkToEhit}</span>
              <span className="mt-0.5 block text-sm text-white/80">
                {t.subEhit}
              </span>
            </span>
            <ChevronRight className="mt-3 h-5 w-5 text-white/70 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </motion.button>
      </Rise>

      <Rise className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-[var(--shadow-card)]">
        {rows.map(({ tab, label, sub, Icon, tint }, i) => (
          <button
            key={tab}
            onClick={() => setTab(tab)}
            className={`flex w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-paper active:bg-paper-2 ${i ? "border-t border-line" : ""}`}
          >
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tint}`}>
              <Icon className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="block font-semibold text-ink">{label}</span>
              <span className="block text-[13px] text-ink-3">{sub}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-ink-3" />
          </button>
        ))}
      </Rise>

      <Rise>
        <button
          onClick={() => setTab("rebuild")}
          className="flex w-full cursor-pointer items-center gap-3.5 rounded-[var(--radius-card)] border border-sage/20 bg-sage-soft px-4 py-4 text-left transition-colors hover:bg-[#d9e9e1]"
        >
          <Sprout className="h-6 w-6 shrink-0 text-sage" />
          <span className="flex-1">
            <span className="block font-semibold text-sage">{t.independencePlan}</span>
            <span className="block text-[13px] text-ink-2">{t.subRebuild}</span>
          </span>
          <ChevronRight className="h-4 w-4 text-sage" />
        </button>
      </Rise>

      <Rise className="space-y-2.5 text-[13px] text-ink-2">
        <p className="flex gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" />{t.homePrivacy}</p>
        <p className="flex gap-2.5"><Vibrate className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />{t.exitHint}</p>
      </Rise>

      <Rise>
        <a href="tel:991" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-danger/20 bg-danger-soft text-sm font-semibold text-danger">
          <Phone className="h-4 w-4" />
          {t.emergency}
        </a>
      </Rise>
    </Screen>
  );
}
