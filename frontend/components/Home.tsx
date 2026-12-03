"use client";
import { motion } from "motion/react";
import { ArrowRight, ChevronRight, FileText, HandHeart, LockKeyhole, Phone, Search, ShieldCheck, Sprout, Vibrate } from "lucide-react";
import type { ComponentType } from "react";
import { pressSpring } from "@/lib/motion";
import { useStore, type Tab } from "@/lib/store";
import { Orb, Rise, Screen } from "./ui";

type Tile = { tab: Tab; label: string; sub: string; Icon: ComponentType<{ className?: string }>; tint: string };

export default function Home() {
  const { t, lang, setTab, messages } = useStore();
  const am = lang === "am";
  const tiles: Tile[] = [
    { tab: "report", label: t.reportIncident, sub: am ? "ረቂቅ፣ አንቺ ታጸድቂዋለሽ" : "A draft you approve", Icon: FileText, tint: "bg-plum-soft text-plum" },
    { tab: "evidence", label: t.myVault, sub: am ? "የተቆለፈ፣ ከጋለሪ ውጭ" : "Locked, outside your gallery", Icon: LockKeyhole, tint: "bg-sage-soft text-sage" },
    { tab: "help", label: t.findHelp, sub: am ? "ሕግ፣ ምክር፣ መጠለያ" : "Legal, counselling, shelter", Icon: HandHeart, tint: "bg-clay-soft text-clay" },
    { tab: "track", label: t.trackCase, sub: am ? "በጉዳይ ቁጥር እና በሚስጥራዊ ቁጥር" : "With case number and PIN", Icon: Search, tint: "bg-lilac text-plum-2" },
  ];
  const resumed = messages.length > 0;

  return (
    <Screen>
      {/* The one invitation that leads: talk to Ehit */}
      <Rise>
        <motion.button
          whileTap={{ scale: 0.98 }}
          transition={pressSpring}
          onClick={() => setTab("ehit")}
          className="group relative w-full cursor-pointer overflow-hidden rounded-[1.75rem] bg-plum-soft p-5 text-left ring-1 ring-lilac"
        >
          <span aria-hidden="true" className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-lilac" />
          <span aria-hidden="true" className="absolute -bottom-24 -left-10 h-44 w-44 rounded-full bg-white/60" />
          <span className="relative flex items-start justify-between gap-4">
            <span className="min-w-0">
              <h1 className="font-display text-[1.45rem] font-semibold leading-[1.35] text-ink [text-wrap:balance]">{t.homeGreeting}</h1>
              <span className="mt-2 block text-[14px] text-ink-2">
                {am ? "በድምፅ ወይም በጽሑፍ፤ በማንኛውም ሰዓት። ማንም አይሰማም።" : "By voice or text, at any hour. No one else hears."}
              </span>
            </span>
            <Orb size={64} className="mt-1" />
          </span>
          <span className="relative mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-plum px-5 font-semibold text-white shadow-[0_8px_18px_-8px_rgb(109_75_179/0.75)] transition-colors group-hover:bg-plum-2">
            {resumed ? (am ? "ውይይቱን ቀጥዪ" : "Continue talking") : t.talkToEhit}
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </motion.button>
      </Rise>

      <Rise className="grid grid-cols-2 gap-3">
        {tiles.map(({ tab, label, sub, Icon, tint }) => (
          <motion.button
            key={tab}
            whileTap={{ scale: 0.97 }}
            transition={pressSpring}
            onClick={() => setTab(tab)}
            className="flex min-h-[7.5rem] cursor-pointer flex-col items-start rounded-[var(--radius-card)] border border-line bg-white p-4 text-left shadow-[var(--shadow-card)] transition-shadow duration-200 hover:shadow-[var(--shadow-lift)]"
          >
            <span className={`grid h-11 w-11 place-items-center rounded-2xl ${tint}`}>
              <Icon className="h-5 w-5" />
            </span>
            <span className="mt-auto block pt-3 text-[15px] font-semibold leading-snug text-ink">{label}</span>
            <span className="block text-[12.5px] leading-snug text-ink-3">{sub}</span>
          </motion.button>
        ))}
      </Rise>

      <Rise>
        <button
          onClick={() => setTab("rebuild")}
          className="flex w-full cursor-pointer items-center gap-3.5 rounded-[var(--radius-card)] bg-sage-soft px-4 py-4 text-left transition-colors hover:bg-[#dbefe3]"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-sage">
            <Sprout className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold text-sage">{t.independencePlan}</span>
            <span className="block text-[13px] text-ink-2">{am ? "ሙያሽ → ሲቪ → ስልጠና እና ሥራ" : "Your skills → CV → training and work"}</span>
          </span>
          <ChevronRight className="h-4 w-4 text-sage" />
        </button>
      </Rise>

      <Rise className="space-y-2.5 rounded-[var(--radius-card)] bg-paper-2 p-4 text-[13px] text-ink-2">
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
