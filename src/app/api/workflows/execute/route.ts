import { runAgents } from "@/lib/ai/orchestrator";
import { evaluateAutomation } from "@/lib/automations";
import { seedAutomations } from "@/lib/seed";

export const maxDuration = 30;

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const seeds = seedAutomations();
  const base = seeds.find((a) => a.id === body?.automationId) ?? seeds[0];
  const threshold = typeof body?.threshold === "number" && Number.isFinite(body.threshold) ? body.threshold : base.threshold;
  const result = await runAgents({ ...body, input: body?.input ?? base.caseId });
  return Response.json(evaluateAutomation({ ...base, threshold }, result), { headers: { "cache-control": "no-store" } });
}
