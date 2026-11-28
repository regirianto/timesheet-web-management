import { describe, expect, it } from "bun:test";
import {
  buildOllamaRefineMessages,
  createMockStream,
  createOllamaTextStream,
  extractOllamaChunkContent,
  formatMockIndonesianTask,
  type StreamOutcome,
} from "./ai";

describe("AI helpers", () => {
  it("formats informal Indonesian task notes without inventing details", () => {
    const output = formatMockIndonesianTask(
      "benerin bug login token expired + sync db ke staging",
    );
    expect(output).toBe(
      "Memperbaiki bug login token expired, serta menyinkronkan db ke staging.",
    );
  });

  it("extracts NDJSON chunk content from Ollama lines", () => {
    const chunk = extractOllamaChunkContent(
      JSON.stringify({ message: { content: "Memperbaiki " }, done: false }),
    );
    expect(chunk).toEqual({ content: "Memperbaiki ", done: false });
  });

  it("records ABORTED when mock stream is cancelled via reader.cancel()", async () => {
    const controller = new AbortController();
    const outcomes: StreamOutcome[] = [];
    const stream = createMockStream(
      "benerin bug api auth dan deploy staging",
      controller.signal,
      async (res) => {
        outcomes.push(res);
      },
    );
    const reader = stream.getReader();
    await reader.cancel();
    expect(outcomes[0]?.status).toBe("ABORTED");
  });

  it("records ABORTED when ollama stream is cancelled via reader.cancel()", async () => {
    const clientAbort = new AbortController();
    const timeoutAbort = new AbortController();
    const outcomes: StreamOutcome[] = [];

    const upstream = new ReadableStream<Uint8Array>({
      start() {
        // Keep open until cancelled
      },
    });

    const stream = createOllamaTextStream(
      upstream,
      clientAbort.signal,
      timeoutAbort.signal,
      Date.now(),
      async (res) => {
        outcomes.push(res);
      },
    );

    const reader = stream.getReader();
    await reader.cancel();
    expect(outcomes[0]?.status).toBe("ABORTED");
  });

  it("wraps rawTask with few-shot examples in buildOllamaRefineMessages", () => {
    const messages = buildOllamaRefineMessages("  memperbaiki bottomsheet general error  ");
    expect(messages[0]?.role).toBe("system");
    expect(messages.length).toBeGreaterThan(2);
    const last = messages[messages.length - 1];
    expect(last?.role).toBe("user");
    expect(last?.content).toContain("memperbaiki bottomsheet general error");
  });
});
