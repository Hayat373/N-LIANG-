"use client";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, GraduationCap, Mic, Printer, RotateCcw, Sparkles, Store, Volume2, Wallet, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { api, type CV, type Opportunity } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { DUR, EASE_OUT, pressSpring } from "@/lib/motion";
import { speak, speechRecognitionSupported, startListening } from "@/lib/speech";
import { useStore } from "@/lib/store";
import { Button, Card, Field, inputCls, Pill, Rise, Screen, Title } from "./ui";

type Q = { id: string; am: string; en: string };
const KIND_ICON: Record<string, ComponentType<{ className?: string }>> = {
  training: GraduationCap, job: BriefcaseBusiness, self_employment: Store,
};

export default function Rebuild() {
  const { t, lang, setTab } = useStore();
  const [questions, setQuestions] = useState<Q[]>([]);
  const [step, setStep] = useState(-1); // -1 = name
  const [dir, setDir] = useState(1);
  const [name, setName] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState<{ cv: CV; matches: Opportunity[] } | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    api.questions().then(setQuestions).catch(() => {});
  }, []);

  const q = step >= 0 ? questions[step] : null;
  const qText = q ? (lang === "am" ? q.am : q.en) : "";
  const total = questions.length + 1;

  function go(delta: number) {
    stopRef.current?.();
    setDir(delta);
    setStep(step + delta);
  }

  function mic() {
    if (!q) return;
    if (listening) { stopRef.current?.(); return; }
    if (!speechRecognitionSupported()) return;
    setListening(true);
    stopRef.current = startListening(lang, (text) => setAnswers((a) => ({ ...a, [q.id]: text })), () => setListening(false));
  }

  async function build() {
    setBusy(true);
    try { setResult(await api.buildCV(name, answers)); } finally { setBusy(false); }
  }

  if (result) {
    const { cv, matches } = result;
    return (
      <Screen key="result">
        <Rise className="overflow-hidden rounded-[1.6rem] border border-line bg-white shadow-[var(--shadow-lift)] print:shadow-none" id="cv">
          <div className="bg-sage px-5 py-5 text-white">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/70">{t.cvTitle}</p>
            <h1 className="font-display text-2xl font-semibold">{cv.full_name || "—"}</h1>
            <p className="text-sm text-white/80">{cv.city}</p>
          </div>
          <div className="space-y-5 p-5">
            {(["am", "en"] as const).map((l) => (
              <div key={l} lang={l} className="space-y-2.5">
                <Section title={l === "am" ? "መግለጫ" : "Profile"}><p>{l === "am" ? cv.profile_am : cv.profile_en}</p></Section>
                <Section title={l === "am" ? "ልምድ" : "Experience"}>
                  <ul className="list-disc space-y-0.5 pl-5">{(l === "am" ? cv.experience_am : cv.experience_en).map((x) => <li key={x}>{x}</li>)}</ul>
                </Section>
                <Section title={l === "am" ? "ትምህርት" : "Education"}><p>{l === "am" ? cv.education_am : cv.education_en}</p></Section>
              </div>
            ))}
            <div className="flex flex-wrap gap-1.5">{cv.skills.map((sk) => <Pill key={sk} tone="sage">{sk}</Pill>)}</div>
          </div>
        </Rise>
        <Rise className="print:hidden">
          <Button tone="soft" onClick={() => window.print()} className="w-full"><Printer className="h-4 w-4" /> {t.printCV}</Button>
        </Rise>

        <Rise className="print:hidden"><h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Sparkles className="h-4 w-4 text-clay" /> {t.matchesTitle}</h2></Rise>
        {matches.map((m) => {
          const Icon = KIND_ICON[m.kind] ?? Sparkles;
          return (
            <Card key={m.id} className="print:hidden">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sage-soft text-sage"><Icon className="h-5 w-5" /></span>
                <div className="flex-1">
                  <Pill tone="sage">{tr(t, `kind_${m.kind}`)}</Pill>
                  <p className="mt-1 font-semibold leading-snug text-ink">{lang === "am" ? m.title_am : m.title_en}</p>
                  <p className="text-[13px] text-ink-3">{m.provider} · {lang === "am" ? m.cost_am : m.cost_en}</p>
                  <p className="mt-2 border-l-2 border-clay/50 pl-3 text-sm text-ink-2"><b className="font-semibold text-ink">{t.whySuggested}</b> {lang === "am" ? m.why_am : m.why_en}</p>
                </div>
              </div>
            </Card>
          );
        })}
        <Rise className="space-y-3 print:hidden">
          <p className="text-[13px] text-ink-3">{t.noPromise}</p>
          <Button tone="ghost" onClick={() => { setResult(null); setStep(-1); setAnswers({}); }}><RotateCcw className="h-4 w-4" /> {t.startOver}</Button>
        </Rise>
      </Screen>
    );
  }

  return (
    <Screen key="interview">
      <Title eyebrow={t.ebIndependence} lead={t.rebuildIntro}>{t.rebuildTitle}</Title>

      <Rise>
        <button onClick={() => setTab("money")} className="flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-card)] border border-sage/25 bg-sage-soft px-4 py-3.5 text-left">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-sage"><Wallet className="h-5 w-5" /></span>
          <span className="flex-1"><span className="block font-semibold text-ink">{t.moneyRow}</span><span className="block text-[13px] text-ink-2">{t.moneySub}</span></span>
          <ChevronRight className="h-5 w-5 text-ink-3" />
        </button>
      </Rise>

      <Rise>
        <div className="flex items-center justify-between text-[13px] text-ink-3">
          <span>{step + 2} / {total}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-2">
          <motion.div className="h-full origin-left rounded-full bg-sage" animate={{ scaleX: (step + 2) / total }} transition={{ duration: 0.45, ease: EASE_OUT }} />
        </div>
      </Rise>

      <div className="relative min-h-52 overflow-hidden">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={step}
            custom={dir}
            variants={{
              enter: (d: number) => ({ opacity: 0, x: 24 * d }),
              center: { opacity: 1, x: 0, transition: { duration: DUR.enter, ease: EASE_OUT } },
              leave: (d: number) => ({ opacity: 0, x: -16 * d, transition: { duration: DUR.exit } }),
            }}
            initial="enter"
            animate="center"
            exit="leave"
          >
            {step === -1 ? (
              <Field label={t.yourName}>
                <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
              </Field>
            ) : q && (
              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)]">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-plum font-display text-sm font-bold text-white" aria-hidden="true">እ</span>
                  <p className="flex-1 text-[16px] text-ink">{qText}</p>
                  <button onClick={() => speak(qText, lang)} aria-label={t.listen} className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-plum hover:bg-plum-soft">
                    <Volume2 className="h-5 w-5" />
                  </button>
                </div>
                <div className="flex gap-2">
                  <textarea
                    value={answers[q.id] ?? ""}
                    onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                    rows={3}
                    className={`${inputCls} flex-1`}
                    placeholder={listening ? t.listening : t.typeHere}
                    aria-label={qText}
                  />
                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    transition={pressSpring}
                    onClick={mic}
                    aria-label={t.holdToSpeak}
                    aria-pressed={listening}
                    className={`relative grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-full text-white ${listening ? "bg-danger" : "bg-plum"}`}
                  >
                    {listening && (
                      <motion.span className="absolute inset-0 rounded-full bg-danger" animate={{ scale: [1, 1.6], opacity: [0.45, 0] }} transition={{ duration: 1.2, repeat: Infinity }} />
                    )}
                    <Mic className="relative h-5 w-5" />
                  </motion.button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <Rise className="flex gap-2">
        {step > -1 && <Button tone="ghost" onClick={() => go(-1)}><ArrowLeft className="h-4 w-4" /> {t.back}</Button>}
        {step < questions.length - 1 ? (
          <Button onClick={() => go(1)} className="flex-1">{t.next} <ArrowRight className="h-4 w-4" /></Button>
        ) : (
          <Button tone="sage" onClick={build} disabled={busy} className="flex-1"><Sparkles className="h-4 w-4" /> {busy ? t.building : t.buildCV}</Button>
        )}
      </Rise>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-sage">{title}</h3>
      <div className="mt-0.5 text-[15px] text-ink">{children}</div>
    </div>
  );
}
