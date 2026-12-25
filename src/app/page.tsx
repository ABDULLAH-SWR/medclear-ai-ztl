import type { Metadata } from "next";
import Link from "next/link";
import { HomeLive } from "@/components/showcase/HomeLive";
import { Section } from "@/components/ui/PageHeader";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = { title: { absolute: "MedClear AI: prior authorization with human control" } };

const STEPS = [
  ["Submit", "The clinic sends the treatment request with its codes, evidence and notes."],
  ["Check", "Agents compare it with the coverage rules. Fixed gates choose the outcome."],
  ["Decide", "Clean cases are approved. Gaps are returned. Risky cases go to a medical director."],
  ["Record", "Every step is added to a ledger that shows if anyone changes it."],
];

export default function Page() {
  return (
    <div className="page">
      <header className="mb-8 max-w-3xl">
        <h1 className="text-3xl font-semibold sm:text-5xl">Faster prior authorization, with people in control</h1>
        <p className="mt-4 text-lg text-ink-soft">
          Clinics submit treatment requests and see what is missing straight away. Payers get each request checked against their coverage rules, with a cited reason, and keep the hard calls for their own reviewers.
        </p>
        <p className="mt-4 text-lg font-semibold">AI can approve, return, or escalate. Only a human can deny.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/demo-user" className="btn btn-primary">Run the clinic demo</Link>
          <Link href="/app" className="btn btn-secondary">Open the workspace</Link>
        </div>
      </header>

      <Section title="Simulated baseline" hint="Target outcomes for the demo. They are not measured results.">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="hint">Time to a clean decision</dt><dd className="text-2xl font-semibold tabular-nums">3.2 days to under 1 minute</dd></div>
          <div><dt className="hint">Complete on first submission</dt><dd className="text-2xl font-semibold tabular-nums">61% to 92%</dd></div>
        </dl>
      </Section>

      <HomeLive />

      <Section title="How a request flows">
        <ol className="grid gap-4 md:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="min-w-0 border-t-2 border-teal pt-3">
              <h3 className="font-semibold">{i + 1}. {title}</h3>
              <p className="mt-1 text-ink-soft">{text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Judge Directory" hint={`All ${ROUTES.length} pages in this app.`}>
        <ul className="divide-y divide-line">
          {ROUTES.map((r) => (
            <li key={r.href} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-4">
              <Link href={r.href} className="link font-medium sm:w-48 sm:shrink-0">{r.label}</Link>
              <span className="text-ink-soft">{r.description}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
