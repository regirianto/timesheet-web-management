import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { user } from "@/db/schema";
import { jsonError, requireApiAdmin, zodErrorResponse } from "@/lib/api-helpers";
import { getCurrentMonthYearJakarta } from "@/lib/date";
import { getUserMonthlyTimesheets } from "@/lib/timesheets";
import { monthYearQuerySchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authResult = await requireApiAdmin(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId")?.trim();
  if (!userId) {
    return jsonError("Parameter userId wajib diisi.", 400);
  }

  const current = getCurrentMonthYearJakarta();
  const parsedPeriod = monthYearQuerySchema.safeParse({
    month: searchParams.get("month") ?? current.month,
    year: searchParams.get("year") ?? current.year,
  });

  if (!parsedPeriod.success) {
    return zodErrorResponse(parsedPeriod.error);
  }

  const [targetUser] = await getDb()
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      department: user.department,
      role: user.role,
      isActive: user.isActive,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  if (!targetUser) {
    return jsonError("Pengguna tidak ditemukan.", 404);
  }

  const { month, year } = parsedPeriod.data;
  const entries = await getUserMonthlyTimesheets(targetUser.id, month, year);

  return NextResponse.json({
    user: targetUser,
    month,
    year,
    entries,
  });
}
