"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileSpreadsheet, Printer } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { SelectDropdown, type SelectOption } from "./ui/SelectDropdown";

interface PrintActionsProps {
  backHref: string;
  month: number;
  year: number;
  userIdParam?: string;
  template: "standard" | "full_calendar";
  showNip: boolean;
  showTime: boolean;
  showSupervisor: boolean;
  showNotes: boolean;
  showSignature: boolean;
  hasSignature: boolean;
}

const TEMPLATE_OPTIONS: SelectOption[] = [
  { value: "full_calendar", label: "Kalender Lengkap (1–31, Lanskap)" },
  { value: "standard", label: "Ringkas (Terisi Saja, Potret)" },
];

export function PrintActions({
  backHref,
  month,
  year,
  userIdParam,
  template,
  showNip,
  showTime,
  showSupervisor,
  showNotes,
  showSignature,
  hasSignature,
}: PrintActionsProps) {
  const router = useRouter();

  function buildParams(overrides?: Partial<{
    template: "standard" | "full_calendar";
    nip: boolean;
    time: boolean;
    sup: boolean;
    notes: boolean;
    sign: boolean;
  }>) {
    const params = new URLSearchParams();
    params.set("month", String(month));
    params.set("year", String(year));
    if (userIdParam) params.set("userId", userIdParam);
    params.set("template", overrides?.template ?? template);
    params.set("nip", (overrides?.nip ?? showNip) ? "1" : "0");
    params.set("time", (overrides?.time ?? showTime) ? "1" : "0");
    params.set("sup", (overrides?.sup ?? showSupervisor) ? "1" : "0");
    params.set("notes", (overrides?.notes ?? showNotes) ? "1" : "0");
    params.set("sign", (overrides?.sign ?? showSignature) ? "1" : "0");
    return params.toString();
  }

  function updateQuery(overrides: Partial<{
    template: "standard" | "full_calendar";
    nip: boolean;
    time: boolean;
    sup: boolean;
    notes: boolean;
    sign: boolean;
  }>) {
    router.replace(`/print?${buildParams(overrides)}`);
  }

  const excelExportUrl = `/api/timesheets/export?${buildParams()}`;

  return (
    <div className="print:hidden sticky top-0 z-20 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex items-center gap-2.5">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali</span>
            </Link>

            <SelectDropdown
              id="printTemplate"
              srOnlyLabel="Format cetak"
              size="sm"
              value={template}
              onChange={(e) =>
                updateQuery({ template: e.target.value as "standard" | "full_calendar" })
              }
              options={TEMPLATE_OPTIONS}
              wrapperClassName="flex-1 sm:w-64 sm:flex-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
            {template === "full_calendar" && (
              <>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={showNip}
                    onChange={(e) => updateQuery({ nip: e.target.checked })}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>NIP</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={showTime}
                    onChange={(e) => updateQuery({ time: e.target.checked })}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>Jam &amp; Durasi</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={showSupervisor}
                    onChange={(e) => updateQuery({ sup: e.target.checked })}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>Atasan</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={showNotes}
                    onChange={(e) => updateQuery({ notes: e.target.checked })}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>Keterangan</span>
                </label>
              </>
            )}

            <label
              className={`inline-flex items-center gap-1.5 ${
                hasSignature ? "cursor-pointer" : "cursor-not-allowed opacity-50"
              }`}
              title={
                hasSignature
                  ? "Tampilkan atau sembunyikan tanda tangan digital"
                  : "Unggah TTD terlebih dahulu di Pengaturan"
              }
            >
              <input
                type="checkbox"
                disabled={!hasSignature}
                checked={hasSignature && showSignature}
                onChange={(e) => updateQuery({ sign: e.target.checked })}
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-600 disabled:cursor-not-allowed"
              />
              <span>Digital Sign (TTD)</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ThemeToggle compact />
          <a
            href={excelExportUrl}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60 sm:flex-none sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Download Excel</span>
          </a>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 sm:flex-none sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Download / Cetak PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
