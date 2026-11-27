import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { user, type TimesheetApprover } from "@/db/schema";
import {
  getCurrentMonthYearJakarta,
  getMonthCalendarDays,
  getMonthNameIndonesian,
  getMonthWeekdayCount,
} from "./date";
import type { ActiveSession } from "./session";
import { getUserMonthlyTimesheets } from "./timesheets";
import { monthYearQuerySchema } from "./validators";

export interface ReportTargetUser {
  id: string;
  name: string;
  email: string;
  nip: string | null;
  department: string | null;
  companyName: string | null;
  companyLogoUrl: string | null;
  signatureUrl: string | null;
  supervisorName: string | null;
  approvers: TimesheetApprover[];
  printTemplate: "standard" | "full_calendar";
}

export interface ReportColumnOptions {
  showNip: boolean;
  showTime: boolean;
  showSupervisor: boolean;
  showNotes: boolean;
  showSignature: boolean;
}

export async function buildMonthlyTimesheetReportData(
  session: ActiveSession,
  rawParams: {
    month?: string | null;
    year?: string | null;
    userId?: string | null;
    template?: string | null;
    nip?: string | null;
    time?: string | null;
    sup?: string | null;
    notes?: string | null;
    sign?: string | null;
  },
) {
  const current = getCurrentMonthYearJakarta();
  const parsedPeriod = monthYearQuerySchema.safeParse({
    month: rawParams.month ?? current.month,
    year: rawParams.year ?? current.year,
  });

  const month = parsedPeriod.success ? parsedPeriod.data.month : current.month;
  const year = parsedPeriod.success ? parsedPeriod.data.year : current.year;

  // IDOR protection: non-admin always views/exports only their own records.
  const isAdminQueryingOther =
    session.user.role === "ADMIN" &&
    Boolean(rawParams.userId && rawParams.userId !== session.user.id);

  let targetUser: ReportTargetUser = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    nip: session.user.nip,
    department: session.user.department,
    companyName: session.user.companyName,
    companyLogoUrl: session.user.companyLogoUrl,
    signatureUrl: session.user.signatureUrl,
    supervisorName: session.user.supervisorName,
    approvers: session.user.approvers,
    printTemplate: session.user.printTemplate,
  };

  if (isAdminQueryingOther && rawParams.userId) {
    const [found] = await getDb()
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        nip: user.nip,
        department: user.department,
        companyName: user.companyName,
        companyLogoUrl: user.companyLogoUrl,
        signatureUrl: user.signatureUrl,
        supervisorName: user.supervisorName,
        approvers: user.approvers,
        printTemplate: user.printTemplate,
      })
      .from(user)
      .where(eq(user.id, rawParams.userId))
      .limit(1);

    if (!found) {
      return null;
    }

    targetUser = {
      ...found,
      approvers: Array.isArray(found.approvers) ? found.approvers : [],
    };
  }

  const template: "standard" | "full_calendar" =
    rawParams.template === "standard" || rawParams.template === "full_calendar"
      ? rawParams.template
      : targetUser.printTemplate;

  const columns: ReportColumnOptions = {
    showNip: rawParams.nip !== "0",
    showTime: rawParams.time !== "0",
    showSupervisor: rawParams.sup !== "0",
    showNotes: rawParams.notes !== "0",
    showSignature: rawParams.sign !== "0",
  };

  const entries = await getUserMonthlyTimesheets(targetUser.id, month, year);
  const entriesByDate = new Map<string, typeof entries>();
  for (const entry of entries) {
    const list = entriesByDate.get(entry.workDate) ?? [];
    list.push(entry);
    entriesByDate.set(entry.workDate, list);
  }

  const calendarDays = getMonthCalendarDays(month, year);
  const totalWorkingDays = getMonthWeekdayCount(month, year);
  const cutiDays = new Set(
    entries.filter((e) => e.attendanceStatus === "CUTI").map((e) => e.workDate),
  ).size;
  const sakitDays = new Set(
    entries.filter((e) => e.attendanceStatus === "SAKIT").map((e) => e.workDate),
  ).size;
  const kehadiranDays = Math.max(0, totalWorkingDays - cutiDays - sakitDays);
  const activeDaysCount = new Set(entries.map((e) => e.workDate)).size;

  return {
    month,
    year,
    monthName: getMonthNameIndonesian(month),
    isAdminQueryingOther,
    targetUser,
    template,
    columns,
    entries,
    entriesByDate,
    calendarDays,
    summary: {
      totalWorkingDays,
      cutiDays,
      sakitDays,
      kehadiranDays,
      activeDaysCount,
    },
  };
}
