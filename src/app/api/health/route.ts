export const dynamic = "force-dynamic";

export function GET() {
  const gemini = Boolean(process.env.GEMINI_API_KEY);
  const groq = Boolean(process.env.GROQ_API_KEY);
  return Response.json({
    status: "ok",
    service: "medclear-ai",
    time: new Date().toISOString(),
    engine: gemini || groq ? "live" : "fallback",
    providers: { gemini, groq },
    storage: "browser only",
  });
}
