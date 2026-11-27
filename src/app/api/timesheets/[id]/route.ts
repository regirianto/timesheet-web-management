import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { timesheetEntries } from "@/db/schema";
import {
  jsonError,
  parseJsonBody,
  requireApiSession,
  zodErrorResponse,
} from "@/lib/api-helpers";
import { updateTimesheetSchema } from "@/lib/validators";

const uuidSchema = z.string().uuid("ID entri timesheet tidak valid");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await requireApiSession(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const { id } = await context.params;
  const idCheck = uuidSchema.safeParse(id);
  if (!idCheck.success) {
    return jsonError(idCheck.error.issues[0]?.message ?? "ID tidak valid", 400);
  }

  const rawBody = await parseJsonBody(request);
  if (!rawBody) {
    return jsonError("Payload JSON tidak valid", 400);
  }

  const parsed = updateTimesheetSchema.safeParse(rawBody);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const db = getDb();
  const [existingEntry] = await db
    .select({
      id: timesheetEntries.id,
      workDate: timesheetEntries.workDate,
    })
    .from(timesheetEntries)
    .where(
      and(
        eq(timesheetEntries.id, idCheck.data),
        eq(timesheetEntries.userId, authResult.session.user.id),
      ),
    )
    .limit(1);

  if (!existingEntry) {
    return jsonError("Entri timesheet tidak ditemukan", 404);
  }

  const updateFields: {
    workDate?: string;
    startTime?: string | null;
    endTime?: string | null;
    attendanceStatus?: "HADIR" | "CUTI" | "SAKIT" | "IZIN" | "LIBUR";
    supervisor?: string | null;
    notes?: string | null;
    rawTask?: string | null;
    refinedTask?: string;
    wasAiRefined?: boolean;
    updatedAt: Date;
  } = {
    updatedAt: new Date(),
  };

  if (parsed.data.workDate !== undefined) {
    // Hanya cek bentrok tanggal bila user memindahkan entri ke tanggal berbeda,
    // agar edit entri lama yang kebetulan punya duplikat tetap bisa disimpan.
    if (parsed.data.workDate !== existingEntry.workDate) {
      const [duplicate] = await db
        .select({ id: timesheetEntries.id })
        .from(timesheetEntries)
        .where(
          and(
            eq(timesheetEntries.userId, authResult.session.user.id),
            eq(timesheetEntries.workDate, parsed.data.workDate),
            ne(timesheetEntries.id, idCheck.data),
          ),
        )
        .limit(1);

      if (duplicate) {
        return jsonError(
          "Tanggal tersebut sudah memiliki catatan timesheet. Silakan pilih tanggal lain.",
          409,
        );
      }
    }
    updateFields.workDate = parsed.data.workDate;
  }
  if (parsed.data.startTime !== undefined) {
    updateFields.startTime = parsed.data.startTime?.trim() || null;
  }
  if (parsed.data.endTime !== undefined) {
    updateFields.endTime = parsed.data.endTime?.trim() || null;
  }
  if (parsed.data.attendanceStatus !== undefined) {
    updateFields.attendanceStatus = parsed.data.attendanceStatus;
    if (parsed.data.attendanceStatus !== "HADIR") {
      updateFields.startTime = null;
      updateFields.endTime = null;
    }
  }
  if (parsed.data.supervisor !== undefined) {
    updateFields.supervisor = parsed.data.supervisor?.trim() || null;
  }
  if (parsed.data.notes !== undefined) {
    updateFields.notes = parsed.data.notes?.trim() || null;
  }
  if (parsed.data.rawTask !== undefined) {
    updateFields.rawTask = parsed.data.rawTask?.trim() || null;
  }
  if (parsed.data.refinedTask !== undefined) updateFields.refinedTask = parsed.data.refinedTask;
  if (parsed.data.wasAiRefined !== undefined) updateFields.wasAiRefined = parsed.data.wasAiRefined;

  const [updated] = await db
    .update(timesheetEntries)
    .set(updateFields)
    .where(
      and(
        eq(timesheetEntries.id, idCheck.data),
        eq(timesheetEntries.userId, authResult.session.user.id),
      ),
    )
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

  if (!updated) {
    return jsonError("Entri timesheet tidak ditemukan", 404);
  }

  return NextResponse.json(updated);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await requireApiSession(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const { id } = await context.params;
  const idCheck = uuidSchema.safeParse(id);
  if (!idCheck.success) {
    return jsonError(idCheck.error.issues[0]?.message ?? "ID tidak valid", 400);
  }

  const [deleted] = await getDb()
    .delete(timesheetEntries)
    .where(
      and(
        eq(timesheetEntries.id, idCheck.data),
        eq(timesheetEntries.userId, authResult.session.user.id),
      ),
    )
    .returning({ id: timesheetEntries.id });

  if (!deleted) {
    return jsonError("Entri timesheet tidak ditemukan", 404);
  }

  return NextResponse.json({ deletedId: deleted.id });
}
