"use client";

import Link from "next/link";
import { useState } from "react";
import { ApprovalQueue } from "@/components/ui/ApprovalQueue";
import { StatusBadge } from "@/components/ui/Badges";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { needsHuman, useStore } from "@/lib/store";
import type { AgentRunResponse } from "@/types/domain";
import { RunResult } from "./RunResult";

type Key = "2042" | "2043" | "2048";

export function DemoAdmin() {
  const { state, hydrated, restoreCase, runCase, setRole, updateSettings } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState<Key | null>(null);
  const [runs, setRuns] = useState<Partial<Record<Key, AgentRunResponse[]>>>({});

  const run = async (id: string) => {
    const result = await runCase(id);
    if (!result) throw new Error("missing case");
    return result;
  };
  const flip = async () => {
    const before = state.settings.threshold;
    try {
      updateSettings({ threshold: 85 });
      const low = await run("PA-2048");
      setRuns((r) => ({ ...r, "2048": [low] }));
      updateSettings({ threshold: 92 });
      const high = await run("PA-2048");
      setRuns((r) => ({ ...r, "2048": [low, high] }));
    } finally {
      updateSettings({ threshold: before });
    }
  };
  const start = async (key: Key) => {
    if (state.role !== "Operations Admin") {
      setRole("Operations Admin");
      toast("Role set to Operations Admin (Dr. Farhan Kabir).");
    }
    setBusy(key);
    setRuns((r) => ({ ...r, [key]: [] }));
    try {
      restoreCase(`PA-${key}`);
      if (key === "2048") await flip();
      else {
        const result = await run(`PA-${key}`);
        setRuns((r) => ({ ...r, [key]: [result] }));
      }
    } catch {
      toast("The demo step failed. Try again.", "error");
    } finally {
      setBusy(null);
    }
  };

  const button = (key: Key, label: string) => (
    <button type="button" className="btn btn-primary" data-testid={`demo-${key}`} disabled={busy !== null || !hydrated} onClick={() => start(key)}>{busy === key ? "Running" : label}</button>
  );
  const review = (key: "2042" | "2043") => {
    const result = runs[key]?.[0];
    const c = state.cases.find((x) => x.id === `PA-${key}`);
    if (!result || !c) return <p className="hint">Not run yet.</p>;
    return (
      <div className="space-y-5" aria-live="polite">
        <RunResult result={result} brief={needsHuman(c)} />
        {needsHuman(c) ? <ApprovalQueue caseId={c.id} /> : (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <StatusBadge status={c.status} />
            <p>{c.humanDecision ? `${c.humanDecision.by} decided this case. The decision is in the ledger.` : "This run did not need a person."}</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="page">
      <PageHeader title="Director demo">
        Three decisions from the medical director&apos;s side. The first button you press switches the role to Operations Admin. Each step resets its case first. Pinned watch note MEM-02, added policies or a changed threshold can change the results. All data is synthetic.
      </PageHeader>
      <Section title="1. High-cost sign-off (PA-2042)" hint="A knee replacement above the $25,000 limit goes to a person." actions={button("2042", "Run high-cost case")}>{review("2042")}</Section>
      <Section title="2. Duplicate hold (PA-2043)" hint="The same member and procedure as PA-2031, six days later. Both cases are shown side by side." actions={button("2043", "Run duplicate case")}>{review("2043")}</Section>
      <Section title="3. Threshold change (PA-2048)" hint={`Run at a threshold of 85, then at 92. The threshold then returns to its earlier value (now ${state.settings.threshold}).`} actions={button("2048", "Run at 85 and 92")}>
        {runs["2048"]?.length ? (
          <div className="grid gap-6 lg:grid-cols-2" aria-live="polite">
            {runs["2048"].map((result, i) => (
              <div key={i} className="min-w-0 space-y-3"><h3 className="font-semibold">Threshold {i === 0 ? 85 : 92}</h3><RunResult result={result} /></div>
            ))}
          </div>
        ) : <p className="hint">Not run yet.</p>}
      </Section>
      <p className="text-sm">See the full record in the <Link className="link" href="/audit">audit ledger</Link>.</p>
    </div>
  );
}
