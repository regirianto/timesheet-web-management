import { and, asc, count, gte, lt, ne } from "drizzle-orm";
import { AdminUsersClient } from "@/components/AdminUsersClient";
import { getDb } from "@/db";
import { aiRefineLogs, user } from "@/db/schema";
import { getTodayUtcRangeJakarta } from "@/lib/date";
import { getEnv } from "@/lib/env";
import { requireAdminPageSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await requireAdminPageSession();
  const db = getDb();
  const env = getEnv();
  const { startUtc, endUtc } = getTodayUtcRangeJakarta();

  const [usersList, usageRows] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        nip: user.nip,
        department: user.department,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      })
      .from(user)
      .orderBy(asc(user.name)),
    db
      .select({
        userId: aiRefineLogs.userId,
        usedToday: count(),
      })
      .from(aiRefineLogs)
      .where(
        and(
          gte(aiRefineLogs.createdAt, startUtc),
          lt(aiRefineLogs.createdAt, endUtc),
          ne(aiRefineLogs.status, "ERROR"),
        ),
      )
      .groupBy(aiRefineLogs.userId),
  ]);

  const usageMap = new Map(usageRows.map((row) => [row.userId, Number(row.usedToday)]));

  return (
    <AdminUsersClient
      currentAdminId={session.user.id}
      aiDailyLimit={env.AI_DAILY_LIMIT_PER_USER}
      initialUsers={usersList.map((u) => ({
        ...u,
        aiUsedToday: usageMap.get(u.id) ?? 0,
        createdAt: u.createdAt.toISOString(),
      }))}
    />
  );
}
