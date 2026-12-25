"use client";

import { Lock } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ApprovalQueue } from "@/components/ui/ApprovalQueue";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { PERSONAS } from "@/lib/seed";
import { useStore } from "@/lib/store";
import type { AgentKey, Role } from "@/types/domain";

const AGENTS: { key: AgentKey; name: string; does: string }[] = [
  { key: "clinical", name: "Clinical Necessity", does: "Compares the evidence with the coverage policy." },
  { key: "claims", name: "Claims Integrity", does: "Checks code pairing, duplicates and treatment series." },
  { key: "network", name: "Network & Cost", does: "Checks network status, price and deadlines." },
  { key: "guardian", name: "Guardian & Responsible-AI", does: "Removes identifiers and blocks hostile text. It is locked on because no request may skip these checks." },
];

const ROLES: Role[] = ["End User", "Operations Admin", "Auditor"];
const MATRIX: [string, boolean[]][] = [
  ["Submit and edit cases", [true, false, false]],
  ["Approve, deny or request information", [false, true, false]],
  ["Change agents and threshold", [false, true, false]],
  ["Read and verify the audit ledger", [false, true, true]],
];

export function AdminConsole() {
  const { state, hydrated, updateSettings, setRole } = useStore();
  const toast = useToast();
  const [draft, setDraft] = useState<number | null>(null);
  const admin = state.role === "Operations Admin";
  const threshold = draft ?? state.settings.threshold;
  const days = state.kpis.map((k) => ({ ...k, label: k.day.slice(5) }));
  const sum = (key: "autoApproved" | "humanReview" | "returned" | "blocked") => state.kpis.reduce((t, k) => t + k[key], 0);
  const first = state.kpis[0]?.firstPass ?? 0;
  const last = state.kpis[state.kpis.length - 1]?.firstPass ?? 0;

  return (
    <div className="page">
      <PageHeader title="Admin">AI can approve, return, or escalate. Only a human can deny.</PageHeader>

      {!admin && (
        <div className="panel mb-6 flex flex-wrap items-center gap-3 p-4">
          <p className="flex items-center gap-2 text-sm"><Lock className="size-4" aria-hidden />Settings are read-only for your current role.</p>
          <button type="button" className="btn btn-secondary" onClick={() => setRole("Operations Admin")}>Switch to Dr. Farhan Kabir</button>
        </div>
      )}

      <Section title="Agents" hint="Turning an agent off sends cases to human review. It does not skip a check.">
        <ul className="divide-y divide-line">
          {AGENTS.map((a) => {
            const locked = a.key === "guardian";
            const on = locked || state.settings.agents[a.key];
            return (
              <li key={a.key} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0"><p className="font-semibold">{a.name}</p><p className="hint">{a.does}</p></div>
                <label className="flex min-h-10 shrink-0 items-center gap-2 text-sm">
                  <input type="checkbox" className="size-5 accent-teal" checked={on} disabled={locked || !admin || !hydrated} aria-label={`${a.name} agent`}
                    onChange={(e) => { updateSettings({ agents: { ...state.settings.agents, [a.key]: e.target.checked } }); toast(`${a.name} turned ${e.target.checked ? "on" : "off"}.`); }} />
                  {locked ? "Locked on" : on ? "On" : "Off"}
                </label>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Confidence threshold" hint="Cases scoring below this number go to a person.">
        <label className="label" htmlFor="threshold">Threshold: <strong>{threshold}</strong></label>
        <input id="threshold" type="range" min={50} max={100} step={1} className="w-full max-w-md accent-teal" value={threshold} disabled={!admin || !hydrated} onChange={(e) => setDraft(Number(e.target.value))} />
        <div className="mt-2">
          <button type="button" className="btn btn-primary" disabled={!admin || draft === null || draft === state.settings.threshold}
            onClick={() => { updateSettings({ threshold }); setDraft(null); toast(`Threshold set to ${threshold}.`); }}>Apply threshold</button>
        </div>
      </Section>

      <Section title="Roles" hint="The planned permissions for each role. This demo enforces only two of them: case decisions, and changes to agents and threshold. The role switcher is not real access control.">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th scope="col">Permission</th>{ROLES.map((r) => <th key={r} scope="col">{PERSONAS[r].name}<span className="block font-normal">{r}</span></th>)}</tr></thead>
            <tbody>{MATRIX.map(([name, allowed]) => <tr key={name}><th scope="row">{name}</th>{allowed.map((ok, i) => <td key={ROLES[i]}>{ok ? "✓ Yes" : "✕ No"}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </Section>

      <Section title="Review queue" hint="Cases waiting for a person, closest deadline first.">
        <ApprovalQueue />
      </Section>

      <Section title="Outcomes per day" hint="Simulated baseline. Last 14 days of synthetic data.">
        <p className="mb-3 text-sm">{sum("autoApproved")} approved by AI, {sum("humanReview")} sent to a person, {sum("returned")} returned to the clinic and {sum("blocked")} blocked.</p>
        <div className="h-72">
          {hydrated && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={days} margin={{ left: 0, right: 8, bottom: 16 }}>
                <CartesianGrid stroke="#d8e0e5" vertical={false} />
                <XAxis dataKey="label" fontSize={12} label={{ value: "Day (month-day)", position: "insideBottom", offset: -10, fontSize: 12 }} />
                <YAxis fontSize={12} width={44} label={{ value: "Cases", angle: -90, position: "insideLeft", fontSize: 12 }} />
                <Tooltip />
                <Legend verticalAlign="top" />
                <Bar dataKey="autoApproved" name="Approved by AI" stackId="a" isAnimationActive={false} fill="#0F766E" />
                <Bar dataKey="humanReview" name="Human review" stackId="a" isAnimationActive={false} fill="#B45309" />
                <Bar dataKey="returned" name="Returned" stackId="a" isAnimationActive={false} fill="#64798C" />
                <Bar dataKey="blocked" name="Blocked" stackId="a" isAnimationActive={false} fill="#B42318" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Section>

      <Section title="First-pass completeness" hint="Simulated baseline. Share of requests that arrive with all required evidence.">
        <p className="mb-3 text-sm">It moved from {first}% to {last}% over 14 days.</p>
        <div className="h-64">
          {hydrated && (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={days} margin={{ left: 0, right: 8, bottom: 16 }}>
                <CartesianGrid stroke="#d8e0e5" vertical={false} />
                <XAxis dataKey="label" fontSize={12} label={{ value: "Day (month-day)", position: "insideBottom", offset: -10, fontSize: 12 }} />
                <YAxis fontSize={12} width={44} domain={[50, 100]} label={{ value: "Percent", angle: -90, position: "insideLeft", fontSize: 12 }} />
                <Tooltip />
                <Legend verticalAlign="top" />
                <Line dataKey="firstPass" name="First-pass completeness (%)" stroke="#0F766E" strokeWidth={2} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </Section>
    </div>
  );
}
