// All calls go to /api/* which Next.js proxies to the FastAPI backend.
export type AbuseType = "physical" | "sexual" | "psychological" | "economic" | "online" | "workplace";
export type Danger = "none" | "medium" | "high";

export interface Source { id: string; title_am: string; title_en: string; source: string }
export type RiskLevel = "none" | "watch" | "elevated" | "severe";
export interface RiskSignal { code: string; quote: string; source: "ai" | "keyword"; label_am: string; label_en: string; label_om?: string; label_ti?: string; severe: boolean }
export interface Risk { level: RiskLevel; signals: RiskSignal[]; why_am: string; why_en: string; why_om?: string; why_ti?: string }

/** A risk label or explanation in her chosen language (falls back to the closest one). */
export function inLang(o: object, field: "label" | "why", lang: "am" | "en" | "om" | "ti"): string {
  const r = o as Record<string, string | undefined>;
  return r[`${field}_${lang}`] || r[`${field}_${lang === "om" ? "en" : lang === "ti" ? "am" : lang}`] || "";
}
export type PiiKind = "PHONE" | "EMAIL" | "LINK" | "HANDLE";
export interface ChatReply {
  session_id: string;
  reply: string;
  language: "am" | "om" | "ti" | "en";
  risk: Risk;
  privacy: { hidden: PiiKind[]; ai_saw: string | null };
  danger_level: Danger;
  danger_signals: string[];
  abuse_types: AbuseType[];
  sources: Source[];
  suggest: string[];
  mode: "ai" | "offline";
  sos_sent?: boolean;  // only on a Silent SOS code word
}

export interface Circle {
  token: string; sos_code: string; name: string; contacts: string[];
  alert_case_worker: boolean; checkin_due_at: string | null;
}
export interface CircleIn {
  name: string; contacts: { name: string; phone: string }[]; code_word: string; pin: string; sos_code: string;
  alert_case_worker: boolean; her_phone: string; lang: string; notify_contacts: boolean;
}
export interface SafeContact { phone: string; safe_times: string; voicemail_ok: boolean; sms_ok: boolean; if_someone_else_answers: string }

export type PhotoKind = "message_screenshot" | "injury" | "document" | "damaged_property" | "scene" | "other";
export interface PhotoReading {
  kind: PhotoKind; extracted_text: string; what_it_shows: string; labels: string[];
  injuries: { body_area: string; appearance: string; approx_size: string }[];
  document_explained: string; privacy_warnings: string[]; photo_tips: string[]; summary_en: string;
}
export interface PhotoLocal { quality: { ok: boolean; issues: string[] }; has_location: boolean }
export interface PhotoReply extends ChatReply {
  photo: PhotoReading | null;  // null when offline: the image could not be read
  local: PhotoLocal;           // on-device checks, always available
  saved_evidence: { id: number; sha256: string } | null;
}
export interface Report {
  what_happened: string; when: string; where: string; who: string; witnesses: string;
  harm: string; abuse_types: AbuseType[]; immediate_danger: boolean; what_she_wants: string;
  summary_en: string; drafted_by?: string; risk?: Risk; language?: string;
}
export type PlanKey = "right_now" | "prepare" | "people_places" | "children" | "digital" | "after";
export interface SafetyPlan {
  sections: { key: PlanKey; steps: string[] }[];
  code_word_tip: string; encouragement: string; made_by: "ai" | "offline"; personal: boolean;
}
export interface EvidenceItem {
  id: number; filename: string; content_type: string; size_bytes: number; sha256: string;
  uploaded_at: string; category: string; labels: string[]; extracted_text: string;
  summary_am: string; summary_en: string; quality: { ok: boolean; issues: string[] }; analysed_by: string;
}
export interface Service {
  id: string; name_am: string; name_en: string; type: string; city: string; area: string;
  involves_police: boolean; hours_am: string; hours_en: string; contact: string; verified: boolean;
  why_am: string; why_en: string;
}
export interface Opportunity {
  id: string; kind: string; title_am: string; title_en: string; provider: string;
  cost_am: string; cost_en: string; why_am: string; why_en: string;
}
export interface CV {
  full_name: string; skills: string[]; profile_am: string; profile_en: string;
  experience_am: string[]; experience_en: string[]; education_am: string; education_en: string;
  schedule: string; needs_childcare: boolean; city: string; mode: string;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, { cache: "no-store", ...init });
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  chat: (session_id: string | null, message: string, ui_lang?: string, sos?: { circle_token: string; lat?: number; lon?: number }) =>
    call<ChatReply>("/chat", json({ session_id, message, ui_lang, ...sos })),
  // Silent SOS
  createCircle: (body: CircleIn) => call<Circle>("/safety/circle", json(body)),
  unlockCircle: (code_word: string, pin: string) => call<Circle>("/safety/unlock", json({ code_word, pin })),
  circleStatus: (token: string) => call<Circle>("/safety/status", json({ token })),
  startCheckin: (token: string, minutes: number) => call<Circle>("/safety/checkin", json({ token, minutes })),
  checkinSafe: (token: string) => call<Circle>("/safety/checkin/safe", json({ token })),
  testSos: (token: string) => call<{ sent: number; total: number }>("/safety/sos", json({ token, trigger: "test" })),
  deleteCircle: (token: string) => call("/safety/delete", json({ token })),
  smsDemo: () => fetch("/api/safety/outbox", { cache: "no-store" }).then((r) => r.ok),
  // Evidence pack (PDF)
  evidencePack: async (vault_id: string, report: Report | null) => {
    const res = await fetch("/api/evidence/pack", { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ vault_id, report }) });
    if (!res.ok) throw new Error(String(res.status));
    return res.blob();
  },
  chatPhoto: (session_id: string | null, file: File, caption: string, ui_lang: string, vault_id: string | null) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("caption", caption);
    fd.append("ui_lang", ui_lang);
    if (session_id) fd.append("session_id", session_id);
    if (vault_id) fd.append("vault_id", vault_id);
    return call<PhotoReply>("/chat/photo", { method: "POST", body: fd });
  },
  draftReport: (sid: string) => call<Report>(`/chat/${sid}/draft-report`, { method: "POST" }),
  safetyPlan: (session_id: string | null, lang: string) => call<SafetyPlan>("/chat/safety-plan", json({ session_id, lang })),
  forget: (sid: string) => call<{ forgotten: boolean }>(`/chat/${sid}`, { method: "DELETE" }),
  uploadEvidence: (vaultId: string, file: File, note: string) => {
    const fd = new FormData();
    fd.append("vault_id", vaultId);
    fd.append("note", note);
    fd.append("file", file);
    return call<EvidenceItem>("/evidence", { method: "POST", body: fd });
  },
  vault: (vaultId: string) => call<EvidenceItem[]>(`/evidence/vault/${vaultId}`),
  verify: (id: number, vaultId: string) =>
    call<{ intact: boolean; sha256_now: string }>(`/evidence/${id}/verify?vault_id=${vaultId}`),
  deleteEvidence: (id: number, vaultId: string) =>
    call(`/evidence/${id}?vault_id=${vaultId}`, { method: "DELETE" }),
  recommend: (body: { abuse_types: string[]; urgency: string; avoid_police: boolean; language: string; limit?: number }) =>
    call<Service[]>("/services/recommend", json(body)),
  submitCase: (body: unknown) => call<{ reference: string; urgency: string; status: string }>("/cases", json(body)),
  track: (reference: string, pin: string) => call<TrackedCase>("/cases/track", json({ reference, pin })),
  deleteCase: (reference: string, pin: string) => call("/cases/delete", json({ reference, pin })),
  questions: () => call<{ id: string; am: string; en: string }[]>("/economic/questions"),
  buildCV: (name: string, answers: Record<string, string>) =>
    call<{ cv: CV; matches: Opportunity[] }>("/economic/cv", json({ name, answers })),
};

export interface TrackedCase {
  reference: string; path: string; status: string; urgency: string; created_at: string;
  report: Report; history_intact: boolean;
  history: { kind: string; detail: string; at: string; hash: string }[];
  evidence: { id: number; category: string; labels: string[]; sha256: string; uploaded_at: string }[];
}
