"use client";
import { AnimatePresence, motion } from "motion/react";
import { Clock, HandHeart, House, Languages, LockKeyhole, MessageCircleHeart, Sprout, X } from "lucide-react";
import { useEffect, useRef, type ComponentType } from "react";
import { triggerSos } from "@/lib/sos";
import { indicatorSpring } from "@/lib/motion";
import { LANGS, type Lang } from "@/lib/i18n";
import { useStore, type Tab } from "@/lib/store";
import { Tibeb } from "./ui";
import Home from "./Home";
import Ehit from "./Ehit";
import Evidence from "./Evidence";
import ReportView from "./ReportView";
import Help from "./Help";
import Rebuild from "./Rebuild";
import Track from "./Track";
import PhoneSim from "./PhoneSim";
import Safety from "./Safety";
import Money from "./Money";

function PhoneScreen() {
  const { uiLang } = useStore();
  return <div className="px-4 pt-4"><PhoneSim embedded lang={uiLang} /></div>;
}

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
  home: Home, ehit: Ehit, evidence: Evidence, report: ReportView, help: Help, rebuild: Rebuild, track: Track, phone: PhoneScreen, safety: Safety, money: Money,
};

export default function AppShell({ onQuickExit, onSession }: { onQuickExit: () => void; onSession: (sid: string | null) => void }) {
  const { t, uiLang, setLang, tab, setTab, sessionId, aiMode, circle } = useStore();
  // Silent SOS: press and hold the name for 2 s (or three quick taps). Only a tiny vibration, nothing on screen.
  const taps = useRef<number[]>([]);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  function fireQuietly() {
    triggerSos("tap").then((n) => { if (n > 0) navigator.vibrate?.(15); });
  }
  function onLogoTap() {
    const now = Date.now();
    taps.current = [...taps.current.filter((x) => now - x < 1500), now];
    if (taps.current.length >= 3) {
      taps.current = [];
      fireQuietly();
    }
  }
  function holdStart() {
    if (hold.current) clearTimeout(hold.current);
    hold.current = setTimeout(() => { hold.current = null; taps.current = []; fireQuietly(); }, 2000);
  }
  function holdEnd() {
    if (hold.current) clearTimeout(hold.current);
    hold.current = null;
  }
  useEffect(() => {
    onSession(sessionId);
  }, [sessionId, onSession]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const Current = SCREENS[tab];
  // Report/Track live under Home in the nav, Ehit's draft flows into Report.
  const activeNav: Tab = tab === "report" || tab === "track" || tab === "phone" ? "home" : tab === "safety" ? "help" : tab === "money" ? "rebuild" : tab;

  return (
    <div lang={uiLang} className="relative mx-auto flex min-h-dvh max-w-md flex-col bg-paper shadow-[0_0_60px_-20px_rgb(36_23_44/0.35)]">
      <header className="sticky top-0 z-30 bg-paper/90 backdrop-blur-md print:hidden">
        <div className="flex items-center gap-2 px-5 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {/* not a button on purpose: it must look like a plain title (Silent SOS: hold or triple tap) */}
            <span
              onClick={onLogoTap} onPointerDown={holdStart} onPointerUp={holdEnd} onPointerLeave={holdEnd} onPointerCancel={holdEnd}
              onContextMenu={(e) => e.preventDefault()}
              className="select-none touch-none [-webkit-touch-callout:none] font-display text-xl font-bold tracking-wide text-plum">NÜLIANG</span>
            {/* offline: a quiet dot, label for screen readers and on hover */}
            {aiMode === "offline" && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-clay" title={t.offlineMode} role="img" aria-label={t.offlineMode} />
            )}
            {/* a running check-in timer: neutral clock, so she doesn't forget to tap "I'm safe" */}
            {circle?.checkin_due_at && (
              <button onClick={() => setTab("safety")} aria-label={t.checkinTitle} className="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-ink-3 hover:bg-paper-2">
                <Clock className="h-4 w-4" />
              </button>
            )}
          </div>
          {/* four languages: Amharic, Afaan Oromoo, Tigrinya, English */}
          <label className="relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 text-sm font-medium text-ink-2 transition-colors hover:bg-paper-2">
            <Languages className="h-4 w-4" aria-hidden="true" />
            <span aria-hidden="true">{{ am: "አማ", om: "Oro", ti: "ትግ", en: "EN" }[uiLang]}</span>
            <select
              value={uiLang}
              onChange={(e) => setLang(e.target.value as Lang)}
              aria-label="Language / ቋንቋ / Afaan / ቋንቋ"
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>
          {/* Never animated: leaving must be instant. */}
          <button
            onClick={onQuickExit}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-danger px-3.5 text-sm font-bold text-white active:bg-[#8f1c13]"
          >
            <X className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
            {t.quickExit}
          </button>
        </div>
        <Tibeb />
      </header>

      <main className="flex-1 pb-28">
        <AnimatePresence mode="wait" initial={false}>
          <Current key={tab} />
        </AnimatePresence>
      </main>

      <nav className="fixed bottom-0 z-30 w-full max-w-md bg-gradient-to-t from-paper from-60% to-paper/0 px-3 pt-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] print:hidden" aria-label="Main">
        <div className="grid grid-cols-5 rounded-[1.6rem] border border-line bg-white/95 p-1.5 shadow-[var(--shadow-lift)] backdrop-blur">
          {NAV.map(({ tab: navTab, key, Icon }) => {
            const active = activeNav === navTab;
            return (
              <button
                key={navTab}
                onClick={() => setTab(navTab)}
                aria-current={active ? "page" : undefined}
                className="relative flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[1.2rem] text-[12px]"
              >
                {active && (
                  <motion.span layoutId="nav-pill" transition={indicatorSpring} className="absolute inset-0 rounded-[1.2rem] bg-plum-soft" />
                )}
                <Icon className={`relative h-[22px] w-[22px] transition-colors duration-200 ${active ? "text-plum" : "text-ink-3"}`} strokeWidth={active ? 2.3 : 1.8} />
                <span className={`relative transition-colors duration-200 ${active ? "font-semibold text-plum" : "text-ink-3"}`}>{t[key]}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
