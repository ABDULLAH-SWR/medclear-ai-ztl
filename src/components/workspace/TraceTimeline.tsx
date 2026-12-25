import { Ban, CircleCheck, CircleMinus, Flag } from "lucide-react";
import type { TraceStep } from "@/types/domain";

const STATUS = {
  pass: { icon: CircleCheck, text: "Passed", color: "text-teal" },
  flag: { icon: Flag, text: "Flagged", color: "text-amber" },
  block: { icon: Ban, text: "Blocked", color: "text-red" },
  skipped: { icon: CircleMinus, text: "Skipped", color: "text-ink-soft" },
} as const;

export function TraceTimeline({ trace }: { trace: TraceStep[] }) {
  if (!trace.length) return null;
  return (
    <div className="min-w-0" data-testid="trace">
      <h3 className="text-lg font-semibold">Agent Execution Trace Timeline</h3>
      <ol className="mt-2 divide-y divide-line border-y border-line">
        {trace.map((t) => {
          const s = STATUS[t.status];
          return (
            <li key={t.id}>
              <details>
                <summary className="py-2 text-sm">
                  <span className={`inline-flex items-center gap-1 align-middle font-medium ${s.color}`}><s.icon className="size-4" aria-hidden />{s.text}</span>
                  <span className="ml-2 font-semibold">{t.agent}</span>
                  <span className="ml-2">{t.title}</span>
                  <span className="ml-2 text-ink-soft">{t.latencyMs < 1 ? "<1 ms" : `${Math.round(t.latencyMs)} ms`}, confidence {t.confidence}, {t.verdict}</span>
                </summary>
                <dl className="space-y-2 pb-3 text-sm break-words">
                  <div><dt className="font-medium">Redacted input</dt><dd className="font-mono text-ink-soft">{t.input}</dd></div>
                  <div><dt className="font-medium">Tool</dt><dd className="font-mono text-ink-soft">{t.tool}</dd></div>
                  <div><dt className="font-medium">Output</dt><dd><ul className="list-disc pl-5">{t.output.map((line, i) => <li key={i}>{line}</li>)}</ul></dd></div>
                  <div><dt className="font-medium">Citations</dt><dd className="text-ink-soft">{t.citations.join(", ") || "None"}</dd></div>
                </dl>
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
