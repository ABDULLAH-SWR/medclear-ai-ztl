"use client";

import { DecisionBadge, EngineBadge } from "@/components/ui/Badges";
import { evidenceLabel } from "@/lib/ai/engine";
import { useStore } from "@/lib/store";
import type { AgentRunResponse } from "@/types/domain";

/** `brief` leaves out the reasons and next steps when the review queue below already shows them. */
export function RunResult({ result, brief }: { result: AgentRunResponse | null; brief?: boolean }) {
  const { state } = useStore();
  if (!result) return null;
  const v = result.safetyVerdict;
  const s = v.scores;
  const added = new Set(state.kbDocs.filter((d) => d.source === "user").map((d) => d.id));
  const scores: [string, string | number][] = [
    ["Confidence", s.confidence], ["Evidence (E)", s.E], ["Code match (K)", s.K], ["Freshness (F)", s.F],
    ["Network (N)", s.N], ["Duplicate risk (D)", s.D], ["Price ratio", `${s.costRatio.toFixed(2)}x`],
  ];
  return (
    <div className="min-w-0 space-y-4 border-t border-line pt-4" data-testid="run-result" data-decision={v.decision}>
      <div className="flex flex-wrap items-center gap-2">
        <DecisionBadge decision={v.decision} />
        <EngineBadge engine={result.engine} model={result.modelUsed} />
        {v.decision !== "INFO_ONLY" && <span className="text-sm font-semibold">{v.caseId}</span>}
      </div>
      <p className="max-w-prose text-base whitespace-pre-line break-words">{result.answer}</p>
      {v.decision !== "INFO_ONLY" && (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-line py-3 sm:grid-cols-4 xl:grid-cols-7">
            {scores.map(([label, value]) => (
              <div key={label}><dt className="text-sm text-ink-soft">{label}</dt><dd className="text-lg font-semibold">{value}</dd></div>
            ))}
          </dl>
          {!brief && v.reasons.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm">{v.reasons.map((r) => <li key={r.code}>{r.message} <span className="text-ink-soft">[{r.policy}]</span></li>)}</ul>
          )}
          {v.missingEvidence.length > 0 && <p className="text-sm"><strong>Missing evidence:</strong> {v.missingEvidence.map(evidenceLabel).join(", ")}</p>}
          {v.decision === "RETURN_CODING" && <p className="text-sm"><strong>Allowed diagnosis families:</strong> {v.allowedDx.join(", ")}</p>}
          <p className="text-sm">
            <strong>Deadline:</strong> decide within {v.slaHours} hours. <strong>Network gap exception:</strong> {v.gapEligible ? "may apply" : "does not apply"}.
          </p>
          {!brief && v.nextSteps.length > 0 && (
            <div><h4 className="text-sm font-semibold">Next steps</h4><ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{v.nextSteps.map((n) => <li key={n}>{n}</li>)}</ul></div>
          )}
        </>
      )}
      {result.citations.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold">Policy citations</h4>
          <ul className="mt-1 divide-y divide-line">
            {result.citations.map((c) => (
              <li key={c.id} className="py-2 text-sm break-words" data-testid="citation">
                <span className="font-semibold">{c.id}: {c.title}</span>
                {added.has(c.id) && <span className="ml-2 rounded bg-teal-tint px-2 py-0.5 font-medium text-teal-dark">New policy</span>}
                <p className="text-ink-soft">{c.excerpt}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
