"use client";
// Demo of the USSD channel: a basic feature phone talking to the same backend
// through the standard USSD gateway protocol (CON = continue, END = finish).
import { Delete, Phone, PhoneOff, Signal, Smartphone, WifiOff } from "lucide-react";
import { useRef, useState } from "react";
import { DICTS, LANGS, type Lang } from "@/lib/i18n";

const DEMO_CODE = "*855#"; // placeholder short code for the demo, not a live service
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];

type Stage = "dial" | "session" | "ended";

function newSessionId(): string {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** Standalone at /phone (with its own language switch), or `embedded` inside the app,
 * reached from Home, so nobody has to type a URL on her phone. */
export default function PhoneSim({ embedded = false, lang: appLang }: { embedded?: boolean; lang?: Lang }) {
  const [ownLang, setOwnLang] = useState<Lang>("am");
  const lang = appLang ?? ownLang;
  const t = DICTS[lang];
  const [stage, setStage] = useState<Stage>("dial");
  const [dialed, setDialed] = useState("");
  const [screen, setScreen] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const segments = useRef<string[]>([]);
  const sessionId = useRef("");

  async function ussd(text: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/ussd", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ sessionId: sessionId.current, serviceCode: DEMO_CODE, phoneNumber: "", text }),
      });
      const body = await res.text();
      const end = body.startsWith("END");
      setScreen(body.replace(/^(CON|END)\s?/, ""));
      setStage(end ? "ended" : "session");
    } catch {
      setScreen(t.serverDown);
      setStage("ended");
    } finally {
      setBusy(false);
    }
  }

  function call() {
    if (stage === "dial") {
      if (dialed !== DEMO_CODE) { setDialed(DEMO_CODE); return; }
      sessionId.current = newSessionId();
      segments.current = [];
      ussd("");
      return;
    }
    if (stage === "session" && input.trim()) {
      segments.current = [...segments.current, input.trim().replace(/\*/g, " ")];
      setInput("");
      ussd(segments.current.join("*"));
    }
  }

  function hangUp() {
    setStage("dial");
    setDialed("");
    setScreen("");
    setInput("");
    segments.current = [];
  }

  function press(k: string) {
    if (stage === "dial") setDialed((d) => d + k);
    else if (stage === "session") setInput((v) => v + k);
  }

  function backspace() {
    if (stage === "dial") setDialed((d) => d.slice(0, -1));
    else setInput((v) => v.slice(0, -1));
  }

  return (
    <div className={embedded ? "flex flex-col items-center gap-6 rounded-[var(--radius-card)] bg-[#1b1320] px-4 py-6" : "flex min-h-dvh flex-col items-center justify-center gap-8 bg-[#1b1320] px-4 py-10 lg:flex-row lg:gap-16"}>
      <div className="w-[300px] rounded-[2.6rem] bg-gradient-to-b from-[#3a3a3f] to-[#202024] p-5 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)] ring-1 ring-white/10">
        <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-black/50" />
        {/* LCD */}
        <div className="flex h-[260px] flex-col rounded-xl bg-[#b9c9a3] p-3 font-sans text-[#1d2a12] shadow-inner">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
            <span className="flex items-center gap-1"><Signal className="h-3 w-3" /> 2G</span>
            <span className="flex items-center gap-1"><WifiOff className="h-3 w-3" /> {t.phoneNoData}</span>
          </div>
          <div className="flex-1 overflow-y-auto whitespace-pre-wrap text-[14px] leading-snug" aria-live="polite">
            {stage === "dial" && (
              <p className="pt-16 text-center text-2xl font-bold tracking-wider">{dialed || " "}</p>
            )}
            {stage !== "dial" && (busy ? <p className="animate-pulse">USSD…</p> : <p>{screen}</p>)}
          </div>
          {stage === "session" && (
            <form onSubmit={(e) => { e.preventDefault(); call(); }} className="mt-1.5">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                autoFocus
                aria-label="Reply"
                className="w-full rounded border border-[#1d2a12]/40 bg-[#cfdcbb] px-2 py-1 text-[14px] text-[#1d2a12] focus:outline-none"
              />
            </form>
          )}
        </div>
        {/* soft keys */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button onClick={call} disabled={busy} aria-label="Call / Send" className="grid h-11 cursor-pointer place-items-center rounded-full bg-[#2f7d4f] text-white disabled:opacity-50">
            <Phone className="h-5 w-5" />
          </button>
          <button onClick={backspace} aria-label="Delete" className="grid h-11 cursor-pointer place-items-center rounded-full bg-white/10 text-white">
            <Delete className="h-5 w-5" />
          </button>
          <button onClick={hangUp} aria-label="Hang up" className="grid h-11 cursor-pointer place-items-center rounded-full bg-[#b42318] text-white">
            <PhoneOff className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {KEYS.map((k) => (
            <button key={k} onClick={() => press(k)} className="h-11 cursor-pointer rounded-2xl bg-white/10 text-lg font-semibold text-white hover:bg-white/15 active:bg-white/25">
              {k}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-sm text-white/85">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#e0a96d]"><Smartphone className="h-4 w-4" /> NÜLIANG · USSD</p>
        <h1 className={`mt-2 font-semibold leading-tight text-white ${embedded ? "text-xl" : "text-3xl"}`}>{t.phoneHeading}</h1>
        <ul className="mt-5 space-y-2.5 text-[15px]">
          {[t.phoneB1, t.phoneB2, t.phoneB3, t.phoneB4, t.phoneB5].map((b) => <li key={b}>• {b}</li>)}
        </ul>
        <p className="mt-6 rounded-xl bg-white/5 p-3 text-sm text-white/60">{t.phoneDemo.replaceAll("{code}", DEMO_CODE)}</p>
        {!appLang && (
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button key={l.code} onClick={() => setOwnLang(l.code)}
                className={`min-h-10 cursor-pointer rounded-full px-3.5 text-sm font-semibold ${l.code === lang ? "bg-[#e0a96d] text-[#1b1320]" : "bg-white/10 text-white"}`}>
                {l.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
