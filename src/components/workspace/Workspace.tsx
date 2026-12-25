"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { StatusBadge } from "@/components/ui/Badges";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { money, RULES } from "@/lib/ai/engine";
import { useStore, type CaseDraft } from "@/lib/store";
import type { AgentRunResponse, CaseStatus } from "@/types/domain";
import { Automations } from "./Automations";
import { CaseDetail } from "./CaseDetail";
import { IntakeForm } from "./IntakeForm";
import { MemoryPanel } from "./MemoryPanel";
import { RunResult } from "./RunResult";
import { TraceTimeline } from "./TraceTimeline";

const TABS = ["Cases", "Memory", "Automations"] as const;
type Tab = (typeof TABS)[number];
const FILTERS: [CaseStatus | "ALL", string][] = [
  ["ALL", "All statuses"], ["SUBMITTED", "Submitted"], ["APPROVED", "Approved"], ["IN_REVIEW", "In review"], ["HELD", "On hold"],
  ["RETURNED", "Returned"], ["BLOCKED", "Blocked"], ["DENIED", "Denied by human"], ["INFO_REQUESTED", "Info requested"],
];

export function Workspace() {
  const { state, hydrated, runCase, runText, submitCase, updateSettings } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("Cases");
  const [selected, setSelected] = useState("PA-2041");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CaseStatus | "ALL">("ALL");
  const [intake, setIntake] = useState(false);
  const [ask, setAsk] = useState("");
  const [answer, setAnswer] = useState<AgentRunResponse | null>(null);
  const [busy, setBusy] = useState<"ask" | "intake" | null>(null);

  const q = query.trim().toLowerCase();
  const list = state.cases.filter((c) => (filter === "ALL" || c.status === filter) && `${c.id} ${c.procedureCode} ${RULES[c.procedureCode]?.name ?? ""} ${c.provider} ${c.facility}`.toLowerCase().includes(q));
  const current = state.cases.find((c) => c.id === selected) ?? state.cases[0];

  const pick = (id: string) => {
    setSelected(id);
    // On a small screen the details sit below the list, so bring them into view.
    if (window.innerWidth < 1024) document.getElementById("case-detail")?.scrollIntoView();
  };

  const submitText = async (e: FormEvent) => {
    e.preventDefault();
    if (!ask.trim()) return;
    setBusy("ask");
    try {
      const result = await runText(ask);
      const { caseId, decision } = result.safetyVerdict;
      const found = decision !== "INFO_ONLY" && decision !== "BLOCKED_INJECTION" && state.cases.some((c) => c.id === caseId);
      if (found) setSelected(caseId);
      setAnswer(found ? null : result);
    } catch {
      toast("The agents could not run. Try again.", "error");
    } finally {
      setBusy(null);
    }
  };
  const submitIntake = async (d: CaseDraft) => {
    setBusy("intake");
    try {
      const id = submitCase(d);
      setSelected(id);
      setFilter("ALL");
      setQuery("");
      await runCase(id);
      setIntake(false);
      toast(`${id} submitted and checked.`);
    } catch {
      toast("The case was saved, but the agents could not run.", "error");
    } finally {
      setBusy(null);
    }
  };
  const move = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <div className="page">
      <PageHeader
        title="Workspace"
        actions={
          <>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" className="size-4" checked={state.settings.maskPhi} onChange={(e) => updateSettings({ maskPhi: e.target.checked })} />
              Mask patient details on screen
            </label>
            <button type="button" className="btn btn-primary" aria-expanded={intake} onClick={() => { setIntake((x) => !x); setTab("Cases"); }}>{intake ? "Close form" : "New case"}</button>
          </>
        }
      >
        AI can approve, return, or escalate. Only a human can deny. Redaction before model calls is always on.
      </PageHeader>

      <div role="tablist" aria-label="Workspace sections" className="mb-6 flex gap-1 border-b border-line">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls={`panel-${t}`} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)} onKeyDown={move}
            className={`min-h-10 border-b-2 px-3 text-sm font-semibold ${tab === t ? "border-teal text-teal-dark" : "border-transparent text-ink-soft"}`}>{t}</button>
        ))}
      </div>

      <div role="tabpanel" id="panel-Cases" aria-labelledby="tab-Cases" hidden={tab !== "Cases"}>
        {intake && <Section title="New case"><IntakeForm onSubmit={submitIntake} busy={busy === "intake"} /></Section>}
        <div className="mb-6">
          <form onSubmit={submitText} className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="shrink-0 text-sm font-medium" htmlFor="ask">Ask a policy question, or run a case by ID</label>
            <input id="ask" className="input min-w-0 flex-1" placeholder="When does a gap exception apply?" value={ask} onChange={(e) => setAsk(e.target.value)} />
            <button type="submit" className="btn btn-secondary" disabled={!ask.trim() || busy !== null || !hydrated}>{busy === "ask" ? "Running" : "Send"}</button>
          </form>
          {answer && (
            <div className="panel mt-4 space-y-4 px-5 pb-5">
              <RunResult result={answer} />
              <TraceTimeline trace={answer.trace} />
              <button type="button" className="btn btn-quiet" onClick={() => setAnswer(null)}>Clear answer</button>
            </div>
          )}
        </div>
        <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="min-w-0 space-y-3">
            <div><label className="label" htmlFor="search">Search cases</label><input id="search" type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
            <div>
              <label className="label" htmlFor="status">Status</label>
              <select id="status" className="input" value={filter} onChange={(e) => setFilter(e.target.value as CaseStatus | "ALL")}>
                {FILTERS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            </div>
            <ul className="panel max-h-96 divide-y divide-line overflow-y-auto lg:max-h-[70vh]">
              {list.map((c) => (
                <li key={c.id}>
                  <button type="button" data-testid={`case-${c.id}`} aria-pressed={c.id === current?.id} onClick={() => pick(c.id)} className={`w-full px-3 py-3 text-left hover:bg-canvas ${c.id === current?.id ? "bg-teal-tint" : ""}`}>
                    <span className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{c.id}</span><StatusBadge status={c.status} /></span>
                    <span className="mt-1 block text-sm">{RULES[c.procedureCode]?.name ?? c.procedureCode}, {money(c.amount)}</span>
                  </button>
                </li>
              ))}
              {!list.length && <li className="p-3 text-sm text-ink-soft">No cases match. Clear the search or pick another status.</li>}
            </ul>
          </div>
          <div id="case-detail" className="min-w-0">{current && <CaseDetail key={current.id} c={current} />}</div>
        </div>
      </div>
      <div role="tabpanel" id="panel-Memory" aria-labelledby="tab-Memory" hidden={tab !== "Memory"}><MemoryPanel /></div>
      <div role="tabpanel" id="panel-Automations" aria-labelledby="tab-Automations" hidden={tab !== "Automations"}>
        <Automations />
      </div>
    </div>
  );
}
