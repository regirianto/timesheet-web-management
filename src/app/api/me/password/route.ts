import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { getDb } from "@/db";
import { account } from "@/db/schema";
import {
  jsonError,
  parseJsonBody,
  requireApiSession,
  zodErrorResponse,
} from "@/lib/api-helpers";
import { changePasswordSchema } from "@/lib/validators";

export async function PATCH(request: Request) {
  const authResult = await requireApiSession(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const rawBody = await parseJsonBody(request);
  if (!rawBody) {
    return jsonError("Payload JSON tidak valid", 400);
  }

  const parsed = changePasswordSchema.safeParse(rawBody);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { currentPassword, newPassword } = parsed.data;
  if (currentPassword === newPassword) {
    return jsonError("Password baru tidak boleh sama dengan password lama", 400);
  }

  const db = getDb();
  const [credentialAccount] = await db
    .select({
      id: account.id,
      password: account.password,
    })
    .from(account)
    .where(
      and(
        eq(account.userId, authResult.session.user.id),
        eq(account.providerId, "credential"),
      ),
    )
    .limit(1);

  if (!credentialAccount?.password) {
    return jsonError("Akun kredensial tidak ditemukan", 404);
  }

  const isCurrentValid = await verifyPassword({
    hash: credentialAccount.password,
    password: currentPassword,
  });

  if (!isCurrentValid) {
    return jsonError("Password lama tidak sesuai", 400);
  }

  const newHash = await hashPassword(newPassword);
  await db
    .update(account)
    .set({
      password: newHash,
      updatedAt: new Date(),
    })
    .where(eq(account.id, credentialAccount.id));

  return NextResponse.json({
    message: "Password berhasil diperbarui.",
  });
}
