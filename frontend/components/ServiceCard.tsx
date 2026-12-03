"use client";
import { Clock, MapPin, Phone, ShieldCheck } from "lucide-react";
import { loc } from "@/lib/localize";
import type { Service } from "@/lib/api";
import { useStore } from "@/lib/store";
import { Card, Pill } from "./ui";

export default function ServiceCard({ s }: { s: Service }) {
  const { t, lang } = useStore();
  const am = lang === "am";
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <p className="font-display text-[17px] font-semibold leading-snug text-ink">{am ? s.name_am : s.name_en}</p>
        {!s.involves_police && <Pill tone="sage"><ShieldCheck className="h-3 w-3" /> {am ? "ያለ ፖሊስ" : "No police"}</Pill>}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink-3">
        <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{loc(s.area, am ? "am" : "en")}</span>
        <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{am ? s.hours_am : s.hours_en}</span>
      </div>
      <p className="mt-2.5 rounded-xl bg-clay-soft px-3 py-2 text-sm text-ink-2">
        <b className="font-semibold text-ink">{t.whySuggested}</b> {am ? s.why_am : s.why_en}
      </p>
      {/^\d+$/.test(s.contact) ? (
        <a href={`tel:${s.contact}`} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-2xl bg-danger px-4 font-bold text-white">
          <Phone className="h-4 w-4" /> {s.contact}
        </a>
      ) : (
        <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-ink-3"><Phone className="h-3.5 w-3.5" /> {loc(s.contact, am ? "am" : "en")}</p>
      )}
      {!s.verified && <p className="mt-2 text-[12px] text-clay">{t.sampleData}</p>}
    </Card>
  );
}
