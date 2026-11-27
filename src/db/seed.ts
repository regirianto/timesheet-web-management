import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { getDb, getSqlClient } from "./index";
import { account, user } from "./schema";
import { getEnv } from "../lib/env";

async function seedAdmin() {
  const env = getEnv();
  const db = getDb();
  const email = env.SEED_ADMIN_EMAIL.trim().toLowerCase();

  const existing = await db.query.user.findFirst({
    where: eq(user.email, email),
  });

  if (existing) {
    if (existing.role !== "ADMIN" || !existing.isActive || existing.banned) {
      await db
        .update(user)
        .set({ role: "ADMIN", isActive: true, banned: false, updatedAt: new Date() })
        .where(eq(user.id, existing.id));
    }
    console.log(`Admin sudah ada (${email}). Seed dilewati.`);
    return;
  }

  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(env.SEED_ADMIN_PASSWORD);

  await db.transaction(async (tx) => {
    await tx.insert(user).values({
      id: userId,
      name: env.SEED_ADMIN_NAME,
      email,
      emailVerified: true,
      department: "Administrator Sistem",
      role: "ADMIN",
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

  console.log(`Akun ADMIN berhasil dibuat: ${email}`);
}

seedAdmin()
  .then(async () => {
    await getSqlClient().end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Gagal menjalankan seed admin:", err);
    try {
      await getSqlClient().end();
    } catch {
      // ignore close error
    }
    process.exit(1);
  });
