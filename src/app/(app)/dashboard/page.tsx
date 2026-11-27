import { TimesheetWorkspace } from "@/components/TimesheetWorkspace";
import { getAiQuotaSummary } from "@/lib/ai-quota";
import { getCurrentMonthYearJakarta, getTodayJakarta } from "@/lib/date";
import { requirePageSession } from "@/lib/session";
import { getUserMonthlyTimesheets } from "@/lib/timesheets";
import { monthYearQuerySchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string }>;
}) {
  const session = await requirePageSession();
  const params = await searchParams;
  const current = getCurrentMonthYearJakarta();

  const parsed = monthYearQuerySchema.safeParse({
    month: params.month ?? current.month,
    year: params.year ?? current.year,
  });

  const month = parsed.success ? parsed.data.month : current.month;
  const year = parsed.success ? parsed.data.year : current.year;

  const [entries, initialQuota] = await Promise.all([
    getUserMonthlyTimesheets(session.user.id, month, year),
    getAiQuotaSummary(session.user.id),
  ]);

  const serializedEntries = entries.map((entry) => ({
    ...entry,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  }));

  return (
    <TimesheetWorkspace
      initialEntries={serializedEntries}
      initialMonth={month}
      initialYear={year}
      todayJakarta={getTodayJakarta()}
      initialQuota={initialQuota}
      userDefaults={{
        defaultStartTime: session.user.defaultStartTime,
        defaultEndTime: session.user.defaultEndTime,
        supervisorName: session.user.supervisorName,
      }}
    />
  );
}
