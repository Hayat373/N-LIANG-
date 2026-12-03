"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import Calculator from "./Calculator";
import AppShell from "./AppShell";
import { StoreProvider } from "@/lib/store";
import { stopSpeaking } from "@/lib/speech";

const SHAKE_THRESHOLD = 25; // m/s^2, roughly a deliberate shake

export default function Nuliang() {
  const [unlocked, setUnlocked] = useState(false);
  // bumping this key remounts the app, throwing away ALL in-memory survivor state
  const [generation, setGeneration] = useState(0);
  const chatSession = useRef<string | null>(null);

  const rememberSession = useCallback((sid: string | null) => {
    chatSession.current = sid;
  }, []);

  const quickExit = useCallback(() => {
    stopSpeaking();
    const sid = chatSession.current;
    if (sid) {
      // best effort: also delete the conversation on the server
      fetch(`/api/chat/${sid}`, { method: "DELETE", keepalive: true }).catch(() => {});
      chatSession.current = null;
    }
    setUnlocked(false);
    setGeneration((g) => g + 1);
    document.title = "Calculator";
    window.history.replaceState(null, "", "/");
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") quickExit(); };
    let last = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const magnitude = Math.sqrt((a.x ?? 0) ** 2 + (a.y ?? 0) ** 2 + (a.z ?? 0) ** 2);
      const now = Date.now();
      if (magnitude > SHAKE_THRESHOLD && now - last > 1000) { last = now; quickExit(); }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("devicemotion", onMotion);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("devicemotion", onMotion);
    };
  }, [unlocked, quickExit]);

  async function unlock() {
    // iOS needs explicit permission for motion events (shake-to-exit)
    const DME = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof DME?.requestPermission === "function") {
      try { await DME.requestPermission(); } catch { /* shake simply stays off */ }
    }
    setUnlocked(true);
  }

  if (!unlocked) return <Calculator key={generation} onUnlock={unlock} />;
  return (
    // reducedMotion="user": honour the phone's "reduce motion" setting everywhere
    <MotionConfig reducedMotion="user">
      <StoreProvider key={generation}>
        <AppShell onQuickExit={quickExit} onSession={rememberSession} />
      </StoreProvider>
    </MotionConfig>
  );
}
