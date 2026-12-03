"use client";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Search, Trash2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { api, type TrackedCase } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { DUR, EASE_OUT } from "@/lib/motion";
import { useStore } from "@/lib/store";
import { Button, Field, inputCls, Pill, Rise, Screen, Title } from "./ui";

export default function Track() {
  const { t, lang, lastReference } = useStore();
  const [ref, setRef] = useState(lastReference);
  const [pin, setPin] = useState("");
  const [data, setData] = useState<TrackedCase | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function find() {
    setMsg("");
    setBusy(true);
    try { setData(await api.track(ref, pin)); }
    catch (e) {
      setData(null);
      // "404" is a wrong number or PIN; anything else means the server could not be reached
      setMsg(e instanceof Error && e.message.startsWith("404") ? t.notFound : t.serverDown);
    } finally { setBusy(false); }
  }

  async function wipe() {
    if (!window.confirm(t.confirmDelete)) return;
    await api.deleteCase(ref, pin);
    setData(null);
    setRef("");
    setPin("");
    setMsg(t.deleted);
  }

  return (
    <Screen>
      <Title lead={t.whereIsRef}>{t.trackTitle}</Title>
      <Rise className="space-y-3">
        <Field label={t.reference}>
          <input value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="NL-2026-XXXXXX" className={`${inputCls} font-mono tracking-wider`} />
          <p className="mt-1 text-[12px] text-ink-3">{t.refHint}</p>
        </Field>
        <Field label={t.pin}>
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} type="password" inputMode="numeric" className={`${inputCls} font-mono tracking-[0.4em]`} />
        </Field>
        <Button onClick={find} disabled={busy || !ref || !pin} className="w-full"><Search className="h-4 w-4" /> {t.find}</Button>
      </Rise>
      <AnimatePresence>
        {msg && <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-center text-sm text-ink-2">{msg}</motion.p>}
      </AnimatePresence>

      <AnimatePresence>
        {data && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            <div className="rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)]">
              <p className="font-mono text-lg font-bold tracking-wider text-ink">{data.reference}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Pill tone="plum">{t.status}: {tr(t, `st_${data.status}`).startsWith("st_") ? data.status : tr(t, `st_${data.status}`)}</Pill>
                <Pill>{tr(t, `path_${data.path}`)}</Pill>
                {data.urgency === "high" && <Pill tone="danger">{t.urgent}</Pill>}
              </div>
            </div>

            <div>
              <h2 className="font-display text-lg font-semibold">{t.history}</h2>
              <p className={`mt-1 flex items-center gap-1.5 text-sm font-semibold ${data.history_intact ? "text-sage" : "text-danger"}`}>
                {data.history_intact ? <CheckCircle2 className="h-4 w-4" /> : <TriangleAlert className="h-4 w-4" />}
                {data.history_intact ? t.historyIntact : t.historyBroken}
              </p>
              <motion.ol
                initial="initial"
                animate="animate"
                variants={{ animate: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } } }}
                className="relative mt-3 space-y-3 before:absolute before:bottom-1 before:left-[7px] before:top-1 before:w-px before:bg-line"
              >
                {data.history.map((h) => (
                  <motion.li
                    key={h.hash}
                    variants={{ initial: { opacity: 0, x: -8 }, animate: { opacity: 1, x: 0, transition: { duration: DUR.ui, ease: EASE_OUT } } }}
                    className="relative pl-7"
                  >
                    <span className="absolute left-0 top-1.5 h-[15px] w-[15px] rounded-full border-[3px] border-paper bg-sage" aria-hidden="true" />
                    <p className="font-semibold text-ink">{tr(t, `ev_${h.kind}`)}</p>
                    <p className="text-[13px] text-ink-3">{new Date(h.at + (/[zZ]|[+-]\d\d:\d\d$/.test(h.at) ? "" : "Z")).toLocaleString(lang === "am" ? "am-ET" : "en-GB")}</p>
                    <p className="break-all font-mono text-[12px] text-ink-3/80">{h.hash.slice(0, 32)}…</p>
                  </motion.li>
                ))}
              </motion.ol>
            </div>
            <Button tone="ghost" onClick={wipe} className="w-full border-danger/30 text-danger"><Trash2 className="h-4 w-4" /> {t.deleteCase}</Button>
          </motion.div>
        )}
      </AnimatePresence>
    </Screen>
  );
}
