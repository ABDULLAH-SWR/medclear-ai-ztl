import { runAgents } from "@/lib/ai/orchestrator";

export const maxDuration = 30;

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  return Response.json(await runAgents(body), { headers: { "cache-control": "no-store" } });
}
