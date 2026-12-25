"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { SlideDeck, type Slide } from "@/components/ui/SlideDeck";

const list = (items: string[]) => (
  <ul className="list-disc space-y-3 pl-6">{items.map((t) => <li key={t}>{t}</li>)}</ul>
);
const demo = (intro: string): ReactNode => (
  <div className="space-y-6">
    <p>{intro}</p>
    <div className="flex flex-wrap gap-3">
      <Link href="/demo-user" className="btn btn-primary">Clinic demo</Link>
      <Link href="/demo-admin" className="btn btn-secondary">Director demo</Link>
    </div>
  </div>
);
const PRINCIPLE = "AI can approve, return, or escalate. Only a human can deny.";
const BASELINE = [
  "Simulated baseline: clean decisions go from 3.2 days to under 1 minute.",
  "Simulated baseline: first-pass completeness goes from 61% to 92%.",
];

const PRODUCT: Slide[] = [
  { title: "MedClear AI", body: list(["Prior authorization with human control.", PRINCIPLE, "All data in this demo is synthetic."]) },
  { title: "Who uses it", body: list(["Nusrat Jahan, clinic coordinator: submits requests and fixes returns.", "Dr. Farhan Kabir, medical director: decides risky cases.", "Elena Voss, compliance: checks the ledger."]) },
  { title: "Four agents and a Conductor", body: list(["Clinical Necessity checks evidence against the policy.", "Claims Integrity checks code pairing, duplicates and treatment series.", "Network and Cost checks network status, cost and deadline.", "Guardian checks patient data, injection, confidence and citations, first and last."]) },
  { title: "Rules decide, models explain", body: list(["Fixed gates choose every outcome in a set order.", "A model only writes the explanation.", "Output that changes a decision, score, amount or citation is rejected."]) },
  { title: "Patient data stays out of models", body: list(["Redaction is always on before any external model call.", "The screen masking toggle changes only what you see.", "Notes and policies with injected commands are blocked."]) },
  { title: "A ledger that shows tampering", body: list(["Each entry is chained to the one before with SHA-256.", "Verify Chain finds the broken entry after an edit.", "It lives in the browser, so it shows tampering but does not prevent it."]) },
  { title: "See it run", body: demo("A clean approval, a fixed return, a blocked injection, a sign-off and a duplicate hold.") },
  { title: "Expected outcomes", body: list([...BASELINE, "These are demo targets, not measured results."]) },
];

const PITCH: Slide[] = [
  { title: "The problem", body: list(["Clinics wait for answers before they can treat.", "Requests come back because evidence is missing.", "Reviewers spend time on routine cases instead of hard ones."]) },
  { title: "The solution", body: list(["Check each request against coverage rules as soon as it arrives.", "Say exactly what is missing and cite the policy.", PRINCIPLE]) },
  { title: "Demo", body: demo("Run the two guided demos with synthetic cases.") },
  { title: "How it works", body: list(["Submit the request.", "Agents check it and fixed gates choose the outcome.", "Risky cases go to a medical director.", "Every step is recorded in a chained ledger."]) },
  { title: "Safety", body: list(["Patient identifiers are redacted before any model call.", "Injection attempts are blocked without a model call.", "No automated denial.", "No certification is claimed."]) },
  { title: "Market need", body: list(["Payers need consistent decisions they can explain.", "Clinics need to know early what a request lacks.", "Both need a record of who decided and why.", "We have not yet measured the size of this market."]) },
  { title: "Business model", body: list(["Proposed: a subscription for payers, priced by request volume.", "Proposed: clinics submit at no charge, so requests arrive complete.", "Pricing has not been tested with buyers."]) },
  { title: "Go to market", body: list(["Start with one payer and a few procedures.", "Run beside the current process and compare results.", "Measure turnaround and completeness before widening scope."]) },
  { title: "Roadmap", body: list(["Now: working demo with synthetic data.", "Next: real sign-in, server storage and access control.", "Then: connections to clinic record and claims systems.", "Then: independent security and clinical review."]) },
  { title: "The ask", body: list(["A pilot partner with written coverage policies.", "Clinical reviewers to test the rules.", ...BASELINE]) },
];

export function ProductDeck() {
  return <SlideDeck slides={PRODUCT} label="Product presentation" />;
}
export function PitchDeck() {
  return <SlideDeck slides={PITCH} label="Pitch deck" />;
}
