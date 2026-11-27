import { asc } from "drizzle-orm";
import { AdminTimesheetsClient } from "@/components/AdminTimesheetsClient";
import { getDb } from "@/db";
import { user } from "@/db/schema";
import { getCurrentMonthYearJakarta, getTodayJakarta } from "@/lib/date";
import { requireAdminPageSession } from "@/lib/session";
import { getUserMonthlyTimesheets } from "@/lib/timesheets";

export const dynamic = "force-dynamic";

export default async function AdminTimesheetsPage() {
  const session = await requireAdminPageSession();
  const employees = await getDb()
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      department: user.department,
      isActive: user.isActive,
    })
    .from(user)
    .orderBy(asc(user.name));

  const initialUserId = employees[0]?.id ?? session.user.id;
  const { month, year } = getCurrentMonthYearJakarta();
  const entries = initialUserId ? await getUserMonthlyTimesheets(initialUserId, month, year) : [];

  return (
    <AdminTimesheetsClient
      employees={employees}
      initialUserId={initialUserId}
      initialMonth={month}
      initialYear={year}
      initialEntries={entries.map((e) => ({
        id: e.id,
        workDate: e.workDate,
        refinedTask: e.refinedTask,
        wasAiRefined: e.wasAiRefined,
      }))}
      todayJakarta={getTodayJakarta()}
    />
  );
}
