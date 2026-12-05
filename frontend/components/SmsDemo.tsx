"use client";
import { AnimatePresence, motion } from "motion/react";
import { MessageSquareText, Signal, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

export type Msg = { to: string; to_name: string; message: string; at: string; kind?: string };
const RECENT_MS = 15 * 60_000; // the demo phone shows the last 15 minutes, not old rehearsals

/** Linkify the map link so the demo shows a tappable location. */
export function Body({ text }: { text: string }) {
  const parts = text.split(/(https:\/\/maps\.google\.com\/\?q=[\d.,-]+)/);
  return <>{parts.map((p, i) => (p.startsWith("https://") ? <a key={i} href={p} target="_blank" rel="noreferrer" className="break-all text-sky-300 underline">{p}</a> : p))}</>;
}

export default function SmsDemo() {
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/safety/outbox", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((m: Msg[] | null) => { if (alive) setMsgs(m && m.filter((x) => Date.now() - new Date(x.at).getTime() < RECENT_MS)); })
      .catch(() => {});
    load();
    const id = setInterval(load, 1000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  return (
    <main className="grid min-h-dvh place-items-center bg-[#1b1320] p-6">
      <div className="w-full max-w-sm overflow-hidden rounded-[2.4rem] border-[10px] border-black bg-[#111] text-white shadow-2xl">
        <div className="flex items-center justify-between px-6 pt-3 text-[12px] text-white/70">
          <span>Sister&apos;s phone</span>
          <span className="flex items-center gap-1"><Signal className="h-3.5 w-3.5" /> 4G</span>
        </div>
        <div className="flex items-center gap-2 border-b border-white/10 px-5 py-3">
          <MessageSquareText className="h-5 w-5 text-emerald-400" />
          <span className="font-semibold">Messages</span>
        </div>
        <div className="h-[34rem] space-y-3 overflow-y-auto px-4 py-4">
          {msgs === null && (
            <p className="flex items-center gap-2 text-sm text-white/60"><WifiOff className="h-4 w-4" /> Real SMS is on: messages go to real phones, not this demo.</p>
          )}
          {msgs?.length === 0 && <p className="pt-20 text-center text-sm text-white/50">No messages yet. Set up Silent SOS in the app, then use a trigger.</p>}
          <AnimatePresence initial={false}>
            {[...(msgs ?? [])].reverse().map((m) => (
              <motion.div key={m.at + m.to} initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="space-y-1">
                <p className="flex justify-between text-[11px] text-white/50"><span>From NÜLIANG · to {m.to_name || m.to}</span><span>{new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></p>
                <div className={`whitespace-pre-line rounded-2xl rounded-tl-md px-3.5 py-2.5 ${m.kind === "test" || m.kind === "enrol" ? "bg-[#2a2a2e]" : "bg-[#3a1d22]"} text-[14.5px] leading-snug [font-family:var(--font-ethiopic),system-ui]`}>
                  <Body text={m.message} />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
