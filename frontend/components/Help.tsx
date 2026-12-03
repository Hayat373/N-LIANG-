"use client";
import { motion } from "motion/react";
import { BellRing, Check, ChevronRight, KeyRound, ListChecks, Phone, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type SafetyPlan as PlanData, type Service } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { pressSpring } from "@/lib/motion";
import { useStore } from "@/lib/store";
import ServiceCard from "./ServiceCard";
import { Button, Rise, Screen, Title } from "./ui";

export default function Help() {
  const { t, uiLang, abuseTypes, danger, sessionId, plan, setPlan, setTab, circle } = useStore();
  const [avoidPolice, setAvoidPolice] = useState(true);
  const [making, setMaking] = useState(false);
  const [planError, setPlanError] = useState("");

  async function makePlan() {
    setMaking(true);
    setPlanError("");
    try {
      setPlan(await api.safetyPlan(sessionId, uiLang));
    } catch {
      setPlanError(t.error);
    } finally {
      setMaking(false);
    }
  }
  const [services, setServices] = useState<Service[]>([]);

  useEffect(() => {
    api.recommend({ abuse_types: abuseTypes, urgency: danger === "high" ? "high" : "normal", avoid_police: avoidPolice, language: uiLang, limit: 5 })
      .then(setServices)
      .catch(() => {});
  }, [abuseTypes, danger, avoidPolice, uiLang]);

  const checklist = [t.sp_docs, t.sp_place, t.sp_people, t.sp_bag, t.sp_word, t.sp_kitchen];

  const urgent = danger === "high";
  const planBlock = plan ? (
    <PersonalPlan plan={plan} urgent={urgent} />
  ) : (
    <>
      <Rise className={`rounded-[var(--radius-card)] p-4 ${urgent ? "border border-danger/25 bg-danger-soft" : "border border-plum/20 bg-plum-soft"}`}>
        <p className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Sparkles className="h-5 w-5 text-plum" /> {t.planMake}</p>
        <p className="mt-1 text-sm text-ink-2">{t.planMakeHint}</p>
        <Button onClick={makePlan} disabled={making} className="mt-3 w-full"><ListChecks className="h-4 w-4" /> {making ? t.planMaking : t.planMake}</Button>
        {planError && <p className="mt-2 text-sm text-danger">{planError}</p>}
      </Rise>
      <SafetyPlan title={t.safetyPlanTitle} items={checklist} urgent={urgent} />
    </>
  );

  return (
    <Screen>
      {urgent && planBlock}
      <Rise>
        <button
          onClick={() => setTab("safety")}
          className={`flex w-full cursor-pointer items-center gap-3.5 rounded-[var(--radius-card)] border px-4 py-3.5 text-left transition-colors ${circle ? "border-sage/25 bg-sage-soft" : "border-danger/20 bg-danger-soft hover:bg-[#f9dcd8]"}`}
        >
          <BellRing className={`h-6 w-6 shrink-0 ${circle ? "text-sage" : "text-danger"}`} />
          <span className="flex-1">
            <span className="block font-semibold text-ink">{circle ? t.sosOn : t.safetyRow}</span>
            <span className="block text-[13px] text-ink-2">{t.safetySub}</span>
          </span>
          <ChevronRight className="h-4 w-4 text-ink-3" />
        </button>
      </Rise>
      <Title eyebrow={t.ebMatched}>{t.helpTitle}</Title>

      <Rise>
        <Toggle checked={avoidPolice} onChange={setAvoidPolice} label={t.avoidPolice} />
      </Rise>

      {/* key on the filter so the list re-staggers when she changes it */}
      <motion.div key={String(avoidPolice)} initial="initial" animate="animate" variants={{ animate: { transition: { staggerChildren: 0.06 } } }} className="space-y-3">
        {services.map((s) => <ServiceCard key={s.id} s={s} />)}
      </motion.div>

      {!urgent && planBlock}

      <Rise>
        <a href="tel:991" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-danger/20 bg-danger-soft text-sm font-semibold text-danger">
          <Phone className="h-4 w-4" /> {t.emergency}
        </a>
      </Rise>
    </Screen>
  );
}

/** The AI-personalised plan: sections of small, checkable steps. Memory only. */
function PersonalPlan({ plan, urgent }: { plan: PlanData; urgent: boolean }) {
  const { t } = useStore();
  const [done, setDone] = useState<string[]>([]);
  const total = plan.sections.reduce((n, sec) => n + sec.steps.length, 0);
  return (
    <Rise className={`rounded-[var(--radius-card)] p-4 ${urgent ? "border border-danger/25 bg-danger-soft" : "border border-line bg-white shadow-[var(--shadow-card)]"}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
          <ShieldCheck className={`h-5 w-5 ${urgent ? "text-danger" : "text-sage"}`} /> {t.safetyPlanTitle}
        </h2>
        <span className="text-[13px] font-medium text-ink-3">{done.length}/{total}</span>
      </div>
      {plan.personal && (
        <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-plum-soft px-2.5 py-0.5 text-[12px] font-semibold text-plum">
          <Sparkles className="h-3 w-3" /> {t.planPersonal}
        </p>
      )}
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-2">
        <motion.div className="h-full origin-left rounded-full bg-sage" animate={{ scaleX: total ? done.length / total : 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      {plan.sections.map((sec) => (
        <div key={sec.key} className="mt-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-clay">{tr(t, `plan_${sec.key}`)}</h3>
          <ul className="mt-1 space-y-0.5">
            {sec.steps.map((step, i) => {
              const id = `${sec.key}-${i}`;
              const on = done.includes(id);
              return (
                <li key={id}>
                  <button
                    onClick={() => setDone(on ? done.filter((x) => x !== id) : [...done, id])}
                    aria-pressed={on}
                    className="flex w-full cursor-pointer items-start gap-3 rounded-xl px-1 py-1.5 text-left text-sm"
                  >
                    <motion.span
                      animate={{ backgroundColor: on ? "var(--color-sage)" : "#ffffff", borderColor: on ? "var(--color-sage)" : "var(--color-line)" }}
                      transition={{ duration: 0.16 }}
                      className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border-2"
                    >
                      {on && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
                    </motion.span>
                    <span className={on ? "text-ink-3 line-through decoration-ink-3/40" : "text-ink-2"}>{step}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="mt-3 rounded-xl bg-white/70 p-3 text-sm text-ink-2">
        <p className="flex items-center gap-1.5 font-semibold text-ink"><KeyRound className="h-4 w-4 text-plum" /> {t.planCodeWord}</p>
        <p className="mt-0.5">{plan.code_word_tip}</p>
      </div>
      <p className="mt-3 text-sm font-medium text-sage">{plan.encouragement}</p>
      <p className="mt-1 text-[12px] text-ink-3">{t.planNoTrace}</p>
    </Rise>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-left">
      <span className="flex-1 text-sm font-medium text-ink">{label}</span>
      <span className={`flex h-7 w-12 items-center rounded-full p-1 transition-colors duration-200 ${checked ? "justify-end bg-sage" : "justify-start bg-line"}`}>
        <motion.span layout transition={pressSpring} className="h-5 w-5 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}

function SafetyPlan({ title, items, urgent }: { title: string; items: string[]; urgent?: boolean }) {
  const [done, setDone] = useState<number[]>([]);
  return (
    <Rise className={`rounded-[var(--radius-card)] p-4 ${urgent ? "border border-danger/25 bg-danger-soft" : "border border-line bg-white shadow-[var(--shadow-card)]"}`}>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
          <ShieldCheck className={`h-5 w-5 ${urgent ? "text-danger" : "text-sage"}`} /> {title}
        </h2>
        <span className="text-[13px] font-medium text-ink-3">{done.length}/{items.length}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-2">
        <motion.div className="h-full origin-left rounded-full bg-sage" animate={{ scaleX: done.length / items.length }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      <ul className="mt-3 space-y-1">
        {items.map((item, i) => {
          const on = done.includes(i);
          return (
            <li key={item}>
              <button
                onClick={() => setDone(on ? done.filter((x) => x !== i) : [...done, i])}
                aria-pressed={on}
                className="flex w-full cursor-pointer items-start gap-3 rounded-xl px-1 py-2 text-left text-sm"
              >
                <motion.span
                  animate={{ backgroundColor: on ? "var(--color-sage)" : "#ffffff", borderColor: on ? "var(--color-sage)" : "var(--color-line)" }}
                  transition={{ duration: 0.16 }}
                  className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border-2"
                >
                  {on && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
                </motion.span>
                <span className={on ? "text-ink-3 line-through decoration-ink-3/40" : "text-ink-2"}>{item}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Rise>
  );
}
