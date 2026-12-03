"use client";
import { AnimatePresence, motion } from "motion/react";
import { Camera, CheckCircle2, FileDown, Fingerprint, ImagePlus, ShieldAlert, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, type EvidenceItem } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { DUR, EASE_OUT } from "@/lib/motion";
import { useStore } from "@/lib/store";
import { Button, inputCls, Pill, Rise, Screen, Title } from "./ui";

function when(iso: string, lang: "am" | "en") {
  const d = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : iso + "Z");
  return d.toLocaleString(lang === "am" ? "am-ET" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
}

export default function Evidence() {
  const { t, lang, vaultId, draft } = useStore();
  const [packing, setPacking] = useState(false);
  const [packError, setPackError] = useState("");
  const [items, setItems] = useState<EvidenceItem[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState<Record<number, boolean>>({});
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.vault(vaultId).then(setItems).catch(() => {});
  }, [vaultId]);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const item = await api.uploadEvidence(vaultId, file, note);
      setItems((xs) => [item, ...xs]);
      setNote("");
    } catch {
      setError(t.error);
    } finally {
      setBusy(false);
      if (cameraRef.current) cameraRef.current.value = "";
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function verify(id: number) {
    const r = await api.verify(id, vaultId);
    setVerified((v) => ({ ...v, [id]: r.intact }));
  }

  async function makePack() {
    setPacking(true);
    setPackError("");
    try {
      const blob = await api.evidencePack(vaultId, draft);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "evidence-pack.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setPackError(t.error);
    } finally {
      setPacking(false);
    }
  }

  async function remove(id: number) {
    await api.deleteEvidence(id, vaultId);
    setItems((xs) => xs.filter((x) => x.id !== id));
  }

  return (
    <Screen>
      <Title eyebrow={t.ebEncrypted} lead={t.evidenceIntro}>{t.evidenceTitle}</Title>

      <Rise className="space-y-3">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.noteLabel} rows={2} className={inputCls} />
        {/* capture=environment opens the camera directly, so the photo never lands in the gallery */}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => upload(e.target.files?.[0])} />
        <input ref={fileRef} type="file" accept="image/*,application/pdf,text/plain" hidden onChange={(e) => upload(e.target.files?.[0])} />
        <div className="grid grid-cols-2 gap-2.5">
          <Button disabled={busy} onClick={() => cameraRef.current?.click()}><Camera className="h-5 w-5" /> {t.takePhoto}</Button>
          <Button tone="soft" disabled={busy} onClick={() => fileRef.current?.click()}><ImagePlus className="h-5 w-5" /> {t.chooseFile}</Button>
        </div>
      </Rise>

      <AnimatePresence>
        {busy && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="relative overflow-hidden rounded-[var(--radius-card)] border border-plum/20 bg-plum-soft p-4"
            role="status"
          >
            {/* scanning line: shows the file is being read, not just "loading" */}
            <motion.span
              aria-hidden="true"
              className="absolute inset-x-0 h-10 bg-gradient-to-b from-transparent via-plum/20 to-transparent"
              animate={{ y: ["-40px", "90px"] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            />
            <p className="relative flex items-center gap-2 font-medium text-plum"><Fingerprint className="h-5 w-5" /> {t.uploading}</p>
          </motion.div>
        )}
      </AnimatePresence>
      {error && <p className="text-sm text-danger">{error}</p>}

      {items.length > 0 && (
        <Rise className="rounded-[var(--radius-card)] border border-plum/20 bg-plum-soft p-4">
          <p className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><FileDown className="h-5 w-5 text-plum" /> {t.packTitle}</p>
          <p className="mt-1 text-sm text-ink-2">{t.packIntro}</p>
          <p className="mt-2 flex gap-1.5 text-[12.5px] text-clay"><TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t.packWarn}</p>
          <Button onClick={makePack} disabled={packing} className="mt-3 w-full"><FileDown className="h-4 w-4" /> {packing ? t.packMaking : t.packMake}</Button>
          {packError && <p className="mt-2 text-sm text-danger">{packError}</p>}
        </Rise>
      )}

      <Rise>
        <h2 className="font-display text-lg font-semibold text-ink">{t.timeline}</h2>
        {items.length === 0 && !busy && (
          <p className="mt-2 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-ink-3">{t.noEvidence}</p>
        )}
        <ol className="relative mt-3 space-y-4 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-line">
          <AnimatePresence initial={false}>
            {items.map((e) => (
              <motion.li
                key={e.id}
                layout
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } }}
                exit={{ opacity: 0, x: -16, transition: { duration: DUR.exit } }}
                className="relative pl-7"
              >
                <span className="absolute left-0 top-5 h-[15px] w-[15px] rounded-full border-[3px] border-paper bg-plum" aria-hidden="true" />
                <div className="rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] text-ink-3">{when(e.uploaded_at, lang)}</span>
                    <Pill tone="plum">{tr(t, `cat_${e.category}`)}</Pill>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {e.labels.map((l) => (
                      <Pill key={l} tone={l === "none" ? "neutral" : "danger"}>
                        {l !== "none" && <ShieldAlert className="h-3 w-3" />} {tr(t, `lab_${l}`)}
                      </Pill>
                    ))}
                  </div>
                  <p className="mt-2 text-[15px] text-ink">{lang === "am" ? e.summary_am : e.summary_en}</p>
                  {e.extracted_text && (
                    <details className="group mt-2 text-sm">
                      <summary className="cursor-pointer font-medium text-plum">{t.readText}</summary>
                      <p className="mt-1.5 whitespace-pre-wrap rounded-xl bg-paper p-3 text-ink-2">{e.extracted_text}</p>
                    </details>
                  )}
                  {!e.quality.ok && (
                    <p className="mt-2 flex items-center gap-1.5 text-[13px] text-clay"><TriangleAlert className="h-4 w-4" /> {t.qualityWarn}</p>
                  )}
                  <div className="mt-3 rounded-xl bg-paper px-3 py-2">
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-2"><Fingerprint className="h-3.5 w-3.5" /> {t.fingerprint} · SHA-256</p>
                    <p className="break-all font-mono text-[12px] leading-snug text-ink-3">{e.sha256}</p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button tone={verified[e.id] ? "sage" : "ghost"} onClick={() => verify(e.id)} className="min-h-10 flex-1 text-sm">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={String(verified[e.id])}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          transition={{ duration: DUR.micro }}
                          className="inline-flex items-center gap-1.5"
                        >
                          {verified[e.id] === undefined ? <><Fingerprint className="h-4 w-4" /> {t.verify}</>
                            : verified[e.id] ? <><CheckCircle2 className="h-4 w-4" /> {t.intact}</>
                            : <><TriangleAlert className="h-4 w-4" /> {t.tampered}</>}
                        </motion.span>
                      </AnimatePresence>
                    </Button>
                    <Button tone="ghost" onClick={() => remove(e.id)} className="min-h-10 text-sm" aria-label={t.deleteItem}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      </Rise>
    </Screen>
  );
}
