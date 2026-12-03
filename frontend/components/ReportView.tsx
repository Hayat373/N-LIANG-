"use client";
import { AnimatePresence, motion } from "motion/react";
import { Briefcase, Copy, HeartHandshake, Paperclip, PhoneCall, Search, ShieldAlert, Sparkles, Volume2 } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { api, inLang, type EvidenceItem, type Report, type SafeContact, type Service } from "@/lib/api";
import { tr, type Lang } from "@/lib/i18n";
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
  const { t } = s;
  const [report, setReport] = useState<Report>(s.draft ?? EMPTY);
  const [path, setPath] = useState<Path>(s.abuseTypes.includes("workplace") ? "workplace" : "informal");
  const [consentHR, setConsentHR] = useState(false);
  const [consentPolice, setConsentPolice] = useState(false);
  const [pin, setPin] = useState("");
  // her choice: risk signals travel with the report only if she keeps this ticked
  const [shareRisk, setShareRisk] = useState(true);
  const risk = report.risk ?? s.risk ?? null;
  const [vault, setVault] = useState<EvidenceItem[]>([]);
  const [attach, setAttach] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ reference: string; urgency: string } | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  // optional: how a case worker can reach her without putting her at risk
  const [contact, setContact] = useState<SafeContact>({ phone: "", safe_times: "", voicemail_ok: false, sms_ok: false, if_someone_else_answers: "" });

  useEffect(() => {
    api.vault(s.vaultId).then((items) => { setVault(items); setAttach(items.map((i) => i.id)); }).catch(() => {});
  }, [s.vaultId]);

  const consentOk = path === "informal" || (path === "workplace" && consentHR) || (path === "police" && consentPolice);
  const canSubmit = consentOk && /^\d{4,6}$/.test(pin) && report.what_happened.trim().length > 0 && !busy;

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const { risk: _omit, ...rest } = report;
      void _omit;
      const r = await api.submitCase({
        path,
        report: {
          ...rest,
          abuse_types: report.abuse_types.length ? report.abuse_types : s.abuseTypes,
          ...(shareRisk && risk ? { risk } : {}),
          immediate_danger: report.immediate_danger || s.danger === "high",
        },
        pin,
        vault_id: s.vaultId, evidence_ids: attach,
        consent: { share_with_case_worker: true, share_with_hr: path === "workplace" && consentHR, share_with_police: path === "police" && consentPolice },
        ...(contact.phone.trim().length >= 6 ? { contact } : {}),
      });
      setDone(r);
      s.setLastReference(r.reference);
      setServices(await api.recommend({
        abuse_types: report.abuse_types.length ? report.abuse_types : s.abuseTypes,
        urgency: r.urgency, avoid_police: path !== "police", language: s.uiLang,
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
        <Rise className="rounded-[1.6rem] border border-sage/20 bg-sage-soft px-5 py-6 text-center">
          <DrawnCheck />
          <p className="font-display mt-3 text-xl font-semibold text-sage">{t.submitted}</p>
          <p className="mt-4 text-sm text-ink-2">{t.yourReference}</p>
          <motion.p
            initial={{ opacity: 0, letterSpacing: "0.02em" }}
            animate={{ opacity: 1, letterSpacing: "0.12em", transition: { delay: 0.5, duration: 0.6, ease: EASE_OUT } }}
            className="mt-1 font-mono text-[1.9rem] font-bold text-ink"
          >
            {done.reference}
          </motion.p>
          <div className="mt-3 flex justify-center gap-2">
            <Button tone="ghost" className="min-h-10 bg-white text-sm" onClick={() => speak(spellOut(done.reference, s.uiLang), s.uiLang)}><Volume2 className="h-4 w-4" /> {t.listen}</Button>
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
      <Title eyebrow={t.ebDraft} lead={s.draft ? t.reportIntro : t.noDraft}>{t.reportTitle}</Title>

      {(report.immediate_danger || s.danger === "high") && (
        <Rise role="alert" className="flex gap-2.5 rounded-[var(--radius-card)] border border-danger/25 bg-danger-soft p-4 text-sm font-medium text-danger">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" /> {t.reportUrgent}
        </Rise>
      )}

      {(report.abuse_types.length > 0 || s.abuseTypes.length > 0) && (
        <Rise>
          <p className="text-sm font-semibold text-ink">{t.abuseTypesLabel}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {(report.abuse_types.length ? report.abuse_types : s.abuseTypes).map((a) => (
              <span key={a} className="rounded-full bg-plum-soft px-3 py-1 text-[13px] font-semibold text-plum">{tr(t, `abuse_${a}`)}</span>
            ))}
          </div>
        </Rise>
      )}

      <Rise className="space-y-4">
        {FIELDS.map((f) => (
          <Field key={f} label={tr(t, `f_${f}`)}>
            <textarea value={report[f]} onChange={(e) => setReport({ ...report, [f]: e.target.value })} rows={f === "what_happened" ? 5 : 2} className={inputCls} />
          </Field>
        ))}
      </Rise>

      {risk && risk.level !== "none" && (
        <Rise className="rounded-[var(--radius-card)] border border-clay/30 bg-white p-4 shadow-[var(--shadow-card)]">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><ShieldAlert className="h-4 w-4 text-clay" /> {t.riskTitle} · {tr(t, `risk_${risk.level}`)}</h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {risk.signals.map((sig) => (
              <li key={sig.code} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12.5px] font-medium ${sig.severe ? "bg-danger-soft text-danger" : "bg-clay-soft text-clay"}`}>
                {inLang(sig, "label", s.uiLang)}
                {sig.source === "ai" && <Sparkles className="h-3 w-3" />}
              </li>
            ))}
          </ul>
          <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm text-ink-2">
            <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[var(--color-plum)]" checked={shareRisk} onChange={(e) => setShareRisk(e.target.checked)} />
            {t.riskShare}
          </label>
        </Rise>
      )}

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

      <Rise className="space-y-3 rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)]">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><PhoneCall className="h-4 w-4 text-plum" /> {t.contactTitle}</h2>
        <input value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder={t.contactPhone} inputMode="tel" className={`${inputCls} font-mono`} autoComplete="off" />
        {contact.phone.trim().length >= 6 && (
          <>
            <Field label={t.contactTimes}>
              <input value={contact.safe_times} onChange={(e) => setContact({ ...contact, safe_times: e.target.value })} placeholder={t.contactTimesPh} className={inputCls} />
            </Field>
            <Field label={t.contactCover}>
              <input value={contact.if_someone_else_answers} onChange={(e) => setContact({ ...contact, if_someone_else_answers: e.target.value })} placeholder={t.contactCoverPh} className={inputCls} />
            </Field>
            <label className="flex cursor-pointer items-center gap-3 text-sm text-ink-2"><input type="checkbox" className="h-5 w-5 accent-[var(--color-plum)]" checked={contact.voicemail_ok} onChange={(e) => setContact({ ...contact, voicemail_ok: e.target.checked })} />{t.contactVoicemail}</label>
            <label className="flex cursor-pointer items-center gap-3 text-sm text-ink-2"><input type="checkbox" className="h-5 w-5 accent-[var(--color-plum)]" checked={contact.sms_ok} onChange={(e) => setContact({ ...contact, sms_ok: e.target.checked })} />{t.contactSms}</label>
          </>
        )}
      </Rise>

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
// The local voices cannot read Latin letters or digits, so each one is spelled as a word.
const GEEZ_LETTERS: Record<string, string> = {
  A: "ኤ", B: "ቢ", C: "ሲ", D: "ዲ", E: "ኢ", F: "ኤፍ", G: "ጂ", H: "ኤች", J: "ጄ", K: "ኬ", L: "ኤል", M: "ኤም", N: "ኤን",
  P: "ፒ", Q: "ኪው", R: "አር", S: "ኤስ", T: "ቲ", U: "ዩ", V: "ቪ", W: "ደብሊው", X: "ኤክስ", Y: "ዋይ", Z: "ዜድ",
};
const OROMO_LETTERS: Record<string, string> = {
  A: "aa", B: "bii", C: "sii", D: "dii", E: "ii", F: "eef", G: "jii", H: "eech", J: "jee", K: "kee", L: "eel", M: "eem", N: "een",
  P: "pii", Q: "kiyuu", R: "aar", S: "ees", T: "tii", U: "yuu", V: "vii", W: "dabiliyuu", X: "eeks", Y: "waay", Z: "zeed",
};
const DIGITS: Record<Lang, string[]> = {
  am: ["ዜሮ", "አንድ", "ሁለት", "ሶስት", "አራት", "አምስት", "ስድስት", "ሰባት", "ስምንት", "ዘጠኝ"],
  ti: ["ዜሮ", "ሓደ", "ክልተ", "ሰለስተ", "ኣርባዕተ", "ሓሙሽተ", "ሽዱሽተ", "ሸውዓተ", "ሸሞንተ", "ትሽዓተ"],
  om: ["zeeroo", "tokko", "lama", "sadii", "afur", "shan", "ja'a", "torba", "saddeet", "sagal"],
  en: ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"],
};
const CASE_INTRO: Record<Lang, string> = {
  am: "የጉዳይ ቁጥርሽ፦", ti: "ቁጽሪ ጉዳይኪ፦", om: "Lakkoofsi dhimma keetii:", en: "Your case number:",
};

function spellOut(ref: string, lang: Lang): string {
  const letters = lang === "om" ? OROMO_LETTERS : lang === "en" ? null : GEEZ_LETTERS;
  const words = ref.replace(/[^A-Z0-9]/gi, "").toUpperCase().split("").map((c) =>
    /\d/.test(c) ? DIGITS[lang][Number(c)] : letters ? letters[c] ?? c : c);
  // repeat it once: she may need a second listen to write it down
  const once = words.join(", ");
  return `${CASE_INTRO[lang]} ${once}. ${once}.`;
}
