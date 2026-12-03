"use client";
// Case-worker dashboard: the professional side of NÜLIANG.
// Only cases she chose to share with a case worker appear here, most urgent first.
// Every action is written into the case's tamper-evident history, which she can see.
import { AnimatePresence, motion } from "motion/react";
import {
  BellRing, CheckCircle2, FileDown, Fingerprint, LogOut, MapPin, Phone, PhoneCall, RefreshCw, ShieldAlert,
  ShieldCheck, TriangleAlert, UserRound,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { DUR, EASE_OUT } from "@/lib/motion";
import { Button, inputCls, Pill } from "./ui";

type Row = {
  reference: string; path: string; status: string; urgency: string; created_at: string; risk_level: string;
  signals: string[]; abuse_types: string[]; evidence_count: number; has_contact: boolean; summary: string;
};
type Signal = { code: string; quote: string; label_en?: string; severe?: boolean; source?: string };
type Detail = {
  reference: string; path: string; status: string; urgency: string; created_at: string;
  report: Record<string, unknown> & { risk?: { level: string; signals: Signal[] }; abuse_types?: string[]; summary_en?: string; immediate_danger?: boolean };
  contact: { phone: string; safe_times: string; voicemail_ok: boolean; sms_ok: boolean; if_someone_else_answers: string } | null;
  history: { kind: string; detail: string; at: string; hash: string }[]; history_intact: boolean;
  evidence: {
    id: number; category: string; labels: string[]; sha256: string; content_type: string; uploaded_at: string;
    summary_am: string; summary_en: string; extracted_text: string; analysed_by: string;
    details: { injuries?: { body_area: string; appearance: string; approx_size: string }[] };
  }[];
};
type Alert = { id: number; trigger: string; at: string; handled: boolean; name: string; phone: string; location: string | null; contacts_alerted: number };

const FIELDS: [string, string][] = [
  ["what_happened", "What happened"], ["when", "When"], ["where", "Where"], ["who", "Who caused harm"],
  ["witnesses", "Witnesses"], ["harm", "Harm / injuries"], ["what_she_wants", "What she wants"],
];
const TRIGGER: Record<string, string> = {
  code_word: "Code word in chat", tap: "Silent tap", calculator: "Calculator SOS", checkin_missed: "Missed check-in",
};
const STATUSES = [["in_review", "In review"], ["contacted", "Contacted"], ["referred", "Referred"], ["closed", "Closed"]] as const;
const RISK_TONE: Record<string, "danger" | "clay" | "neutral"> = { severe: "danger", elevated: "clay", watch: "clay", none: "neutral" };
const PATH: Record<string, string> = { informal: "Support only", workplace: "Workplace / HR", police: "Police report" };

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} days ago`;
}

export default function Worker() {
  const [token, setToken] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  if (!token) return <Login onToken={(tk, d) => { setToken(tk); setDemo(d); }} />;
  return <Dashboard token={token} demo={demo} onSignOut={() => setToken(null)} />;
}

function Login({ onToken }: { onToken: (t: string, demo: boolean) => void }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    const res = await fetch("/api/worker/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ passcode: code }) });
    if (!res.ok) { setErr("Wrong passcode."); return; }
    const r = await res.json();
    onToken(r.token, r.demo);
  }
  return (
    <main className="grid min-h-dvh place-items-center bg-paper-2 p-6">
      <form onSubmit={go} className="w-full max-w-sm space-y-4 rounded-[1.6rem] border border-line bg-white p-6 shadow-[var(--shadow-lift)]">
        <div>
          <p className="font-display text-2xl font-bold text-plum">NÜLIANG</p>
          <p className="text-sm text-ink-2">Case-worker dashboard · የጉዳይ ሠራተኛ ዳሽቦርድ</p>
        </div>
        <input value={code} onChange={(e) => setCode(e.target.value)} type="password" placeholder="Staff passcode" className={inputCls} autoFocus />
        {err && <p className="text-sm text-danger">{err}</p>}
        <Button type="submit" disabled={!code} className="w-full">Sign in</Button>
        <p className="text-[12px] text-ink-3">You only see cases that survivors chose to share with a case worker. Every action you take is recorded in the case history she can see.</p>
      </form>
    </main>
  );
}

function Dashboard({ token, demo, onSignOut }: { token: string; demo: boolean; onSignOut: () => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [sms, setSms] = useState<"live" | "demo">("demo");

  const get = useCallback(async <T,>(path: string, init?: RequestInit): Promise<T> => {
    const res = await fetch(`/api/worker${path}`, { cache: "no-store", ...init, headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}` } });
    if (res.status === 401) { onSignOut(); throw new Error("401"); }
    if (!res.ok) throw new Error(String(res.status));
    return (res.headers.get("content-type") ?? "").includes("json") ? res.json() : (res as unknown as T);
  }, [token, onSignOut]);

  const refresh = useCallback(() => {
    get<Row[]>("/cases").then(setRows).catch(() => {});
    get<Alert[]>("/alerts").then(setAlerts).catch(() => {});
  }, [get]);

  useEffect(() => {
    refresh();
    get<{ sms: "live" | "demo" }>("/info").then((i) => setSms(i.sms)).catch(() => {});
    const id = setInterval(refresh, 10_000);  // SOS alerts must show up quickly
    return () => clearInterval(id);
  }, [refresh, get]);

  const open = alerts.filter((a) => !a.handled);

  return (
    <div className="min-h-dvh bg-paper-2">
      <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-3">
          <span className="font-display text-xl font-bold text-plum">NÜLIANG</span>
          <span className="text-sm text-ink-3">Case workers</span>
          <span className="flex-1" />
          {demo && <Pill tone="clay">demo passcode</Pill>}
          <Pill tone={sms === "live" ? "sage" : "neutral"}>SMS: {sms}</Pill>
          <button onClick={refresh} className="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-ink-3 hover:bg-paper-2" aria-label="Refresh"><RefreshCw className="h-4 w-4" /></button>
          <button onClick={onSignOut} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm text-ink-2 hover:bg-paper-2"><LogOut className="h-4 w-4" /> Sign out</button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-5 py-5">
        <AnimatePresence>
          {open.length > 0 && (
            <motion.section initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-2" aria-live="assertive">
              {open.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-danger/30 bg-danger-soft px-4 py-3">
                  <motion.span animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 1.2, repeat: Infinity }}><BellRing className="h-5 w-5 text-danger" /></motion.span>
                  <div className="min-w-[14rem] flex-1">
                    <p className="font-semibold text-danger">Silent SOS · {a.name || "Survivor"} · {TRIGGER[a.trigger] ?? a.trigger}</p>
                    <p className="text-[13px] text-ink-2">{ago(a.at)} · {a.contacts_alerted} trusted {a.contacts_alerted === 1 ? "person" : "people"} texted</p>
                  </div>
                  {a.location && <a href={a.location} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded-2xl border border-danger/30 bg-white px-3 text-sm font-semibold text-danger"><MapPin className="h-4 w-4" /> Location</a>}
                  {a.phone && <a href={`tel:${a.phone}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-2xl bg-danger px-3 text-sm font-bold text-white"><Phone className="h-4 w-4" /> {a.phone}</a>}
                  <Button tone="ghost" className="min-h-10 bg-white text-sm" onClick={async () => { await get(`/alerts/${a.id}/handled`, { method: "POST" }).catch(() => {}); refresh(); }}>Mark handled</Button>
                </div>
              ))}
            </motion.section>
          )}
        </AnimatePresence>

        <div className="grid gap-5 lg:grid-cols-[22rem_1fr]">
          <section aria-label="Queue" className="space-y-2.5">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink-3">Queue · most urgent first · {rows.length}</h2>
            {rows.length === 0 && <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-3">No shared cases yet.</p>}
            {rows.map((r) => (
              <button
                key={r.reference}
                onClick={() => setSelected(r.reference)}
                className={`w-full cursor-pointer rounded-[var(--radius-card)] border bg-white p-3.5 text-left shadow-[var(--shadow-card)] transition-colors ${selected === r.reference ? "border-plum ring-2 ring-plum/15" : "border-line hover:border-plum/40"} ${r.status === "closed" ? "opacity-60" : ""}`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-ink">{r.reference}</span>
                  <span className="flex-1" />
                  {r.urgency === "high" && <Pill tone="danger">Urgent</Pill>}
                  <Pill tone={RISK_TONE[r.risk_level] ?? "neutral"}>risk: {r.risk_level}</Pill>
                </div>
                {r.signals.length > 0 && <p className="mt-1.5 text-[12.5px] font-medium text-danger">{r.signals.join(" · ")}</p>}
                <p className="mt-1 line-clamp-2 text-[13px] text-ink-2">{r.summary || "—"}</p>
                <p className="mt-1.5 text-[12px] text-ink-3">{PATH[r.path] ?? r.path} · {r.status.replace("_", " ")} · {r.evidence_count} evidence · {ago(r.created_at)}{r.has_contact ? " · safe contact" : ""}</p>
              </button>
            ))}
          </section>

          <section aria-label="Case detail">
            {selected ? <CaseDetail key={selected} reference={selected} get={get} token={token} onChanged={refresh} /> : (
              <div className="grid h-full min-h-64 place-items-center rounded-[var(--radius-card)] border border-dashed border-line text-sm text-ink-3">Select a case from the queue.</div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

type Get = <T>(path: string, init?: RequestInit) => Promise<T>;

function CaseDetail({ reference, get, token, onChanged }: { reference: string; get: Get; token: string; onChanged: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [calling, setCalling] = useState(false);
  const [note, setNote] = useState("");
  const load = useCallback(() => { get<Detail>(`/cases/${reference}`).then(setD).catch(() => {}); }, [get, reference]);
  useEffect(load, [load]);
  if (!d) return <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-white" />;

  const risk = d.report.risk;
  async function setStatus(status: string) {
    await get(`/cases/${reference}/status`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status, note }) }).catch(() => {});
    setNote("");
    load();
    onChanged();
  }
  async function pack() {
    const res = await fetch(`/api/worker/cases/${reference}/pack`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return;
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `evidence-pack-${reference}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    load();
  }

  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { duration: DUR.ui, ease: EASE_OUT } }} className="space-y-4">
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-mono text-xl font-bold text-ink">{d.reference}</h2>
          {d.urgency === "high" && <Pill tone="danger">Urgent</Pill>}
          {risk && <Pill tone={RISK_TONE[risk.level] ?? "neutral"}>risk: {risk.level}</Pill>}
          <Pill tone="plum">{PATH[d.path] ?? d.path}</Pill>
          <Pill>{d.status.replace("_", " ")}</Pill>
          <span className="text-[13px] text-ink-3">· submitted {ago(d.created_at)}</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {d.contact ? (
            <Button tone="sage" onClick={() => setCalling(true)}><PhoneCall className="h-4 w-4" /> Call her safely</Button>
          ) : (
            <p className="flex items-center gap-1.5 rounded-2xl bg-paper px-3 py-2 text-sm text-ink-3"><UserRound className="h-4 w-4" /> She did not share a phone number. She can follow the case with her reference and PIN.</p>
          )}
          <Button tone="soft" onClick={pack}><FileDown className="h-4 w-4" /> Evidence pack (PDF)</Button>
        </div>
        <AnimatePresence>{calling && d.contact && <CallPanel contact={d.contact} onCall={async () => { await get(`/cases/${reference}/call`, { method: "POST" }).catch(() => {}); load(); }} onClose={() => setCalling(false)} />}</AnimatePresence>
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-3">Update status (she sees this in “Track my case”)</p>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the history" className={`${inputCls} mt-2 py-2 text-sm`} maxLength={300} />
          <div className="mt-2 flex flex-wrap gap-2">
            {STATUSES.map(([k, label]) => (
              <Button key={k} tone={d.status === k ? "primary" : "ghost"} onClick={() => setStatus(k)} className="min-h-10 text-sm">{label}</Button>
            ))}
          </div>
        </div>
      </div>

      {risk && risk.signals.length > 0 && (
        <div className="rounded-[var(--radius-card)] border border-danger/25 bg-white p-5 shadow-[var(--shadow-card)]">
          <h3 className="flex items-center gap-2 font-semibold text-ink"><ShieldAlert className="h-5 w-5 text-danger" /> Warning signs — and the words that raised them</h3>
          <ul className="mt-3 space-y-2.5">
            {risk.signals.map((s) => (
              <li key={s.code}>
                <p className="flex items-center gap-1.5 font-semibold text-ink"><span className={`h-2 w-2 rounded-full ${s.severe ? "bg-danger" : "bg-clay"}`} />{s.label_en ?? s.code}</p>
                <p className="ml-3.5 border-l-2 border-line pl-2.5 text-[14px] italic text-ink-2">“{s.quote}”</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-ink-3">Adapted from Campbell&apos;s Danger Assessment. Signals support your judgement; they are not a prediction.</p>
        </div>
      )}

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-[var(--shadow-card)]">
        <h3 className="font-semibold text-ink">Her report (her own words)</h3>
        {d.report.immediate_danger && <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-danger"><TriangleAlert className="h-4 w-4" /> She may be in immediate danger.</p>}
        {d.report.summary_en && <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-sm text-ink-2">{d.report.summary_en}</p>}
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {FIELDS.map(([k, label]) => {
            const v = String(d.report[k] ?? "").trim();
            return v ? (
              <div key={k} className={k === "what_happened" ? "sm:col-span-2" : ""}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-ink-3">{label}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap text-[15px] text-ink">{v}</dd>
              </div>
            ) : null;
          })}
        </dl>
      </div>

      {d.evidence.length > 0 && (
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-[var(--shadow-card)]">
          <h3 className="font-semibold text-ink">Evidence · {d.evidence.length}</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {d.evidence.map((e) => <EvidenceCard key={e.id} e={e} reference={reference} token={token} get={get} />)}
          </div>
        </div>
      )}

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-[var(--shadow-card)]">
        <h3 className="flex items-center gap-2 font-semibold text-ink">
          History
          <span className={`inline-flex items-center gap-1 text-sm ${d.history_intact ? "text-sage" : "text-danger"}`}>
            {d.history_intact ? <ShieldCheck className="h-4 w-4" /> : <TriangleAlert className="h-4 w-4" />}
            {d.history_intact ? "hash chain intact" : "history was altered"}
          </span>
        </h3>
        <ol className="mt-3 space-y-2">
          {d.history.map((h) => (
            <li key={h.hash} className="flex gap-3 text-sm">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sage" />
              <span className="flex-1">
                <b className="font-semibold text-ink">{h.kind.replaceAll("_", " ")}</b>
                {h.detail && <span className="text-ink-2"> — {h.detail}</span>}
                <span className="block font-mono text-[11px] text-ink-3">{new Date(h.at).toLocaleString()} · {h.hash.slice(0, 16)}…</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </motion.div>
  );
}

/** Safety rules come BEFORE the number: calling the wrong way can put her in danger. */
function CallPanel({ contact, onCall, onClose }: { contact: NonNullable<Detail["contact"]>; onCall: () => void; onClose: () => void }) {
  const [ready, setReady] = useState(false);
  return (
    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
      <div className="mt-4 space-y-2 rounded-2xl border border-sage/30 bg-sage-soft p-4 text-sm text-ink">
        <p className="font-semibold">Before you call</p>
        <ul className="list-disc space-y-1 pl-5 text-ink-2">
          <li>Safe times: <b className="text-ink">{contact.safe_times || "not given — keep the call short and neutral"}</b></li>
          <li>Voice message: <b className={contact.voicemail_ok ? "text-sage" : "text-danger"}>{contact.voicemail_ok ? "allowed" : "do NOT leave a voice message"}</b></li>
          <li>Text message: <b className={contact.sms_ok ? "text-sage" : "text-danger"}>{contact.sms_ok ? "allowed" : "do NOT send texts"}</b></li>
          <li>If someone else answers, say: <b className="text-ink">{contact.if_someone_else_answers || "a neutral reason (e.g. a clinic follow-up) — never mention NÜLIANG or abuse"}</b></li>
          <li>First ask: “Is this a good time to talk? Answer yes or no.”</li>
        </ul>
        <label className="flex cursor-pointer items-center gap-2 pt-1 font-medium"><input type="checkbox" className="h-4 w-4 accent-[var(--color-sage)]" checked={ready} onChange={(e) => setReady(e.target.checked)} /> I have read these instructions</label>
        <div className="flex gap-2 pt-1">
          {ready ? (
            <a href={`tel:${contact.phone}`} onClick={onCall} className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-sage px-4 font-bold text-white"><Phone className="h-4 w-4" /> {contact.phone}</a>
          ) : (
            <span className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-white px-4 font-mono text-ink-3">•••• •••• ••</span>
          )}
          <Button tone="ghost" onClick={onClose} className="bg-white text-sm">Close</Button>
        </div>
      </div>
    </motion.div>
  );
}

function EvidenceCard({ e, reference, token, get }: { e: Detail["evidence"][number]; reference: string; token: string; get: Get }) {
  const [src, setSrc] = useState<string | null>(null);
  const [intact, setIntact] = useState<boolean | null>(null);
  useEffect(() => {
    if (!e.content_type.startsWith("image/")) return;
    let url: string | null = null;
    fetch(`/api/worker/cases/${reference}/evidence/${e.id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => { if (b) { url = URL.createObjectURL(b); setSrc(url); } })
      .catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [e.id, e.content_type, reference, token]);
  const injuries = e.details?.injuries ?? [];
  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      {/* eslint-disable-next-line @next/next/no-img-element -- authenticated blob, location data already stripped */}
      {src && <img src={src} alt={e.category} className="max-h-56 w-full bg-paper object-contain" />}
      <div className="space-y-1.5 p-3 text-sm">
        <div className="flex flex-wrap gap-1.5">
          <Pill tone="plum">{e.category.replaceAll("_", " ")}</Pill>
          {e.labels.filter((l) => l !== "none").map((l) => <Pill key={l} tone="danger">{l.replaceAll("_", " ")}</Pill>)}
        </div>
        <p className="text-[12px] text-ink-3">sealed {new Date(e.uploaded_at).toLocaleString()}{e.analysed_by === "ai" ? " · described by AI" : ""}</p>
        {(e.summary_en || e.summary_am) && <p className="text-ink-2">{e.summary_en || e.summary_am}</p>}
        {injuries.length > 0 && (
          <ul className="list-disc pl-5 text-[13px] text-ink-2">
            {injuries.map((i, k) => <li key={k}><b className="text-ink">{i.body_area}</b>: {i.appearance} ({i.approx_size})</li>)}
          </ul>
        )}
        {e.extracted_text && <p className="max-h-24 overflow-y-auto whitespace-pre-wrap rounded-lg bg-paper px-2 py-1 text-[12.5px]">{e.extracted_text}</p>}
        <div className="flex items-center gap-2 pt-1">
          <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink-3" title={e.sha256}><Fingerprint className="mr-1 inline h-3 w-3" />{e.sha256}</span>
          <button
            onClick={() => get<{ intact: boolean }>(`/cases/${reference}/evidence/${e.id}/verify`).then((r) => setIntact(r.intact)).catch(() => {})}
            className={`inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold ${intact === null ? "bg-paper-2 text-ink-2" : intact ? "bg-sage-soft text-sage" : "bg-danger-soft text-danger"}`}
          >
            {intact === null ? "Verify" : intact ? <><CheckCircle2 className="h-3.5 w-3.5" /> Unchanged</> : <><TriangleAlert className="h-3.5 w-3.5" /> Changed!</>}
          </button>
        </div>
      </div>
    </div>
  );
}
