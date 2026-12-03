"use client";
// All survivor state lives in React memory only: no localStorage, no cookies.
// Quick exit or a page refresh wipes it.
import { createContext, useContext, useState, type ReactNode } from "react";
import type { AbuseType, Danger, Report, Source } from "./api";
import { DICTS, type Dict, type Lang } from "./i18n";

export type Tab = "home" | "ehit" | "evidence" | "report" | "help" | "rebuild" | "track";
export interface ChatMsg { role: "user" | "ehit"; text: string; sources?: Source[]; suggest?: string[] }

function randomId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

interface Store {
  lang: Lang; setLang: (l: Lang) => void; t: Dict;
  tab: Tab; setTab: (t: Tab) => void;
  sessionId: string | null; setSessionId: (s: string | null) => void;
  messages: ChatMsg[]; setMessages: (fn: (m: ChatMsg[]) => ChatMsg[]) => void;
  abuseTypes: AbuseType[]; setAbuseTypes: (a: AbuseType[]) => void;
  danger: Danger; setDanger: (d: Danger) => void;
  draft: Report | null; setDraft: (r: Report | null) => void;
  vaultId: string;
  aiMode: "ai" | "offline" | null; setAiMode: (m: "ai" | "offline") => void;
  // case number from this visit only, so "Track" can be pre-filled; never persisted
  lastReference: string; setLastReference: (r: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("am");
  const [tab, setTab] = useState<Tab>("home");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessagesState] = useState<ChatMsg[]>([]);
  const [abuseTypes, setAbuseTypes] = useState<AbuseType[]>([]);
  const [danger, setDanger] = useState<Danger>("none");
  const [draft, setDraft] = useState<Report | null>(null);
  const [vaultId] = useState(randomId);
  const [aiMode, setAiMode] = useState<"ai" | "offline" | null>(null);
  const [lastReference, setLastReference] = useState("");
  const setMessages = (fn: (m: ChatMsg[]) => ChatMsg[]) => setMessagesState(fn);
  return (
    <Ctx.Provider
      value={{
        lang, setLang, t: DICTS[lang], tab, setTab, sessionId, setSessionId, messages, setMessages,
        abuseTypes, setAbuseTypes, danger, setDanger, draft, setDraft, vaultId, aiMode, setAiMode,
        lastReference, setLastReference,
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
