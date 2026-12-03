"use client";
import { AnimatePresence, motion } from "motion/react";
import { Briefcase, Copy, HeartHandshake, Paperclip, Search, ShieldAlert, Volume2 } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { api, type EvidenceItem, type Report, type Service } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { DUR, EASE_OUT, indicatorSpring } from "@/lib/motion";
import { speak } from "@/lib/speech";
import { useStore } from "@/lib/store";
import ServiceCard from "./ServiceCard";
import { Button, Field, inputCls, Rise, Screen, Title } from "./ui";

type Path = "informal" | "workplace" | "police";
const FIELDS = ["what_happened", "when", "where", "who", "witnesses", "harm", "what_she_wants"] as const;
const PATH_ICON: Record<Path, ComponentType<{ className?: string }>> = { informal: HeartHandshake, workplace: Briefcase, police: ShieldAlert };

const EMPTY: Report = {
  what_happened: "", when: "", where: "", who: "", witnesses: "", harm: "", abuse_types: [],
  immediate_danger: false, what_she_wants: "", summary_en: "",
};

export default function ReportView() {
  const s = useStore();
  const { t, lang } = s;
  const [report, setReport] = useState<Report>(s.draft ?? EMPTY);
  const [path, setPath] = useState<Path>(s.abuseTypes.includes("workplace") ? "workplace" : "informal");
  const [consentHR, setConsentHR] = useState(false);
  const [consentPolice, setConsentPolice] = useState(false);
  const [pin, setPin] = useState("");
  const [vault, setVault] = useState<EvidenceItem[]>([]);
  const [attach, setAttach] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ reference: string; urgency: string } | null>(null);
  const [services, setServices] = useState<Service[]>([]);

  useEffect(() => {
    api.vault(s.vaultId).then((items) => { setVault(items); setAttach(items.map((i) => i.id)); }).catch(() => {});
  }, [s.vaultId]);

  const consentOk = path === "informal" || (path === "workplace" && consentHR) || (path === "police" && consentPolice);
  const canSubmit = consentOk && /^\d{4,6}$/.test(pin) && report.what_happened.trim().length > 0 && !busy;

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const r = await api.submitCase({
        path, report: { ...report, immediate_danger: report.immediate_danger || s.danger === "high" }, pin,
        vault_id: s.vaultId, evidence_ids: attach,
        consent: { share_with_case_worker: true, share_with_hr: path === "workplace" && consentHR, share_with_police: path === "police" && consentPolice },
      });
      setDone(r);
      s.setLastReference(r.reference);
      setServices(await api.recommend({
        abuse_types: report.abuse_types.length ? report.abuse_types : s.abuseTypes,
        urgency: r.urgency, avoid_police: path !== "police", language: lang,
      }));
    } catch {
      setError(t.error);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Screen key="done">
        <Rise className="rounded-[1.75rem] bg-sage-soft px-4 py-6 text-center">
          <DrawnCheck />
          <p className="font-display mt-3 text-xl font-semibold text-sage">{t.submitted}</p>
          <p className="mt-4 text-sm text-ink-2">{t.yourReference}</p>
          <CaseNumber value={done.reference} />
          <div className="mt-3 flex justify-center gap-2">
            <Button tone="ghost" className="min-h-10 bg-white text-sm" onClick={() => speak(spellOut(done.reference, lang), lang)}><Volume2 className="h-4 w-4" /> {t.listen}</Button>
            <Button tone="ghost" className="min-h-10 bg-white text-sm" onClick={() => navigator.clipboard?.writeText(done.reference)}><Copy className="h-4 w-4" /> {t.copy}</Button>
          </div>
          <p className="mt-4 text-sm text-ink-2">{t.rememberRef}</p>
          {done.urgency === "high" && <p className="mt-2 text-sm font-semibold text-danger">{t.urgentNote}</p>}
          <Button className="mt-4 w-full" onClick={() => s.setTab("track")}><Search className="h-4 w-4" /> {t.trackCase}</Button>
        </Rise>
        <Rise><h2 className="font-display text-lg font-semibold">{t.matchedServices}</h2></Rise>
        {services.map((sv) => <ServiceCard key={sv.id} s={sv} />)}
      </Screen>
    );
  }

  return (
    <Screen key="form">
      <Title lead={s.draft ? t.reportIntro : t.noDraft}>{t.reportTitle}</Title>

      <Rise className="space-y-4">
        {FIELDS.map((f) => (
          <Field key={f} label={tr(t, `f_${f}`)}>
            <textarea value={report[f]} onChange={(e) => setReport({ ...report, [f]: e.target.value })} rows={f === "what_happened" ? 4 : 1} className={`${inputCls} field-sizing-content resize-none ${f === "what_happened" ? "min-h-32" : ""}`} />
          </Field>
        ))}
      </Rise>

      <Rise role="radiogroup" aria-label={t.choosePath} className="space-y-2.5">
        <h2 className="font-display text-lg font-semibold">{t.choosePath}</h2>
        {(["informal", "workplace", "police"] as Path[]).map((p) => {
          const active = path === p;
          const Icon = PATH_ICON[p];
          return (
            <div key={p} className="relative">
              <button role="radio" aria-checked={active} onClick={() => setPath(p)} className="relative w-full cursor-pointer rounded-[var(--radius-card)] border border-line bg-white p-4 text-left">
                {active && <motion.span layoutId="path-ring" transition={indicatorSpring} className="absolute inset-0 rounded-[var(--radius-card)] border-2 border-plum bg-plum-soft/40" />}
                <span className="relative flex items-center gap-3">
                  <span className={`grid h-10 w-10 place-items-center rounded-xl transition-colors ${active ? "bg-plum text-white" : "bg-paper-2 text-ink-2"}`}><Icon className="h-5 w-5" /></span>
                  <span className="font-semibold text-ink">{tr(t, `path_${p}`)}</span>
                </span>
                <span className="relative mt-2 block text-sm text-ink-2">{tr(t, `path_${p}_desc`)}</span>
              </button>
              <AnimatePresence>
                {active && p !== "informal" && (
                  <motion.label
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: DUR.ui, ease: EASE_OUT } }}
                    exit={{ opacity: 0, transition: { duration: DUR.exit } }}
                    className="mt-2 flex cursor-pointer items-start gap-3 rounded-2xl border border-clay/30 bg-clay-soft px-4 py-3 text-sm font-semibold text-ink"
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 h-5 w-5 accent-[var(--color-plum)]"
                      checked={p === "workplace" ? consentHR : consentPolice}
                      onChange={(e) => (p === "workplace" ? setConsentHR : setConsentPolice)(e.target.checked)}
                    />
                    {p === "workplace" ? t.consentHR : t.consentPolice}
                  </motion.label>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </Rise>

      {vault.length > 0 && (
        <Rise className="space-y-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Paperclip className="h-4 w-4" /> {t.attachEvidence}</h2>
          {vault.map((v) => (
            <label key={v.id} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[var(--color-plum)]" checked={attach.includes(v.id)} onChange={(e) => setAttach(e.target.checked ? [...attach, v.id] : attach.filter((x) => x !== v.id))} />
              <span className="flex-1">{tr(t, `cat_${v.category}`)} · {v.labels.map((l) => tr(t, `lab_${l}`)).join(", ")}</span>
              <span className="font-mono text-[12px] text-ink-3">{v.sha256.slice(0, 8)}</span>
            </label>
          ))}
        </Rise>
      )}

      <Rise>
        <Field label={t.pinLabel}>
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" type="password" className={`${inputCls} font-mono tracking-[0.4em]`} />
        </Field>
      </Rise>

      {error && <p className="text-sm text-danger">{error}</p>}
      <Rise>
        <Button onClick={submit} disabled={!canSubmit} className="w-full py-3.5 text-[17px]">{busy ? t.submitting : t.submit}</Button>
      </Rise>
    </Screen>
  );
}

/** Check mark that draws itself: the one celebratory moment in the app. */
function DrawnCheck() {
  return (
    <motion.svg viewBox="0 0 52 52" className="mx-auto h-16 w-16" initial="hidden" animate="shown" aria-hidden="true">
      <motion.circle
        cx="26" cy="26" r="24" fill="none" stroke="var(--color-sage)" strokeWidth="3"
        variants={{ hidden: { pathLength: 0 }, shown: { pathLength: 1, transition: { duration: 0.5, ease: EASE_OUT } } }}
      />
      <motion.path
        d="M15 27 l7 7 l15 -16" fill="none" stroke="var(--color-sage)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
        variants={{ hidden: { pathLength: 0 }, shown: { pathLength: 1, transition: { delay: 0.35, duration: 0.35, ease: EASE_OUT } } }}
      />
    </motion.svg>
  );
}

// Read the case number one character at a time so it is easy to write down.
function spellOut(ref: string, lang: "am" | "en"): string {
  const chars = ref.replace(/-/g, "").split("");
  return (lang === "am" ? "የጉዳይ ቁጥርሽ፦ " : "Your case number: ") + chars.join(", ");
}

/** The case number arrives one character at a time, each in its own cell, so she can read and copy it down. */
function CaseNumber({ value }: { value: string }) {
  let cell = 0;
  return (
    <p className="mt-2 flex items-center justify-center gap-[3px]" aria-label={value}>
      {value.split("").map((ch, i) => {
        if (ch === "-") return <span key={i} aria-hidden="true" className="mx-0.5 h-[2px] w-2 rounded bg-sage/50" />;
        const delay = 0.55 + cell++ * 0.06;
        return (
          <motion.span
            key={i}
            aria-hidden="true"
            initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { delay, duration: 0.34, ease: EASE_OUT } }}
            className="tabular grid h-10 w-[1.3rem] place-items-center rounded-md bg-white font-mono text-[1.1rem] font-bold text-ink shadow-[0_1px_2px_rgb(31_26_46/0.08)]"
          >
            {ch}
          </motion.span>
        );
      })}
    </p>
  );
}
