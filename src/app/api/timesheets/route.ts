import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { timesheetEntries } from "@/db/schema";
import {
  jsonError,
  parseJsonBody,
  requireApiSession,
  zodErrorResponse,
} from "@/lib/api-helpers";
import { getCurrentMonthYearJakarta } from "@/lib/date";
import { getUserMonthlyTimesheets } from "@/lib/timesheets";
import { createTimesheetSchema, monthYearQuerySchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authResult = await requireApiSession(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const { searchParams } = new URL(request.url);
  const current = getCurrentMonthYearJakarta();

  const parsedQuery = monthYearQuerySchema.safeParse({
    month: searchParams.get("month") ?? current.month,
    year: searchParams.get("year") ?? current.year,
  });

  if (!parsedQuery.success) {
    return zodErrorResponse(parsedQuery.error);
  }

  const { month, year } = parsedQuery.data;
  const entries = await getUserMonthlyTimesheets(authResult.session.user.id, month, year);

  return NextResponse.json({
    month,
    year,
    entries,
  });
}

export async function POST(request: Request) {
  const authResult = await requireApiSession(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const rawBody = await parseJsonBody(request);
  if (!rawBody) {
    return jsonError("Payload JSON tidak valid", 400);
  }

  const parsed = createTimesheetSchema.safeParse(rawBody);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const {
    workDate,
    startTime,
    endTime,
    attendanceStatus,
    supervisor,
    notes,
    rawTask,
    refinedTask,
    wasAiRefined,
  } = parsed.data;

  const [existing] = await getDb()
    .select({ id: timesheetEntries.id })
    .from(timesheetEntries)
    .where(
      and(
        eq(timesheetEntries.userId, authResult.session.user.id),
        eq(timesheetEntries.workDate, workDate),
      ),
    )
    .limit(1);

  if (existing) {
    return jsonError(
      "Tanggal tersebut sudah memiliki catatan timesheet. Silakan ubah entri yang ada.",
      409,
    );
  }

  const isAbsent = attendanceStatus !== "HADIR";

  const [created] = await getDb()
    .insert(timesheetEntries)
    .values({
      userId: authResult.session.user.id,
      workDate,
      startTime: isAbsent ? null : startTime?.trim() || null,
      endTime: isAbsent ? null : endTime?.trim() || null,
      attendanceStatus,
      supervisor: supervisor?.trim() || null,
      notes: notes?.trim() || null,
      rawTask: rawTask?.trim() || null,
      refinedTask,
      wasAiRefined,
    })
    .returning({
      id: timesheetEntries.id,
      workDate: timesheetEntries.workDate,
      startTime: timesheetEntries.startTime,
      endTime: timesheetEntries.endTime,
      attendanceStatus: timesheetEntries.attendanceStatus,
      supervisor: timesheetEntries.supervisor,
      notes: timesheetEntries.notes,
      rawTask: timesheetEntries.rawTask,
      refinedTask: timesheetEntries.refinedTask,
      wasAiRefined: timesheetEntries.wasAiRefined,
      createdAt: timesheetEntries.createdAt,
      updatedAt: timesheetEntries.updatedAt,
    });

  return NextResponse.json(created, { status: 201 });
}
