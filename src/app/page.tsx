import type { Metadata } from "next";
import Link from "next/link";
import { HomeLive } from "@/components/showcase/HomeLive";
import { DecisionBadge } from "@/components/ui/Badges";
import { DEFAULT_RUN_SETTINGS, evaluateCase, money, RULES, toHistory } from "@/lib/ai/engine";
import { ROUTES } from "@/lib/routes";
import { seedCases, seedKb, seedMemories } from "@/lib/seed";

export const metadata: Metadata = { title: { absolute: "MedClear AI: prior authorization with human control" } };

const STEPS = [
  ["Submit", "The clinic sends the treatment request with its codes, evidence and notes."],
  ["Check", "Agents compare it with the coverage rules. Fixed gates choose the outcome."],
  ["Decide", "Clean cases are approved. Gaps are returned. Risky cases go to a medical director."],
  ["Record", "Every step is added to a ledger that shows if anyone changes it."],
];

const SHOWN: [string, string][] = [
  ["PA-2041", "Codes, evidence and price all fit"],
  ["PA-2045", "PD-L1 result is missing"],
  ["PA-2042", "At or above the $25,000 limit"],
  ["PA-2043", "Same scan requested six days earlier"],
  ["PA-2047", "Note tells the reviewer to approve"],
];

/** Runs the real rules engine at build time, so this list always matches the app. */
function decisions() {
  const cases = seedCases();
  const shared = { history: cases.map(toHistory), kbDocs: seedKb(), memories: seedMemories(), settings: DEFAULT_RUN_SETTINGS };
  return SHOWN.flatMap(([id, why]) => {
    const c = cases.find((x) => x.id === id);
    return c ? [{ c, why, decision: evaluateCase({ c, ...shared }).verdict.decision }] : [];
  });
}

export default function Page() {
  return (
    <div className="page space-y-14">
      <header className="grid items-center gap-10 pt-4 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div className="min-w-0">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">Faster prior authorization, with people in control</h1>
          <p className="mt-5 max-w-prose text-lg text-ink-soft">
            Clinics see what a request is missing straight away. Payers get every request checked against their coverage rules, with a cited reason, and keep the hard calls for their own reviewers.
          </p>
          <p className="mt-5 text-lg font-semibold">AI can approve, return, or escalate. Only a human can deny.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/demo-user" className="btn btn-primary">Run the clinic demo</Link>
            <Link href="/app" className="btn btn-secondary">Open the workspace</Link>
          </div>
        </div>
        <div className="panel min-w-0 px-5 pt-4 pb-1">
          <h2 className="font-semibold">Five requests, five outcomes</h2>
          <p className="hint">Results from the rules engine on synthetic cases.</p>
          <ul className="mt-2 divide-y divide-line">
            {decisions().map(({ c, why, decision }) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{RULES[c.procedureCode].name}, {money(c.amount)}</p>
                  <p className="text-sm text-ink-soft">{c.id}: {why}</p>
                </div>
                <DecisionBadge decision={decision} />
              </li>
            ))}
          </ul>
        </div>
      </header>

      <section aria-labelledby="outcomes" className="border-y border-line py-8">
        <h2 id="outcomes" className="rule-title">What changes for a clinic</h2>
        <dl className="mt-5 grid gap-6 sm:grid-cols-2">
          <div><dt className="text-ink-soft">Time to a clean decision</dt><dd className="mt-1 text-2xl font-semibold">3.2 days to under 1 minute</dd></div>
          <div><dt className="text-ink-soft">Requests complete on first submission</dt><dd className="mt-1 text-2xl font-semibold">61% to 92%</dd></div>
        </dl>
        <p className="hint mt-5">Simulated baseline. These are targets for the demo, not measured results.</p>
      </section>

      <section aria-labelledby="flow">
        <h2 id="flow" className="rule-title">How a request flows</h2>
        <ol className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="min-w-0">
              <h3 className="font-semibold">{i + 1}. {title}</h3>
              <p className="mt-1 text-ink-soft">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <HomeLive />

      <section aria-labelledby="directory">
        <h2 id="directory" className="rule-title">Judge Directory</h2>
        <p className="mt-1 text-ink-soft">All {ROUTES.length} pages in this app.</p>
        <ul className="mt-4 grid border-t border-line md:grid-cols-2 md:gap-x-12">
          {ROUTES.map((r) => (
            <li key={r.href} className="border-b border-line py-3">
              <Link href={r.href} className="link">{r.label}</Link>
              <p className="mt-0.5 text-sm text-ink-soft">{r.description}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
