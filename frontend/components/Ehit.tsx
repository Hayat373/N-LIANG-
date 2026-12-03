"use client";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Camera, CheckCheck, ChevronDown, EyeOff, FileText, Lightbulb, Lock, MapPin, Mic, Phone, SendHorizontal, ShieldAlert, ShieldCheck, Sparkles, Trash2, TriangleAlert, UserRound, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { quietPosition, sos } from "@/lib/sos";
import { api, inLang, type ChatReply, type PhotoLocal, type PhotoReading, type PiiKind, type Risk } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { bubble, DUR, EASE_OUT, pressSpring } from "@/lib/motion";
import { guessLang, speak, speechRecognitionSupported, startListening } from "@/lib/speech";
import type { Lang } from "@/lib/i18n";
import { useStore, type Tab } from "@/lib/store";
import { Button, Pill } from "./ui";

const SUGGEST_TAB: Record<string, Tab> = { show_services: "help", safety_plan: "help", upload_evidence: "evidence" };
// photo kind -> existing evidence category label
const KIND_CAT: Record<string, string> = { message_screenshot: "screenshot_messages", injury: "injury_photo", document: "document", damaged_property: "damaged_property" };

export default function Ehit() {
  const s = useStore();
  const { t, lang } = s;
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState("");
  const [caseWorker, setCaseWorker] = useState(false);
  // a photo she picked but has not sent yet
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [keepInVault, setKeepInVault] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const last = s.messages[s.messages.length - 1];
    // A new reply: bring its START into view, so she reads it and then the safety cards
    // below it. Her own message or "thinking": go to the bottom.
    if (last?.role === "ehit" && !busy) lastRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    else bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [s.messages, busy]);

  function apply(r: ChatReply, extra: { photo?: PhotoReading | null; photoLocal?: PhotoLocal; savedEvidence?: { id: number; sha256: string } | null } = {}) {
    s.setSessionId(r.session_id);
    s.setDanger(r.danger_level);
    s.setAbuseTypes(r.abuse_types);
    s.setAiMode(r.mode);
    s.setRisk(r.risk);
    s.setMessages((m) => {
      const copy = [...m];
      // attach the privacy-shield result (and photo findings) to her message
      for (let i = copy.length - 1; i >= 0; i--) {
        if (copy[i].role === "user") { copy[i] = { ...copy[i], hidden: r.privacy.hidden, aiSaw: r.privacy.ai_saw, ...extra }; break; }
      }
      if (r.sos_sent !== undefined) {
        // Silent SOS code word: only a quiet double tick on her message, nothing else changes
        for (let i = copy.length - 1; i >= 0; i--) {
          if (copy[i].role === "user") { copy[i] = { ...copy[i], hidden: undefined, sosSent: r.sos_sent }; break; }
        }
      }
      return [...copy, { role: "ehit", text: r.reply, sources: r.sources, suggest: r.suggest, lang: r.language }];
    });
  }

  function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setNote(t.error); return; }
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto({ file, url: URL.createObjectURL(file) });
  }

  function clearPhoto() {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function send(text: string) {
    const msg = text.trim();
    if (busy || (!msg && !photo)) return;
    setInput("");
    setNote("");
    const sending = photo;
    setPhoto(null);  // keep the URL: her message bubble shows it
    if (fileRef.current) fileRef.current.value = "";
    s.setMessages((m) => [...m, { role: "user", text: msg, lang: s.uiLang, image: sending?.url }]);
    setBusy(true);
    try {
      if (sending) {
        const r = await api.chatPhoto(s.sessionId, sending.file, msg, s.uiLang, keepInVault ? s.vaultId : null);
        apply(r, { photo: r.photo, photoLocal: r.local, savedEvidence: r.saved_evidence });
      } else {
        // with Silent SOS on, the server checks her words for the code word; location only if already allowed
        const circle = sos.token ? { circle_token: sos.token, ...((await quietPosition()) ?? {}) } : undefined;
        apply(await api.chat(s.sessionId, msg, s.uiLang, circle));
      }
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
    setNote("");
    // keep anything she already typed; speech is added after it
    const before = input.trim();
    stopRef.current = startListening(
      s.uiLang,
      (text) => setInput(before ? `${before} ${text}` : text),
      (error) => {
        setListening(false);
        if (error === "unsupported") setNote(t.voiceUnsupported);
        if (error === "denied") setNote(t.micDenied);
      },
    );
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
    s.messages.forEach((m) => m.image && URL.revokeObjectURL(m.image));
    clearPhoto();
    s.setSessionId(null);
    s.setMessages(() => []);
    s.setDanger("none");
    s.setRisk(null);
    s.setPlan(null);
    s.setAbuseTypes([]);
    setNote(t.forgotten);
  }

  function onSuggestion(key: string) {
    if (key === "draft_report") return draft();
    if (key === "show_options") return send(t.sugg_show_options);
    s.setTab(SUGGEST_TAB[key] ?? "help");
  }

  const lastEhit = [...s.messages].reverse().find((m) => m.role === "ehit");

  // Shown right under Ehit's latest reply (where her eyes are), not at the top of a scrolled chat.
  const dangerAlert = s.danger === "high" && (
    <motion.section
      role="alert"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } }}
      className="ml-11 rounded-[var(--radius-card)] border border-danger/25 bg-danger-soft p-4"
    >
      <p className="flex items-center gap-2 font-display text-lg font-semibold text-danger">
        <TriangleAlert className="h-5 w-5" /> {t.dangerTitle}
      </p>
      <p className="mt-1 text-sm text-ink-2">{t.dangerBody}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href="tel:991" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-danger font-bold text-white">
          <Phone className="h-4 w-4" /> {t.call991}
        </a>
        <a href="tel:7711" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-danger/30 bg-white font-bold text-danger">
          <Phone className="h-4 w-4" /> 7711
        </a>
      </div>
      <Button tone="ghost" onClick={() => setCaseWorker(true)} disabled={caseWorker} className="mt-2 w-full border-danger/30 bg-white text-sm text-danger">
        <UserRound className="h-4 w-4" /> {caseWorker ? t.caseWorkerRequested : t.requestCaseWorker}
      </Button>
    </motion.section>
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: DUR.ui, ease: EASE_OUT } }}
      exit={{ opacity: 0, transition: { duration: DUR.exit } }}
      className="flex min-h-[calc(100dvh-10rem)] flex-col"
    >
      <div className="flex-1 space-y-4 px-4 pt-5">
        <Bubble role="ehit" text={t.ehitIntro} lang={s.uiLang} />
        {s.messages.length === 0 && <p className="ml-11 text-[12.5px] text-ink-3">{t.ehitLanguages}</p>}
        <AnimatePresence initial={false}>
          {s.messages.map((m, i) => (
            <div key={i} ref={i === s.messages.length - 1 ? lastRef : undefined} className="scroll-mt-24 space-y-2">
              <Bubble role={m.role} text={m.text} lang={m.lang ?? guessLang(m.text, s.uiLang)} image={m.image} />
              {m.sosSent && <p className="-mt-1 flex justify-end pr-1 text-sage" aria-label={t.sosSentTick}><CheckCheck className="h-3.5 w-3.5" /></p>}
              {m.role === "user" && m.image && (m.photo || m.photoLocal) && (
                <PhotoCard photo={m.photo ?? null} local={m.photoLocal} saved={m.savedEvidence ?? null} />
              )}
              {m.role === "user" && m.hidden && <PrivacyNote hidden={m.hidden} aiSaw={m.aiSaw ?? null} />}
              {m === lastEhit && dangerAlert}
              {m === lastEhit && s.risk && s.risk.level !== "none" && <RiskCard risk={s.risk} />}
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
                      className="min-h-10 cursor-pointer rounded-full border border-plum/25 bg-white px-3.5 text-sm font-medium text-plum transition-colors hover:bg-plum-soft"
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
        {/* scroll margin keeps the newest message clear of the sticky input and nav */}
        <div ref={bottomRef} className="h-px scroll-mb-60" />
      </div>

      <div className="sticky bottom-[5.6rem] z-10 mt-4 space-y-2.5 border-t border-line/70 bg-paper/95 px-4 pb-2 pt-3 backdrop-blur-md">
        <div className="flex gap-2">
          <Button tone="soft" onClick={draft} disabled={!s.sessionId || drafting} className="flex-1 text-sm">
            <FileText className="h-4 w-4" /> {drafting ? t.drafting : t.draftReport}
          </Button>
          <Button tone="ghost" onClick={forget} className="bg-white text-sm" aria-label={t.forgetChat}>
            <Trash2 className="h-4 w-4" /> <span className="max-[380px]:hidden">{t.forgetChat}</span>
          </Button>
        </div>
        <AnimatePresence>
          {photo && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { duration: DUR.ui, ease: EASE_OUT } }}
              exit={{ opacity: 0, transition: { duration: DUR.exit } }}
              className="flex items-center gap-3 rounded-2xl border border-line bg-white p-2 pr-3"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview, never leaves memory */}
              <img src={photo.url} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
              <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-2 text-sm text-ink-2">
                <input type="checkbox" checked={keepInVault} onChange={(e) => setKeepInVault(e.target.checked)} className="h-4 w-4 accent-plum" />
                <Lock className="h-3.5 w-3.5 text-sage" /> {t.keepInVault}
              </label>
              <button type="button" onClick={clearPhoto} aria-label={t.removePhoto} className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink-3 hover:bg-paper-2">
                <X className="h-5 w-5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-center gap-2 rounded-[1.6rem] border border-line bg-white p-1.5 shadow-[var(--shadow-card)]">
          <motion.button
            type="button"
            onClick={toggleMic}
            whileTap={{ scale: 0.92 }}
            transition={pressSpring}
            aria-label={listening ? t.listening : t.holdToSpeak}
            aria-pressed={listening}
            className={`relative grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-white transition-colors ${listening ? "bg-danger" : "bg-plum"}`}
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
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          <motion.button
            type="button"
            onClick={() => fileRef.current?.click()}
            whileTap={{ scale: 0.92 }}
            transition={pressSpring}
            disabled={busy}
            aria-label={t.attachPhoto}
            title={t.attachPhoto}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-plum transition-colors hover:bg-plum-soft disabled:opacity-40"
          >
            <Camera className="h-5 w-5" />
          </motion.button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? t.listening : photo ? t.photoCaption : t.typeHere}
            className="min-w-0 flex-1 bg-transparent px-1 text-[16px] text-ink placeholder:text-ink-3 focus:outline-none"
            autoComplete="off"
            aria-label={t.typeHere}
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.92 }}
            transition={pressSpring}
            disabled={busy || (!input.trim() && !photo)}
            aria-label={t.send}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-sage text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
          >
            <SendHorizontal className="h-5 w-5" />
          </motion.button>
        </form>
      </div>
    </motion.div>
  );
}

/** Privacy shield receipt: shows her which details never reached the AI. */
function PrivacyNote({ hidden, aiSaw }: { hidden: PiiKind[]; aiSaw: string | null }) {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.1 } }} className="flex flex-col items-end">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium ${hidden.length ? "bg-sage-soft text-sage" : "text-ink-3 hover:bg-paper-2"}`}
      >
        {hidden.length ? <EyeOff className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
        {hidden.length ? `${t.hiddenFromAI}: ${hidden.map((k) => tr(t, `pii_${k}`)).join(", ")}` : t.shieldChecked}
      </button>
      <AnimatePresence>
        {open && aiSaw && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto", transition: { duration: DUR.ui, ease: EASE_OUT } }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-1.5 max-w-[82%] overflow-hidden rounded-xl border border-sage/25 bg-white px-3 py-2 text-[12.5px] text-ink-2"
          >
            <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-sage">{t.whatAISaw}</p>
            <p className="whitespace-pre-wrap font-mono">{aiSaw}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

const RISK_TONE = { watch: "clay", elevated: "clay", severe: "danger", none: "neutral" } as const;

/** Explainable risk signals: each warning sign shown with the words that triggered it. */
function RiskCard({ risk }: { risk: Risk }) {
  const { t, uiLang } = useStore();
  const [open, setOpen] = useState(risk.level !== "watch");
  const why = inLang(risk, "why", uiLang);
  const severe = risk.level === "severe";
  return (
    <motion.section
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } }}
      className={`ml-11 overflow-hidden rounded-[var(--radius-card)] border bg-white shadow-[var(--shadow-card)] ${severe ? "border-danger/30" : "border-clay/30"}`}
    >
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-3 text-left">
        <ShieldAlert className={`h-5 w-5 shrink-0 ${severe ? "text-danger" : "text-clay"}`} />
        <span className="flex-1 text-sm font-semibold text-ink">{t.riskTitle}</span>
        <Pill tone={RISK_TONE[risk.level]}>{tr(t, `risk_${risk.level}`)} · {risk.signals.length}</Pill>
        <motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown className="h-4 w-4 text-ink-3" /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1, transition: { duration: DUR.ui, ease: EASE_OUT } }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <ul className="space-y-2.5 border-t border-line px-4 pb-3 pt-3">
              {risk.signals.map((sig) => (
                <li key={sig.code} className="text-sm">
                  <p className="flex items-center gap-1.5 font-semibold text-ink">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${sig.severe ? "bg-danger" : "bg-clay"}`} aria-hidden="true" />
                    {inLang(sig, "label", uiLang)}
                    {sig.source === "ai" && <Sparkles className="h-3.5 w-3.5 text-plum" aria-label="AI" />}
                  </p>
                  <p className="ml-3.5 mt-0.5 border-l-2 border-line pl-2.5 text-[13px] italic text-ink-2">
                    <span className="not-italic text-ink-3">{t.yourWords}: </span>“{sig.quote}”
                  </p>
                </li>
              ))}
            </ul>
            <div className="space-y-1 bg-paper px-4 py-2.5 text-[12.5px] text-ink-2">
              {why && <p className="font-medium">{why}</p>}
              <p className="flex gap-1.5 text-ink-3"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t.riskNote}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

/** What Ehit (Claude vision) and the on-device checks found in a photo she shared. */
function PhotoCard({ photo, local, saved }: { photo: PhotoReading | null; local?: PhotoLocal; saved: { id: number; sha256: string } | null }) {
  const { t } = useStore();
  const [open, setOpen] = useState(true);
  const issues = local?.quality.issues.filter((i) => i === "too_dark" || i === "blurry") ?? [];
  const labels = photo?.labels ?? [];
  const warnings = [...(local?.has_location ? [t.photoLocation] : []), ...(photo?.privacy_warnings ?? [])];
  const tips = [...issues.map((i) => (i === "too_dark" ? t.photoDark : t.photoBlurry)), ...(photo?.photo_tips ?? [])];
  return (
    <motion.section
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } }}
      className="ml-auto w-[88%] overflow-hidden rounded-[var(--radius-card)] border border-line bg-white text-sm shadow-[var(--shadow-card)]"
    >
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2.5 text-left">
        <Sparkles className="h-4 w-4 shrink-0 text-plum" />
        <span className="flex-1 font-semibold text-ink">{t.whatEhitSaw}</span>
        {photo && <Pill tone="plum">{tr(t, `cat_${KIND_CAT[photo.kind] ?? "other"}`)}</Pill>}
        <motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown className="h-4 w-4 text-ink-3" /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1, transition: { duration: DUR.ui, ease: EASE_OUT } }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="space-y-3 border-t border-line px-3.5 pb-3 pt-2.5 text-ink-2">
              {photo?.what_it_shows && <p>{photo.what_it_shows}</p>}
              {labels.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {labels.map((l) => <Pill key={l} tone="danger"><ShieldAlert className="h-3 w-3" /> {tr(t, `lab_${l}`)}</Pill>)}
                </div>
              )}
              {photo?.extracted_text && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-3">{t.photoText}</p>
                  <p className="mt-0.5 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-paper px-2.5 py-1.5 text-[13px]">{photo.extracted_text}</p>
                </div>
              )}
              {photo && photo.injuries.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-3">{t.photoInjuries}</p>
                  <ul className="mt-0.5 space-y-1">
                    {photo.injuries.map((inj, i) => (
                      <li key={i} className="text-[13px]"><b className="font-semibold text-ink">{inj.body_area}</b> · {inj.appearance} · {inj.approx_size}</li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[12px] text-ink-3">{t.notMedical}</p>
                </div>
              )}
              {photo?.document_explained && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-3">{t.photoDocument}</p>
                  <p className="mt-0.5 text-[13px]">{photo.document_explained}</p>
                </div>
              )}
              {warnings.length > 0 && (
                <div className="rounded-xl border border-clay/30 bg-clay/5 px-2.5 py-2">
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-clay"><MapPin className="h-3.5 w-3.5" /> {t.photoPrivacy}</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px]">{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
                </div>
              )}
              {tips.length > 0 && (
                <div>
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-3"><Lightbulb className="h-3.5 w-3.5" /> {t.photoTips}</p>
                  <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-[13px]">{tips.map((w, i) => <li key={i}>{w}</li>)}</ul>
                </div>
              )}
              {saved && (
                <p className="flex items-center gap-1.5 text-[12px] text-sage">
                  <Lock className="h-3.5 w-3.5" /> {t.savedToVault} · <span className="font-mono">{saved.sha256.slice(0, 12)}…</span>
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

function Avatar() {
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-plum font-display text-sm font-bold text-white" aria-hidden="true">
      እ
    </span>
  );
}

function Bubble({ role, text, lang, image }: { role: "user" | "ehit"; text: string; lang: Lang; image?: string }) {
  const { t } = useStore();
  const mine = role === "user";
  const [voice, setVoice] = useState<"idle" | "loading" | "none">("idle");
  async function listen() {
    setVoice("loading");
    const ok = await speak(text, lang);
    setVoice(ok ? "idle" : "none");
  }
  return (
    <motion.div variants={bubble(mine)} initial="initial" animate="animate" className={`flex items-end gap-2.5 ${mine ? "justify-end" : "justify-start"}`}>
      {!mine && <Avatar />}
      <div
        className={`max-w-[82%] px-4 py-2.5 text-[15.5px] ${
          mine ? "rounded-[1.25rem] rounded-br-md bg-plum text-white" : "rounded-[1.25rem] rounded-bl-md border border-line bg-white text-ink shadow-[var(--shadow-card)]"
        }`}
      >
        {image && (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview, never uploaded anywhere else
          <img src={image} alt={t.attachPhoto} className={`max-h-64 w-full rounded-xl object-cover ${text ? "mb-2" : ""}`} />
        )}
        {text && <p className="whitespace-pre-wrap">{text}</p>}
        {!mine && (
          <button
            onClick={listen}
            disabled={voice === "loading"}
            className="-ml-1 mt-1 inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full px-1.5 text-[13px] font-medium text-plum hover:bg-plum-soft disabled:opacity-60"
          >
            <Volume2 className={`h-3.5 w-3.5 ${voice === "loading" ? "animate-pulse" : ""}`} /> {voice === "none" ? t.voiceUnavailable : t.listen}
          </button>
        )}
      </div>
    </motion.div>
  );
}

function Typing({ label }: { label: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-end gap-2.5" role="status" aria-label={label}>
      <Avatar />
      <div className="flex gap-1 rounded-[1.25rem] rounded-bl-md border border-line bg-white px-4 py-3.5">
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
