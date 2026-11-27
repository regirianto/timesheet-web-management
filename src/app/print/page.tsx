import { notFound } from "next/navigation";
import { PrintActions } from "@/components/PrintActions";
import type { TimesheetApprover } from "@/db/schema";
import {
  calculateWorkDurationLabel,
  formatAttendanceNote,
  formatTimeDisplay,
  formatWorkDateIndonesian,
  isAbsentStatus,
} from "@/lib/date";
import { requirePageSession } from "@/lib/session";
import { buildMonthlyTimesheetReportData } from "@/lib/timesheet-report";

export const dynamic = "force-dynamic";

function SignatureBlock({
  employeeName,
  employeeTitle,
  signatureUrl,
  showSignature,
  approvers,
  compact,
}: {
  employeeName: string;
  employeeTitle: string | null;
  signatureUrl: string | null;
  showSignature: boolean;
  approvers: TimesheetApprover[];
  compact: boolean;
}) {
  const effectiveApprovers: TimesheetApprover[] =
    approvers.length > 0
      ? approvers
      : [{ label: "Disetujui oleh", name: "........................................", title: "" }];

  const totalColumns = 1 + effectiveApprovers.length;
  const gridColsStyle = {
    gridTemplateColumns: `repeat(${Math.min(totalColumns, 4)}, minmax(0, 1fr))`,
  };

  return (
    <section
      style={gridColsStyle}
      className={`print-avoid-break grid gap-8 text-center text-black ${
        compact ? "mt-6 text-[11px]" : "mt-12 text-sm"
      }`}
    >
      <div>
        <p>Dibuat oleh</p>
        <div
          className={`flex items-center justify-center ${compact ? "h-16" : "h-20"}`}
        >
          {showSignature && signatureUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={signatureUrl}
              alt={`Tanda tangan ${employeeName}`}
              className="max-h-full w-auto max-w-[160px] object-contain"
            />
          )}
        </div>
        <p className="font-semibold underline underline-offset-4">{employeeName}</p>
        {employeeTitle && <p className="font-semibold">{employeeTitle}</p>}
      </div>

      {effectiveApprovers.map((approver, idx) => (
        <div key={idx}>
          <p>{approver.label || "Disetujui oleh"}</p>
          <div className={compact ? "h-16" : "h-20"} />
          <p className="font-semibold underline underline-offset-4">{approver.name}</p>
          {approver.title && <p className="font-semibold">{approver.title}</p>}
        </div>
      ))}
    </section>
  );
}

export default async function PrintPage({
  searchParams,
}: {
  searchParams: Promise<{
    month?: string;
    year?: string;
    userId?: string;
    template?: string;
    nip?: string;
    time?: string;
    sup?: string;
    notes?: string;
    sign?: string;
  }>;
}) {
  const session = await requirePageSession();
  const params = await searchParams;
  const report = await buildMonthlyTimesheetReportData(session, params);
  if (!report) {
    notFound();
  }

  const {
    month,
    year,
    monthName,
    isAdminQueryingOther,
    targetUser,
    template,
    columns,
    entries,
    entriesByDate,
    calendarDays,
    summary,
  } = report;

  const { showNip, showTime, showSupervisor, showNotes, showSignature } = columns;
  const { totalWorkingDays, cutiDays, sakitDays, kehadiranDays, activeDaysCount } = summary;

  const backHref = isAdminQueryingOther
    ? "/admin/timesheets"
    : `/dashboard?month=${month}&year=${year}`;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 print:bg-white">
      <style>{`
        @page {
          size: ${template === "full_calendar" ? "A4 landscape" : "A4 portrait"};
          margin: ${template === "full_calendar" ? "10mm" : "15mm"};
        }
      `}</style>

      <PrintActions
        backHref={backHref}
        month={month}
        year={year}
        userIdParam={isAdminQueryingOther ? params.userId : undefined}
        template={template}
        showNip={showNip}
        showTime={showTime}
        showSupervisor={showSupervisor}
        showNotes={showNotes}
        showSignature={showSignature}
        hasSignature={Boolean(targetUser.signatureUrl)}
      />

      {template === "full_calendar" ? (
        <main className="mx-auto my-6 max-w-[297mm] border border-slate-300 bg-white p-6 text-black print:my-0 print:max-w-none print:border-0 print:p-0">
          <header className="mb-3 flex items-end justify-between gap-4 border-b border-[#333333] pb-2">
            <div className="flex items-center gap-3">
              {targetUser.companyLogoUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={targetUser.companyLogoUrl}
                  alt={targetUser.companyName || "Logo perusahaan"}
                  className="h-11 w-auto max-w-[180px] object-contain"
                />
              )}
              <div>
                {targetUser.companyName && (
                  <p className="text-sm font-bold tracking-wider uppercase text-black">
                    {targetUser.companyName}
                  </p>
                )}
                <h1 className="text-base font-bold uppercase text-black">
                  LAPORAN TIMESHEET BULANAN
                </h1>
              </div>
            </div>
            <p className="text-xs font-semibold text-black">
              Periode: {monthName} {year}
            </p>
          </header>

          <div className="overflow-x-auto print:overflow-visible">
            <table className="print-table w-full border-collapse border border-[#333333] text-left text-[10px] leading-snug text-black">
              <thead>
                <tr className="bg-slate-100 print:bg-slate-100">
                  {showNip && (
                    <th className="border border-[#333333] px-2 py-1.5 text-center font-bold">
                      NIP
                    </th>
                  )}
                  <th className="border border-[#333333] px-2 py-1.5 text-center font-bold">
                    Role
                  </th>
                  <th className="border border-[#333333] px-2 py-1.5 text-center font-bold">
                    Nama
                  </th>
                  <th className="border border-[#333333] px-2 py-1.5 text-center font-bold">
                    Tanggal
                  </th>
                  {showTime && (
                    <>
                      <th className="border border-[#333333] px-2 py-1.5 text-center font-bold">
                        Jam Mulai
                      </th>
                      <th className="border border-[#333333] px-2 py-1.5 text-center font-bold">
                        Jam Berakhir
                      </th>
                      <th className="border border-[#333333] px-2 py-1.5 text-center font-bold">
                        Durasi Kerja
                      </th>
                    </>
                  )}
                  <th className="border border-[#333333] px-2 py-1.5 text-center font-bold">
                    Deskripsi Pekerjaan
                  </th>
                  {showSupervisor && (
                    <th className="border border-[#333333] px-2 py-1.5 text-center font-bold">
                      Atasan / Jabatan
                    </th>
                  )}
                  {showNotes && (
                    <th className="border border-[#333333] px-2 py-1.5 text-center font-bold">
                      Keterangan Lainnya
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {calendarDays.flatMap((day) => {
                  const dayEntries = entriesByDate.get(day.workDate) ?? [];

                  if (dayEntries.length === 0) {
                    const rowBg = day.isWeekend ? "bg-yellow-300" : "bg-white";
                    return [
                      <tr key={day.workDate} className={rowBg}>
                        {showNip && (
                          <td className="border border-[#333333] px-2 py-1 text-center tabular-nums">
                            {targetUser.nip || ""}
                          </td>
                        )}
                        <td className="border border-[#333333] px-2 py-1 text-center">
                          {targetUser.department || ""}
                        </td>
                        <td className="border border-[#333333] px-2 py-1 text-center">
                          {targetUser.name}
                        </td>
                        <td className="border border-[#333333] px-2 py-1 text-center whitespace-nowrap">
                          {day.displayDate}
                        </td>
                        {showTime && (
                          <>
                            <td className="border border-[#333333] px-2 py-1 text-center" />
                            <td className="border border-[#333333] px-2 py-1 text-center" />
                            <td className="border border-[#333333] px-2 py-1 text-center" />
                          </>
                        )}
                        <td className="border border-[#333333] px-2 py-1" />
                        {showSupervisor && (
                          <td className="border border-[#333333] px-2 py-1 text-center" />
                        )}
                        {showNotes && (
                          <td className="border border-[#333333] px-2 py-1 text-center" />
                        )}
                      </tr>,
                    ];
                  }

                  return dayEntries.map((entry) => {
                    const absent = isAbsentStatus(entry.attendanceStatus);
                    const durationLabel = absent
                      ? "-"
                      : calculateWorkDurationLabel(entry.startTime, entry.endTime);
                    const noteLabel = formatAttendanceNote(entry.attendanceStatus, entry.notes);
                    const supLabel = entry.supervisor?.trim() || targetUser.supervisorName || "";
                    return (
                      <tr key={entry.id} className={absent ? "bg-yellow-300" : "bg-white"}>
                        {showNip && (
                          <td className="border border-[#333333] px-2 py-1 text-center align-middle tabular-nums">
                            {targetUser.nip || ""}
                          </td>
                        )}
                        <td className="border border-[#333333] px-2 py-1 text-center align-middle">
                          {targetUser.department || ""}
                        </td>
                        <td className="border border-[#333333] px-2 py-1 text-center align-middle">
                          {targetUser.name}
                        </td>
                        <td className="border border-[#333333] px-2 py-1 text-center align-middle whitespace-nowrap">
                          {day.displayDate}
                        </td>
                        {showTime && (
                          <>
                            <td className="border border-[#333333] px-2 py-1 text-center align-middle tabular-nums">
                              {absent ? "-" : formatTimeDisplay(entry.startTime)}
                            </td>
                            <td className="border border-[#333333] px-2 py-1 text-center align-middle tabular-nums">
                              {absent ? "-" : formatTimeDisplay(entry.endTime)}
                            </td>
                            <td className="border border-[#333333] px-2 py-1 text-center align-middle whitespace-nowrap">
                              {durationLabel}
                            </td>
                          </>
                        )}
                        <td className="border border-[#333333] px-2 py-1 align-middle whitespace-pre-wrap">
                          {entry.refinedTask}
                        </td>
                        {showSupervisor && (
                          <td className="border border-[#333333] px-2 py-1 text-center align-middle">
                            {supLabel}
                          </td>
                        )}
                        {showNotes && (
                          <td
                            className={`border border-[#333333] px-2 py-1 text-center align-middle ${
                              absent ? "font-semibold" : ""
                            }`}
                          >
                            {noteLabel}
                          </td>
                        )}
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </div>

          <div className="print-avoid-break mt-3 w-56 text-[11px] text-black tabular-nums">
            <div className="flex justify-between">
              <span>Total hari kerja :</span>
              <span className="font-semibold">{totalWorkingDays}</span>
            </div>
            <div className="flex justify-between">
              <span>Cuti :</span>
              <span className="font-semibold">{cutiDays}</span>
            </div>
            <div className="flex justify-between">
              <span>Sakit :</span>
              <span className="font-semibold">{sakitDays}</span>
            </div>
            <div className="flex justify-between">
              <span>Kehadiran :</span>
              <span className="font-semibold">{kehadiranDays}</span>
            </div>
          </div>

          <SignatureBlock
            employeeName={targetUser.name}
            employeeTitle={targetUser.department}
            signatureUrl={targetUser.signatureUrl}
            showSignature={showSignature}
            approvers={targetUser.approvers}
            compact
          />
        </main>
      ) : (
        <main className="mx-auto my-6 max-w-[210mm] border border-slate-300 bg-white p-8 text-black print:my-0 print:max-w-none print:border-0 print:p-0">
          <header className="border-b-2 border-[#333333] pb-4 text-center">
            {targetUser.companyLogoUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={targetUser.companyLogoUrl}
                alt={targetUser.companyName || "Logo perusahaan"}
                className="mx-auto mb-2 h-12 w-auto max-w-[200px] object-contain"
              />
            )}
            {targetUser.companyName && (
              <p className="text-xs font-bold uppercase tracking-wider text-black">
                {targetUser.companyName}
              </p>
            )}
            <h1 className="text-xl font-bold tracking-wide text-black uppercase">
              LAPORAN TIMESHEET BULANAN
            </h1>
            <p className="mt-1 text-sm font-semibold text-black">
              Periode: {monthName} {year}
            </p>
          </header>

          <section className="my-5 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <div className="space-y-1">
              <div className="flex gap-2">
                <span className="w-32 font-semibold">Nama Lengkap</span>
                <span>: {targetUser.name}</span>
              </div>
              {targetUser.nip && (
                <div className="flex gap-2">
                  <span className="w-32 font-semibold">NIP</span>
                  <span className="tabular-nums">: {targetUser.nip}</span>
                </div>
              )}
              <div className="flex gap-2">
                <span className="w-32 font-semibold">Jabatan / Divisi</span>
                <span>: {targetUser.department || "—"}</span>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex gap-2">
                <span className="w-32 font-semibold">Email</span>
                <span>: {targetUser.email}</span>
              </div>
              <div className="flex gap-2">
                <span className="w-32 font-semibold">Hari Kerja Aktif</span>
                <span className="tabular-nums">: {activeDaysCount} hari</span>
              </div>
            </div>
          </section>

          <div className="overflow-x-auto print:overflow-visible">
            <table className="print-table w-full border-collapse border border-[#333333] text-left text-sm">
              <thead>
                <tr className="bg-slate-100 print:bg-white">
                  <th className="w-12 border border-[#333333] px-3 py-2 text-center font-bold text-black">
                    No
                  </th>
                  <th className="w-48 border border-[#333333] px-3 py-2 font-bold text-black">
                    Hari &amp; Tanggal
                  </th>
                  <th className="border border-[#333333] px-3 py-2 font-bold text-black">
                    Uraian Pekerjaan
                  </th>
                  <th className="w-36 border border-[#333333] px-3 py-2 text-center font-bold text-black">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="border border-[#333333] px-3 py-6 text-center text-slate-600 print:text-black"
                    >
                      Tidak ada catatan pekerjaan pada periode {monthName} {year}.
                    </td>
                  </tr>
                ) : (
                  entries.map((entry, idx) => {
                    const absent = isAbsentStatus(entry.attendanceStatus);
                    return (
                      <tr key={entry.id} className={absent ? "bg-yellow-300" : "bg-white"}>
                        <td className="border border-[#333333] px-3 py-2 text-center align-middle tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="border border-[#333333] px-3 py-2 align-middle font-medium whitespace-nowrap">
                          {formatWorkDateIndonesian(entry.workDate)}
                        </td>
                        <td className="border border-[#333333] px-3 py-2 align-middle whitespace-pre-wrap leading-relaxed">
                          {entry.refinedTask}
                        </td>
                        <td
                          className={`border border-[#333333] px-3 py-2 text-center align-middle text-xs ${
                            absent ? "font-semibold" : ""
                          }`}
                        >
                          {formatAttendanceNote(entry.attendanceStatus, entry.notes)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 text-sm font-medium text-black tabular-nums">
            Ringkasan: Total hari kerja {totalWorkingDays} hari, Cuti: {cutiDays}, Sakit:{" "}
            {sakitDays}, Kehadiran: {kehadiranDays} hari ({entries.length} entri).
          </div>

          <SignatureBlock
            employeeName={targetUser.name}
            employeeTitle={targetUser.department}
            signatureUrl={targetUser.signatureUrl}
            showSignature={showSignature}
            approvers={targetUser.approvers}
            compact={false}
          />
        </main>
      )}
    </div>
  );
}
