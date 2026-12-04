"use client";
import { AnimatePresence, motion } from "motion/react";
import { MessageSquareText, Signal, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

export type Msg = { to: string; to_name: string; message: string; at: string };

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
      .then((m) => { if (alive) setMsgs(m); })
      .catch(() => {});
    load();
    const id = setInterval(load, 2000);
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
                <p className="text-[11px] text-white/50">to {m.to_name || m.to} · {new Date(m.at).toLocaleTimeString()}</p>
                <div className="rounded-2xl rounded-tl-md bg-[#2a2a2e] px-3.5 py-2.5 text-[14.5px] leading-snug [font-family:var(--font-ethiopic),system-ui]">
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
