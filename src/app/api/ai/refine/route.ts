import { getDb } from "@/db";
import { aiRefineLogs } from "@/db/schema";
import {
  createMockStream,
  createOllamaTextStream,
  TIMESHEET_SYSTEM_PROMPT,
  type StreamOutcome,
} from "@/lib/ai";
import { getAiQuotaSummary } from "@/lib/ai-quota";
import {
  jsonError,
  parseJsonBody,
  requireApiSession,
  zodErrorResponse,
} from "@/lib/api-helpers";
import { getEnv } from "@/lib/env";
import { aiRefineSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

async function recordAiLog(params: {
  userId: string;
  modelName: string;
  inputChars: number;
  outcome: StreamOutcome;
}) {
  try {
    await getDb().insert(aiRefineLogs).values({
      userId: params.userId,
      modelName: params.modelName,
      inputChars: params.inputChars,
      outputChars: params.outcome.outputChars,
      durationMs: params.outcome.durationMs,
      status: params.outcome.status,
    });
  } catch (err) {
    console.error("Gagal mencatat ai_refine_logs:", err);
  }
}

export async function POST(request: Request) {
  const authResult = await requireApiSession(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const rawBody = await parseJsonBody(request);
  if (!rawBody) {
    return jsonError("Payload JSON tidak valid", 400);
  }

  const parsed = aiRefineSchema.safeParse(rawBody);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const env = getEnv();
  const userId = authResult.session.user.id;
  const rawTask = parsed.data.rawTask;

  const quota = await getAiQuotaSummary(userId);
  if (quota.remainingToday <= 0) {
    return jsonError(
      `Kuota harian AI (${quota.dailyLimit} permintaan/hari WIB) telah habis. Silakan coba lagi besok.`,
      429,
    );
  }

  if (env.AI_MODE === "mock") {
    const stream = createMockStream(rawTask, request.signal, (outcome) =>
      recordAiLog({
        userId,
        modelName: "mock-local",
        inputChars: rawTask.length,
        outcome,
      }),
    );

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  }

  const startedAt = Date.now();
  const timeoutSignal = AbortSignal.timeout(60_000);
  const combinedSignal = AbortSignal.any([request.signal, timeoutSignal]);
  const ollamaEndpoint = `${env.OLLAMA_URL.replace(/\/$/, "")}/api/chat`;

  let ollamaResponse: Response;
  try {
    ollamaResponse = await fetch(ollamaEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: combinedSignal,
      body: JSON.stringify({
        model: env.OLLAMA_MODEL,
        stream: true,
        messages: [
          { role: "system", content: TIMESHEET_SYSTEM_PROMPT },
          { role: "user", content: rawTask },
        ],
        options: {
          temperature: 0.2,
          num_ctx: 1024,
          num_predict: 250,
        },
      }),
    });
  } catch (err) {
    const isTimeout = timeoutSignal.aborted && !request.signal.aborted;
    const isClientAbort = request.signal.aborted;

    await recordAiLog({
      userId,
      modelName: env.OLLAMA_MODEL,
      inputChars: rawTask.length,
      outcome: {
        status: isClientAbort ? "ABORTED" : "ERROR",
        outputChars: 0,
        durationMs: Date.now() - startedAt,
      },
    });

    if (isClientAbort) {
      return new Response(null, { status: 499 });
    }
    if (isTimeout) {
      return jsonError(
        "Layanan AI lokal melewati batas waktu (60 detik). Teks asli Anda tetap aman.",
        504,
      );
    }
    console.error("Ollama connection error:", err);
    return jsonError(
      "Layanan AI lokal (Ollama) tidak dapat dihubungi saat ini. Silakan simpan catatan Anda secara manual.",
      502,
    );
  }

  if (!ollamaResponse.ok || !ollamaResponse.body) {
    await recordAiLog({
      userId,
      modelName: env.OLLAMA_MODEL,
      inputChars: rawTask.length,
      outcome: {
        status: "ERROR",
        outputChars: 0,
        durationMs: Date.now() - startedAt,
      },
    });
    return jsonError(
      `Layanan AI lokal mengembalikan status ${ollamaResponse.status}. Silakan coba lagi nanti.`,
      502,
    );
  }

  const stream = createOllamaTextStream(
    ollamaResponse.body,
    request.signal,
    timeoutSignal,
    startedAt,
    (outcome) =>
      recordAiLog({
        userId,
        modelName: env.OLLAMA_MODEL,
        inputChars: rawTask.length,
        outcome,
      }),
  );

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
