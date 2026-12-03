"use client";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Check, FileText, Mic, Phone, SendHorizontal, Trash2, TriangleAlert, UserRound, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { bubble, DUR, EASE_OUT, pressSpring } from "@/lib/motion";
import { speak, speechRecognitionSupported, startListening } from "@/lib/speech";
import { useStore, type Tab } from "@/lib/store";
import { Button, Orb } from "./ui";

const SUGGEST_TAB: Record<string, Tab> = { show_services: "help", safety_plan: "help", upload_evidence: "evidence" };

export default function Ehit() {
  const s = useStore();
  const { t, lang } = s;
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState("");
  const [caseWorker, setCaseWorker] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [s.messages, busy]);

  async function send(text: string) {
    const msg = text.trim();
    if (!msg || busy) return;
    setInput("");
    setNote("");
    s.setMessages((m) => [...m, { role: "user", text: msg }]);
    setBusy(true);
    try {
      const r = await api.chat(s.sessionId, msg);
      s.setSessionId(r.session_id);
      s.setDanger(r.danger_level);
      s.setAbuseTypes(r.abuse_types);
      s.setAiMode(r.mode);
      s.setMessages((m) => [...m, { role: "ehit", text: r.reply, sources: r.sources, suggest: r.suggest }]);
    } catch {
      s.setMessages((m) => [...m, { role: "ehit", text: t.error }]);
    } finally {
      setBusy(false);
    }
  }

  function toggleMic() {
    if (listening) { stopRef.current?.(); return; }
    if (!speechRecognitionSupported()) { setNote(t.voiceUnsupported); return; }
    setListening(true);
    stopRef.current = startListening(lang, (text) => setInput(text), () => setListening(false));
  }

  async function draft() {
    if (!s.sessionId) return;
    setDrafting(true);
    try {
      s.setDraft(await api.draftReport(s.sessionId));
      s.setTab("report");
    } catch {
      setNote(t.error);
    } finally {
      setDrafting(false);
    }
  }

  async function forget() {
    if (s.sessionId) await api.forget(s.sessionId).catch(() => {});
    s.setSessionId(null);
    s.setMessages(() => []);
    s.setDanger("none");
    s.setAbuseTypes([]);
    setNote(t.forgotten);
  }

  function onSuggestion(key: string) {
    if (key === "draft_report") return draft();
    if (key === "show_options") return send(t.sugg_show_options);
    s.setTab(SUGGEST_TAB[key] ?? "help");
  }

  const lastEhit = [...s.messages].reverse().find((m) => m.role === "ehit");

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: DUR.ui, ease: EASE_OUT } }}
      exit={{ opacity: 0, transition: { duration: DUR.exit } }}
      className="flex min-h-[calc(100dvh-10rem)] flex-col"
    >
      <div className="flex items-center gap-3 border-b border-line/70 px-5 py-3.5">
        <Orb size={44} state={listening ? "listening" : busy ? "thinking" : "idle"} />
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold leading-tight text-ink">{lang === "am" ? "እህት" : "Ehit"}</p>
          <p className="text-[13px] text-ink-3" aria-live="polite">
            {listening ? t.listening : busy ? t.thinking : lang === "am" ? "ሚስጥራዊ ውይይት · ምንም አይቀመጥም" : "Private chat · nothing is saved"}
          </p>
        </div>
      </div>

      <AnimatePresence>
        {s.danger === "high" && (
          <motion.section
            role="alert"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } }}
            exit={{ opacity: 0 }}
            className="mx-4 mt-4 rounded-[var(--radius-card)] border border-danger/25 bg-danger-soft p-4"
          >
            <p className="flex items-center gap-2 font-display text-lg font-semibold text-danger">
              <TriangleAlert className="h-5 w-5" /> {t.dangerTitle}
            </p>
            <p className="mt-1 text-sm text-ink-2">{t.dangerBody}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <a href="tel:991" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-danger font-bold text-white">
                <Phone className="h-4 w-4" /> {t.call991}
              </a>
              <Button tone="ghost" onClick={() => setCaseWorker(true)} disabled={caseWorker} className="border-danger/30 text-sm text-danger">
                {caseWorker ? <Check className="h-4 w-4" /> : <UserRound className="h-4 w-4" />} {caseWorker ? (lang === "am" ? "ተጠይቋል" : "Requested") : t.requestCaseWorker}
              </Button>
            </div>
            <AnimatePresence>
              {caseWorker && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-sm font-medium text-danger">
                  {t.caseWorkerRequested}
                </motion.p>
              )}
            </AnimatePresence>
          </motion.section>
        )}
      </AnimatePresence>

      <div className="flex-1 space-y-4 px-4 pt-5">
        <Bubble role="ehit" text={t.ehitIntro} lang={lang} listenLabel={t.listen} />
        <AnimatePresence initial={false}>
          {s.messages.map((m, i) => (
            <div key={i} className="space-y-2">
              <Bubble role={m.role} text={m.text} lang={lang} listenLabel={t.listen} />
              {m.sources && m.sources.length > 0 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.15 } }} className="ml-11 space-y-1">
                  {m.sources.map((src) => (
                    <p key={src.id} className="flex gap-1.5 text-[12px] leading-snug text-ink-3">
                      <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" />
                      <span><b className="font-semibold text-ink-2">{lang === "am" ? src.title_am : src.title_en}</b> · {src.source}</span>
                    </p>
                  ))}
                </motion.div>
              )}
              {m === lastEhit && m.suggest && m.suggest.length > 0 && (
                <motion.div
                  className="ml-11 flex flex-wrap gap-2"
                  initial="initial"
                  animate="animate"
                  variants={{ animate: { transition: { staggerChildren: 0.06, delayChildren: 0.2 } } }}
                >
                  {m.suggest.map((k) => (
                    <motion.button
                      key={k}
                      variants={{ initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0, transition: { duration: DUR.ui, ease: EASE_OUT } } }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => onSuggestion(k)}
                      className="min-h-10 cursor-pointer rounded-full border border-lilac bg-plum-soft px-3.5 text-sm font-semibold text-plum transition-colors hover:bg-lilac"
                    >
                      {tr(t, `sugg_${k}`)}
                    </motion.button>
                  ))}
                </motion.div>
              )}
            </div>
          ))}
        </AnimatePresence>
        <AnimatePresence>{busy && <Typing label={t.thinking} />}</AnimatePresence>
        {note && <p className="text-center text-sm text-ink-3">{note}</p>}
        <div ref={bottomRef} />
      </div>

      <div className="sticky bottom-[4.45rem] z-10 mt-4 space-y-2.5 border-t border-line/70 bg-white/95 px-4 pb-2.5 pt-3 backdrop-blur-xl">
        <div className="flex gap-2">
          <Button tone="soft" onClick={draft} disabled={!s.sessionId || drafting} className="flex-1 text-sm">
            <FileText className="h-4 w-4" /> {drafting ? t.drafting : t.draftReport}
          </Button>
          <Button tone="ghost" onClick={forget} className="bg-white text-sm" aria-label={t.forgetChat}>
            <Trash2 className="h-4 w-4" /> <span className="max-[380px]:hidden">{t.forgetChat}</span>
          </Button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-center gap-2 rounded-full border border-line bg-paper-2 p-1.5 transition-colors focus-within:border-plum/40 focus-within:bg-white">
          <motion.button
            type="button"
            onClick={toggleMic}
            whileTap={{ scale: 0.92 }}
            transition={pressSpring}
            aria-label={listening ? t.listening : t.holdToSpeak}
            aria-pressed={listening}
            className={`relative grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full transition-colors ${listening ? "bg-danger text-white" : "bg-white text-plum shadow-[var(--shadow-card)]"}`}
          >
            {listening && (
              <motion.span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-danger"
                animate={{ scale: [1, 1.6], opacity: [0.45, 0] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
              />
            )}
            <Mic className="relative h-5 w-5" />
          </motion.button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? t.listening : t.typeHere}
            className="min-w-0 flex-1 bg-transparent px-1 text-[16px] text-ink placeholder:text-ink-3 focus:outline-none"
            autoComplete="off"
            aria-label={t.typeHere}
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.92 }}
            transition={pressSpring}
            disabled={busy || !input.trim()}
            aria-label={t.send}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-plum text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
          >
            <SendHorizontal className="h-5 w-5" />
          </motion.button>
        </form>
      </div>
    </motion.div>
  );
}

function Avatar() {
  return (
    <Orb size={28} />
  );
}

function Bubble({ role, text, lang, listenLabel }: { role: "user" | "ehit"; text: string; lang: "am" | "en"; listenLabel: string }) {
  const mine = role === "user";
  return (
    <motion.div variants={bubble(mine)} initial="initial" animate="animate" className={`flex items-end gap-2.5 ${mine ? "justify-end" : "justify-start"}`}>
      {!mine && <Avatar />}
      <div
        className={`max-w-[82%] px-4 py-2.5 text-[15.5px] ${
          mine ? "rounded-[1.4rem] rounded-br-md bg-plum text-white shadow-[0_6px_16px_-10px_rgb(109_75_179/0.8)]" : "rounded-[1.4rem] rounded-bl-md bg-paper-2 text-ink"
        }`}
      >
        <p className="whitespace-pre-wrap">{text}</p>
        {!mine && (
          <button
            onClick={() => speak(text, /[ሀ-፿]/.test(text) ? "am" : lang)}
            className="-ml-1 mt-1 inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full px-1.5 text-[13px] font-medium text-plum hover:bg-lilac"
          >
            <Volume2 className="h-3.5 w-3.5" /> {listenLabel}
          </button>
        )}
      </div>
    </motion.div>
  );
}

function Typing({ label }: { label: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-end gap-2.5" role="status" aria-label={label}>
      <Orb size={28} state="thinking" />
      <div className="flex gap-1 rounded-[1.4rem] rounded-bl-md bg-paper-2 px-4 py-3.5">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="h-2 w-2 rounded-full bg-plum/60"
            animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
          />
        ))}
      </div>
    </motion.div>
  );
}
