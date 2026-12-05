"use client";
import { AnimatePresence, motion } from "motion/react";
import { BellRing, Calculator, Check, Clock, Hand, KeyRound, MapPin, MessageCircleHeart, MessageSquareText, MousePointerClick, Plus, Send, ShieldCheck, Sparkles, Trash2, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, type Circle } from "@/lib/api";
import { DUR, EASE_OUT } from "@/lib/motion";
import { askLocation, setCircle as setSosCircle, sos, triggerSos } from "@/lib/sos";
import { useStore } from "@/lib/store";
import { Body as SmsBody, type Msg } from "./SmsDemo";
import { Button, Card, Field, inputCls, Rise, Screen, Title } from "./ui";

const PRESETS = [30, 60, 120, 240];

export default function Safety() {
  const { t, circle, setCircle } = useStore();
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    // after Quick Exit the store is new, but the circle token is still in memory
    if (!circle && sos.token) api.circleStatus(sos.token).then(setCircle).catch(() => setSosCircle(null, null));
    api.smsDemo().then(setDemo).catch(() => {});
  }, [circle, setCircle]);

  function adopt(c: Circle, codeWord?: string) {
    setSosCircle(c.token, c.sos_code, codeWord);
    setCircle(c);
  }

  return (
    <Screen>
      <Title eyebrow={t.safetyRow} lead={t.sosIntro}>{t.sosTitle}</Title>
      <Where demo={demo} />
      {circle ? (
        <>
          <Armed circle={circle} demo={demo} onChange={(c) => adopt(c)} onDeleted={() => { setSosCircle(null, null); setCircle(null); }} />
          <Ways />
        </>
      ) : (
        <>
          {demo && <QuickDemo onDone={adopt} />}
          <Ways />
          <Unlock onDone={adopt} />
          <Rise>
            <h2 className="flex items-center gap-2 px-1 font-display text-lg font-semibold text-ink"><Users className="h-5 w-5 text-plum" /> {t.sosSetupTitle}</h2>
            <p className="px-1 text-sm text-ink-3">{t.sosSetupLead}</p>
          </Rise>
          <Setup onDone={adopt} />
        </>
      )}
    </Screen>
  );
}

/** Plain answer to the first question everyone has: where does the alert go? */
function Where({ demo }: { demo: boolean }) {
  const { t } = useStore();
  return (
    <Rise className="rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)]">
      <p className="flex items-center gap-2 font-semibold text-ink"><MessageSquareText className="h-5 w-5 text-plum" /> {t.sosWhereTitle}</p>
      <p className="mt-1 text-[14px] text-ink-2">{t.sosWhereBody}</p>
      {demo && <p className="mt-2 rounded-xl bg-plum-soft px-3 py-2 text-[13px] font-medium text-plum">{t.sosWhereDemo}</p>}
    </Rise>
  );
}

function Ways() {
  const { t } = useStore();
  const ways = [
    { Icon: Hand, text: t.sosWay1 },
    { Icon: MessageCircleHeart, text: t.sosWay2 },
    { Icon: MousePointerClick, text: t.sosWay3 },
    { Icon: Calculator, text: t.sosWay4 },
  ];
  return (
    <Card>
      <h2 className="font-display text-lg font-semibold text-ink">{t.sosHowTitle}</h2>
      <ol className="mt-2 space-y-2.5">
        {ways.map(({ Icon, text }, i) => (
          <li key={i} className="flex gap-3 text-[14px] text-ink-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-plum-soft text-plum"><Icon className="h-4 w-4" /></span>
            <span className="pt-1">{text}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function errorText(e: unknown, t: ReturnType<typeof useStore>["t"]): string {
  const msg = e instanceof Error ? e.message : "";
  if (msg.startsWith("409")) return t.sosTaken;
  if (msg.startsWith("404")) return t.sosNotFound;
  const phone = /phone:([^"]+)"/.exec(msg);
  if (phone) return `${t.sosBadPhone} ${phone[1]}`;
  return t.error;
}

function Unlock({ onDone }: { onDone: (c: Circle, codeWord?: string) => void }) {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  async function go() {
    setErr("");
    try { onDone(await api.unlockCircle(word, pin), word.trim()); } catch (e) { setErr(errorText(e, t)); }
  }
  return (
    <Rise className="rounded-[var(--radius-card)] border border-line bg-white shadow-[var(--shadow-card)]">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-3.5 text-left font-semibold text-ink">
        <KeyRound className="h-5 w-5 text-plum" /> {t.sosUnlockTitle}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1, transition: { duration: DUR.ui, ease: EASE_OUT } }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-3 border-t border-line px-4 pb-4 pt-3">
              <p className="text-[13px] text-ink-3">{t.sosUnlockHint}</p>
              <input value={word} onChange={(e) => setWord(e.target.value)} placeholder={t.sosCodeWord} className={inputCls} autoComplete="off" />
              <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder={t.sosPin} type="password" inputMode="numeric" className={`${inputCls} font-mono tracking-[0.3em]`} />
              {err && <p className="text-sm text-danger">{err}</p>}
              <Button onClick={go} disabled={!word.trim() || pin.length < 4} className="w-full">{t.sosUnlock}</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Rise>
  );
}

function Setup({ onDone }: { onDone: (c: Circle, codeWord?: string) => void }) {
  const { t, uiLang } = useStore();
  const [name, setName] = useState("");
  const [people, setPeople] = useState([{ name: "", phone: "" }]);
  const [word, setWord] = useState("");
  const [calc, setCalc] = useState("999");
  const [pin, setPin] = useState("");
  const [worker, setWorker] = useState(false);
  const [herPhone, setHerPhone] = useState("");
  const [notify, setNotify] = useState(true);
  const [consent, setConsent] = useState(false);
  const [loc, setLoc] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const filled = people.filter((p) => p.name.trim() && p.phone.trim());
  const ok = name.trim() && filled.length > 0 && word.trim().length >= 3 && /^\d{3,6}$/.test(calc) && calc !== "2026" && /^\d{4,6}$/.test(pin) && consent && !busy;

  async function create() {
    setBusy(true);
    setErr("");
    try {
      onDone(await api.createCircle({
        name: name.trim(), contacts: filled, code_word: word.trim(), pin, sos_code: calc,
        alert_case_worker: worker, her_phone: worker ? herPhone : "", lang: uiLang, notify_contacts: notify,
      }), word.trim());
    } catch (e) {
      setErr(errorText(e, t));
    } finally {
      setBusy(false);
    }
  }

  const setPerson = (i: number, k: "name" | "phone", v: string) => setPeople(people.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

  return (
    <Rise className="space-y-4">
      <Field label={t.sosYourName}>
        <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} autoComplete="off" />
      </Field>

      <div>
        <p className="text-sm font-semibold text-ink">{t.sosContacts}</p>
        <div className="mt-1.5 space-y-2">
          {people.map((p, i) => (
            <div key={i} className="flex gap-2">
              <input value={p.name} onChange={(e) => setPerson(i, "name", e.target.value)} placeholder={t.sosContactName} className={`${inputCls} w-[38%]`} autoComplete="off" />
              <input value={p.phone} onChange={(e) => setPerson(i, "phone", e.target.value)} placeholder={t.sosContactPhone} inputMode="tel" className={`${inputCls} flex-1 font-mono`} autoComplete="off" />
              {people.length > 1 && (
                <button type="button" onClick={() => setPeople(people.filter((_, j) => j !== i))} aria-label="✕" className="grid w-11 shrink-0 cursor-pointer place-items-center rounded-2xl text-ink-3 hover:bg-paper-2"><X className="h-4 w-4" /></button>
              )}
            </div>
          ))}
        </div>
        {people.length < 3 && (
          <button type="button" onClick={() => setPeople([...people, { name: "", phone: "" }])} className="mt-2 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-2 text-sm font-medium text-plum hover:bg-plum-soft">
            <Plus className="h-4 w-4" /> {t.sosAddContact}
          </button>
        )}
      </div>

      <Field label={t.sosCodeWord} hint={t.sosCodeWordHint}>
        <input value={word} onChange={(e) => setWord(e.target.value)} className={inputCls} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.sosCalcCode} hint={t.sosCalcHint}>
          <input value={calc} onChange={(e) => setCalc(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" className={`${inputCls} font-mono`} />
        </Field>
        <Field label={t.sosPin} hint={t.sosPinHint}>
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} type="password" inputMode="numeric" className={`${inputCls} font-mono tracking-[0.3em]`} />
        </Field>
      </div>

      <div className="rounded-2xl border border-line bg-white px-4 py-3">
        <Button tone={loc ? "sage" : "ghost"} onClick={async () => setLoc(await askLocation())} className="w-full text-sm">
          {loc ? <><Check className="h-4 w-4" /> {t.sosLocationOk}</> : <><MapPin className="h-4 w-4" /> {t.sosLocation}</>}
        </Button>
        <p className="mt-1.5 text-[12.5px] text-ink-3">{t.sosLocationHint}</p>
      </div>

      <div className="space-y-2.5 text-sm text-ink-2">
        <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-[var(--color-plum)]" checked={notify} onChange={(e) => setNotify(e.target.checked)} />{t.sosNotify}</label>
        <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-[var(--color-plum)]" checked={worker} onChange={(e) => setWorker(e.target.checked)} />{t.sosAlsoWorker}</label>
        {worker && <input value={herPhone} onChange={(e) => setHerPhone(e.target.value)} placeholder={t.sosHerPhone} inputMode="tel" className={`${inputCls} font-mono`} />}
      </div>

      <div className="rounded-2xl border border-line bg-paper px-4 py-3">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-3">{t.sosPreviewTitle}</p>
        <p className="mt-1 text-[13.5px] text-ink-2">{t.sosPreview.replace("{name}", name.trim() || "…")}</p>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-clay/30 bg-clay-soft px-4 py-3 text-sm font-semibold text-ink">
        <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[var(--color-plum)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        {t.sosConsent}
      </label>
      {err && <p className="text-sm text-danger">{err}</p>}
      <Button onClick={create} disabled={!ok} className="w-full py-3.5 text-[17px]"><BellRing className="h-5 w-5" /> {t.sosCreate}</Button>
    </Rise>
  );
}

/** One tap: a ready-made demo circle, so the feature can be shown in seconds (demo SMS mode only). */
function QuickDemo({ onDone }: { onDone: (c: Circle, codeWord?: string) => void }) {
  const { t, uiLang } = useStore();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true);
    setErr("");
    void askLocation(); // optional: adds a map link to the alert if allowed
    const pin = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    try {
      onDone(await api.createCircle({
        name: name.trim(), contacts: [{ name: t.sosDemoSister, phone: "0911000001" }], code_word: t.sosDemoWord, pin,
        // no "you were chosen" text in the demo: the sister's phone shows only real alerts
        sos_code: "999", alert_case_worker: true, her_phone: "0911000002", lang: uiLang, notify_contacts: false,
      }), t.sosDemoWord);
    } catch (e) {
      setErr(errorText(e, t));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Rise className="rounded-[var(--radius-card)] border border-plum/25 bg-plum-soft p-4">
      <p className="flex items-center gap-2 font-display text-lg font-semibold text-plum"><Sparkles className="h-5 w-5" /> {t.sosQuickTitle}</p>
      <p className="mt-1 text-sm text-ink-2">{t.sosQuickIntro}</p>
      <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder={t.sosYourName} className={`${inputCls} mt-3`} autoComplete="off" />
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      <Button onClick={go} disabled={busy || !name.trim()} className="mt-3 w-full py-3.5 text-[17px]"><BellRing className="h-5 w-5" /> {t.sosQuickBtn}</Button>
    </Rise>
  );
}

/** Press and hold for 1.2 s: hard to send by accident, easy to send on purpose. */
function HoldButton() {
  const { t } = useStore();
  const [holding, setHolding] = useState(false);
  const [done, setDone] = useState<"" | "sent" | "already">("");
  const sent = done !== "";
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  function fire() {
    setHolding(false);
    navigator.vibrate?.(30);
    void triggerSos("tap").then((n) => {
      if (n === 0) return;
      setDone(n < 0 ? "already" : "sent");
      setTimeout(() => setDone(""), 4000);
    });
  }
  function start() {
    if (timer.current) clearTimeout(timer.current);
    setHolding(true);
    timer.current = setTimeout(fire, 1200);
  }
  function stop() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  }
  return (
    <button
      type="button"
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === "Enter" || e.key === " ") stop(); }}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative mt-3 w-full cursor-pointer touch-none select-none overflow-hidden rounded-[1.4rem] py-5 text-lg font-bold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_10px_22px_-10px_rgb(36_23_44/0.6)] transition-transform active:scale-[0.98] [-webkit-touch-callout:none] ${sent ? "bg-gradient-to-b from-[#3f8b72] to-sage" : "bg-gradient-to-b from-[#7d4294] to-plum"}`}
    >
      <span
        aria-hidden
        className="absolute inset-0 origin-left bg-black/25"
        style={{ transform: `scaleX(${holding ? 1 : 0})`, transition: holding ? "transform 1.2s linear" : "transform 0.18s cubic-bezier(0.22,1,0.36,1)" }}
      />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={done || "hold"}
          initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: DUR.ui, ease: EASE_OUT } }}
          exit={{ opacity: 0, y: -8, filter: "blur(4px)", transition: { duration: DUR.exit } }}
          className="relative flex items-center justify-center gap-2"
        >
          {sent ? <><Check className="h-6 w-6" /> {done === "already" ? t.sosHoldAlready : t.sosHoldSent}</> : <><BellRing className={`h-6 w-6 ${holding ? "animate-[sos-ring_0.35s_ease-in-out_infinite]" : ""}`} /> {t.sosHold}</>}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/** The sister's phone, right on this screen (demo SMS mode only): only HER alerts. */
function PhonePreview({ token }: { token: string }) {
  const { t } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/safety/outbox/mine", {
      method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }),
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((m: Msg[]) => { if (alive) { setMsgs(m); setNow(Date.now()); } })
      .catch(() => {});
    load();
    const id = setInterval(load, 1000);
    return () => { alive = false; clearInterval(id); };
  }, [token]);
  const last = [...msgs].reverse().slice(0, 3);
  const when = (at: string) => {
    const d = new Date(at);
    return now - d.getTime() < 60_000 ? t.justNow : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };
  return (
    <Rise className="overflow-hidden rounded-[1.6rem] border-[6px] border-black bg-[#111] text-white">
      <p className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5 text-sm font-semibold">
        <MessageSquareText className="h-4 w-4 text-emerald-400" /> {t.sosPhoneTitle}
      </p>
      <div className="max-h-80 space-y-3 overflow-y-auto px-3 py-3" aria-live="polite">
        {last.length === 0 && <p className="py-6 text-center text-sm text-white/55">{t.sosPhoneEmpty}</p>}
        <AnimatePresence initial={false}>
          {last.map((m) => (
            <motion.div key={m.at + m.to} initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="space-y-1">
              <p className="flex justify-between text-[11px] text-white/50"><span>{t.sosPhoneFrom}</span><span>{when(m.at)}</span></p>
              <div className={`whitespace-pre-line rounded-2xl rounded-tl-md px-3 py-2 text-[13.5px] leading-snug [font-family:var(--font-ethiopic),system-ui] ${m.kind === "test" ? "bg-[#2a2a2e]" : "bg-[#3a1d22]"}`}><SmsBody text={m.message} /></div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Rise>
  );
}

function Armed({ circle, demo, onChange, onDeleted }: { circle: Circle; demo: boolean; onChange: (c: Circle) => void; onDeleted: () => void }) {
  const { t } = useStore();
  const [note, setNote] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const due = circle.checkin_due_at ? new Date(circle.checkin_due_at) : null;
  const secs = due ? Math.max(0, Math.round((due.getTime() - now) / 1000)) : 0;
  const left = Math.ceil(secs / 60);
  const overdue = !!due && secs === 0;
  // once the time has passed the server sends the alert and clears the timer: pick that up
  const changed = useRef(onChange);
  useEffect(() => { changed.current = onChange; });
  useEffect(() => {
    if (!overdue) return;
    const id = setInterval(() => {
      api.circleStatus(circle.token).then((c) => {
        // the server cleared the timer: it has sent the alert
        if (!c.checkin_due_at) setNote(t.checkinFired);
        changed.current(c);
      }).catch(() => {});
    }, 3000);
    return () => clearInterval(id);
  }, [overdue, circle.token, t.checkinFired]);
  const presets = demo ? [1, ...PRESETS.slice(0, 3)] : PRESETS;

  async function test() {
    await api.testSos(circle.token).catch(() => null);
    setNote(t.sosTestSent);
  }
  async function start(min: number) {
    setNote("");
    onChange(await api.startCheckin(circle.token, min));
  }
  async function safe() {
    onChange(await api.checkinSafe(circle.token));
    setNote(t.checkinStopped);
  }
  async function remove() {
    if (!window.confirm(t.sosConfirmDelete)) return;
    await api.deleteCircle(circle.token).catch(() => null);
    onDeleted();
  }

  return (
    <>
      <Rise className="rounded-[var(--radius-card)] border border-sage/25 bg-sage-soft p-4">
        <p className="flex items-center gap-2 font-display text-lg font-semibold text-sage"><ShieldCheck className="h-5 w-5" /> {t.sosOn}</p>
        <p className="mt-1 text-sm text-ink-2">{t.sosPeople} <b className="font-semibold text-ink">{circle.contacts.join(", ")}</b></p>
        {sos.codeWord && <p className="mt-0.5 text-sm text-ink-2">{t.sosYourWord} <b className="font-semibold text-ink">“{sos.codeWord}”</b></p>}
        <p className="mt-0.5 text-sm text-ink-2">{t.sosCalcCode}: <b className="font-mono text-ink">{circle.sos_code}</b> =</p>
        <HoldButton />
        <Button tone="ghost" onClick={test} className="mt-2 w-full bg-white text-sm"><Send className="h-4 w-4" /> {t.sosTest}</Button>
      </Rise>

      {demo && <PhonePreview token={circle.token} />}

      <Card>
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Clock className="h-5 w-5 text-plum" /> {t.checkinTitle}</h2>
        <p className="mt-1 text-sm text-ink-2">{t.checkinIntro}</p>
        {due ? (
          <div className="mt-3 text-center">
            <p className="text-sm text-ink-3">{t.checkinActive}</p>
            <p className="font-mono text-3xl font-bold text-ink">{due.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
            {overdue ? <p className="mt-1 text-sm font-semibold text-danger">{t.checkinSending}</p> : <p className="font-mono text-sm text-ink-3">{left >= 60 ? `${Math.floor(left / 60)} ${t.hoursShort} ${left % 60} ${t.minutesShort}` : secs < 300 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : `${left} ${t.minutesShort}`}</p>}
            <Button tone="sage" onClick={safe} className="mt-3 w-full py-4 text-lg"><Check className="h-5 w-5" /> {t.checkinSafe}</Button>
          </div>
        ) : (
          <>
            <p className="mt-3 text-sm font-semibold text-ink">{t.checkinIn}</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {presets.map((m) => (
                <Button key={m} tone="soft" onClick={() => start(m)} className="px-1 text-sm">
                  {demo && m === 1 ? t.checkinDemo : m < 60 ? `${m} ${t.minutesShort}` : `${m / 60} ${t.hoursShort}`}
                </Button>
              ))}
            </div>
          </>
        )}
      </Card>

      {note && <Rise><p className="text-center text-sm text-ink-2">{note}</p></Rise>}
      <Rise>
        <Button tone="ghost" onClick={remove} className="w-full border-danger/30 text-sm text-danger"><Trash2 className="h-4 w-4" /> {t.sosTurnOff}</Button>
      </Rise>
    </>
  );
}
