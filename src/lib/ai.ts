export const TIMESHEET_SYSTEM_PROMPT = `Kamu adalah asisten perapian timesheet kerja berbahasa Indonesia.
Tugasmu hanya memperbaiki tata bahasa, ejaan, dan struktur catatan pekerjaan menjadi kalimat profesional, ringkas, dan jelas.
Aturan ketat:
1. Dilarang menambah pekerjaan, detail teknis, metrik, atau hasil yang tidak ditulis pengguna.
2. Pertahankan istilah teknis umum (seperti API, bug, deploy, PR, database, staging, QA).
3. Jika input berisi beberapa poin pekerjaan, rapikan menjadi kalimat terstruktur atau daftar singkat yang rapi.
4. Langsung tulis hasil akhirnya saja tanpa salam, pengantar, penjelasan, atau tanda kutip.`;

const MOCK_SHORTHAND_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bbenerin\b/gi, "memperbaiki"],
  [/\bperbaikin\b/gi, "memperbaiki"],
  [/\bbikin\b/gi, "membuat"],
  [/\bkerjain\b/gi, "mengerjakan"],
  [/\blanjut\b/gi, "kemudian melanjutkan"],
  [/\bsm\b/gi, "bersama"],
  [/\bdg\b/gi, "dengan"],
  [/\bdr\b/gi, "dari"],
  [/\butk\b/gi, "untuk"],
  [/\byg\b/gi, "yang"],
  [/\bsync\b/gi, "menyinkronkan"],
  [/\bcek\b/gi, "memeriksa"],
  [/\bbahas\b/gi, "membahas"],
  [/\s*\+\s*/g, ", serta "],
];

/** Lightly normalizes informal Indonesian task notes without inventing details. */
export function formatMockIndonesianTask(rawTask: string): string {
  let text = rawTask.trim().replace(/\s+/g, " ");
  for (const [pattern, replacement] of MOCK_SHORTHAND_MAP) {
    text = text.replace(pattern, replacement);
  }
  text = text.replace(/\s+,/g, ",").replace(/\s+/g, " ").trim();
  if (!text) return "";

  const capitalized = text.charAt(0).toUpperCase() + text.slice(1);
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

export interface StreamOutcome {
  status: "SUCCESS" | "ERROR" | "ABORTED";
  outputChars: number;
  durationMs: number;
}

export function createMockStream(
  rawTask: string,
  signal: AbortSignal,
  onComplete: (outcome: StreamOutcome) => Promise<void>,
): ReadableStream<Uint8Array> {
  const formatted = formatMockIndonesianTask(rawTask);
  const tokens = formatted.split(/(\s+)/).filter((part) => part.length > 0);
  const encoder = new TextEncoder();
  const startedAt = Date.now();
  let outputChars = 0;
  let cancelled = false;
  let wakeSleep: (() => void) | null = null;
  let finalized = false;

  const finish = async (status: StreamOutcome["status"]) => {
    if (finalized) return;
    finalized = true;
    await onComplete({
      status,
      outputChars,
      durationMs: Date.now() - startedAt,
    });
  };

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (const token of tokens) {
          if (signal.aborted || cancelled) {
            await finish("ABORTED");
            if (!cancelled) controller.close();
            return;
          }

          await new Promise<void>((resolve) => {
            const timer = setTimeout(() => {
              wakeSleep = null;
              resolve();
            }, 40);
            const onAbort = () => {
              clearTimeout(timer);
              wakeSleep = null;
              resolve();
            };
            wakeSleep = () => {
              clearTimeout(timer);
              signal.removeEventListener("abort", onAbort);
              wakeSleep = null;
              resolve();
            };
            signal.addEventListener("abort", onAbort, { once: true });
          });

          if (signal.aborted || cancelled) {
            await finish("ABORTED");
            if (!cancelled) controller.close();
            return;
          }

          outputChars += token.length;
          controller.enqueue(encoder.encode(token));
        }

        await finish("SUCCESS");
        controller.close();
      } catch (err) {
        if (signal.aborted || cancelled) {
          await finish("ABORTED");
          return;
        }
        await finish("ERROR");
        controller.error(err);
      }
    },
    async cancel() {
      cancelled = true;
      wakeSleep?.();
      await finish("ABORTED");
    },
  });
}

/** Parses one buffered NDJSON line from Ollama `/api/chat`. */
export function extractOllamaChunkContent(line: string): { content: string; done: boolean } {
  const trimmed = line.trim();
  if (!trimmed) return { content: "", done: false };
  const parsed = JSON.parse(trimmed) as {
    message?: { content?: string };
    done?: boolean;
    error?: string;
  };
  if (parsed.error) {
    throw new Error(parsed.error);
  }
  return {
    content: parsed.message?.content ?? "",
    done: Boolean(parsed.done),
  };
}

export function createOllamaTextStream(
  ollamaBody: ReadableStream<Uint8Array>,
  clientSignal: AbortSignal,
  timeoutSignal: AbortSignal,
  startedAt: number,
  onComplete: (outcome: StreamOutcome) => Promise<void>,
): ReadableStream<Uint8Array> {
  const reader = ollamaBody.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  let outputChars = 0;
  let cancelled = false;
  let finalized = false;

  const finish = async (status: StreamOutcome["status"]) => {
    if (finalized) return;
    finalized = true;
    await onComplete({
      status,
      outputChars,
      durationMs: Date.now() - startedAt,
    });
  };

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        while (true) {
          if (clientSignal.aborted || cancelled) {
            await reader.cancel().catch(() => undefined);
            await finish("ABORTED");
            if (!cancelled) controller.close();
            return;
          }
          if (timeoutSignal.aborted) {
            await reader.cancel().catch(() => undefined);
            await finish("ERROR");
            controller.error(new Error("Batas waktu inferensi AI terlampaui"));
            return;
          }

          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const { content } = extractOllamaChunkContent(line);
            if (content) {
              outputChars += content.length;
              controller.enqueue(encoder.encode(content));
            }
          }
        }

        if (clientSignal.aborted || cancelled) {
          await finish("ABORTED");
          if (!cancelled) controller.close();
          return;
        }
        if (timeoutSignal.aborted) {
          await finish("ERROR");
          controller.error(new Error("Batas waktu inferensi AI terlampaui"));
          return;
        }

        if (buffer.trim()) {
          const { content } = extractOllamaChunkContent(buffer);
          if (content) {
            outputChars += content.length;
            controller.enqueue(encoder.encode(content));
          }
        }

        await finish("SUCCESS");
        controller.close();
      } catch (err) {
        await reader.cancel().catch(() => undefined);
        if (clientSignal.aborted || cancelled) {
          await finish("ABORTED");
          if (!cancelled) controller.close();
          return;
        }
        await finish("ERROR");
        controller.error(err);
      }
    },
    async cancel() {
      cancelled = true;
      await reader.cancel().catch(() => undefined);
      await finish("ABORTED");
    },
  });
}
