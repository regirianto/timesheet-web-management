const JAKARTA_TZ = "Asia/Jakarta";

const BULAN_INDONESIA = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const HARI_INDONESIA = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

/** Returns today's date in YYYY-MM-DD in Asia/Jakarta (WIB). */
export function getTodayJakarta(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthYearJakarta(now: Date = new Date()): { month: number; year: number } {
  const [yearStr, monthStr] = getTodayJakarta(now).split("-");
  return {
    year: Number(yearStr),
    month: Number(monthStr),
  };
}

/** Returns inclusive start and end YYYY-MM-DD bounds for a given month (1-12) and year. */
export function getMonthDateRange(month: number, year: number): { startDate: string; endDate: string } {
  const paddedMonth = String(month).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    startDate: `${year}-${paddedMonth}-01`,
    endDate: `${year}-${paddedMonth}-${String(lastDay).padStart(2, "0")}`,
  };
}

/** Returns all calendar days in a given month (1-12) and year for full-calendar print layouts. */
export function getMonthCalendarDays(month: number, year: number): Array<{
  workDate: string;
  displayDate: string;
  dayOfWeek: number;
  isWeekend: boolean;
}> {
  const paddedMonth = String(month).padStart(2, "0");
  const monthName = BULAN_INDONESIA[month - 1] ?? "";
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const days = [];

  for (let d = 1; d <= lastDay; d += 1) {
    const paddedDay = String(d).padStart(2, "0");
    const dateUtc = new Date(Date.UTC(year, month - 1, d));
    const dayOfWeek = dateUtc.getUTCDay();
    days.push({
      workDate: `${year}-${paddedMonth}-${paddedDay}`,
      displayDate: `${paddedDay} ${monthName} ${year}`,
      dayOfWeek,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    });
  }

  return days;
}

/**
 * Returns UTC Date range [startUtc, endUtc) corresponding to the current calendar day in Asia/Jakarta (UTC+7).
 */
export function getTodayUtcRangeJakarta(now: Date = new Date()): { startUtc: Date; endUtc: Date } {
  const todayWib = getTodayJakarta(now);
  const startUtc = new Date(`${todayWib}T00:00:00.000+07:00`);
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000);
  return { startUtc, endUtc };
}

export function getMonthNameIndonesian(month: number): string {
  return BULAN_INDONESIA[month - 1] ?? "";
}

/** Formats YYYY-MM-DD as "Senin, 27 November 2026". */
export function formatWorkDateIndonesian(workDate: string): string {
  const [y, m, d] = workDate.split("-").map(Number);
  if (!y || !m || !d) return workDate;
  const dateUtc = new Date(Date.UTC(y, m - 1, d));
  const dayName = HARI_INDONESIA[dateUtc.getUTCDay()] ?? "";
  const monthName = BULAN_INDONESIA[m - 1] ?? "";
  return `${dayName}, ${d} ${monthName} ${y}`;
}

/** Calculates human-readable work duration such as "9 Jam" or "8 Jam 30 Menit". */
export function calculateWorkDurationLabel(
  startTime?: string | null,
  endTime?: string | null,
): string {
  if (!startTime || !endTime) return "";
  const parseMinutes = (raw: string): number | null => {
    const match = raw.trim().match(/^(\d{1,2})[:.](\d{2})$/);
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  };

  const startMin = parseMinutes(startTime);
  const endMin = parseMinutes(endTime);
  if (startMin === null || endMin === null || endMin <= startMin) return "";

  const diff = endMin - startMin;
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (mins === 0) return `${hours} Jam`;
  if (hours === 0) return `${mins} Menit`;
  return `${hours} Jam ${mins} Menit`;
}

export function formatTimeDisplay(time?: string | null): string {
  if (!time) return "";
  return time.replace(":", ".");
}

export type AttendanceStatusType = "HADIR" | "CUTI" | "SAKIT" | "IZIN" | "LIBUR";

const ATTENDANCE_NOTE_LABELS: Record<AttendanceStatusType, string> = {
  HADIR: "hadir",
  CUTI: "cuti",
  SAKIT: "sakit",
  IZIN: "izin",
  LIBUR: "libur",
};

export function isAbsentStatus(status: AttendanceStatusType): boolean {
  return status !== "HADIR";
}

/** Counts Monday–Friday working days in a calendar month (excludes Saturday and Sunday). */
export function getMonthWeekdayCount(month: number, year: number): number {
  return getMonthCalendarDays(month, year).filter((day) => !day.isWeekend).length;
}

/** Formats attendance note cleanly using status label (e.g. "hadir", "cuti", "sakit"). */
export function formatAttendanceNote(
  status: AttendanceStatusType,
  notes?: string | null,
): string {
  const trimmedNotes = notes?.trim();
  const baseLabel = ATTENDANCE_NOTE_LABELS[status];
  if (!trimmedNotes) return baseLabel;
  if (status === "HADIR") return trimmedNotes;
  return `${baseLabel} - ${trimmedNotes}`;
}
