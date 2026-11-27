"use client";

import Link from "next/link";
import { Eye } from "lucide-react";
import { getMonthNameIndonesian } from "@/lib/date";
import { SelectDropdown, type SelectOption } from "./SelectDropdown";

interface PeriodExportControlsProps {
  idPrefix: string;
  month: number;
  year: number;
  yearOptions: number[];
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  userId?: string;
  extraControl?: React.ReactNode;
}

const MONTH_OPTIONS: SelectOption[] = Array.from({ length: 12 }, (_, idx) => {
  const m = idx + 1;
  return { value: m, label: getMonthNameIndonesian(m) };
});

export function PeriodExportControls({
  idPrefix,
  month,
  year,
  yearOptions,
  onMonthChange,
  onYearChange,
  userId,
  extraControl,
}: PeriodExportControlsProps) {
  const userQuery = userId ? `&userId=${encodeURIComponent(userId)}` : "";
  const printHref = `/print?month=${month}&year=${year}${userQuery}`;

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
      {extraControl}

      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <SelectDropdown
          id={`${idPrefix}-month`}
          srOnlyLabel="Pilih Bulan"
          size="sm"
          value={month}
          onChange={(e) => onMonthChange(Number(e.target.value))}
          options={MONTH_OPTIONS}
          wrapperClassName="w-full sm:w-36"
        />

        <SelectDropdown
          id={`${idPrefix}-year`}
          srOnlyLabel="Pilih Tahun"
          size="sm"
          tabular
          value={year}
          onChange={(e) => onYearChange(Number(e.target.value))}
          options={yearOptions.map((y) => ({ value: y, label: String(y) }))}
          wrapperClassName="w-full sm:w-24"
        />
      </div>

      <Link
        href={printHref}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-700 sm:w-auto sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
      >
        <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Preview</span>
      </Link>
    </div>
  );
}
