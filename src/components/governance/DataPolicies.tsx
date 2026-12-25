"use client";

import { CircleCheck, CircleSlash, Download, Play, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge, DecisionBadge, EngineBadge } from "@/components/ui/Badges";
import { KbDocForm } from "@/components/ui/KbDocForm";
import { Drawer, Modal } from "@/components/ui/Modal";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { evidenceLabel } from "@/lib/ai/engine";
import { downloadText } from "@/lib/download";
import { useStore } from "@/lib/store";
import type { AgentRunResponse } from "@/types/domain";

const RESIDENCY = ["BD-Dhaka / South Asia", "EU-Frankfurt", "US-East", "Local Edge"];
const RETENTION = [90, 365, 2190, 2555];
const BROWSER = "Browser storage. Sent to this app's server for the rules check and not kept there.";
const LINEAGE: [string, string, string, string][] = [
  ["Patient name", BROWSER, "No", "[PATIENT]"],
  ["Date of birth", BROWSER, "No", "[DOB]"],
  ["Medical record number", BROWSER, "No", "[MRN]"],
  ["Member ID", BROWSER, "No", "[MEMBER_ID]"],
  ["Phone", BROWSER, "No", "[PHONE]"],
  ["Email, national ID or address in a note", BROWSER, "No, when the pattern is recognised", "[EMAIL] [NID] [ADDRESS]"],
  ["Clinical note", BROWSER, "Yes, after redaction", "Tokens above"],
  ["Procedure, diagnosis, urgency, amount", BROWSER, "Yes", "None"],
  ["Provider and facility", BROWSER, "Not sent as fields. A provider name typed in a note is not redacted.", "None"],
  ["Policy documents", "Browser storage", "Yes, the cited parts after redaction", "Tokens above"],
  ["Audit ledger", "Browser storage", "No", "Holds no patient details"],
];

export function DataPolicies() {
  const { state, hydrated, toggleKbDoc, removeKbDoc, runCase, exportData, purge, updateSettings } = useStore();
  const toast = useToast();
  const [view, setView] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<AgentRunResponse | null>(null);
  const doc = state.kbDocs.find((d) => d.id === view);

  const rerun = async () => {
    setRunning(true);
    try {
      const next = await runCase("PA-2041");
      if (next) setResult(next);
      else toast("PA-2041 was not found. Reset the demo data and try again.", "error");
    } catch {
      toast("The run did not finish. Try again.", "error");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="page">
      <PageHeader title="Data and policies">Add a coverage policy and see the decision change. All data is synthetic and stays in your browser.</PageHeader>

      <Section title="Add a policy document">
        <KbDocForm onAdded={() => setResult(null)} />
      </Section>

      <Section title="Policy to proof" hint="Run PA-2041 again with the policies that are switched on now."
        actions={<button type="button" className="btn btn-primary" data-testid="rerun-2041" disabled={!hydrated || running} onClick={rerun}><Play className="size-4" aria-hidden />{running ? "Running" : "Rerun PA-2041"}</button>}>
        <div aria-live="polite">
          {!result ? <p className="hint">The new decision and its citations will appear here.</p> : (
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-2"><DecisionBadge decision={result.safetyVerdict.decision} /><EngineBadge engine={result.engine} model={result.modelUsed} /><span>Confidence {result.safetyVerdict.scores.confidence}</span></div>
              <p>{result.answer}</p>
              <ul className="list-disc space-y-1 pl-5">{result.citations.map((c) => <li key={c.id}><strong>{c.id}</strong> {c.title}</li>)}</ul>
              <Link className="link" href="/app">Open the workspace</Link>
            </div>
          )}
        </div>
      </Section>

      <Section title="Policy library" hint={`${state.kbDocs.length} documents`}>
        <ul className="divide-y divide-line">
          {state.kbDocs.map((d) => (
            <li key={d.id} className="flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="font-semibold">{d.id}: {d.title}</p>
                <p className="hint">Codes: {d.codes.join(", ") || "General"}. Evidence: {d.requiredEvidence.map(evidenceLabel).join(", ") || "None"}. Source: {d.source === "seed" ? "Demo seed" : "Added by you"}.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge icon={d.active ? CircleCheck : CircleSlash} tone={d.active ? "teal" : "plain"}>{d.active ? "On" : "Off"}</Badge>
                <button type="button" className="btn btn-secondary" disabled={!hydrated} aria-label={`Turn ${d.id} ${d.active ? "off" : "on"}`} onClick={() => { const r = toggleKbDoc(d.id); if (r.ok) setResult(null); else toast(r.error, "error"); }}>{d.active ? "Turn off" : "Turn on"}</button>
                <button type="button" className="btn btn-quiet" aria-label={`View ${d.id}`} onClick={() => setView(d.id)}>View</button>
                {d.source === "user" && <button type="button" className="btn btn-quiet" aria-label={`Remove ${d.id}`} onClick={() => { removeKbDoc(d.id); setResult(null); toast(`${d.id} removed.`); }}><Trash2 className="size-4" aria-hidden />Remove</button>}
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Schema and lineage" hint="Where each field lives and whether a model can see it.">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr>{["Field", "Where it is stored", "Can it reach a model?", "Token used"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{LINEAGE.map(([field, where, model, token]) => <tr key={field}><th scope="row">{field}</th><td className="min-w-56">{where}</td><td className="min-w-40">{model}</td><td>{token}</td></tr>)}</tbody>
          </table>
        </div>
      </Section>

      <Section title="Your data" hint="Both actions are written to the ledger.">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" disabled={!hydrated} onClick={() => { downloadText("medclear-data.json", exportData()); toast("Your data was exported."); }}><Download className="size-4" aria-hidden />Export My Data (JSON)</button>
          <button type="button" className="btn btn-danger" disabled={!hydrated} onClick={() => setConfirm(true)}><Trash2 className="size-4" aria-hidden />Right-to-Delete / Purge</button>
        </div>
      </Section>

      <Section title="Simulated Policy Control (Production Blueprint)" hint="These settings are saved and logged. They do not move, expire or protect any data in this demo.">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="residency">Data Residency</label>
            <select id="residency" className="input" disabled={!hydrated} value={state.settings.residency} onChange={(e) => { updateSettings({ residency: e.target.value }); toast("Data Residency setting saved."); }}>
              {RESIDENCY.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="retention">Retention</label>
            <select id="retention" className="input" disabled={!hydrated} value={state.settings.retentionDays} onChange={(e) => { updateSettings({ retentionDays: Number(e.target.value) }); toast("Retention setting saved."); }}>
              {RETENTION.map((d) => <option key={d} value={d}>{d} days</option>)}
            </select>
          </div>
          <label className="flex min-h-10 items-center gap-2 text-sm md:col-span-2">
            <input type="checkbox" className="size-5 accent-teal" disabled={!hydrated} checked={state.settings.zeroTraining} onChange={(e) => { updateSettings({ zeroTraining: e.target.checked }); toast("Zero-Model-Training setting saved."); }} />
            Zero-Model-Training: {state.settings.zeroTraining ? "On" : "Off"}
          </label>
        </div>
      </Section>

      <Drawer open={Boolean(doc)} onClose={() => setView(null)} title={doc ? `${doc.id}: ${doc.title}` : "Policy"}>
        {doc && <p className="text-sm whitespace-pre-wrap">{doc.content}</p>}
      </Drawer>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Purge patient data?">
        <p className="text-sm">This erases patient identifiers, clinical notes, decision rationales and memory from this browser. Policy documents stay. The audit ledger stays because it holds no patient details.</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={() => { purge(); setConfirm(false); setResult(null); toast("Patient data purged. The ledger was kept."); }}>Purge data</button>
        </div>
      </Modal>
    </div>
  );
}
