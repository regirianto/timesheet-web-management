import { APIError, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";

type AuthInstance = ReturnType<typeof createAuth>;

const globalForAuth = globalThis as unknown as {
  __betterAuth?: AuthInstance;
};

function createAuth() {
  const db = getDb();

  return betterAuth({
    secret: process.env.AUTH_SECRET,
    baseURL: process.env.APP_URL || "http://localhost:3000",
    database: drizzleAdapter(db, {
      provider: "pg",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    user: {
      additionalFields: {
        department: {
          type: "string",
          required: false,
        },
        role: {
          type: "string",
          required: false,
          defaultValue: "USER",
        },
        isActive: {
          type: "boolean",
          required: false,
          defaultValue: true,
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 hari
      updateAge: 60 * 60 * 24, // segarkan setiap 24 jam
    },
    databaseHooks: {
      session: {
        create: {
          before: async (sessionData) => {
            const [targetUser] = await db
              .select({ isActive: schema.user.isActive, banned: schema.user.banned })
              .from(schema.user)
              .where(eq(schema.user.id, sessionData.userId))
              .limit(1);

            if (!targetUser || !targetUser.isActive || targetUser.banned) {
              throw new APIError("FORBIDDEN", {
                message: "Akun Anda dinonaktifkan. Silakan hubungi Administrator.",
              });
            }
          },
        },
      },
    },
    plugins: [
      admin({
        defaultRole: "USER",
        adminRoles: ["ADMIN"],
        bannedUserMessage: "Akun Anda dinonaktifkan. Silakan hubungi Administrator.",
      }),
      nextCookies(),
    ],
  });
}

export function getAuth(): AuthInstance {
  if (!globalForAuth.__betterAuth) {
    globalForAuth.__betterAuth = createAuth();
  }
  return globalForAuth.__betterAuth;
}
