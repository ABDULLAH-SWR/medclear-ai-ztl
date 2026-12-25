import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { evidenceLabel, RULES } from "@/lib/ai/engine";

export const metadata: Metadata = { title: "Docs" };

const CONTENTS = [["guide", "User guide"], ["rules", "Decision rules"], ["api", "API reference"], ["governance", "Governance"], ["limits", "Honest limits"]];

const GUIDE = [
  { who: "Nusrat Jahan, clinic coordinator (End User)", steps: ["Open the Workspace and pick or submit a case.", "Run the agents and read the decision, reasons and citations.", "If the case is returned, attach the missing evidence or fix the codes, then run it again."] },
  { who: "Dr. Farhan Kabir, medical director (Operations Admin)", steps: ["Switch role in the header and open Admin.", "Work the review queue in deadline order.", "Approve, deny or request information with a reason of at least 15 characters."] },
  { who: "Elena Voss, compliance (Auditor)", steps: ["Open the Audit ledger and search or filter entries.", "Export as CSV or JSON.", "Verify the chain, then simulate tampering to see the broken entry flagged."] },
];

const GATES = [
  "Injection found: blocked. Scores are zero and no model is called.",
  "Duplicate score 90 or more: held as duplicate.",
  "Diagnosis code does not match the procedure: returned for coding. Codes are never changed automatically.",
  "Evidence incomplete and not emergent: returned with the missing items.",
  "Amount 25,000 USD or more, cost ratio over 1.50, out of network, duplicate score 70 to 89, confidence below the threshold, emergent and incomplete, watchlist memory, or no valid citation: human review.",
  "Otherwise: approved by AI.",
];

const FORMULAS = [
  "E (completeness) = round(100 x evidence met / evidence required). Active policies for the code can add required items.",
  "K (code pairing) = 100 if the diagnosis prefix matches, otherwise 0.",
  "F (freshness) = 100 up to 90 days old, 50 up to 180 days, otherwise 0.",
  "N (network) = 100 in network, 60 out of network.",
  "Confidence = round(0.40E + 0.25K + 0.20F + 0.15N). The default threshold is 85.",
  "D (duplicate risk) = 70 for an earlier case with the same member and procedure, plus 20 within 30 days, plus 10 with the same provider. A different cycle in the same treatment series scores 0.",
  "Cost ratio = amount / benchmark.",
];

const REQUEST = `POST /api/agents/run
Content-Type: application/json

{ "input": "Check PA-2041" }`;

const RESPONSE = `{
  "answer": "...",
  "trace": [ ... ],
  "citations": [ { "id": "KB-01", "title": "...", "excerpt": "..." } ],
  "safetyVerdict": { "caseId": "PA-2041", "decision": "AUTO_APPROVE", "reasons": [ ... ], "scores": { "confidence": 100 } },
  "auditEntries": [ ... ],
  "engine": "fallback",
  "modelUsed": "..."
}`;

const bullets = (items: string[]) => <ul className="list-disc space-y-2 pl-5">{items.map((t) => <li key={t}>{t}</li>)}</ul>;

export default function Page() {
  return (
    <div className="page">
      <PageHeader title="Docs">How to use MedClear AI, how it decides, and what it does not do.</PageHeader>
      <nav aria-label="Contents" className="mb-6">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">{CONTENTS.map(([id, label]) => <li key={id}><a href={`#${id}`} className="link">{label}</a></li>)}</ul>
      </nav>

      <Section id="guide" title="User guide" hint="Roles are a demo switcher, not access control.">
        <div className="divide-y divide-line">
          {GUIDE.map((g) => (
            <div key={g.who} className="py-3">
              <h3 className="mb-2 font-semibold">{g.who}</h3>
              <ol className="list-decimal space-y-1 pl-5">{g.steps.map((s) => <li key={s}>{s}</li>)}</ol>
            </div>
          ))}
        </div>
      </Section>

      <Section id="rules" title="Decision rules">
        <div className="overflow-x-auto">
          <table className="table min-w-[40rem]">
            <thead><tr><th>Code</th><th>Procedure</th><th>Diagnosis</th><th>Required evidence</th><th>Benchmark (USD)</th><th>Policy</th></tr></thead>
            <tbody>
              {Object.values(RULES).map((r) => (
                <tr key={r.code}><td>{r.code}</td><td>{r.name}</td><td>{r.dx.join(", ")}</td><td>{r.evidence.map((e) => evidenceLabel(e)).join(", ")}</td><td className="tabular-nums">{r.benchmark}</td><td>{r.sop}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 className="mt-6 mb-2 font-semibold">Scores</h3>
        {bullets(FORMULAS)}
        <h3 className="mt-6 mb-2 font-semibold">Gates, in order (first match decides)</h3>
        <ol className="list-decimal space-y-2 pl-5">{GATES.map((g) => <li key={g}>{g}</li>)}</ol>
      </Section>

      <Section id="api" title="API reference" hint="The full list of endpoints is on the Architecture page.">
        <p className="mb-3">Text containing a case number such as PA-2041 loads that case. Other text gets a cited policy answer. With no input, PA-2041 is used. Missing policies and memory fall back to the seed data. The response below is shortened.</p>
        <h3 className="mb-2 font-semibold">Request</h3>
        <pre className="overflow-x-auto rounded bg-canvas p-3 text-sm">{REQUEST}</pre>
        <h3 className="mt-4 mb-2 font-semibold">Response</h3>
        <pre className="overflow-x-auto rounded bg-canvas p-3 text-sm">{RESPONSE}</pre>
        <p className="mt-3"><Link href="/architecture" className="link">See all endpoints</Link></p>
      </Section>

      <Section id="governance" title="Governance">
        {bullets([
          "AI can approve, return, or escalate. Only a human can deny.",
          "Patient identifiers are redacted before every external model call. The screen toggle only masks what you see.",
          "A model writes the explanation only. Output that does not match the rules is rejected.",
          "Memory can add caution or next steps. It never loosens a gate.",
          "Every step is added to the hash-chained ledger, without patient details.",
          "Data residency, retention and zero model training are each a Simulated Policy Control (Production Blueprint).",
        ])}
      </Section>

      <Section id="limits" title="Honest limits">
        {bullets([
          "All data is synthetic. This is not medical advice.",
          "Data is stored in your browser.",
          "There is no login. Anyone can switch role.",
          "The redaction and injection shields match English patterns and can miss new attacks.",
          "Policy controls for residency, retention and training are simulated.",
          "The ledger shows tampering, but someone who controls the browser could rebuild the whole chain.",
          "Outcome figures are a simulated baseline, not measured results.",
        ])}
      </Section>
    </div>
  );
}
