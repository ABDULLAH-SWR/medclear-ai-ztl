import { Ban, ChevronRight, CircleCheck, CircleMinus, Flag } from "lucide-react";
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
              <details className="group">
                <summary className="flex list-none items-start gap-3 py-3 text-sm hover:bg-canvas [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="mt-0.5 size-4 shrink-0 text-ink-soft transition-transform duration-150 group-open:rotate-90" aria-hidden />
                  <span className="grid min-w-0 flex-1 gap-x-4 gap-y-1 sm:grid-cols-[6rem_minmax(0,1fr)_auto]">
                    <span className={`flex items-center gap-1 self-start font-medium ${s.color}`}><s.icon className="size-4 shrink-0" aria-hidden />{s.text}</span>
                    <span className="min-w-0"><span className="block font-semibold">{t.agent}</span><span className="block text-ink-soft">{t.title}. {t.verdict}</span></span>
                    <span className="text-ink-soft sm:text-right">{t.latencyMs < 1 ? "<1 ms" : `${Math.round(t.latencyMs)} ms`}<span className="sm:block"><span className="sm:hidden">, </span>confidence {t.confidence}</span></span>
                  </span>
                </summary>
                <dl className="space-y-2 pb-4 pl-7 text-sm break-words">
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
