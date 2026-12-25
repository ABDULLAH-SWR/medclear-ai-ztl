"use client";

import { useState } from "react";
import { StatusBadge, UrgencyBadge } from "@/components/ui/Badges";
import { useToast } from "@/components/ui/Toast";
import { evidenceLabel, money, RULES } from "@/lib/ai/engine";
import { identifiersOf, redact } from "@/lib/ai/pii";
import { isFinal, mask, useStore } from "@/lib/store";
import type { PACase } from "@/types/domain";
import { RunResult } from "./RunResult";
import { TraceTimeline } from "./TraceTimeline";

/** Render with key={c.id} so the note draft resets when the selection changes. */
export function CaseDetail({ c }: { c: PACase }) {
  const { state, hydrated, runCase, attachEvidence, updateCase } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const hide = state.settings.maskPhi;
  const shownNote = hide ? redact(c.note, identifiersOf(state.cases)).text : c.note;
  const final = isFinal(c);
  const returned = !final && (c.status === "RETURNED" || c.status === "BLOCKED" || c.status === "INFO_REQUESTED");
  const missing = (c.lastRun?.safetyVerdict.missingEvidence ?? []).filter((k) => !c.evidence.includes(k));

  const run = async () => {
    setBusy(true);
    try {
      if (note !== null && note !== shownNote) updateCase(c.id, { note });
      if (!(await runCase(c.id))) toast("This case could not be found.", "error");
      setNote(null);
    } catch {
      toast("The agents could not run. Try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const facts: [string, string][] = [
    ["Patient", mask(c.patient.name, hide)], ["Date of birth", mask(c.patient.dob, hide, "[DOB]")], ["MRN", mask(c.patient.mrn, hide, "[MRN]")],
    ["Member ID", mask(c.patient.memberId, hide, "[MEMBER_ID]")], ["Phone", mask(c.patient.phone, hide, "[PHONE]")],
    ["Provider", c.provider], ["Facility", c.facility], ["Procedure", `${c.procedureCode} ${RULES[c.procedureCode]?.name ?? ""}`], ["Diagnosis", c.dxCode],
    ["Amount", money(c.amount)], ["Evidence age", `${c.evidenceAgeDays} days`],
    ["Network", c.network === "IN" ? "In network" : `Out of network, nearest site ${c.nearestInNetworkKm} km`],
    ...(c.seriesId ? [["Series", `${c.seriesId}, cycle ${c.cycleNumber}`] as [string, string]] : []),
  ];

  return (
    <div className="panel min-w-0 space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-2 text-xl font-semibold">{c.id}: {RULES[c.procedureCode]?.name ?? c.procedureCode}</h2>
        <StatusBadge status={c.status} />
        <UrgencyBadge urgency={c.urgency} />
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-line py-4 text-sm md:grid-cols-3 xl:grid-cols-4">
        {facts.map(([k, v]) => <div key={k} className="min-w-0 break-words"><dt className="text-ink-soft">{k}</dt><dd className="font-medium">{v}</dd></div>)}
      </dl>
      <p className="text-sm"><strong>Evidence attached:</strong> {c.evidence.map(evidenceLabel).join(", ") || "None"}</p>
      {returned ? (
        <div>
          <label className="label" htmlFor="case-note">Clinical note (edit, then resubmit)</label>
          <textarea id="case-note" className="input" rows={4} value={note ?? shownNote} onChange={(e) => setNote(e.target.value)} />
          {hide && <p className="hint mt-1">Patient details show as tokens. An edited note is saved as you see it.</p>}
        </div>
      ) : <p className="text-sm break-words"><strong>Note:</strong> {shownNote}</p>}

      {final && c.humanDecision && (
        <p className="rounded-md bg-canvas p-3 text-sm break-words">
          <strong>{c.humanDecision.action === "APPROVE" ? "Approved" : "Denied"} by {c.humanDecision.by}. This decision is final.</strong>{" "}
          {redact(c.humanDecision.rationale, identifiersOf(state.cases)).text}
        </p>
      )}
      {!final && (
        <div className="flex flex-wrap gap-2">
          {returned && missing.map((k) => (
            <button key={k} type="button" className="btn btn-secondary" onClick={() => { attachEvidence(c.id, k); toast(`${evidenceLabel(k)} attached.`); }}>Attach {evidenceLabel(k)}</button>
          ))}
          <button type="button" className="btn btn-primary" data-testid="run-agents" disabled={busy || !hydrated} onClick={run}>
            {busy ? "Running agents" : returned ? "Resubmit" : "Run agents"}
          </button>
        </div>
      )}
      {c.lastRun ? (
        <>
          <RunResult result={c.lastRun} />
          <TraceTimeline trace={c.lastRun.trace} />
        </>
      ) : <p className="hint">No agent run yet. Run the agents to see a decision and its trace.</p>}
    </div>
  );
}
