import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, asc, count, eq, gte, lt, ne } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { getDb } from "@/db";
import { account, aiRefineLogs, user } from "@/db/schema";
import {
  jsonError,
  parseJsonBody,
  requireApiAdmin,
  zodErrorResponse,
} from "@/lib/api-helpers";
import { getTodayUtcRangeJakarta } from "@/lib/date";
import { getEnv } from "@/lib/env";
import { createUserSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authResult = await requireApiAdmin(request);
  if ("response" in authResult) {
    return authResult.response;
  }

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
        updatedAt: user.updatedAt,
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

  return NextResponse.json({
    aiDailyLimit: env.AI_DAILY_LIMIT_PER_USER,
    users: usersList.map((u) => ({
      ...u,
      aiUsedToday: usageMap.get(u.id) ?? 0,
    })),
  });
}

export async function POST(request: Request) {
  const authResult = await requireApiAdmin(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const rawBody = await parseJsonBody(request);
  if (!rawBody) {
    return jsonError("Payload JSON tidak valid", 400);
  }

  const parsed = createUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const db = getDb();
  const email = parsed.data.email.trim().toLowerCase();

  const existing = await db.query.user.findFirst({
    where: eq(user.email, email),
    columns: { id: true },
  });

  if (existing) {
    return jsonError("Email sudah terdaftar pada pengguna lain.", 409);
  }

  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(parsed.data.password);

  await db.transaction(async (tx) => {
    await tx.insert(user).values({
      id: userId,
      name: parsed.data.name,
      email,
      emailVerified: true,
      nip: parsed.data.nip?.trim() || null,
      department: parsed.data.department?.trim() || null,
      role: parsed.data.role,
      isActive: true,
      banned: false,
    });

    await tx.insert(account).values({
      id: crypto.randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
    });
  });

  const [created] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      nip: user.nip,
      department: user.department,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  return NextResponse.json(
    {
      ...created,
      aiUsedToday: 0,
    },
    { status: 201 },
  );
}
