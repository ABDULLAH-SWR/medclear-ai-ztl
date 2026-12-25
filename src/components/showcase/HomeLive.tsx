"use client";

import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { EngineBadge } from "@/components/ui/Badges";
import { needsHuman, useStore } from "@/lib/store";

interface Health {
  status: string;
  engine: "live" | "fallback";
  providers: { gemini: boolean; groq: boolean };
}

export function HomeLive() {
  const { state, hydrated } = useStore();
  const [health, setHealth] = useState<Health | "error" | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((r) => (r.ok ? (r.json() as Promise<Health>) : Promise.reject(new Error("health"))))
      .then((h) => active && setHealth(h))
      .catch(() => active && setHealth("error"));
    return () => {
      active = false;
    };
  }, []);

  const submitted = state.kpis.reduce((n, d) => n + d.submitted, 0);
  const auto = state.kpis.reduce((n, d) => n + d.autoApproved, 0);
  const figures: [string, string | number][] = [
    ["Cases in this browser", state.cases.length],
    ["Waiting for a human", state.cases.filter(needsHuman).length],
    ["Approved cases", state.cases.filter((c) => c.status === "APPROVED").length],
    [`Requests, last ${state.kpis.length} days`, submitted],
    ["Share approved by AI", submitted ? `${Math.round((100 * auto) / submitted)}%` : "0%"],
  ];

  return (
    <section aria-labelledby="numbers" className="panel grid divide-y divide-line lg:grid-cols-[1.6fr_1fr] lg:divide-x lg:divide-y-0">
      <div className="min-w-0 p-6">
        <h2 id="numbers" className="rule-title">Live numbers</h2>
        <p className="hint mt-1">Synthetic data held in this browser. The first three change as you work.</p>
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
          {figures.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-sm text-ink-soft">{label}</dt>
              <dd className="text-2xl font-semibold">{hydrated ? value : "..."}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="min-w-0 p-6" aria-live="polite">
        <h2 className="rule-title">System health</h2>
        {health === null && <p className="mt-5 flex items-center gap-2"><Clock className="size-4" aria-hidden />Checking system health</p>}
        {health === "error" && <p className="mt-5 flex items-center gap-2 text-red"><CircleAlert className="size-4 shrink-0" aria-hidden />Health check failed. Reload the page to try again.</p>}
        {health !== null && health !== "error" && (
          <dl className="mt-3 divide-y divide-line text-sm">
            <div className="flex items-center justify-between gap-3 py-2"><dt className="text-ink-soft">API</dt><dd className="flex items-center gap-1.5 font-medium text-teal"><CircleCheck className="size-4" aria-hidden />Working</dd></div>
            <div className="flex items-center justify-between gap-3 py-2"><dt className="text-ink-soft">Engine</dt><dd><EngineBadge engine={health.engine} /></dd></div>
            <div className="flex items-center justify-between gap-3 py-2"><dt className="text-ink-soft">Gemini key</dt><dd className="font-medium">{health.providers.gemini ? "Configured" : "Not configured"}</dd></div>
            <div className="flex items-center justify-between gap-3 py-2"><dt className="text-ink-soft">Groq key</dt><dd className="font-medium">{health.providers.groq ? "Configured" : "Not configured"}</dd></div>
          </dl>
        )}
      </div>
    </section>
  );
}
