"use client";

import { useState, type FormEvent } from "react";
import { evidenceLabel, RULES } from "@/lib/ai/engine";
import { FACILITIES, PROVIDERS } from "@/lib/seed";
import { useStore, type CaseDraft } from "@/lib/store";
import type { Network, Urgency } from "@/types/domain";

const START = {
  name: "Tahmina Sultana", dob: "12/08/1980", mrn: "MRG-460001", memberId: "MBR-800812", phone: "+880 1730-555200",
  provider: PROVIDERS[1], facility: FACILITIES[0], procedureCode: "73721", dxCode: "M23.221", amount: "1150", age: "14",
  network: "IN" as Network, km: "0", urgency: "STANDARD" as Urgency,
  note: "Knee pain with locking for eight weeks. Six weeks of physiotherapy completed. X-ray attached.", series: "", cycle: "",
};
type Form = typeof START;

export function IntakeForm({ onSubmit, busy }: { onSubmit: (d: CaseDraft) => void; busy: boolean }) {
  const { state, hydrated } = useStore();
  const [f, setF] = useState<Form>(START);
  const [evidence, setEvidence] = useState<string[]>(RULES["73721"].evidence);
  const set = (k: keyof Form, v: string) => setF((x) => ({ ...x, [k]: v }));
  const options = [...new Set([...(RULES[f.procedureCode]?.evidence ?? []), ...state.kbDocs.filter((d) => d.active && d.codes.includes(f.procedureCode)).flatMap((d) => d.requiredEvidence)])];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      patient: { name: f.name, dob: f.dob, mrn: f.mrn, memberId: f.memberId, phone: f.phone },
      provider: f.provider, facility: f.facility, procedureCode: f.procedureCode, dxCode: f.dxCode.trim().toUpperCase(),
      amount: Number(f.amount), evidence: evidence.filter((k) => options.includes(k)), evidenceAgeDays: Number(f.age),
      network: f.network, nearestInNetworkKm: Number(f.km), urgency: f.urgency, note: f.note,
      ...(f.series.trim() ? { seriesId: f.series.trim(), cycleNumber: Number(f.cycle) || 1 } : {}),
    });
  };

  const input = (k: keyof Form, label: string, type = "text", required = true) => (
    <div className="min-w-0">
      <label className="label" htmlFor={`in-${k}`}>{label}</label>
      <input id={`in-${k}`} className="input" type={type} min={type === "number" ? 0 : undefined} required={required} value={f[k]} onChange={(e) => set(k, e.target.value)} />
    </div>
  );
  const select = (k: keyof Form, label: string, items: [string, string][], change?: (v: string) => void) => (
    <div className="min-w-0">
      <label className="label" htmlFor={`in-${k}`}>{label}</label>
      <select id={`in-${k}`} className="input" value={f[k]} onChange={(e) => (change ?? ((v: string) => set(k, v)))(e.target.value)}>
        {items.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </div>
  );
  const same = (list: string[]): [string, string][] => list.map((v) => [v, v]);

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="hint">The starting values are made up. Do not enter real patient data.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {input("name", "Patient name")}{input("dob", "Date of birth (DD/MM/YYYY)")}{input("mrn", "Record number (MRN)")}
        {input("memberId", "Member ID")}{input("phone", "Phone")}
        {select("provider", "Provider", same(PROVIDERS))}{select("facility", "Facility", same(FACILITIES))}
        {select("procedureCode", "Procedure", Object.entries(RULES).map(([code, r]) => [code, `${code} ${r.name}`]), (v) => { set("procedureCode", v); setEvidence(RULES[v]?.evidence ?? []); })}
        {input("dxCode", "Diagnosis code")}{input("amount", "Amount (USD)", "number")}{input("age", "Evidence age (days)", "number")}
        {select("network", "Network", [["IN", "In network"], ["OON", "Out of network"]])}
        {input("km", "Nearest in-network site (km)", "number")}
        {select("urgency", "Urgency", [["STANDARD", "Standard"], ["EXPEDITED", "Expedited"], ["EMERGENT", "Emergent"]])}
        {input("series", "Series ID (optional)", "text", false)}{input("cycle", "Cycle number (optional)", "number", false)}
      </div>
      <fieldset>
        <legend className="label">Evidence attached</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {options.map((k) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4" checked={evidence.includes(k)} onChange={(e) => setEvidence((list) => (e.target.checked ? [...list, k] : list.filter((x) => x !== k)))} />
              {evidenceLabel(k)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor="in-note">Clinical note</label>
        <textarea id="in-note" className="input" rows={3} value={f.note} onChange={(e) => set("note", e.target.value)} />
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy || !hydrated}>{busy ? "Running agents" : "Submit and run agents"}</button>
    </form>
  );
}
