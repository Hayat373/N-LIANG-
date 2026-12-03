"use client";
import { AnimatePresence, motion } from "motion/react";
import { HandHeart, House, Languages, LockKeyhole, MessageCircleHeart, Sprout, X } from "lucide-react";
import { useEffect, type ComponentType } from "react";
import { indicatorSpring } from "@/lib/motion";
import { useStore, type Tab } from "@/lib/store";
import Home from "./Home";
import Ehit from "./Ehit";
import Evidence from "./Evidence";
import ReportView from "./ReportView";
import Help from "./Help";
import Rebuild from "./Rebuild";
import Track from "./Track";

type NavKey = "navHome" | "navEhit" | "navEvidence" | "navHelp" | "navRebuild";
// Five destinations max in the bottom bar; Report and Track are reached from Home and Ehit.
const NAV: { tab: Tab; key: NavKey; Icon: ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { tab: "home", key: "navHome", Icon: House },
  { tab: "ehit", key: "navEhit", Icon: MessageCircleHeart },
  { tab: "evidence", key: "navEvidence", Icon: LockKeyhole },
  { tab: "help", key: "navHelp", Icon: HandHeart },
  { tab: "rebuild", key: "navRebuild", Icon: Sprout },
];

const SCREENS: Record<Tab, ComponentType> = {
  home: Home, ehit: Ehit, evidence: Evidence, report: ReportView, help: Help, rebuild: Rebuild, track: Track,
};

export default function AppShell({ onQuickExit, onSession }: { onQuickExit: () => void; onSession: (sid: string | null) => void }) {
  const { t, lang, setLang, tab, setTab, sessionId, aiMode } = useStore();
  useEffect(() => {
    onSession(sessionId);
  }, [sessionId, onSession]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const Current = SCREENS[tab];
  // Report/Track live under Home in the nav, Ehit's draft flows into Report.
  const activeNav: Tab = tab === "report" || tab === "track" ? "home" : tab;

  return (
    <div lang={lang} className="relative mx-auto flex min-h-dvh max-w-md flex-col bg-paper shadow-[0_0_80px_-24px_rgb(76_50_140/0.35)]">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-white/85 backdrop-blur-xl print:hidden">
        <div className="flex items-center gap-1.5 px-4 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="font-display text-[21px] font-bold tracking-[0.02em] text-plum">NÜLIANG</span>
            {/* offline: a quiet dot, label for screen readers and on hover */}
            {aiMode === "offline" && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-clay" title={t.offlineMode} role="img" aria-label={t.offlineMode} />
            )}
          </div>
          <button
            onClick={() => setLang(lang === "am" ? "en" : "am")}
            aria-label={t.langToggle}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 text-sm font-semibold text-ink-2 transition-colors hover:bg-paper-2"
          >
            <Languages className="h-4 w-4" aria-hidden="true" />
            {lang === "am" ? "EN" : "አማ"}
          </button>
          {/* Never animated: leaving must be instant. */}
          <button
            onClick={onQuickExit}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-danger/20 bg-danger-soft px-3.5 text-sm font-bold text-danger active:bg-danger active:text-white"
          >
            <X className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
            {t.quickExit}
          </button>
        </div>
      </header>

      <main className="flex-1 pb-24">
        <AnimatePresence mode="wait" initial={false}>
          <Current key={tab} />
        </AnimatePresence>
      </main>

      <nav className="fixed bottom-0 z-30 w-full max-w-md border-t border-line/80 bg-white/90 px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),0.5rem)] backdrop-blur-xl print:hidden" aria-label="Main">
        <div className="grid grid-cols-5">
          {NAV.map(({ tab: navTab, key, Icon }) => {
            const active = activeNav === navTab;
            return (
              <button
                key={navTab}
                onClick={() => setTab(navTab)}
                aria-current={active ? "page" : undefined}
                className="flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 text-[12px]"
              >
                <span className="relative grid h-8 w-14 place-items-center">
                  {active && (
                    <motion.span layoutId="nav-pill" transition={indicatorSpring} className="absolute inset-0 rounded-full bg-plum-soft" />
                  )}
                  <Icon className={`relative h-[21px] w-[21px] transition-colors duration-200 ${active ? "text-plum" : "text-ink-3"}`} strokeWidth={active ? 2.3 : 1.8} />
                </span>
                <span className={`transition-colors duration-200 ${active ? "font-semibold text-plum" : "text-ink-3"}`}>{t[key]}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
