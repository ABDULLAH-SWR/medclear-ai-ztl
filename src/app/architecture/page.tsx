import type { Metadata } from "next";
import { ArchitectureDiagram } from "@/components/showcase/ArchitectureDiagram";
import { PageHeader, Section } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Architecture" };

const STACK = [
  ["Next.js App Router and TypeScript", "One codebase for pages and API routes. Shared types keep the two in step."],
  ["React Context and localStorage", "The demo needs no database or login. Reset Demo Data returns to the seed."],
  ["Stateless API routes", "Each request carries its own policies, memory and settings. The server keeps nothing between requests."],
  ["Deterministic rules first", "Fixed code chooses the decision. A model only writes the explanation."],
  ["Model cascade", "If one provider fails or returns output that does not match the rules, the next is tried. If all fail, the app answers from the rules."],
  ["SHA-256 hash chain", "Each ledger entry includes the hash of the one before it, so edits show up on verification."],
];

const API = [
  ["POST", "/api/agents/run", "input, kbDocs, pinnedMemory, settings", "answer, trace, citations, safetyVerdict, auditEntries, engine, modelUsed"],
  ["GET", "/api/health", "none", "status, service, time, engine, providers, storage"],
  ["POST", "/api/workflows/execute", "automationId, threshold, plus the run fields", "automationId, triggered, metricValue, message, result"],
  ["GET", "/api/knowledge", "none", "seed policy documents"],
  ["POST", "/api/knowledge", "title, content", "safe, attackPhrases, identifiers, identifierTypes"],
  ["GET", "/api/audit", "none", "seed entries and a verification report"],
  ["POST", "/api/audit", "entries", "verification report"],
];

export default function Page() {
  return (
    <div className="page">
      <PageHeader title="Architecture">
        <p>Case data goes from your browser to this app&apos;s own API to be processed, and is not stored there. Only redacted text crosses to external models.</p>
      </PageHeader>
      <Section title="Data flow" hint="Scroll the diagram sideways on a small screen.">
        <ArchitectureDiagram />
      </Section>
      <Section title="Why this stack">
        <dl className="divide-y divide-line">
          {STACK.map(([name, why]) => (
            <div key={name} className="py-3"><dt className="font-medium">{name}</dt><dd className="text-ink-soft">{why}</dd></div>
          ))}
        </dl>
      </Section>
      <Section title="API">
        <div className="overflow-x-auto">
          <table className="table min-w-[40rem]">
            <thead><tr><th>Method</th><th>Path</th><th>Request</th><th>Response</th></tr></thead>
            <tbody>{API.map(([m, p, q, r]) => (<tr key={m + p}><td>{m}</td><td><code>{p}</code></td><td>{q}</td><td>{r}</td></tr>))}</tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
