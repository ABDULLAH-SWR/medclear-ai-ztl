"use client";

import { FilePlus2 } from "lucide-react";
import { useState } from "react";
import { EVIDENCE_LABELS, evidenceLabel, RULES } from "@/lib/ai/engine";
import { useStore } from "@/lib/store";
import { useToast } from "./Toast";

const START = {
  title: "Knee MRI Safety Screening Update",
  content: "Every knee MRI request (73721) must now include a completed MRI safety screening form. The form confirms that the patient has no pacemaker, metal implant, or other unsafe device.",
  code: "73721",
  evidence: "mri_safety_screening",
};

export function KbDocForm({ onAdded }: { onAdded?: (id: string) => void }) {
  const { addKbDoc } = useStore();
  const toast = useToast();
  const [form, setForm] = useState(START);
  const set = (patch: Partial<typeof START>) => setForm((f) => ({ ...f, ...patch }));
  const valid = form.title.trim().length >= 4 && form.content.trim().length >= 20;

  return (
    <form data-testid="kb-form" className="grid gap-4 md:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      if (!valid) return;
      const { id, quarantined } = addKbDoc({ title: form.title.trim(), content: form.content.trim(), codes: form.code ? [form.code] : [], requiredEvidence: form.evidence ? [form.evidence] : [] });
      if (quarantined) return toast(`${id} contains an attack phrase, so it was quarantined and stays off.`, "error");
      toast(`${id} is active and will be used on the next run.`);
      setForm({ title: "", content: "", code: form.code, evidence: "" });
      onAdded?.(id);
    }}>
      <div className="md:col-span-2">
        <label className="label" htmlFor="kb-title">Title</label>
        <input id="kb-title" className="input" required minLength={4} maxLength={120} value={form.title} onChange={(e) => set({ title: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="kb-code">Applies to</label>
        <select id="kb-code" className="input" value={form.code} onChange={(e) => set({ code: e.target.value })}>
          {Object.values(RULES).map((r) => <option key={r.code} value={r.code}>{r.code} {r.name}</option>)}
          <option value="">General policy</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="kb-evidence">Evidence it adds</label>
        <select id="kb-evidence" className="input" value={form.evidence} onChange={(e) => set({ evidence: e.target.value })}>
          <option value="">None</option>
          {Object.keys(EVIDENCE_LABELS).map((k) => <option key={k} value={k}>{evidenceLabel(k)}</option>)}
        </select>
      </div>
      <div className="md:col-span-2">
        <label className="label" htmlFor="kb-content">Policy text</label>
        <textarea id="kb-content" className="input" rows={4} required minLength={20} maxLength={4000} value={form.content} onChange={(e) => set({ content: e.target.value })} />
        <p className="hint mt-1">The text is scanned for attack phrases before it can be used.</p>
      </div>
      <div><button type="submit" className="btn btn-primary" disabled={!valid}><FilePlus2 className="size-4" aria-hidden />Add policy</button></div>
    </form>
  );
}
