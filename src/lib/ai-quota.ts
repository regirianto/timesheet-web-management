import { and, count, eq, gte, lt, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { aiRefineLogs } from "@/db/schema";
import { getTodayUtcRangeJakarta } from "./date";
import { getEnv } from "./env";

export interface AiQuotaSummary {
  aiMode: "mock" | "ollama";
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
}

/**
 * Counts today's (WIB) AI requests per user excluding ERROR so infrastructure hiccups don't burn quota.
 */
export async function getAiQuotaSummary(userId: string): Promise<AiQuotaSummary> {
  const env = getEnv();
  const { startUtc, endUtc } = getTodayUtcRangeJakarta();

  const [row] = await getDb()
    .select({ total: count() })
    .from(aiRefineLogs)
    .where(
      and(
        eq(aiRefineLogs.userId, userId),
        gte(aiRefineLogs.createdAt, startUtc),
        lt(aiRefineLogs.createdAt, endUtc),
        ne(aiRefineLogs.status, "ERROR"),
      ),
    );

  const usedToday = Number(row?.total ?? 0);
  const dailyLimit = env.AI_DAILY_LIMIT_PER_USER;

  return {
    aiMode: env.AI_MODE,
    dailyLimit,
    usedToday,
    remainingToday: Math.max(0, dailyLimit - usedToday),
  };
}
