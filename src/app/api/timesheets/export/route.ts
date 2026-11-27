import { jsonError, requireApiSession } from "@/lib/api-helpers";
import { buildTimesheetWorkbookBuffer } from "@/lib/excel-export";
import { buildMonthlyTimesheetReportData } from "@/lib/timesheet-report";

export const dynamic = "force-dynamic";

function sanitizeFilenameSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "Timesheet";
}

export async function GET(request: Request) {
  const authResult = await requireApiSession(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const { searchParams } = new URL(request.url);
  const reportData = await buildMonthlyTimesheetReportData(authResult.session, {
    month: searchParams.get("month"),
    year: searchParams.get("year"),
    userId: searchParams.get("userId"),
    template: searchParams.get("template"),
    nip: searchParams.get("nip"),
    time: searchParams.get("time"),
    sup: searchParams.get("sup"),
    notes: searchParams.get("notes"),
    sign: searchParams.get("sign"),
  });

  if (!reportData) {
    return jsonError("Pengguna tidak ditemukan.", 404);
  }

  const buffer = await buildTimesheetWorkbookBuffer({
    month: reportData.month,
    year: reportData.year,
    targetUser: reportData.targetUser,
    template: reportData.template,
    columns: reportData.columns,
    entries: reportData.entries,
  });

  const safeName = sanitizeFilenameSegment(reportData.targetUser.name);
  const safeMonth = sanitizeFilenameSegment(reportData.monthName);
  const filename = `Timesheet_${safeName}_${safeMonth}_${reportData.year}.xlsx`;

  return new Response(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
