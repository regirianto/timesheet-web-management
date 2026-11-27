import { describe, expect, it } from "bun:test";
import { buildTimesheetWorkbookBuffer } from "./excel-export";

describe("Excel export builder", () => {
  it("generates valid xlsx archive for full_calendar and standard templates", async () => {
    const baseUser = {
      id: "u1",
      name: "Regi Rianto",
      email: "regi@internal.local",
      nip: "22100546",
      department: "IT Frontend",
      companyName: "ENIGMACAMP",
      companyLogoUrl: null,
      signatureUrl:
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      supervisorName: "Jeffry",
      approvers: [
        { label: "Disetujui oleh", name: "Jeffry Cik Kumala", title: "IT Team Lead" },
        { label: "Diketahui oleh", name: "Marthin Nainggolan", title: "IT Business Banking Solution" },
      ],
      printTemplate: "full_calendar" as const,
    };

    const entries = [
      {
        workDate: "2026-10-01",
        startTime: "08:30",
        endTime: "17:30",
        attendanceStatus: "HADIR" as const,
        supervisor: "Jeffry",
        notes: "hadir",
        refinedTask: "Membuat Halaman Mastercard Travel Rewards di website blubybcadigital",
      },
      {
        workDate: "2026-10-02",
        startTime: null,
        endTime: null,
        attendanceStatus: "CUTI" as const,
        supervisor: "Jeffry",
        notes: null,
        refinedTask: "Cuti tahunan",
      },
    ];

    const fullBuf = await buildTimesheetWorkbookBuffer({
      month: 10,
      year: 2026,
      targetUser: baseUser,
      template: "full_calendar",
      columns: { showNip: true, showTime: true, showSupervisor: true, showNotes: true, showSignature: true },
      entries,
    });

    const standardBuf = await buildTimesheetWorkbookBuffer({
      month: 10,
      year: 2026,
      targetUser: baseUser,
      template: "standard",
      columns: { showNip: true, showTime: true, showSupervisor: true, showNotes: true, showSignature: false },
      entries,
    });

    // XLSX is a ZIP archive starting with PK\x03\x04
    expect(fullBuf[0]).toBe(0x50);
    expect(fullBuf[1]).toBe(0x4b);
    expect(standardBuf[0]).toBe(0x50);
    expect(standardBuf[1]).toBe(0x4b);
  });
});
