import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { timesheetEntries } from "@/db/schema";
import { getMonthDateRange } from "./date";

export async function getUserMonthlyTimesheets(userId: string, month: number, year: number) {
  const { startDate, endDate } = getMonthDateRange(month, year);

  return getDb()
    .select({
      id: timesheetEntries.id,
      userId: timesheetEntries.userId,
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
    })
    .from(timesheetEntries)
    .where(
      and(
        eq(timesheetEntries.userId, userId),
        gte(timesheetEntries.workDate, startDate),
        lte(timesheetEntries.workDate, endDate),
      ),
    )
    .orderBy(asc(timesheetEntries.workDate), asc(timesheetEntries.createdAt));
}
