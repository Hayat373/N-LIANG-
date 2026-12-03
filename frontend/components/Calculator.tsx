"use client";
// A real, working calculator. Typing the secret code and pressing "=" opens NÜLIANG.
import { useState } from "react";
import { sos, triggerSos } from "@/lib/sos";

const UNLOCK_CODE = process.env.NEXT_PUBLIC_UNLOCK_CODE ?? "2026";

function evaluate(expr: string): string {
  if (!/^[\d+\-*/.() ]+$/.test(expr)) return "Error";
  try {
    const value = Function(`"use strict"; return (${expr})`)() as number;
    if (!Number.isFinite(value)) return "Error";
    return String(Math.round(value * 1e10) / 1e10);
  } catch {
    return "Error";
  }
}

const KEYS = ["C", "(", ")", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "⌫", "="];

export default function Calculator({ onUnlock }: { onUnlock: () => void }) {
  const [expr, setExpr] = useState("");
  const [result, setResult] = useState("0");

  function press(key: string) {
    if (key === "C") { setExpr(""); setResult("0"); return; }
    if (key === "⌫") { setExpr((e) => e.slice(0, -1)); return; }
    if (key === "=") {
      if (expr === UNLOCK_CODE) { setExpr(""); setResult("0"); onUnlock(); return; }
      // Silent SOS: the calculator behaves exactly as normal (999 = 999) while the alert goes out
      if (sos.sosCode && expr === sos.sosCode) void triggerSos("calculator");
      const r = evaluate(expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-"));
      setResult(r);
      setExpr(r === "Error" ? "" : r);
      return;
    }
    setExpr((e) => (e + key).slice(0, 32));
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-end bg-black p-4 pb-8 text-white [font-family:system-ui,-apple-system,Roboto,sans-serif]">
      <div className="mb-4 px-2 text-right">
        <div className="min-h-8 truncate text-2xl text-gray-400">{expr || " "}</div>
        <div className="truncate text-6xl font-light tabular-nums">{result}</div>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {KEYS.map((k) => (
          <button
            key={k}
            onClick={() => press(k)}
            className={`aspect-square rounded-full text-[1.7rem] transition-[filter] duration-100 active:brightness-150 ${
              k === "=" || ["÷", "×", "−", "+"].includes(k)
                ? "bg-[#ff9f0a]"
                : ["C", "(", ")", "⌫"].includes(k)
                  ? "bg-[#a5a5a5] text-black"
                  : "bg-[#333333]"
            }`}
          >
            {k}
          </button>
        ))}
      </div>
    </main>
  );
}
