import { scanInjection } from "@/lib/ai/engine";
import { redact } from "@/lib/ai/pii";
import { seedKb } from "@/lib/seed";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ documents: seedKb() });
}

/** Checks a draft policy document. Nothing is stored on the server. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const text = `${typeof body?.title === "string" ? body.title : ""}\n${typeof body?.content === "string" ? body.content : ""}`.slice(0, 8000);
  const attackPhrases = scanInjection(text);
  const { total, counts } = redact(text);
  return Response.json({ safe: attackPhrases.length === 0, attackPhrases, identifiers: total, identifierTypes: counts });
}
