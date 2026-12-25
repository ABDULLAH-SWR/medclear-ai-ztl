import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Section } from "@/components/ui/PageHeader";

export const dynamic = "force-static";
export const metadata: Metadata = { title: "Master prompt" };

const RUBRIC: [string, string, string][] = [
  ["Product and principle", "/", "Home page"],
  ["Locked API contract", "/architecture", "API table and src/app/api/agents/run"],
  ["Agents and trace", "/app", "Workspace"],
  ["Deterministic rules", "/docs#rules", "Docs and src/lib/ai/engine.ts"],
  ["Golden tests", "/docs#rules", "scripts/golden.ts"],
  ["Seed data", "/data", "Data and policies, src/lib/seed.ts"],
  ["Submit and attach evidence", "/demo-user", "Clinic demo"],
  ["Human review", "/demo-admin", "Director demo and Admin"],
  ["Policy to proof", "/data", "Add a policy, rerun PA-2041, then verify on /audit"],
  ["Automations", "/app", "Workspace"],
  ["Privacy and security", "/security", "Security page"],
  ["Presentation and pitch", "/presentation", "8 slides, plus /pitchdeck with 10"],
];

export default function Page() {
  const prompt = readFileSync(join(process.cwd(), "master-prompt.txt"), "utf8");
  return (
    <div className="page">
      <PageHeader title="Master prompt">The prompt this app was built from, word for word.</PageHeader>
      <Section title="Rubric map" hint="Where to check each requirement area.">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Requirement</th><th>Page</th><th>Proof</th></tr></thead>
            <tbody>{RUBRIC.map(([area, href, proof]) => (<tr key={area}><td>{area}</td><td><Link href={href} className="link">{href}</Link></td><td>{proof}</td></tr>))}</tbody>
          </table>
        </div>
      </Section>
      <Section title="master-prompt.txt">
        <pre data-testid="master-prompt" className="text-sm break-words whitespace-pre-wrap">{prompt}</pre>
      </Section>
    </div>
  );
}
