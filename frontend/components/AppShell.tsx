"use client";
import { AnimatePresence, motion } from "motion/react";
import { BellRing, Clock, HandHeart, House, Languages, MessageCircleHeart, Sprout, X } from "lucide-react";
import { useEffect, useRef, type ComponentType } from "react";
import { triggerSos } from "@/lib/sos";
import { iconPop, indicatorSpring, pressSpring } from "@/lib/motion";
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

type NavKey = "navHome" | "navEhit" | "navHelp" | "navRebuild";
type NavIcon = ComponentType<{ className?: string; strokeWidth?: number }>;
// Five slots: two destinations, Silent SOS raised in the centre, two destinations.
// Evidence, Report, Track and the phone demo are reached from Home.
const NAV_LEFT: { tab: Tab; key: NavKey; Icon: NavIcon }[] = [
  { tab: "home", key: "navHome", Icon: House },
  { tab: "ehit", key: "navEhit", Icon: MessageCircleHeart },
];
const NAV_RIGHT: { tab: Tab; key: NavKey; Icon: NavIcon }[] = [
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
    triggerSos("tap").then((n) => { if (n !== 0) navigator.vibrate?.(15); });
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
  // Evidence, Report, Track and the phone demo live under Home; the money plan under Independence.
  const activeNav: Tab = tab === "report" || tab === "track" || tab === "phone" || tab === "evidence" ? "home" : tab === "money" ? "rebuild" : tab;

  const navItem = ({ tab: navTab, key, Icon }: { tab: Tab; key: NavKey; Icon: NavIcon }) => {
    const active = activeNav === navTab;
    return (
      <button
        key={navTab}
        onClick={() => setTab(navTab)}
        aria-current={active ? "page" : undefined}
        className="group relative flex min-h-[3.75rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl text-[11.5px] leading-none"
      >
        {active && (
          <motion.span layoutId="nav-pill" transition={indicatorSpring} className="absolute inset-x-1 inset-y-1 rounded-2xl bg-plum-soft" />
        )}
        <motion.span className="relative" animate={active ? { scale: [1, 1.18, 1], y: [0, -2, 0] } : { scale: 1, y: 0 }} transition={iconPop}>
          <Icon className={`h-[22px] w-[22px] transition-colors duration-200 ${active ? "text-plum" : "text-ink-3 group-hover:text-ink-2"}`} strokeWidth={active ? 2.3 : 1.8} />
        </motion.span>
        <span className={`relative transition-colors duration-200 ${active ? "font-semibold text-plum" : "text-ink-3 group-hover:text-ink-2"}`}>{t[key]}</span>
      </button>
    );
  };
  const sosActive = tab === "safety";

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

      <nav className="fixed bottom-0 z-30 w-full max-w-md bg-gradient-to-t from-paper from-55% to-paper/0 px-3 pt-5 pb-[max(env(safe-area-inset-bottom),0.75rem)] print:hidden" aria-label="Main">
        <div className="grid grid-cols-5 items-center rounded-[1.75rem] border border-line bg-white px-1.5 pb-1.5 pt-1.5 shadow-[var(--shadow-lift)]">
          {NAV_LEFT.map(navItem)}
          {/* Silent SOS: its own slot in the middle, an app-style purple button, never confused with Help */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            transition={pressSpring}
            onClick={() => setTab("safety")}
            aria-current={sosActive ? "page" : undefined}
            aria-label={t.sosTitle}
            className="group flex min-h-[3.75rem] cursor-pointer flex-col items-center justify-center gap-1 text-[11.5px] leading-none"
          >
            <span
              className={`relative grid h-10 w-14 place-items-center rounded-[0.95rem] bg-gradient-to-b from-[#7d4294] to-plum text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_6px_14px_-6px_rgb(91_42_110/0.7)] ${sosActive ? "ring-2 ring-plum/30 ring-offset-2 ring-offset-white" : ""}`}
            >
              <BellRing className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
              {circle && (
                <span className="absolute -right-1 -top-1 h-3.5 w-3.5" aria-hidden="true">
                  {/* status, not decoration: a slow breath while SOS is armed */}
                  <motion.span
                    className="absolute inset-0 rounded-full bg-[#3fb58e]"
                    animate={{ scale: [1, 2.2], opacity: [0.5, 0] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
                  />
                  <span className="absolute inset-0 rounded-full border-2 border-white bg-[#3fb58e]" />
                </span>
              )}
            </span>
            <span className={`font-bold tracking-wide transition-colors duration-200 ${sosActive ? "text-plum" : "text-ink-2"}`}>SOS</span>
          </motion.button>
          {NAV_RIGHT.map(navItem)}
        </div>
      </nav>
    </div>
  );
}
