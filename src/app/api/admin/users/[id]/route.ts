import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { getDb } from "@/db";
import { account, session, user } from "@/db/schema";
import {
  jsonError,
  parseJsonBody,
  requireApiAdmin,
  zodErrorResponse,
} from "@/lib/api-helpers";
import { updateUserSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await requireApiAdmin(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const { id } = await context.params;
  if (!id || id.trim().length === 0) {
    return jsonError("ID pengguna tidak valid", 400);
  }

  const rawBody = await parseJsonBody(request);
  if (!rawBody) {
    return jsonError("Payload JSON tidak valid", 400);
  }

  const parsed = updateUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const data = parsed.data;
  const isSelf = id === authResult.session.user.id;

  if (isSelf && data.isActive === false) {
    return jsonError("Anda tidak dapat menonaktifkan akun Anda sendiri.", 400);
  }
  if (isSelf && data.role && data.role !== "ADMIN") {
    return jsonError("Anda tidak dapat menurunkan role akun Anda sendiri.", 400);
  }

  const db = getDb();
  const [targetUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, id))
    .limit(1);

  if (!targetUser) {
    return jsonError("Pengguna tidak ditemukan.", 404);
  }

  const updateFields: {
    name?: string;
    nip?: string | null;
    department?: string | null;
    role?: "ADMIN" | "USER";
    isActive?: boolean;
    banned?: boolean;
    updatedAt: Date;
  } = {
    updatedAt: new Date(),
  };

  if (data.name !== undefined) updateFields.name = data.name;
  if (data.nip !== undefined) {
    updateFields.nip = data.nip?.trim() || null;
  }
  if (data.department !== undefined) {
    updateFields.department = data.department?.trim() || null;
  }
  if (data.role !== undefined) updateFields.role = data.role;
  if (data.isActive !== undefined) {
    updateFields.isActive = data.isActive;
    updateFields.banned = !data.isActive;
  }

  await db.transaction(async (tx) => {
    await tx.update(user).set(updateFields).where(eq(user.id, id));

    if (data.isActive === false) {
      await tx.delete(session).where(eq(session.userId, id));
    }

    if (data.resetPassword) {
      const passwordHash = await hashPassword(data.resetPassword);
      const updatedAccount = await tx
        .update(account)
        .set({ password: passwordHash, updatedAt: new Date() })
        .where(and(eq(account.userId, id), eq(account.providerId, "credential")))
        .returning({ id: account.id });

      if (updatedAccount.length === 0) {
        await tx.insert(account).values({
          id: crypto.randomUUID(),
          accountId: id,
          providerId: "credential",
          userId: id,
          password: passwordHash,
        });
      }
    }
  });

  const [updated] = await db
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
    .where(eq(user.id, id))
    .limit(1);

  return NextResponse.json(updated);
}
