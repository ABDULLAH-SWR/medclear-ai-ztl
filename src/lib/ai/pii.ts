import type { PACase } from "@/types/domain";

export const PII_TOKENS = ["[PATIENT]", "[DOB]", "[MRN]", "[MEMBER_ID]", "[PHONE]", "[EMAIL]", "[NID]", "[ADDRESS]"] as const;
export type PiiToken = (typeof PII_TOKENS)[number];

export interface KnownIdentifiers {
  names: string[];
  dobs: string[];
  mrns: string[];
  memberIds: string[];
  phones: string[];
}

export interface RedactionResult {
  text: string;
  counts: Partial<Record<PiiToken, number>>;
  total: number;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DATE = String.raw`(?:\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|\d{4}[/.\-]\d{1,2}[/.\-]\d{1,2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})`;

const RULES: [RegExp, PiiToken, string][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[EMAIL]", "[EMAIL]"],
  [/\b(MRN)\b[:#\s-]*(?!\[)(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,}/gi, "[MRN]", "$1 [MRN]"],
  [/\b(?:MRG|KHC|SUR)-\d{4,}\b/gi, "[MRN]", "[MRN]"],
  [/\b(member(?:\s+id)?)\b[:#\s-]*(?!\[)(?=[A-Z0-9-]*\d)[A-Z0-9-]{5,}/gi, "[MEMBER_ID]", "$1 [MEMBER_ID]"],
  [/\bMBR-\d{4,}\b/gi, "[MEMBER_ID]", "[MEMBER_ID]"],
  [/\b(NID|national\s+id)\b(?:\s+(?:no\.?|number))?[:#\s-]*\d[\d\s-]{8,20}\d/gi, "[NID]", "$1 [NID]"],
  [/(?:\+|00)\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g, "[PHONE]", "[PHONE]"],
  [/\b01\d{3}[\s-]?\d{6}\b|\b01\d{3}[\s-]?\d{3}[\s-]?\d{3}\b/g, "[PHONE]", "[PHONE]"],
  [/\b(?:\d{17}|\d{13}|\d{10})\b/g, "[NID]", "[NID]"],
  [new RegExp(String.raw`\b(DOB|D\.O\.B\.?|date of birth|born(?:\s+on)?)[:\s]*${DATE}`, "gi"), "[DOB]", "$1 [DOB]"],
  [/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, "[DOB]", "[DOB]"],
  [
    /\b(?:House|Flat|Holding|Apt|Apartment|Plot)\s*(?:No\.?\s*)?#?\s*[\w/-]+(?:\s*,\s*(?:(?:Road|Block|Sector|Lane|Ward|Floor)\s*(?:No\.?\s*)?[\w/-]+|[A-Z][a-z]+(?:\s?[A-Z][a-z]+|-\d+)*))*/g,
    "[ADDRESS]",
    "[ADDRESS]",
  ],
  [/\b(Pt|Mr|Mrs|Ms)\b\.?:?\s+(?!\[)[A-Z][\p{L}'-]+(?:\s+[A-Z][\p{L}'-]+){0,3}/gu, "[PATIENT]", "$1 [PATIENT]"],
  [/\b(Patient(?:\s+name)?)\b:?\s+(?!\[)[A-Z][\p{L}'-]+(?:\s+[A-Z][\p{L}'-]+){1,3}/gu, "[PATIENT]", "$1 [PATIENT]"],
];

/** Replaces identifiers with tokens. Exact known values first, then patterns. */
export function redact(input: string, known?: KnownIdentifiers): RedactionResult {
  const counts: Partial<Record<PiiToken, number>> = {};
  let text = input.normalize("NFKC").replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, "");
  const apply = (re: RegExp, token: PiiToken, replacement: string) => {
    const hits = text.match(re)?.length ?? 0;
    if (!hits) return;
    counts[token] = (counts[token] ?? 0) + hits;
    text = text.replace(re, replacement);
  };
  const literal = (values: string[], token: PiiToken) => {
    for (const v of values) if (v.length > 3) apply(new RegExp(`(?<![\\p{L}\\d])${escape(v)}(?![\\p{L}\\d])`, "giu"), token, token);
  };
  if (known) {
    literal(known.mrns, "[MRN]");
    literal(known.memberIds, "[MEMBER_ID]");
    literal(known.phones, "[PHONE]");
    literal(known.dobs, "[DOB]");
    literal(known.names, "[PATIENT]");
    literal([...new Set(known.names.flatMap((n) => n.split(/\s+/)))], "[PATIENT]");
    text = text.replace(/\[PATIENT\](?:\s+\[PATIENT\])+/g, "[PATIENT]");
  }
  for (const [re, token, replacement] of RULES) apply(re, token, replacement);
  return { text, counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}

export function identifiersOf(cases: Pick<PACase, "patient">[]): KnownIdentifiers {
  const p = cases.map((c) => c.patient);
  return {
    names: p.map((x) => x.name),
    dobs: p.map((x) => x.dob),
    mrns: p.map((x) => x.mrn),
    memberIds: p.map((x) => x.memberId),
    phones: p.map((x) => x.phone),
  };
}

/** Last check before a model call: true if any known identifier is still in the text. */
export function leaksIdentifier(text: string, known: KnownIdentifiers): boolean {
  const hay = text.toLowerCase();
  return [...known.names, ...known.dobs, ...known.mrns, ...known.memberIds, ...known.phones].some(
    (v) => v.length > 3 && hay.includes(v.toLowerCase()),
  );
}
