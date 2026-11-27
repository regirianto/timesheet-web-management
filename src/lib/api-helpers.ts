import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { getActiveSession, type ActiveSession } from "./session";

export function jsonError(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    details !== undefined ? { error: message, details } : { error: message },
    { status },
  );
}

export function zodErrorResponse(error: ZodError) {
  const firstMessage = error.issues[0]?.message ?? "Data yang dikirim tidak valid";
  return NextResponse.json(
    {
      error: firstMessage,
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    },
    { status: 400 },
  );
}

export async function parseJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function requireApiSession(
  request: Request,
): Promise<{ session: ActiveSession } | { response: NextResponse }> {
  const session = await getActiveSession(request.headers);
  if (!session) {
    return {
      response: jsonError("Sesi tidak valid atau akun dinonaktifkan. Silakan masuk kembali.", 401),
    };
  }
  return { session };
}

export async function requireApiAdmin(
  request: Request,
): Promise<{ session: ActiveSession } | { response: NextResponse }> {
  const authResult = await requireApiSession(request);
  if ("response" in authResult) {
    return authResult;
  }
  if (authResult.session.user.role !== "ADMIN") {
    return {
      response: jsonError("Akses ditolak. Hanya Administrator yang dapat mengakses fitur ini.", 403),
    };
  }
  return authResult;
}
