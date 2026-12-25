"use client";

import { Check, CircleHelp, Clock, X } from "lucide-react";
import { useEffect, useState } from "react";
import { evidenceLabel, money, RULES } from "@/lib/ai/engine";
import { mask, MIN_RATIONALE, needsHuman, slaDeadline, useStore } from "@/lib/store";
import type { HumanDecision } from "@/types/domain";
import { DecisionBadge, UrgencyBadge } from "./Badges";
import { useToast } from "./Toast";

export function timeLeft(deadline: number, now: number): string {
  const mins = Math.round(Math.abs(deadline - now) / 60_000);
  const text = mins >= 2880 ? `${Math.floor(mins / 1440)} days` : mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
  return deadline >= now ? `${text} left` : `${text} overdue`;
}

/** Cases that wait for a person, with the closest deadline first. Pass `caseId` to show one case. */
export function ApprovalQueue({ caseId, onDecided }: { caseId?: string; onDecided?: (id: string, action: HumanDecision["action"]) => void }) {
  const { state, hydrated, decide, setRole } = useStore();
  const toast = useToast();
  const [picked, setPicked] = useState<string | null>(null);
  const [rationale, setRationale] = useState("");
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 30_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, []);

  if (!hydrated) return <p className="hint">Loading the queue.</p>;
  const queue = state.cases.filter((c) => needsHuman(c) && (!caseId || c.id === caseId)).sort((a, b) => slaDeadline(a) - slaDeadline(b));
  if (!queue.length) return <p className="hint">No cases are waiting for a person right now.</p>;
  const c = queue.find((x) => x.id === picked) ?? queue[0];
  const v = c.lastRun?.safetyVerdict;
  const rule = RULES[c.procedureCode];
  const admin = state.role === "Operations Admin";
  const short = rationale.trim().length < MIN_RATIONALE;
  const twin = v?.reasons.find((r) => r.code.includes("DUPLICATE"))?.message.match(/PA-\d+/)?.[0];
  const other = state.cases.find((x) => x.id === twin);
  const hide = state.settings.maskPhi;

  const act = (action: HumanDecision["action"]) => {
    const result = decide(c.id, action, rationale);
    if (!result.ok) return toast(result.error, "error");
    toast(`${c.id}: decision saved and added to the ledger.`);
    setRationale("");
    setPicked(null);
    onDecided?.(c.id, action);
  };

  return (
    <div className={caseId ? "" : "grid gap-6 lg:grid-cols-[18rem_1fr]"} data-testid="approval-queue">
      {!caseId && (
        <ul className="divide-y divide-line border-y border-line lg:self-start">
          {queue.map((q) => (
            <li key={q.id}>
              <button type="button" aria-pressed={q.id === c.id} onClick={() => { setPicked(q.id); setRationale(""); }} className={`w-full px-3 py-3 text-left hover:bg-canvas ${q.id === c.id ? "bg-teal-tint" : ""}`}>
                <span className="flex items-center justify-between gap-2"><span className="font-semibold">{q.id}</span><UrgencyBadge urgency={q.urgency} /></span>
                <span className="mt-1 block text-sm">{RULES[q.procedureCode]?.name ?? q.procedureCode}, {money(q.amount)}</span>
                <span className="mt-1 flex items-center gap-1 text-sm text-ink-soft"><Clock className="size-3.5" aria-hidden />{now ? timeLeft(slaDeadline(q), now) : "Checking"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-lg font-semibold">{c.id}: {rule?.name ?? c.procedureCode}</h3>
          {v && <DecisionBadge decision={v.decision} />}
          <span className="text-sm text-ink-soft">{now ? timeLeft(slaDeadline(c), now) : ""}</span>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="table">
            <thead><tr><th scope="col">Check</th><th scope="col">This request</th><th scope="col">{other ? `Earlier case ${other.id}` : "Policy"}</th></tr></thead>
            <tbody>
              <tr><td>Patient</td><td>{mask(c.patient.name, hide)}</td><td>{other ? mask(other.patient.name, hide) : "Not used for the decision"}</td></tr>
              <tr><td>Provider</td><td>{c.provider}</td><td>{other ? other.provider : c.network === "IN" ? "In network" : `Out of network, nearest site ${c.nearestInNetworkKm} km`}</td></tr>
              <tr><td>Codes</td><td>{c.procedureCode} with {c.dxCode}</td><td>{other ? `${other.procedureCode} with ${other.dxCode}` : `Diagnosis starts with ${rule?.dx.join(" or ") ?? "none on file"}`}</td></tr>
              <tr><td>Price</td><td>{money(c.amount)}</td><td>{other ? money(other.amount) : `Benchmark ${money(rule?.benchmark ?? 0)}`}</td></tr>
              <tr><td>Evidence</td><td>{c.evidence.map(evidenceLabel).join(", ") || "None"}</td><td>{other ? other.evidence.map(evidenceLabel).join(", ") : (v?.requiredEvidence ?? rule?.evidence ?? []).map(evidenceLabel).join(", ")}</td></tr>
            </tbody>
          </table>
        </div>
        {v && v.reasons.length > 0 && (
          <div className="mt-4">
            <h4 className="font-semibold">Why a person must decide</h4>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{v.reasons.map((r) => <li key={r.code}>{r.message} <span className="text-ink-soft">[{r.policy}]</span></li>)}</ul>
          </div>
        )}
        {v && v.nextSteps.length > 0 && (
          <div className="mt-4"><h4 className="font-semibold">Suggested next steps</h4><ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{v.nextSteps.map((s) => <li key={s}>{s}</li>)}</ul></div>
        )}
        <div className="mt-5 border-t border-line pt-4">
          {admin ? (
            <>
              <label className="label" htmlFor={`rationale-${caseId ?? "queue"}`}>Your rationale</label>
              <textarea id={`rationale-${caseId ?? "queue"}`} className="input" rows={3} value={rationale} onChange={(e) => setRationale(e.target.value)} aria-describedby={`count-${caseId ?? "queue"}`} />
              <p id={`count-${caseId ?? "queue"}`} className="hint mt-1">{short ? `Write ${MIN_RATIONALE - rationale.trim().length} more characters to decide.` : "Ready. Leave out patient details."}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary" disabled={short} onClick={() => act("APPROVE")}><Check className="size-4" aria-hidden />Approve</button>
                <button type="button" className="btn btn-danger" disabled={short} onClick={() => act("DENY")}><X className="size-4" aria-hidden />Deny</button>
                <button type="button" className="btn btn-secondary" disabled={short} onClick={() => act("REQUEST_INFO")}><CircleHelp className="size-4" aria-hidden />Request Info</button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm">Only the medical director (Operations Admin) can decide this case.</p>
              <button type="button" className="btn btn-secondary" onClick={() => setRole("Operations Admin")}>Switch to Dr. Farhan Kabir</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
