"use client";
import { motion } from "motion/react";
import { Check, Phone, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type Service } from "@/lib/api";
import { pressSpring } from "@/lib/motion";
import { useStore } from "@/lib/store";
import ServiceCard from "./ServiceCard";
import { Rise, Screen, Title } from "./ui";

export default function Help() {
  const { t, lang, abuseTypes, danger } = useStore();
  const [avoidPolice, setAvoidPolice] = useState(true);
  const [services, setServices] = useState<Service[]>([]);

  useEffect(() => {
    api.recommend({ abuse_types: abuseTypes, urgency: danger === "high" ? "high" : "normal", avoid_police: avoidPolice, language: lang, limit: 5 })
      .then(setServices)
      .catch(() => {});
  }, [abuseTypes, danger, avoidPolice, lang]);

  const plan = [t.sp_docs, t.sp_place, t.sp_people, t.sp_bag, t.sp_word, t.sp_kitchen];

  return (
    <Screen>
      {danger === "high" && <SafetyPlan title={t.safetyPlanTitle} items={plan} urgent />}
      <Title eyebrow={lang === "am" ? "ለአንቺ የተመረጡ" : "Matched for you"}>{t.helpTitle}</Title>

      <Rise>
        <Toggle checked={avoidPolice} onChange={setAvoidPolice} label={t.avoidPolice} />
      </Rise>

      {/* key on the filter so the list re-staggers when she changes it */}
      <motion.div key={String(avoidPolice)} initial="initial" animate="animate" variants={{ animate: { transition: { staggerChildren: 0.06 } } }} className="space-y-3">
        {services.map((s) => <ServiceCard key={s.id} s={s} />)}
      </motion.div>

      {danger !== "high" && <SafetyPlan title={t.safetyPlanTitle} items={plan} />}

      <Rise>
        <a href="tel:991" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-danger/20 bg-danger-soft text-sm font-semibold text-danger">
          <Phone className="h-4 w-4" /> {t.emergency}
        </a>
      </Rise>
    </Screen>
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
