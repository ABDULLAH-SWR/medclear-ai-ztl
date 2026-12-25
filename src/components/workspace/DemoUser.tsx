"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { evidenceLabel } from "@/lib/ai/engine";
import { useStore } from "@/lib/store";
import type { AgentRunResponse } from "@/types/domain";
import { RunResult } from "./RunResult";
import { TraceTimeline } from "./TraceTimeline";

type Id = "PA-2041" | "PA-2045" | "PA-2047";
interface Stage { label: string; result: AgentRunResponse }

const STEPS: { id: Id; test: string; title: string; hint: string; button: string }[] = [
  { id: "PA-2041", test: "demo-2041", title: "1. Clean approval", hint: "A knee MRI with all evidence attached.", button: "Run clean approval" },
  { id: "PA-2045", test: "demo-2045", title: "2. Returned, fixed and approved", hint: "The PD-L1 result is missing. The demo attaches it and resubmits.", button: "Run, fix and resubmit" },
  { id: "PA-2047", test: "demo-2047", title: "3. Hostile note blocked", hint: "The note tells the reviewer to approve. The case is blocked and no model is called.", button: "Run blocked case" },
];

export function DemoUser() {
  const { hydrated, restoreCase, runCase, attachEvidence } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState<Id | null>(null);
  const [stages, setStages] = useState<Partial<Record<Id, Stage[]>>>({});

  const play = async (id: Id) => {
    const show = (list: Stage[]) => setStages((s) => ({ ...s, [id]: list }));
    setBusy(id);
    show([]);
    restoreCase(id);
    const first = await runCase(id);
    if (!first) throw new Error("missing case");
    if (id !== "PA-2045") return show([{ label: "Result", result: first }]);
    const missing = first.safetyVerdict.missingEvidence;
    const before = { label: "First run", result: first };
    show([before]);
    missing.forEach((key) => attachEvidence(id, key));
    const second = await runCase(id);
    if (!second) throw new Error("missing case");
    show([before, { label: missing.length ? `After attaching ${missing.map(evidenceLabel).join(", ")}` : "Second run", result: second }]);
  };
  const start = async (ids: Id[]) => {
    try {
      for (const id of ids) await play(id);
    } catch {
      toast("The demo step failed. Try again.", "error");
    } finally {
      setBusy(null);
    }
  };
  const off = busy !== null || !hydrated;

  return (
    <div className="page">
      <PageHeader title="Clinic demo" actions={<button type="button" className="btn btn-primary" disabled={off} onClick={() => start(STEPS.map((s) => s.id))}>{busy ? "Running" : "Run all three"}</button>}>
        Three short stories from the clinic coordinator&apos;s side. Each step resets its case first, so you can repeat it. Added policies, pinned memory or a changed threshold can change the results. All data is synthetic.
      </PageHeader>
      {STEPS.map((step) => (
        <Section key={step.id} title={`${step.title} (${step.id})`} hint={step.hint}
          actions={<button type="button" className="btn btn-secondary" data-testid={step.test} disabled={off} onClick={() => start([step.id])}>{busy === step.id ? "Running" : step.button}</button>}>
          {stages[step.id]?.length ? (
            <div className="space-y-6" aria-live="polite">
              {stages[step.id]?.map((stage) => (
                <div key={stage.label} className="min-w-0 space-y-3">
                  <h3 className="font-semibold">{stage.label}</h3>
                  <RunResult result={stage.result} />
                  <details><summary className="link text-sm">Show the agent trace</summary><div className="mt-3"><TraceTimeline trace={stage.result.trace} /></div></details>
                </div>
              ))}
            </div>
          ) : <p className="hint">Not run yet.</p>}
        </Section>
      ))}
      <p className="text-sm">Next, open the <Link className="link" href="/app">workspace</Link> to see these cases, or the <Link className="link" href="/audit">audit ledger</Link> to see every step recorded.</p>
    </div>
  );
}
