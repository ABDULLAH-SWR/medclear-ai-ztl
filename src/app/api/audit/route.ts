import { verifyChain } from "@/lib/hash";
import { seedAudit } from "@/lib/seed";
import type { AuditEntry } from "@/types/domain";

export const dynamic = "force-dynamic";

export function GET() {
  const entries = seedAudit(Date.now());
  return Response.json({ entries, report: verifyChain(entries) });
}

/** Verifies a ledger sent by the caller. Nothing is stored on the server. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const entries = Array.isArray(body?.entries)
    ? (body.entries as unknown[]).filter((e): e is AuditEntry => Boolean(e) && typeof e === "object").slice(0, 5000)
    : seedAudit(Date.now());
  return Response.json({ report: verifyChain(entries) });
}
