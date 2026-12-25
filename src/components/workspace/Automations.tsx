"use client";

import { useState } from "react";
import { DecisionBadge } from "@/components/ui/Badges";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/lib/store";
import type { Automation, AutomationOutcome } from "@/types/domain";

function Row({ a }: { a: Automation }) {
  const { hydrated, updateAutomation, runAutomation } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<AutomationOutcome | null>(null);
  const [limit, setLimit] = useState<string | null>(null);

  const save = () => {
    if (limit === null) return;
    const n = Number(limit);
    if (limit.trim() && Number.isFinite(n)) updateAutomation(a.id, { threshold: Math.min(a.max, Math.max(a.min, n)) });
    setLimit(null);
  };
  const run = async () => {
    setBusy(true);
    try {
      const out = await runAutomation(a.id);
      setOutcome(out);
      if (!out) toast("This automation could not run. Check that it is on.", "error");
    } catch {
      toast("The automation failed. Try again.", "error");
    } finally {
      setBusy(false);
    }
  };
  const steps = [["Trigger", a.trigger], ["Condition", a.condition], ["Multi-Agent Action", a.action], ["HITL Gate", a.gate], ["Audit Log", "Each run is added to the ledger"]];

  return (
    <li className="py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold">{a.name} ({a.caseId})</h3>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4" checked={a.enabled} onChange={(e) => updateAutomation(a.id, { enabled: e.target.checked })} />
          {a.enabled ? "On" : "Off"}
        </label>
      </div>
      <ol className="mt-3 grid gap-3 md:grid-cols-5">
        {steps.map(([label, text], i) => <li key={label} className="text-sm"><span className="block font-semibold">{i + 1}. {label}</span>{text}</li>)}
      </ol>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor={`limit-${a.id}`}>Limit ({a.unit})</label>
          <input id={`limit-${a.id}`} className="input max-w-40" type="number" min={a.min} max={a.max} step={a.step} value={limit ?? a.threshold} onChange={(e) => setLimit(e.target.value)} onBlur={save} />
        </div>
        <button type="button" className="btn btn-primary" disabled={!a.enabled || busy || !hydrated} onClick={run}>{busy ? "Running" : "Run Now"}</button>
      </div>
      {outcome && (
        <div className="mt-3 flex flex-wrap items-center gap-2" role="status">
          <DecisionBadge decision={outcome.result.safetyVerdict.decision} />
          <p className="text-sm">{outcome.message}</p>
        </div>
      )}
    </li>
  );
}

export function Automations() {
  const { state } = useStore();
  return <ul className="panel divide-y divide-line px-5">{state.automations.map((a) => <Row key={a.id} a={a} />)}</ul>;
}
