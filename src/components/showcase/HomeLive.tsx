"use client";

import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { EngineBadge } from "@/components/ui/Badges";
import { Section } from "@/components/ui/PageHeader";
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
    <>
      <Section title="Live numbers" hint="Synthetic demo data held in this browser. The figures change as you work through cases.">
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {figures.map(([label, value]) => (
            <div key={label} className="min-w-0 border-l-2 border-line pl-3">
              <dt className="hint">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{hydrated ? value : "..."}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="System health" hint="Read from /api/health when this page opens.">
        <div aria-live="polite" className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {health === null && <span className="inline-flex items-center gap-2"><Clock className="size-4" aria-hidden />Checking system health</span>}
          {health === "error" && <span className="inline-flex items-center gap-2 text-red"><CircleAlert className="size-4" aria-hidden />Health check failed. Reload the page to try again.</span>}
          {health !== null && health !== "error" && (
            <>
              <span className="inline-flex items-center gap-2"><CircleCheck className="size-4 text-teal" aria-hidden />Status: {health.status}</span>
              <EngineBadge engine={health.engine} />
              <span>Gemini key: {health.providers.gemini ? "configured" : "not configured"}</span>
              <span>Groq key: {health.providers.groq ? "configured" : "not configured"}</span>
            </>
          )}
        </div>
      </Section>
    </>
  );
}
