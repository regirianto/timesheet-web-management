"use client";

import { useState } from "react";
import { PeriodExportControls } from "./ui/PeriodExportControls";
import { SelectDropdown } from "./ui/SelectDropdown";
import { formatWorkDateIndonesian, getMonthNameIndonesian } from "@/lib/date";

interface EmployeeOption {
  id: string;
  name: string;
  email: string;
  department: string | null;
  isActive: boolean;
}

interface AdminTimesheetEntry {
  id: string;
  workDate: string;
  refinedTask: string;
  wasAiRefined: boolean;
}

interface AdminTimesheetsClientProps {
  employees: EmployeeOption[];
  initialUserId: string;
  initialMonth: number;
  initialYear: number;
  initialEntries: AdminTimesheetEntry[];
  todayJakarta: string;
}

export function AdminTimesheetsClient({
  employees,
  initialUserId,
  initialMonth,
  initialYear,
  initialEntries,
  todayJakarta,
}: AdminTimesheetsClientProps) {
  const [selectedUserId, setSelectedUserId] = useState(initialUserId);
  const [month, setMonth] = useState(initialMonth);
  const [year, setYear] = useState(initialYear);
  const [entries, setEntries] = useState<AdminTimesheetEntry[]>(initialEntries);
  const [loading, setLoading] = useState(false);

  const currentYear = Number(todayJakarta.slice(0, 4)) || 2026;
  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);

  async function loadTimesheets(targetUserId: string, targetMonth: number, targetYear: number) {
    setSelectedUserId(targetUserId);
    setMonth(targetMonth);
    setYear(targetYear);
    if (!targetUserId) {
      setEntries([]);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/timesheets?userId=${encodeURIComponent(targetUserId)}&month=${targetMonth}&year=${targetYear}`,
      );
      if (!res.ok) return;
      const data = (await res.json()) as { entries: AdminTimesheetEntry[] };
      setEntries(data.entries);
    } finally {
      setLoading(false);
    }
  }

  const selectedEmployee = employees.find((e) => e.id === selectedUserId);
  const activeDayCount = new Set(entries.map((item) => item.workDate)).size;

  const employeeSelectControl = (
    <SelectDropdown
      id="adminSelectUser"
      srOnlyLabel="Pilih Karyawan"
      size="sm"
      value={selectedUserId}
      onChange={(e) => loadTimesheets(e.target.value, month, year)}
      options={employees.map((emp) => ({
        value: emp.id,
        label: `${emp.name}${!emp.isActive ? " (Nonaktif)" : ""}`,
      }))}
      wrapperClassName="w-full sm:w-52"
    />
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Laporan Timesheet Tim
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Tinjau dan unduh rekap timesheet bulanan anggota tim dalam format PDF atau Excel.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 dark:border-slate-800 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {selectedEmployee ? selectedEmployee.name : "Pilih Karyawan"} —{" "}
              {getMonthNameIndonesian(month)} {year}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {selectedEmployee?.department || selectedEmployee?.email || "—"} • {entries.length}{" "}
              entri pada {activeDayCount} hari kerja aktif
            </p>
          </div>

          <PeriodExportControls
            idPrefix="admin-filter"
            month={month}
            year={year}
            yearOptions={yearOptions}
            userId={selectedUserId || undefined}
            extraControl={employeeSelectControl}
            onMonthChange={(nextMonth) => loadTimesheets(selectedUserId, nextMonth, year)}
            onYearChange={(nextYear) => loadTimesheets(selectedUserId, month, nextYear)}
          />
        </div>

        {/* Tampilan Mobile (Card List) */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
          {loading ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Memuat data timesheet...
            </p>
          ) : entries.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Belum ada catatan timesheet pada periode ini.
            </p>
          ) : (
            entries.map((entry, idx) => (
              <article key={entry.id} className="space-y-1.5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {formatWorkDateIndonesian(entry.workDate)}
                  </h3>
                  <span className="text-[11px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                    #{idx + 1}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {entry.refinedTask}
                </p>
              </article>
            ))
          )}
        </div>

        {/* Tampilan Desktop (Table) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                <th className="w-14 px-4 py-3 text-center">No</th>
                <th className="w-56 px-4 py-3">Hari &amp; Tanggal</th>
                <th className="px-4 py-3">Uraian Pekerjaan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    Memuat data timesheet...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    Belum ada catatan timesheet pada periode ini.
                  </td>
                </tr>
              ) : (
                entries.map((entry, idx) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5 text-center align-middle tabular-nums text-slate-500 dark:text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3.5 align-middle font-medium text-slate-800 whitespace-nowrap dark:text-slate-200">
                      {formatWorkDateIndonesian(entry.workDate)}
                    </td>
                    <td className="px-4 py-3.5 align-middle text-slate-700 dark:text-slate-300">
                      <p className="whitespace-pre-wrap leading-relaxed">{entry.refinedTask}</p>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
