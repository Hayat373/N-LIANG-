"use client";
// All survivor state lives in React memory only: no localStorage, no cookies.
// Quick exit or a page refresh wipes it.
import { createContext, useContext, useState, type ReactNode } from "react";
import type { AbuseType, Circle, Danger, PhotoLocal, PhotoReading, PiiKind, Report, Risk, SafetyPlan, Source } from "./api";
import { baseLang, DICTS, type Dict, type Lang } from "./i18n";

export type Tab = "home" | "ehit" | "evidence" | "report" | "help" | "rebuild" | "track" | "phone" | "safety" | "money";
export interface ChatMsg {
  role: "user" | "ehit"; text: string; sources?: Source[]; suggest?: string[];
  // privacy shield: what kinds of detail were hidden from the AI, and the text it actually saw
  hidden?: PiiKind[]; aiSaw?: string | null;
  // language of this message, so read-aloud uses the right voice
  lang?: Lang;
  // a photo she shared: a local preview URL (memory only), and what Ehit and the on-device checks found
  image?: string; photo?: PhotoReading | null; photoLocal?: PhotoLocal; savedEvidence?: { id: number; sha256: string } | null;
  // Silent SOS code word: shown to her only as a quiet double tick
  sosSent?: boolean;
}

function randomId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

interface Store {
  // uiLang: what she picked (4 languages). lang: content language for data that exists in am/en only.
  uiLang: Lang; lang: "am" | "en"; setLang: (l: Lang) => void; t: Dict;
  tab: Tab; setTab: (t: Tab) => void;
  sessionId: string | null; setSessionId: (s: string | null) => void;
  messages: ChatMsg[]; setMessages: (fn: (m: ChatMsg[]) => ChatMsg[]) => void;
  abuseTypes: AbuseType[]; setAbuseTypes: (a: AbuseType[]) => void;
  danger: Danger; setDanger: (d: Danger) => void;
  risk: Risk | null; setRisk: (r: Risk | null) => void;
  plan: SafetyPlan | null; setPlan: (p: SafetyPlan | null) => void;
  draft: Report | null; setDraft: (r: Report | null) => void;
  vaultId: string;
  aiMode: "ai" | "offline" | null; setAiMode: (m: "ai" | "offline") => void;
  // Silent SOS circle (token itself lives in lib/sos.ts so it survives Quick Exit)
  circle: Circle | null; setCircle: (c: Circle | null) => void;
  // case number from this visit only, so "Track" can be pre-filled; never persisted
  lastReference: string; setLastReference: (r: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [uiLang, setLang] = useState<Lang>("am");
  const [tab, setTab] = useState<Tab>("home");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessagesState] = useState<ChatMsg[]>([]);
  const [abuseTypes, setAbuseTypes] = useState<AbuseType[]>([]);
  const [danger, setDanger] = useState<Danger>("none");
  const [risk, setRisk] = useState<Risk | null>(null);
  const [plan, setPlan] = useState<SafetyPlan | null>(null);
  const [draft, setDraft] = useState<Report | null>(null);
  const [vaultId] = useState(randomId);
  const [aiMode, setAiMode] = useState<"ai" | "offline" | null>(null);
  const [lastReference, setLastReference] = useState("");
  const [circle, setCircle] = useState<Circle | null>(null);
  const setMessages = (fn: (m: ChatMsg[]) => ChatMsg[]) => setMessagesState(fn);
  return (
    <Ctx.Provider
      value={{
        uiLang, lang: baseLang(uiLang), setLang, t: DICTS[uiLang], tab, setTab, sessionId, setSessionId, messages, setMessages,
        abuseTypes, setAbuseTypes, danger, setDanger, risk, setRisk, plan, setPlan, draft, setDraft, vaultId, aiMode, setAiMode,
        lastReference, setLastReference, circle, setCircle,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}
