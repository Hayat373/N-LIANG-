"use client";
import { motion } from "motion/react";
import { BellRing, ChevronRight, FileText, Smartphone, HandHeart, LockKeyhole, MessageCircleHeart, Phone, Search, ShieldCheck, Sprout, Vibrate, Wallet } from "lucide-react";
import type { ComponentType } from "react";
import { iconGrid, iconTile, pressSpring } from "@/lib/motion";
import { useStore, type Tab } from "@/lib/store";
import { Rise, Screen } from "./ui";

type Tile = { tab: Tab; label: string; Icon: ComponentType<{ className?: string; strokeWidth?: number }>; tone: keyof typeof TONES; badge?: boolean };

// App-icon fills: the purple and teal of the brand, lit from the top like an iPhone icon.
const TONES = {
  plum: "bg-gradient-to-b from-[#7d4294] to-plum",
  plumDeep: "bg-gradient-to-b from-plum to-[#3a1849]",
  teal: "bg-gradient-to-b from-[#3f8b72] to-sage",
  tealDeep: "bg-gradient-to-b from-sage to-[#1f4c3d]",
};

export default function Home() {
  const { t, setTab, circle } = useStore();
  const tiles: Tile[] = [
    { tab: "safety", label: t.tileSos, Icon: BellRing, tone: "plumDeep", badge: !!circle },
    { tab: "report", label: t.tileReport, Icon: FileText, tone: "plum" },
    { tab: "evidence", label: t.tileVault, Icon: LockKeyhole, tone: "teal" },
    { tab: "help", label: t.tileHelp, Icon: HandHeart, tone: "tealDeep" },
    { tab: "money", label: t.tileMoney, Icon: Wallet, tone: "teal" },
    { tab: "rebuild", label: t.tileRebuild, Icon: Sprout, tone: "tealDeep" },
    { tab: "track", label: t.tileTrack, Icon: Search, tone: "plum" },
    { tab: "phone", label: t.tilePhone, Icon: Smartphone, tone: "plumDeep" },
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
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.98 }}
          transition={pressSpring}
          onClick={() => setTab("ehit")}
          className="group relative w-full cursor-pointer overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#6c3384] to-plum-2 p-5 text-left text-white shadow-[var(--shadow-lift)]"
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

      {/* iPhone-style app grid: every part of NÜLIANG one tap away */}
      <Rise>
        <h2 className="sr-only">{t.homeApps}</h2>
        <motion.ul variants={iconGrid} className="grid grid-cols-4 gap-x-3 gap-y-5 rounded-[1.75rem] border border-line bg-white px-3 pb-5 pt-5 shadow-[var(--shadow-card)]">
          {tiles.map(({ tab, label, Icon, tone, badge }) => (
            <motion.li key={tab} variants={iconTile}>
              <motion.button
                whileTap={{ scale: 0.9 }}
                transition={pressSpring}
                onClick={() => setTab(tab)}
                whileHover={{ y: -2 }}
                className="group flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-2xl"
              >
                <span className={`relative grid aspect-square w-full max-w-[3.75rem] place-items-center rounded-[1.05rem] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_6px_14px_-6px_rgb(36_23_44/0.45)] transition-[filter] duration-200 group-hover:brightness-110 ${TONES[tone]}`}>
                  <Icon className="h-[1.6rem] w-[1.6rem]" strokeWidth={1.9} />
                  {badge && <span className="absolute -right-1 -top-1 h-4 w-4 rounded-full border-[2.5px] border-white bg-[#3fb58e]" aria-hidden="true" />}
                </span>
                <span className="line-clamp-2 min-h-[2.1em] text-center text-[12px] font-medium leading-[1.05rem] text-ink-2">{label}</span>
              </motion.button>
            </motion.li>
          ))}
        </motion.ul>
      </Rise>

      <Rise className="space-y-2.5 text-[13px] text-ink-2">
        <p className="flex gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" />{t.homePrivacy}</p>
        <p className="flex gap-2.5"><Vibrate className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />{t.exitHint}</p>
      </Rise>

      <Rise>
        <a href="tel:991" className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-danger/20 bg-danger-soft text-sm font-semibold text-danger transition-colors hover:bg-[#f9dcd8]">
          <Phone className="h-4 w-4" />
          {t.emergency}
        </a>
      </Rise>
    </Screen>
  );
}
