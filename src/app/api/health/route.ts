import { NextResponse } from "next/server";
import { getSqlClient } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  let dbStatus: "ok" | "error" = "error";
  try {
    const sql = getSqlClient();
    await sql`SELECT 1`;
    dbStatus = "ok";
  } catch {
    dbStatus = "error";
  }

  const aiMode = process.env.AI_MODE === "ollama" ? "ollama" : "mock";
  let ollamaStatus: "ok" | "unreachable" | "mocked" = "mocked";

  if (aiMode === "ollama") {
    const ollamaUrl = (process.env.OLLAMA_URL || "http://localhost:11434").replace(/\/$/, "");
    try {
      const res = await fetch(`${ollamaUrl}/api/tags`, {
        signal: AbortSignal.timeout(3000),
      });
      ollamaStatus = res.ok ? "ok" : "unreachable";
    } catch {
      ollamaStatus = "unreachable";
    }
  }

  const httpStatus = dbStatus === "ok" ? 200 : 503;

  return NextResponse.json(
    {
      status: dbStatus === "ok" ? "ok" : "degraded",
      database: dbStatus,
      aiMode,
      ollama: ollamaStatus,
      timestamp: new Date().toISOString(),
    },
    { status: httpStatus },
  );
}
