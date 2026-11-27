import ExcelJS from "exceljs";
import type { TimesheetApprover } from "@/db/schema";
import {
  calculateWorkDurationLabel,
  formatAttendanceNote,
  formatTimeDisplay,
  formatWorkDateIndonesian,
  getMonthCalendarDays,
  getMonthNameIndonesian,
  getMonthWeekdayCount,
  isAbsentStatus,
} from "./date";
import type { ReportColumnOptions, ReportTargetUser } from "./timesheet-report";

export interface ExportTimesheetEntry {
  workDate: string;
  startTime: string | null;
  endTime: string | null;
  attendanceStatus: "HADIR" | "CUTI" | "SAKIT" | "IZIN" | "LIBUR";
  supervisor: string | null;
  notes: string | null;
  refinedTask: string;
}

export interface BuildExcelInput {
  month: number;
  year: number;
  targetUser: ReportTargetUser;
  template: "standard" | "full_calendar";
  columns: ReportColumnOptions;
  entries: ExportTimesheetEntry[];
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FF333333" } },
  left: { style: "thin", color: { argb: "FF333333" } },
  bottom: { style: "thin", color: { argb: "FF333333" } },
  right: { style: "thin", color: { argb: "FF333333" } },
};

function applyBorderToRow(row: ExcelJS.Row, colCount: number) {
  for (let c = 1; c <= colCount; c += 1) {
    row.getCell(c).border = THIN_BORDER;
  }
}

function addSignatureRows(
  workbook: ExcelJS.Workbook,
  sheet: ExcelJS.Worksheet,
  employeeName: string,
  employeeTitle: string | null,
  approvers: TimesheetApprover[],
  signatureUrl: string | null,
  showSignature: boolean,
) {
  const effectiveApprovers: TimesheetApprover[] =
    approvers.length > 0
      ? approvers
      : [{ label: "Disetujui oleh", name: "........................................", title: "" }];

  const signers = [
    { label: "Dibuat oleh", name: employeeName, title: employeeTitle ?? "" },
    ...effectiveApprovers,
  ];

  sheet.addRow([]);
  const labelRow = sheet.addRow([]);
  const spaceRow1 = sheet.addRow([]);
  const spaceRow2 = sheet.addRow([]);
  const spaceRow3 = sheet.addRow([]);
  spaceRow1.height = 18;
  spaceRow2.height = 18;
  spaceRow3.height = 18;
  const nameRow = sheet.addRow([]);
  const titleRow = sheet.addRow([]);

  if (showSignature && signatureUrl) {
    const match = signatureUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/);
    if (match) {
      const ext = match[1] === "png" ? "png" : "jpeg";
      const signImageId = workbook.addImage({
        base64: match[2],
        extension: ext,
      });
      // 0-based row index of spaceRow1 is spaceRow1.number - 1
      sheet.addImage(signImageId, {
        tl: { col: 0.15, row: spaceRow1.number - 1 },
        ext: { width: 110, height: 48 },
      });
    }
  }

  signers.forEach((signer, idx) => {
    const col = 1 + idx * 2;
    const labelCell = labelRow.getCell(col);
    labelCell.value = signer.label || "Disetujui oleh";
    labelCell.alignment = { horizontal: "center" };

    const nameCell = nameRow.getCell(col);
    nameCell.value = signer.name;
    nameCell.font = { bold: true, underline: true };
    nameCell.alignment = { horizontal: "center" };

    if (signer.title) {
      const titleCell = titleRow.getCell(col);
      titleCell.value = signer.title;
      titleCell.font = { bold: true };
      titleCell.alignment = { horizontal: "center" };
    }
  });
}

export async function buildTimesheetWorkbookBuffer(input: BuildExcelInput): Promise<Uint8Array> {
  const { month, year, targetUser, template, columns, entries } = input;
  const monthName = getMonthNameIndonesian(month);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = targetUser.name;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(`${monthName} ${year}`, {
    pageSetup: {
      paperSize: 9, // A4
      orientation: template === "full_calendar" ? "landscape" : "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  let startRow = 1;
  if (targetUser.companyLogoUrl) {
    const match = targetUser.companyLogoUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/);
    if (match) {
      const ext = match[1] === "png" ? "png" : "jpeg";
      const imageId = workbook.addImage({
        base64: match[2],
        extension: ext,
      });
      sheet.addImage(imageId, {
        tl: { col: 0, row: 0 },
        ext: { width: 150, height: 42 },
      });
      sheet.getRow(1).height = 24;
      sheet.getRow(2).height = 22;
      startRow = 3;
    }
  }

  while (sheet.rowCount < startRow - 1) {
    sheet.addRow([]);
  }

  if (targetUser.companyName) {
    const companyRow = sheet.addRow([targetUser.companyName.toUpperCase()]);
    companyRow.font = { bold: true, size: 12 };
  }
  const titleRow = sheet.addRow([`LAPORAN TIMESHEET BULANAN — ${monthName} ${year}`]);
  titleRow.font = { bold: true, size: 13 };
  sheet.addRow([]);

  const totalWorkingDays = getMonthWeekdayCount(month, year);
  const cutiDays = new Set(
    entries.filter((e) => e.attendanceStatus === "CUTI").map((e) => e.workDate),
  ).size;
  const sakitDays = new Set(
    entries.filter((e) => e.attendanceStatus === "SAKIT").map((e) => e.workDate),
  ).size;
  const kehadiranDays = Math.max(0, totalWorkingDays - cutiDays - sakitDays);

  if (template === "full_calendar") {
    const headers: string[] = [];
    const widths: number[] = [];

    if (columns.showNip) {
      headers.push("NIP");
      widths.push(13);
    }
    headers.push("Role", "Nama", "Tanggal");
    widths.push(16, 18, 18);

    if (columns.showTime) {
      headers.push("Jam Mulai", "Jam Berakhir", "Durasi Kerja");
      widths.push(11, 12, 13);
    }
    headers.push("Deskripsi Pekerjaan");
    widths.push(48);

    if (columns.showSupervisor) {
      headers.push("Atasan / Jabatan");
      widths.push(18);
    }
    if (columns.showNotes) {
      headers.push("Keterangan Lainnya");
      widths.push(24);
    }

    widths.forEach((w, idx) => {
      sheet.getColumn(idx + 1).width = w;
    });

    const headerRow = sheet.addRow(headers);
    headerRow.font = { bold: true, size: 10 };
    headerRow.alignment = { horizontal: "center", vertical: "middle" };
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F5F9" },
      };
    });
    applyBorderToRow(headerRow, headers.length);

    const entriesByDate = new Map<string, ExportTimesheetEntry[]>();
    for (const entry of entries) {
      const list = entriesByDate.get(entry.workDate) ?? [];
      list.push(entry);
      entriesByDate.set(entry.workDate, list);
    }

    const calendarDays = getMonthCalendarDays(month, year);
    for (const day of calendarDays) {
      const dayEntries = entriesByDate.get(day.workDate) ?? [];

      if (dayEntries.length === 0) {
        const rowValues: string[] = [];
        if (columns.showNip) rowValues.push(targetUser.nip || "");
        rowValues.push(targetUser.department || "", targetUser.name, day.displayDate);
        if (columns.showTime) rowValues.push("", "", "");
        rowValues.push("");
        if (columns.showSupervisor) rowValues.push("");
        if (columns.showNotes) rowValues.push("");

        const row = sheet.addRow(rowValues);
        row.font = { size: 10 };
        row.alignment = { vertical: "middle", horizontal: "center" };
        if (day.isWeekend) {
          for (let c = 1; c <= headers.length; c += 1) {
            row.getCell(c).fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFFDE047" },
            };
          }
        }
        applyBorderToRow(row, headers.length);
        continue;
      }

      for (const entry of dayEntries) {
        const absent = isAbsentStatus(entry.attendanceStatus);
        const duration = absent ? "-" : calculateWorkDurationLabel(entry.startTime, entry.endTime);
        const noteLabel = formatAttendanceNote(entry.attendanceStatus, entry.notes);
        const supLabel = entry.supervisor?.trim() || targetUser.supervisorName || "";

        const rowValues: string[] = [];
        if (columns.showNip) rowValues.push(targetUser.nip || "");
        rowValues.push(targetUser.department || "", targetUser.name, day.displayDate);
        if (columns.showTime) {
          rowValues.push(
            absent ? "-" : formatTimeDisplay(entry.startTime),
            absent ? "-" : formatTimeDisplay(entry.endTime),
            duration,
          );
        }
        const descColIndex = rowValues.length + 1;
        rowValues.push(entry.refinedTask);
        if (columns.showSupervisor) rowValues.push(supLabel);
        if (columns.showNotes) rowValues.push(noteLabel);

        const row = sheet.addRow(rowValues);
        row.font = { size: 10 };
        row.alignment = { vertical: "middle", horizontal: "center" };
        row.getCell(descColIndex).alignment = {
          vertical: "middle",
          horizontal: "left",
          wrapText: true,
        };
        if (absent) {
          for (let c = 1; c <= headers.length; c += 1) {
            row.getCell(c).fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFFDE047" },
            };
          }
        }
        applyBorderToRow(row, headers.length);
      }
    }

    sheet.addRow([]);
    sheet.addRow(["Total hari kerja :", totalWorkingDays]);
    sheet.addRow(["Cuti :", cutiDays]);
    sheet.addRow(["Sakit :", sakitDays]);
    sheet.addRow(["Kehadiran :", kehadiranDays]);
  } else {
    sheet.getColumn(1).width = 8;
    sheet.getColumn(2).width = 28;
    sheet.getColumn(3).width = 54;
    sheet.getColumn(4).width = 24;

    sheet.addRow(["Nama Lengkap", targetUser.name]);
    if (targetUser.nip) sheet.addRow(["NIP", targetUser.nip]);
    sheet.addRow(["Jabatan / Divisi", targetUser.department || "—"]);
    sheet.addRow(["Email", targetUser.email]);
    sheet.addRow([]);

    const headerRow = sheet.addRow(["No", "Hari & Tanggal", "Uraian Pekerjaan", "Status"]);
    headerRow.font = { bold: true, size: 10 };
    headerRow.alignment = { horizontal: "center", vertical: "middle" };
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F5F9" },
      };
    });
    applyBorderToRow(headerRow, 4);

    entries.forEach((entry, idx) => {
      const absent = isAbsentStatus(entry.attendanceStatus);
      const row = sheet.addRow([
        idx + 1,
        formatWorkDateIndonesian(entry.workDate),
        entry.refinedTask,
        formatAttendanceNote(entry.attendanceStatus, entry.notes),
      ]);
      row.font = { size: 10 };
      row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(2).alignment = { horizontal: "left", vertical: "middle" };
      row.getCell(3).alignment = { horizontal: "left", vertical: "middle", wrapText: true };
      row.getCell(4).alignment = { horizontal: "center", vertical: "middle" };
      if (absent) {
        for (let c = 1; c <= 4; c += 1) {
          row.getCell(c).fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFDE047" },
          };
        }
      }
      applyBorderToRow(row, 4);
    });

    sheet.addRow([]);
    sheet.addRow([
      `Ringkasan: Total hari kerja ${totalWorkingDays} hari, Cuti: ${cutiDays}, Sakit: ${sakitDays}, Kehadiran: ${kehadiranDays} hari (${entries.length} entri).`,
    ]);
  }

  addSignatureRows(
    workbook,
    sheet,
    targetUser.name,
    targetUser.department,
    targetUser.approvers,
    targetUser.signatureUrl,
    columns.showSignature,
  );

  const output = await workbook.xlsx.writeBuffer();
  return new Uint8Array(output as ArrayBuffer);
}
