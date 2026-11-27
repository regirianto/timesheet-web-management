"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type TdHTMLAttributes,
} from "react";
import { DayPicker, type DayProps } from "react-day-picker";
import { id as idLocale } from "react-day-picker/locale";
import { format, isValid, parse } from "date-fns";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import { getTodayJakarta } from "@/lib/date";

export interface DateEntrySummary {
  statusLabel: string;
  isAbsent?: boolean;
  task: string;
}

interface DatePickerFieldProps {
  id: string;
  label: string;
  value: string; // YYYY-MM-DD
  onChange: (nextDate: string) => void;
  disabled?: boolean;
  size?: "sm" | "md";
  disabledDates?: Record<string, DateEntrySummary>;
  onMonthChange?: (month: number, year: number) => void;
}

interface HoveredDateTooltip {
  dateKey: string;
  formattedDate: string;
  summary: DateEntrySummary;
  left: number;
  top: number;
}

interface CalendarDayContextValue {
  disabledDates?: Record<string, DateEntrySummary>;
  onHoverFilledDay: (date: Date, dateKey: string, el: HTMLElement) => void;
  onLeaveFilledDay: () => void;
}

const CalendarDayContext = createContext<CalendarDayContextValue>({
  onHoverFilledDay: () => {},
  onLeaveFilledDay: () => {},
});

const TOOLTIP_HALF_WIDTH_PX = 120;

function CalendarDayCell({
  day,
  modifiers,
  className,
  children,
  ...tdProps
}: DayProps) {
  const { disabledDates, onHoverFilledDay, onLeaveFilledDay } = useContext(CalendarDayContext);
  const dateKey = format(day.date, "yyyy-MM-dd");
  const summary = disabledDates?.[dateKey];
  const isFilledDisabled = Boolean(summary && modifiers.disabled);

  const handlePointerEnter = (e: ReactMouseEvent<HTMLTableCellElement>) => {
    if (isFilledDisabled) {
      onHoverFilledDay(day.date, dateKey, e.currentTarget);
    }
  };

  const filledCellClasses = isFilledDisabled
    ? `relative cursor-not-allowed [&>button:disabled]:pointer-events-none ${
        summary?.isAbsent
          ? "[&>button:disabled]:bg-yellow-100/80 [&>button:disabled]:text-yellow-900 dark:[&>button:disabled]:bg-yellow-950/70 dark:[&>button:disabled]:text-yellow-200"
          : "[&>button:disabled]:bg-slate-100 [&>button:disabled]:text-slate-400 dark:[&>button:disabled]:bg-slate-800 dark:[&>button:disabled]:text-slate-500"
      }`
    : "";

  return (
    <td
      {...(tdProps as TdHTMLAttributes<HTMLTableCellElement>)}
      className={[className, filledCellClasses].filter(Boolean).join(" ")}
      onMouseEnter={handlePointerEnter}
      onMouseLeave={isFilledDisabled ? onLeaveFilledDay : undefined}
      onClick={isFilledDisabled ? handlePointerEnter : undefined}
    >
      {children}
      {isFilledDisabled && summary && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full ${
            summary.isAbsent ? "bg-amber-500" : "bg-teal-600"
          }`}
        />
      )}
    </td>
  );
}

const CALENDAR_COMPONENTS = {
  Day: CalendarDayCell,
};

function parseIsoDate(iso: string): Date | undefined {
  if (!iso) return undefined;
  const parsed = parse(iso, "yyyy-MM-dd", new Date());
  return isValid(parsed) ? parsed : undefined;
}

export function DatePickerField({
  id,
  label,
  value,
  onChange,
  disabled = false,
  size = "sm",
  disabledDates,
  onMonthChange,
}: DatePickerFieldProps) {
  const [open, setOpen] = useState(false);
  const [hoveredTooltip, setHoveredTooltip] = useState<HoveredDateTooltip | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const selectedDate = parseIsoDate(value);
  const [month, setMonth] = useState<Date>(() => selectedDate ?? new Date());

  const todayWib = getTodayJakarta();
  const isSelectedDisabled = Boolean(value && disabledDates?.[value]);
  const isTodayDisabled = Boolean(disabledDates?.[todayWib]);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setHoveredTooltip(null);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setHoveredTooltip(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleSelect(date: Date | undefined) {
    if (!date) return;
    const dateKey = format(date, "yyyy-MM-dd");
    if (disabledDates?.[dateKey]) return;
    onChange(dateKey);
    setMonth(date);
    setHoveredTooltip(null);
    setOpen(false);
  }

  function handleToggle() {
    if (disabled) return;
    const nextOpen = !open;
    if (nextOpen) {
      const targetMonth = selectedDate ?? month;
      if (selectedDate) {
        setMonth(selectedDate);
      }
      onMonthChange?.(targetMonth.getMonth() + 1, targetMonth.getFullYear());
    } else {
      setHoveredTooltip(null);
    }
    setOpen(nextOpen);
  }

  const dayContextValue = useMemo<CalendarDayContextValue>(
    () => ({
      disabledDates,
      onHoverFilledDay: (date, dateKey, el) => {
        const summary = disabledDates?.[dateKey];
        const cardEl = cardRef.current;
        if (!summary || !cardEl) return;

        const cardRect = cardEl.getBoundingClientRect();
        const cellRect = el.getBoundingClientRect();
        const rawCenterX = cellRect.left - cardRect.left + cellRect.width / 2;
        const minX = Math.min(TOOLTIP_HALF_WIDTH_PX + 8, cardRect.width / 2);
        const maxX = Math.max(minX, cardRect.width - TOOLTIP_HALF_WIDTH_PX - 8);
        const clampedLeft = Math.min(Math.max(rawCenterX, minX), maxX);
        const top = cellRect.top - cardRect.top;

        setHoveredTooltip({
          dateKey,
          formattedDate: format(date, "dd MMM yyyy", { locale: idLocale }),
          summary,
          left: clampedLeft,
          top,
        });
      },
      onLeaveFilledDay: () => setHoveredTooltip(null),
    }),
    [disabledDates],
  );

  const formattedLabel = selectedDate
    ? format(selectedDate, "dd MMM yyyy", { locale: idLocale })
    : "Pilih tanggal";

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={id}
        className={`mb-1.5 block font-medium text-slate-700 dark:text-slate-300 ${
          size === "sm" ? "text-xs" : "text-sm"
        }`}
      >
        {label}
      </label>

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={handleToggle}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-left text-sm font-medium tabular-nums text-slate-900 transition-colors focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/60 dark:disabled:text-slate-500 ${
          isSelectedDisabled
            ? "border-amber-400 hover:border-amber-500 dark:border-amber-500/80"
            : "border-slate-300 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-600"
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          <span>{formattedLabel}</span>
          {isSelectedDisabled && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              Terisi
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform dark:text-slate-400 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Kalender ${label}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 dark:bg-slate-950/70 sm:absolute sm:inset-auto sm:left-0 sm:top-full sm:mt-1.5 sm:block sm:bg-transparent sm:p-0 dark:sm:bg-transparent"
        >
          <div
            ref={cardRef}
            className="relative w-full rounded-t-2xl border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-700 dark:bg-slate-900 sm:w-auto sm:rounded-xl sm:p-3"
          >
            {hoveredTooltip && (
              <div
                role="tooltip"
                style={{ left: hoveredTooltip.left, top: Math.max(8, hoveredTooltip.top - 6) }}
                className="pointer-events-none absolute z-30 w-60 -translate-x-1/2 -translate-y-full rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-left text-xs text-white shadow-xl"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">
                    {hoveredTooltip.formattedDate}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      hoveredTooltip.summary.isAbsent
                        ? "bg-amber-400/20 text-amber-200"
                        : "bg-teal-400/20 text-teal-200"
                    }`}
                  >
                    {hoveredTooltip.summary.statusLabel}
                  </span>
                </div>
                <p className="line-clamp-4 whitespace-pre-wrap leading-relaxed text-slate-200">
                  {hoveredTooltip.summary.task}
                </p>
                <p className="mt-1.5 border-t border-slate-700/80 pt-1 text-[10px] text-slate-400">
                  Tanggal sudah diisi
                </p>
              </div>
            )}

            <div className="mb-2 flex items-center justify-between sm:hidden">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</span>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setHoveredTooltip(null);
                }}
                className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>

            <div className="flex justify-center">
              <CalendarDayContext.Provider value={dayContextValue}>
                <DayPicker
                  mode="single"
                  locale={idLocale}
                  selected={isSelectedDisabled ? undefined : selectedDate}
                  onSelect={handleSelect}
                  month={month}
                  onMonthChange={(nextMonth) => {
                    setMonth(nextMonth);
                    setHoveredTooltip(null);
                    onMonthChange?.(nextMonth.getMonth() + 1, nextMonth.getFullYear());
                  }}
                  disabled={
                    disabledDates
                      ? (date) => Boolean(disabledDates[format(date, "yyyy-MM-dd")])
                      : undefined
                  }
                  components={CALENDAR_COMPONENTS}
                  captionLayout="dropdown"
                  startMonth={new Date(2020, 0)}
                  endMonth={new Date(2035, 11)}
                  weekStartsOn={1}
                />
              </CalendarDayContext.Provider>
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
              <button
                type="button"
                disabled={isTodayDisabled}
                title={
                  isTodayDisabled
                    ? "Hari ini sudah memiliki catatan timesheet"
                    : "Pilih tanggal hari ini"
                }
                onClick={() => {
                  if (isTodayDisabled) return;
                  const parsedToday = parseIsoDate(todayWib);
                  if (parsedToday) {
                    setMonth(parsedToday);
                    onMonthChange?.(parsedToday.getMonth() + 1, parsedToday.getFullYear());
                  }
                  onChange(todayWib);
                  setHoveredTooltip(null);
                  setOpen(false);
                }}
                className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent dark:text-teal-400 dark:hover:bg-teal-950/60 dark:disabled:text-slate-600"
              >
                Hari ini
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setHoveredTooltip(null);
                }}
                className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
