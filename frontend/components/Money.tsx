"use client";
// Financial management: budget, freedom fund, small-business profit check, short spoken lessons.
// Everything is calculated on the phone and kept in React memory only: nothing is sent or saved.
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Landmark, Lightbulb, PiggyBank, Store, Volume2, Wallet } from "lucide-react";
import { useState } from "react";
import { DUR, EASE_OUT } from "@/lib/motion";
import { speak } from "@/lib/speech";
import { useStore } from "@/lib/store";
import { Button, Card, Rise, Screen, Title } from "./ui";

const EXPENSES = ["exp_rent", "exp_food", "exp_transport", "exp_school", "exp_phone", "exp_debt", "exp_other"] as const;
type Exp = (typeof EXPENSES)[number];
const COLORS: Record<Exp, string> = {
  exp_rent: "bg-plum", exp_food: "bg-sage", exp_transport: "bg-clay", exp_school: "bg-sky-600",
  exp_phone: "bg-amber-500", exp_debt: "bg-danger", exp_other: "bg-ink-3",
};

const n = (v: string) => Math.max(0, Number(v.replace(/[^\d.]/g, "")) || 0);
const birr = (v: number) => Math.round(v).toLocaleString("en-US");

function MoneyInput({ label, value, onChange, suffix }: { label: string; value: string; onChange: (v: string) => void; suffix?: string }) {
  return (
    <label className="flex items-center gap-3">
      <span className="flex-1 text-[14px] text-ink-2">{label}</span>
      <span className="flex w-36 items-center rounded-2xl border border-line bg-white focus-within:border-plum focus-within:ring-4 focus-within:ring-plum/10">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, "").slice(0, 9))}
          inputMode="numeric"
          placeholder="0"
          className="w-full min-w-0 rounded-2xl bg-transparent px-3 py-2.5 text-right font-mono text-[16px] text-ink focus:outline-none"
        />
        {suffix && <span className="pr-3 text-[12px] text-ink-3">{suffix}</span>}
      </span>
    </label>
  );
}

export default function Money() {
  const { t } = useStore();
  return (
    <Screen>
      <Title eyebrow={t.ebIndependence} lead={t.moneyIntro}>{t.moneyTitle}</Title>
      <Budget />
      <Lessons />
    </Screen>
  );
}

function Budget() {
  const { t, setTab } = useStore();
  const [income, setIncome] = useState("");
  const [exp, setExp] = useState<Record<Exp, string>>(() => Object.fromEntries(EXPENSES.map((k) => [k, ""])) as Record<Exp, string>);
  const inc = n(income);
  const vals = Object.fromEntries(EXPENSES.map((k) => [k, n(exp[k])])) as Record<Exp, number>;
  const out = EXPENSES.reduce((s, k) => s + vals[k], 0);
  const left = inc - out;

  const tips: string[] = [];
  if (inc === 0 && out > 0) tips.push(t.tipNoIncome);
  if (inc > 0 && left < 0) tips.push(t.tipShortfall);
  if (inc > 0 && vals.exp_rent / inc > 0.4) tips.push(t.tipRentHigh);
  if (inc > 0 && vals.exp_debt / inc > 0.2) tips.push(t.tipDebtHigh);
  if (inc > 0 && left >= 0) tips.push(t.tipSave.replace("{amount}", birr(inc * 0.1)));

  // freedom fund suggestion: 2 months of essentials
  const essentials = vals.exp_rent + vals.exp_food + vals.exp_transport + vals.exp_school + vals.exp_phone;
  const suggested = Math.round((essentials * 2) / 100) * 100;

  return (
    <>
      <Card>
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Wallet className="h-5 w-5 text-plum" /> {t.budgetTitle}</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">{t.birr} · {t.perMonth}</p>
        <div className="mt-3 space-y-2">
          <MoneyInput label={t.incomeLabel} value={income} onChange={setIncome} />
          <div className="my-2 h-px bg-line" />
          {EXPENSES.map((k) => (
            <div key={k} className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${COLORS[k]}`} />
              <div className="flex-1"><MoneyInput label={t[k]} value={exp[k]} onChange={(v) => setExp({ ...exp, [k]: v })} /></div>
            </div>
          ))}
        </div>

        {(inc > 0 || out > 0) && (
          <div className="mt-4 rounded-2xl bg-paper px-4 py-3">
            <div className="flex h-3 overflow-hidden rounded-full bg-paper-2" role="img" aria-label={`${t.moneyOut} ${birr(out)} / ${birr(inc)}`}>
              {EXPENSES.filter((k) => vals[k] > 0).map((k) => (
                <motion.span key={k} className={COLORS[k]} initial={false} animate={{ width: `${(vals[k] / Math.max(inc, out)) * 100}%` }} transition={{ duration: DUR.ui, ease: EASE_OUT }} />
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              <div><p className="text-[12px] text-ink-3">{t.moneyOut}</p><p className="font-mono text-xl font-bold text-ink">{birr(out)}</p></div>
              <div>
                <p className="text-[12px] text-ink-3">{left >= 0 ? t.moneyLeft : t.moneyShort}</p>
                <p className={`font-mono text-xl font-bold ${left >= 0 ? "text-sage" : "text-danger"}`}>{birr(Math.abs(left))}</p>
              </div>
            </div>
          </div>
        )}

        {tips.length > 0 && (
          <div className="mt-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-ink"><Lightbulb className="h-4 w-4 text-clay" /> {t.tipsTitle}</p>
            <ul className="mt-1.5 space-y-1.5">
              {tips.map((tip) => <li key={tip} className="rounded-xl bg-clay-soft px-3 py-2 text-[13.5px] text-ink-2">{tip}</li>)}
            </ul>
            {tips.includes(t.tipNoIncome) && (
              <Button tone="ghost" onClick={() => setTab("ehit")} className="mt-2 w-full text-sm">{t.navEhit}</Button>
            )}
          </div>
        )}
      </Card>

      <Fund suggested={suggested} />
      <Business />
    </>
  );
}

function Fund({ suggested }: { suggested: number }) {
  const { t } = useStore();
  const [goal, setGoal] = useState("");
  const [weekly, setWeekly] = useState("");
  const [today] = useState(() => Date.now());
  const g = goal === "" ? suggested : n(goal);
  const w = n(weekly);
  const weeks = w > 0 && g > 0 ? Math.ceil(g / w) : 0;
  const date = weeks ? new Date(today + weeks * 7 * 86_400_000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
  return (
    <Card>
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><PiggyBank className="h-5 w-5 text-sage" /> {t.fundTitle}</h2>
      <p className="mt-1 text-sm text-ink-2">{t.fundIntro}</p>
      <div className="mt-3 space-y-2">
        <MoneyInput label={t.fundGoal} value={goal === "" && suggested ? String(suggested) : goal} onChange={setGoal} suffix={t.birr} />
        <MoneyInput label={`${t.fundSave} (${t.perWeek})`} value={weekly} onChange={setWeekly} suffix={t.birr} />
      </div>
      {g > 0 && (
        <div className="mt-3 rounded-2xl bg-sage-soft px-4 py-3">
          {weeks ? (
            <p className="text-[14px] text-ink-2">{t.fundWeeks.replace("{weeks}", String(weeks)).replace("{date}", date)}</p>
          ) : (
            <p className="text-[14px] text-ink-2">{t.fundNoSave}</p>
          )}
        </div>
      )}
      <p className="mt-3 text-[12.5px] text-ink-3">{t.fundSafe}</p>
      <div className="mt-3 flex gap-3 rounded-2xl border border-sage/25 bg-sage-soft px-4 py-3">
        <Landmark className="mt-0.5 h-5 w-5 shrink-0 text-sage" />
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-sage">Enat Bank · እናት ባንክ</p>
          <p className="mt-0.5 text-[14px] font-semibold text-ink">{t.enatTitle}</p>
          <p className="mt-0.5 text-[13.5px] text-ink-2">{t.enatBody}</p>
        </div>
      </div>
    </Card>
  );
}

function Business() {
  const { t } = useStore();
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [qty, setQty] = useState("");
  const [fixed, setFixed] = useState("");
  const p = n(price), c = n(cost), q = n(qty), f = n(fixed);
  const margin = p - c;
  const week = margin * q - f;
  const breakeven = margin > 0 ? Math.ceil(f / margin) : 0;
  const filled = p > 0 && c > 0;
  return (
    <Card>
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Store className="h-5 w-5 text-clay" /> {t.bizTitle}</h2>
      <p className="mt-1 text-sm text-ink-2">{t.bizIntro}</p>
      <div className="mt-3 space-y-2">
        <MoneyInput label={t.bizPrice} value={price} onChange={setPrice} suffix={t.birr} />
        <MoneyInput label={t.bizCost} value={cost} onChange={setCost} suffix={t.birr} />
        <MoneyInput label={t.bizQty} value={qty} onChange={setQty} />
        <MoneyInput label={t.bizFixed} value={fixed} onChange={setFixed} suffix={t.birr} />
      </div>
      {filled && (
        <div className="mt-3 rounded-2xl bg-paper px-4 py-3">
          {margin <= 0 ? (
            <p className="text-[14px] font-medium text-danger">{t.bizLoss}</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 text-center">
                <div><p className="text-[12px] text-ink-3">{t.bizProfitWeek}</p><p className={`font-mono text-xl font-bold ${week >= 0 ? "text-sage" : "text-danger"}`}>{week < 0 ? "−" : ""}{birr(Math.abs(week))}</p></div>
                <div><p className="text-[12px] text-ink-3">{t.bizProfitMonth}</p><p className={`font-mono text-xl font-bold ${week >= 0 ? "text-sage" : "text-danger"}`}>{week < 0 ? "−" : ""}{birr(Math.abs(week * 52 / 12))}</p></div>
              </div>
              {f > 0 && <p className="mt-2 text-[13.5px] text-ink-2">{t.bizBreakeven.replace("{n}", String(breakeven))}</p>}
            </>
          )}
        </div>
      )}
    </Card>
  );
}

function Lessons() {
  const { t, uiLang } = useStore();
  const [open, setOpen] = useState<number | null>(null);
  const lessons = [
    [t.lesson1T, t.lesson1B], [t.lesson2T, t.lesson2B], [t.lesson3T, t.lesson3B], [t.lesson4T, t.lesson4B], [t.lesson5T, t.lesson5B],
  ];
  return (
    <Rise>
      <h2 className="px-1 font-display text-lg font-semibold text-ink">{t.lessonsTitle}</h2>
      <div className="mt-2 divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-white">
        {lessons.map(([title, body], i) => (
          <div key={i}>
            <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-plum-soft font-mono text-[13px] font-bold text-plum">{i + 1}</span>
              <span className="flex-1 font-semibold text-ink">{title}</span>
              <ChevronDown className={`h-4 w-4 text-ink-3 transition-transform ${open === i ? "rotate-180" : ""}`} />
            </button>
            <AnimatePresence initial={false}>
              {open === i && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1, transition: { duration: DUR.ui, ease: EASE_OUT } }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="px-4 pb-4">
                    <p className="text-[14.5px] leading-relaxed text-ink-2">{body}</p>
                    <Button tone="ghost" onClick={() => speak(`${title}. ${body}`, uiLang)} className="mt-2 min-h-10 text-sm"><Volume2 className="h-4 w-4" /> {t.listen}</Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </Rise>
  );
}
