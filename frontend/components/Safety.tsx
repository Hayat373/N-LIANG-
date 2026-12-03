"use client";
import { AnimatePresence, motion } from "motion/react";
import { BellRing, Calculator, Check, Clock, KeyRound, MapPin, MessageCircleHeart, MousePointerClick, Plus, Send, ShieldCheck, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type Circle } from "@/lib/api";
import { DUR, EASE_OUT } from "@/lib/motion";
import { askLocation, setCircle as setSosCircle, sos } from "@/lib/sos";
import { useStore } from "@/lib/store";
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

  function adopt(c: Circle) {
    setSosCircle(c.token, c.sos_code);
    setCircle(c);
  }

  return (
    <Screen>
      <Title eyebrow={t.safetyRow} lead={t.sosIntro}>{t.sosTitle}</Title>
      <Ways />
      {circle ? <Armed circle={circle} onChange={adopt} onDeleted={() => { setSosCircle(null, null); setCircle(null); }} /> : (
        <>
          <Unlock onDone={adopt} />
          <Setup onDone={adopt} />
        </>
      )}
      {demo && <Rise><p className="rounded-xl bg-paper-2 px-3 py-2 text-[12.5px] text-ink-3">{t.sosDemo}</p></Rise>}
    </Screen>
  );
}

function Ways() {
  const { t } = useStore();
  const ways = [
    { Icon: MessageCircleHeart, text: t.sosWay1 },
    { Icon: MousePointerClick, text: t.sosWay2 },
    { Icon: Calculator, text: t.sosWay3 },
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

function Unlock({ onDone }: { onDone: (c: Circle) => void }) {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  async function go() {
    setErr("");
    try { onDone(await api.unlockCircle(word, pin)); } catch (e) { setErr(errorText(e, t)); }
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

function Setup({ onDone }: { onDone: (c: Circle) => void }) {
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
      }));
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

function Armed({ circle, onChange, onDeleted }: { circle: Circle; onChange: (c: Circle) => void; onDeleted: () => void }) {
  const { t } = useStore();
  const [note, setNote] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const due = circle.checkin_due_at ? new Date(circle.checkin_due_at) : null;
  const left = due ? Math.max(0, Math.round((due.getTime() - now) / 60_000)) : 0;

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
        <p className="mt-0.5 text-sm text-ink-2">{t.sosCalcCode}: <b className="font-mono text-ink">{circle.sos_code}</b> =</p>
        <Button tone="ghost" onClick={test} className="mt-3 w-full bg-white text-sm"><Send className="h-4 w-4" /> {t.sosTest}</Button>
      </Rise>

      <Card>
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Clock className="h-5 w-5 text-plum" /> {t.checkinTitle}</h2>
        <p className="mt-1 text-sm text-ink-2">{t.checkinIntro}</p>
        {due ? (
          <div className="mt-3 text-center">
            <p className="text-sm text-ink-3">{t.checkinActive}</p>
            <p className="font-mono text-3xl font-bold text-ink">{due.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
            <p className="text-sm text-ink-3">{left >= 60 ? `${Math.floor(left / 60)} ${t.hoursShort} ${left % 60} ${t.minutesShort}` : `${left} ${t.minutesShort}`}</p>
            <Button tone="sage" onClick={safe} className="mt-3 w-full py-4 text-lg"><Check className="h-5 w-5" /> {t.checkinSafe}</Button>
          </div>
        ) : (
          <>
            <p className="mt-3 text-sm font-semibold text-ink">{t.checkinIn}</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {PRESETS.map((m) => (
                <Button key={m} tone="soft" onClick={() => start(m)} className="px-1 text-sm">
                  {m < 60 ? `${m} ${t.minutesShort}` : `${m / 60} ${t.hoursShort}`}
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
