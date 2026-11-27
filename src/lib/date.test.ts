import { describe, expect, it } from "bun:test";
import {
  calculateWorkDurationLabel,
  formatAttendanceNote,
  getMonthCalendarDays,
  getMonthWeekdayCount,
  isAbsentStatus,
} from "./date";

describe("date and duration helpers", () => {
  it("calculates whole and fractional hour duration labels", () => {
    expect(calculateWorkDurationLabel("08:30", "17:30")).toBe("9 Jam");
    expect(calculateWorkDurationLabel("08:30", "17:00")).toBe("8 Jam 30 Menit");
    expect(calculateWorkDurationLabel("17:30", "08:30")).toBe("");
  });

  it("builds full calendar days and weekday working-day count for October 2026", () => {
    const days = getMonthCalendarDays(10, 2026);
    expect(days).toHaveLength(31);
    expect(getMonthWeekdayCount(10, 2026)).toBe(22);
    expect(days[0]).toEqual({
      workDate: "2026-10-01",
      displayDate: "01 Oktober 2026",
      dayOfWeek: 4,
      isWeekend: false,
    });
    expect(days[2]).toEqual({
      workDate: "2026-10-03",
      displayDate: "03 Oktober 2026",
      dayOfWeek: 6,
      isWeekend: true,
    });
  });

  it("formats attendance notes cleanly without tidak masuk label", () => {
    expect(isAbsentStatus("HADIR")).toBe(false);
    expect(isAbsentStatus("CUTI")).toBe(true);
    expect(formatAttendanceNote("HADIR", null)).toBe("hadir");
    expect(formatAttendanceNote("CUTI", null)).toBe("cuti");
    expect(formatAttendanceNote("SAKIT", "Demam")).toBe("sakit - Demam");
    expect(formatAttendanceNote("IZIN", null)).toBe("izin");
    expect(formatAttendanceNote("LIBUR", null)).toBe("libur");
  });
});
