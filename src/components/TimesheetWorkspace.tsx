"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import {
  Clock,
  Loader2,
  Pencil,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { AiTaskField } from "./AiTaskField";
import { AlertBanner } from "./ui/AlertBanner";
import { DatePickerField, type DateEntrySummary } from "./ui/DatePickerField";
import { ModalDialog } from "./ui/ModalDialog";
import { PeriodExportControls } from "./ui/PeriodExportControls";
import { SelectDropdown, type SelectOption } from "./ui/SelectDropdown";
import {
  calculateWorkDurationLabel,
  formatAttendanceNote,
  formatTimeDisplay,
  formatWorkDateIndonesian,
  getMonthNameIndonesian,
  getMonthWeekdayCount,
  isAbsentStatus,
} from "@/lib/date";
import type { AiQuotaSummary } from "@/lib/ai-quota";

export type AttendanceStatus = "HADIR" | "CUTI" | "SAKIT" | "IZIN" | "LIBUR";

export interface ClientTimesheetEntry {
  id: string;
  workDate: string;
  startTime: string | null;
  endTime: string | null;
  attendanceStatus: AttendanceStatus;
  supervisor: string | null;
  notes: string | null;
  rawTask: string | null;
  refinedTask: string;
  wasAiRefined: boolean;
  createdAt: string;
  updatedAt: string;
}

interface TimesheetDefaults {
  defaultStartTime: string | null;
  defaultEndTime: string | null;
  supervisorName: string | null;
}

interface TimesheetWorkspaceProps {
  initialEntries: ClientTimesheetEntry[];
  initialMonth: number;
  initialYear: number;
  todayJakarta: string;
  initialQuota: AiQuotaSummary;
  userDefaults: TimesheetDefaults;
}

const ATTENDANCE_OPTIONS: SelectOption[] = [
  { value: "HADIR", label: "Hadir" },
  { value: "CUTI", label: "Cuti" },
  { value: "SAKIT", label: "Sakit" },
  { value: "IZIN", label: "Izin" },
  { value: "LIBUR", label: "Libur" },
];

const ATTENDANCE_BADGE_LABELS: Record<AttendanceStatus, string> = {
  HADIR: "Hadir",
  CUTI: "Cuti",
  SAKIT: "Sakit",
  IZIN: "Izin",
  LIBUR: "Libur",
};

const ATTENDANCE_DEFAULT_NOTES: Record<Exclude<AttendanceStatus, "HADIR">, string> = {
  CUTI: "Cuti",
  SAKIT: "Sakit",
  IZIN: "Izin",
  LIBUR: "Hari Libur",
};

const ATTENDANCE_BADGE_CLASSES: Record<AttendanceStatus, string> = {
  HADIR: "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300",
  CUTI: "border-yellow-300 bg-yellow-100 text-yellow-900 dark:border-yellow-800 dark:bg-yellow-950/70 dark:text-yellow-300",
  SAKIT: "border-yellow-300 bg-yellow-100 text-yellow-900 dark:border-yellow-800 dark:bg-yellow-950/70 dark:text-yellow-300",
  IZIN: "border-yellow-300 bg-yellow-100 text-yellow-900 dark:border-yellow-800 dark:bg-yellow-950/70 dark:text-yellow-300",
  LIBUR: "border-yellow-300 bg-yellow-100 text-yellow-900 dark:border-yellow-800 dark:bg-yellow-950/70 dark:text-yellow-300",
};

function buildDisabledDatesMap(
  currentEntries: ClientTimesheetEntry[],
  extraMonths: Record<string, ClientTimesheetEntry[]>,
  excludeWorkDate?: string,
): Record<string, DateEntrySummary> {
  const map: Record<string, DateEntrySummary> = {};
  for (const extraList of Object.values(extraMonths)) {
    for (const item of extraList) {
      if (excludeWorkDate && item.workDate === excludeWorkDate) continue;
      map[item.workDate] = {
        statusLabel: ATTENDANCE_BADGE_LABELS[item.attendanceStatus],
        isAbsent: isAbsentStatus(item.attendanceStatus),
        task: item.refinedTask,
      };
    }
  }
  for (const item of currentEntries) {
    if (excludeWorkDate && item.workDate === excludeWorkDate) continue;
    map[item.workDate] = {
      statusLabel: ATTENDANCE_BADGE_LABELS[item.attendanceStatus],
      isAbsent: isAbsentStatus(item.attendanceStatus),
      task: item.refinedTask,
    };
  }
  return map;
}

export function TimesheetWorkspace({
  initialEntries,
  initialMonth,
  initialYear,
  todayJakarta,
  initialQuota,
  userDefaults,
}: TimesheetWorkspaceProps) {
  const [entries, setEntries] = useState<ClientTimesheetEntry[]>(initialEntries);
  const [month, setMonth] = useState<number>(initialMonth);
  const [year, setYear] = useState<number>(initialYear);
  const [loadingList, setLoadingList] = useState(false);
  const [extraMonthEntries, setExtraMonthEntries] = useState<
    Record<string, ClientTimesheetEntry[]>
  >({});
  const fetchingMonthsRef = useRef<Set<string>>(new Set());
  const [quota, setQuota] = useState<AiQuotaSummary>(initialQuota);

  // Form tambah baru
  const [workDate, setWorkDate] = useState(todayJakarta);
  const [startTime, setStartTime] = useState(userDefaults.defaultStartTime ?? "08:30");
  const [endTime, setEndTime] = useState(userDefaults.defaultEndTime ?? "17:30");
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>("HADIR");
  const [supervisor, setSupervisor] = useState(userDefaults.supervisorName ?? "");
  const [notes, setNotes] = useState("");
  const [taskText, setTaskText] = useState("");
  const [rawTaskBackup, setRawTaskBackup] = useState<string | null>(null);
  const [wasAiRefined, setWasAiRefined] = useState(false);
  const [createStreaming, setCreateStreaming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Modal edit
  const [editingEntry, setEditingEntry] = useState<ClientTimesheetEntry | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editStartTime, setEditStartTime] = useState("");
  const [editEndTime, setEditEndTime] = useState("");
  const [editStatus, setEditStatus] = useState<AttendanceStatus>("HADIR");
  const [editSupervisor, setEditSupervisor] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editTask, setEditTask] = useState("");
  const [editRawTaskBackup, setEditRawTaskBackup] = useState<string | null>(null);
  const [editWasAiRefined, setEditWasAiRefined] = useState(false);
  const [editStreaming, setEditStreaming] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Modal konfirmasi hapus
  const [deletingEntry, setDeletingEntry] = useState<ClientTimesheetEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const currentYear = Number(todayJakarta.slice(0, 4)) || 2026;
  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);

  async function refreshQuota() {
    try {
      const res = await fetch("/api/me");
      if (!res.ok) return;
      const data = (await res.json()) as {
        aiMode: "mock" | "ollama";
        aiQuota: { dailyLimit: number; usedToday: number; remainingToday: number };
      };
      setQuota({
        aiMode: data.aiMode,
        dailyLimit: data.aiQuota.dailyLimit,
        usedToday: data.aiQuota.usedToday,
        remainingToday: data.aiQuota.remainingToday,
      });
    } catch {
      // Abaikan jika refresh kuota gagal sementara
    }
  }

  async function fetchEntriesForPeriod(targetMonth: number, targetYear: number) {
    setLoadingList(true);
    try {
      const res = await fetch(`/api/timesheets?month=${targetMonth}&year=${targetYear}`);
      if (!res.ok) return;
      const data = (await res.json()) as { entries: ClientTimesheetEntry[] };
      setEntries(data.entries);
    } finally {
      setLoadingList(false);
    }
  }

  async function ensureCalendarMonthLoaded(targetMonth: number, targetYear: number) {
    if (targetMonth === month && targetYear === year) return;
    const periodKey = `${targetYear}-${String(targetMonth).padStart(2, "0")}`;
    if (extraMonthEntries[periodKey] || fetchingMonthsRef.current.has(periodKey)) return;

    fetchingMonthsRef.current.add(periodKey);
    try {
      const res = await fetch(`/api/timesheets?month=${targetMonth}&year=${targetYear}`);
      if (!res.ok) return;
      const data = (await res.json()) as { entries: ClientTimesheetEntry[] };
      setExtraMonthEntries((prev) => ({ ...prev, [periodKey]: data.entries }));
    } finally {
      fetchingMonthsRef.current.delete(periodKey);
    }
  }

  function invalidateExtraMonths() {
    setExtraMonthEntries({});
    fetchingMonthsRef.current.clear();
  }

  async function handleFilterChange(nextMonth: number, nextYear: number) {
    const prevKey = `${year}-${String(month).padStart(2, "0")}`;
    setExtraMonthEntries((prev) => ({ ...prev, [prevKey]: entries }));
    setMonth(nextMonth);
    setYear(nextYear);
    await fetchEntriesForPeriod(nextMonth, nextYear);
  }

  function handleCreateStatusChange(nextStatus: AttendanceStatus) {
    setAttendanceStatus(nextStatus);
    if (isAbsentStatus(nextStatus)) {
      setStartTime("");
      setEndTime("");
      if (!taskText.trim()) {
        setTaskText(ATTENDANCE_DEFAULT_NOTES[nextStatus as Exclude<AttendanceStatus, "HADIR">]);
      }
    } else {
      if (!startTime) setStartTime(userDefaults.defaultStartTime ?? "08:30");
      if (!endTime) setEndTime(userDefaults.defaultEndTime ?? "17:30");
    }
  }

  function handleEditStatusChange(nextStatus: AttendanceStatus) {
    setEditStatus(nextStatus);
    if (isAbsentStatus(nextStatus)) {
      setEditStartTime("");
      setEditEndTime("");
    } else {
      if (!editStartTime) setEditStartTime(userDefaults.defaultStartTime ?? "08:30");
      if (!editEndTime) setEditEndTime(userDefaults.defaultEndTime ?? "17:30");
    }
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const trimmed = taskText.trim();
    if (trimmed.length < 3) {
      setFormError("Deskripsi tugas minimal 3 karakter.");
      return;
    }

    if (disabledDatesForCreate[workDate]) {
      setFormError(
        `Tanggal ${formatWorkDateIndonesian(workDate)} sudah memiliki catatan timesheet. Silakan pilih tanggal lain.`,
      );
      return;
    }

    const absent = isAbsentStatus(attendanceStatus);

    setSubmitting(true);
    try {
      const res = await fetch("/api/timesheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workDate,
          startTime: absent ? null : startTime || null,
          endTime: absent ? null : endTime || null,
          attendanceStatus,
          supervisor: supervisor.trim() || null,
          notes: notes.trim() || null,
          rawTask: wasAiRefined ? (rawTaskBackup ?? trimmed) : trimmed,
          refinedTask: trimmed,
          wasAiRefined,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as ClientTimesheetEntry & { error?: string };
      if (!res.ok) {
        setFormError(data.error || "Gagal menyimpan entri timesheet.");
        return;
      }

      setTaskText("");
      setSupervisor(userDefaults.supervisorName ?? "");
      setNotes("");
      setAttendanceStatus("HADIR");
      setStartTime(userDefaults.defaultStartTime ?? "08:30");
      setEndTime(userDefaults.defaultEndTime ?? "17:30");
      setRawTaskBackup(null);
      setWasAiRefined(false);
      setFormSuccess("Catatan tugas berhasil disimpan.");
      invalidateExtraMonths();

      const [entryYear, entryMonth] = data.workDate.split("-").map(Number);
      if (entryYear === year && entryMonth === month) {
        await fetchEntriesForPeriod(month, year);
      } else if (entryYear && entryMonth) {
        setMonth(entryMonth);
        setYear(entryYear);
        await fetchEntriesForPeriod(entryMonth, entryYear);
      }
    } catch {
      setFormError("Gagal terhubung ke server. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  function openEditModal(entry: ClientTimesheetEntry) {
    setEditingEntry(entry);
    setEditDate(entry.workDate);
    setEditStartTime(entry.startTime ?? "");
    setEditEndTime(entry.endTime ?? "");
    setEditStatus(entry.attendanceStatus);
    setEditSupervisor(entry.supervisor ?? userDefaults.supervisorName ?? "");
    setEditNotes(entry.notes ?? "");
    setEditTask(entry.refinedTask);
    setEditRawTaskBackup(entry.rawTask);
    setEditWasAiRefined(entry.wasAiRefined);
    setEditError(null);
  }

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingEntry) return;
    setEditError(null);

    const trimmed = editTask.trim();
    if (trimmed.length < 3) {
      setEditError("Deskripsi tugas minimal 3 karakter.");
      return;
    }

    if (disabledDatesForEdit[editDate]) {
      setEditError(
        `Tanggal ${formatWorkDateIndonesian(editDate)} sudah memiliki catatan timesheet. Silakan pilih tanggal lain.`,
      );
      return;
    }

    const absent = isAbsentStatus(editStatus);

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/timesheets/${editingEntry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editDate !== editingEntry.workDate ? { workDate: editDate } : {}),
          startTime: absent ? null : editStartTime || null,
          endTime: absent ? null : editEndTime || null,
          attendanceStatus: editStatus,
          supervisor: editSupervisor.trim() || null,
          notes: editNotes.trim() || null,
          rawTask: editRawTaskBackup,
          refinedTask: trimmed,
          wasAiRefined: editWasAiRefined,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setEditError(data.error || "Gagal memperbarui entri.");
        return;
      }

      setEditingEntry(null);
      invalidateExtraMonths();
      await fetchEntriesForPeriod(month, year);
    } catch {
      setEditError("Gagal terhubung ke server.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingEntry) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/timesheets/${deletingEntry.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setEntries((prev) => prev.filter((item) => item.id !== deletingEntry.id));
        invalidateExtraMonths();
        setDeletingEntry(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  const totalWorkingDays = getMonthWeekdayCount(month, year);
  const cutiDays = new Set(
    entries.filter((item) => item.attendanceStatus === "CUTI").map((item) => item.workDate),
  ).size;
  const sakitDays = new Set(
    entries.filter((item) => item.attendanceStatus === "SAKIT").map((item) => item.workDate),
  ).size;
  const kehadiranDays = Math.max(0, totalWorkingDays - cutiDays - sakitDays);

  const isCreateAbsent = isAbsentStatus(attendanceStatus);
  const isEditAbsent = isAbsentStatus(editStatus);

  const disabledDatesForCreate = buildDisabledDatesMap(entries, extraMonthEntries);
  const disabledDatesForEdit = buildDisabledDatesMap(
    entries,
    extraMonthEntries,
    editingEntry?.workDate,
  );

  const isSelectedCreateDateFilled = Boolean(disabledDatesForCreate[workDate]);
  const isSelectedEditDateFilled = Boolean(disabledDatesForEdit[editDate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Catatan Timesheet Harian
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Catat pekerjaan harian, jam kerja, status kehadiran, dan rapikan kalimat dengan AI lokal.
          </p>
        </div>

        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:self-auto"
        >
          <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Atur Profil, Atasan &amp; Format</span>
        </Link>
      </div>

      {/* Kartu Input Tugas */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Tambah Catatan Pekerjaan
          </h2>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            WIB (Asia/Jakarta)
          </span>
        </div>

        {formError && <AlertBanner variant="error" message={formError} className="mb-4" />}
        {formSuccess && <AlertBanner variant="success" message={formSuccess} className="mb-4" />}

        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <DatePickerField
                id="workDate"
                label="Tanggal"
                size="sm"
                disabled={createStreaming}
                value={workDate}
                onChange={setWorkDate}
                disabledDates={disabledDatesForCreate}
                onMonthChange={ensureCalendarMonthLoaded}
              />
              {isSelectedCreateDateFilled && (
                <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                  Tanggal sudah diisi ({disabledDatesForCreate[workDate]?.statusLabel}). Pilih tanggal lain.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:contents">
              <div>
                <label
                  htmlFor="startTime"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Jam Mulai
                </label>
                <div className="relative">
                  <Clock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="startTime"
                    type="time"
                    disabled={createStreaming || isCreateAbsent}
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-2.5 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/60 dark:disabled:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="endTime"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Jam Berakhir
                </label>
                <div className="relative">
                  <Clock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="endTime"
                    type="time"
                    disabled={createStreaming || isCreateAbsent}
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-2.5 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/60 dark:disabled:text-slate-500"
                  />
                </div>
              </div>
            </div>

            <SelectDropdown
              id="attendanceStatus"
              label="Status Kehadiran"
              size="sm"
              disabled={createStreaming}
              value={attendanceStatus}
              onChange={(e) => handleCreateStatusChange(e.target.value as AttendanceStatus)}
              options={ATTENDANCE_OPTIONS}
            />

            <div>
              <label
                htmlFor="supervisor"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Atasan (Opsional)
              </label>
              <input
                id="supervisor"
                type="text"
                disabled={createStreaming}
                value={supervisor}
                onChange={(e) => setSupervisor(e.target.value)}
                placeholder="Default profil"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-800/60"
              />
            </div>
          </div>

          {isCreateAbsent && (
            <p className="rounded-lg border border-yellow-300 bg-yellow-50 px-3 py-2 text-xs font-medium text-yellow-900 dark:border-yellow-800 dark:bg-yellow-950/50 dark:text-yellow-200">
              Untuk status Cuti, Sakit, Izin, atau Libur, jam mulai/berakhir dinonaktifkan.
            </p>
          )}

          <AiTaskField
            id="taskText"
            label={isCreateAbsent ? "Keterangan" : "Uraian Pekerjaan"}
            value={taskText}
            onChange={setTaskText}
            onRawTaskCaptured={(raw) => setRawTaskBackup(raw)}
            onAiAppliedChange={(applied) => setWasAiRefined(applied)}
            onStreamingChange={setCreateStreaming}
            onQuotaRefresh={refreshQuota}
            remainingQuota={quota.remainingToday}
            dailyLimit={quota.dailyLimit}
            aiMode={quota.aiMode}
            disableRefine={isSelectedCreateDateFilled}
            disableRefineReason={
              isSelectedCreateDateFilled
                ? `Tanggal ${formatWorkDateIndonesian(workDate)} sudah terisi.`
                : undefined
            }
            placeholder={
              isCreateAbsent
                ? "Contoh: Cuti tahunan atau Sakit demam"
                : "Contoh: benerin bug login token expired, lanjut deploy ke staging sm sync db"
            }
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:w-80">
              <label htmlFor="notes" className="sr-only">
                Keterangan Tambahan
              </label>
              <input
                id="notes"
                type="text"
                disabled={createStreaming}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  isCreateAbsent
                    ? "Keterangan tambahan (opsional)"
                    : "Keterangan tambahan (kosong = otomatis 'hadir')"
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || createStreaming}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{submitting ? "Menyimpan..." : "Simpan Catatan"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Filter & Rekap */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 dark:border-slate-800 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Rekap {getMonthNameIndonesian(month)} {year}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Hari Kerja: {totalWorkingDays} hari
              </span>
              <span className="rounded-md bg-teal-50 px-2 py-0.5 font-medium text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                Kehadiran: {kehadiranDays} hari
              </span>
              <span className="rounded-md bg-yellow-100 px-2 py-0.5 font-medium text-yellow-900 dark:bg-yellow-950/70 dark:text-yellow-300">
                Cuti: {cutiDays} • Sakit: {sakitDays}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                {entries.length} entri
              </span>
            </div>
          </div>

          <PeriodExportControls
            idPrefix="dashboard-filter"
            month={month}
            year={year}
            yearOptions={yearOptions}
            onMonthChange={(nextMonth) => handleFilterChange(nextMonth, year)}
            onYearChange={(nextYear) => handleFilterChange(month, nextYear)}
          />
        </div>

        {/* Tampilan Mobile (Card List) */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
          {loadingList ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Memuat data timesheet...
            </p>
          ) : entries.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Belum ada catatan timesheet untuk periode {getMonthNameIndonesian(month)} {year}.
            </p>
          ) : (
            entries.map((entry, idx) => {
              const absent = isAbsentStatus(entry.attendanceStatus);
              const durationLabel = absent
                ? ""
                : calculateWorkDurationLabel(entry.startTime, entry.endTime);
              return (
                <article
                  key={entry.id}
                  className={`space-y-2.5 p-4 ${absent ? "bg-yellow-100/70 dark:bg-yellow-950/35" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                        #{idx + 1}
                      </span>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatWorkDateIndonesian(entry.workDate)}
                      </h3>
                    </div>

                    <span
                      className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${
                        ATTENDANCE_BADGE_CLASSES[entry.attendanceStatus]
                      }`}
                    >
                      {ATTENDANCE_BADGE_LABELS[entry.attendanceStatus]}
                    </span>
                  </div>

                  {!absent && entry.startTime && entry.endTime && (
                    <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatTimeDisplay(entry.startTime)} – {formatTimeDisplay(entry.endTime)}
                      {durationLabel ? ` (${durationLabel})` : ""}
                    </p>
                  )}

                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {entry.refinedTask}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {entry.wasAiRefined && (
                        <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-medium text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                          Dirapikan AI
                        </span>
                      )}
                      {(entry.supervisor || userDefaults.supervisorName) && (
                        <span>Atasan: {entry.supervisor || userDefaults.supervisorName}</span>
                      )}
                      <span>• {formatAttendanceNote(entry.attendanceStatus, entry.notes)}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        aria-label={`Edit entri tanggal ${entry.workDate}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingEntry(entry)}
                        aria-label={`Hapus entri tanggal ${entry.workDate}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-900/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Tampilan Desktop (Table) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                <th className="w-12 px-4 py-3 text-center">No</th>
                <th className="w-48 px-4 py-3">Hari &amp; Tanggal</th>
                <th className="w-48 px-4 py-3">Jam &amp; Status</th>
                <th className="px-4 py-3">Uraian Pekerjaan</th>
                <th className="w-24 px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loadingList ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    Memuat data timesheet...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    Belum ada catatan timesheet untuk periode {getMonthNameIndonesian(month)} {year}.
                  </td>
                </tr>
              ) : (
                entries.map((entry, idx) => {
                  const absent = isAbsentStatus(entry.attendanceStatus);
                  const durationLabel = absent
                    ? ""
                    : calculateWorkDurationLabel(entry.startTime, entry.endTime);
                  return (
                    <tr
                      key={entry.id}
                      className={
                        absent
                          ? "bg-yellow-100/70 hover:bg-yellow-100 dark:bg-yellow-950/35 dark:hover:bg-yellow-950/50"
                          : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      }
                    >
                      <td className="px-4 py-3.5 text-center align-middle tabular-nums text-slate-500 dark:text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3.5 align-middle font-medium text-slate-800 whitespace-nowrap dark:text-slate-200">
                        {formatWorkDateIndonesian(entry.workDate)}
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${
                            ATTENDANCE_BADGE_CLASSES[entry.attendanceStatus]
                          }`}
                        >
                          {ATTENDANCE_BADGE_LABELS[entry.attendanceStatus]}
                        </span>
                        {!absent && entry.startTime && entry.endTime && (
                          <div className="mt-1 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                            {formatTimeDisplay(entry.startTime)} – {formatTimeDisplay(entry.endTime)}
                            {durationLabel ? ` (${durationLabel})` : ""}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-middle text-slate-700 dark:text-slate-300">
                        <p className="whitespace-pre-wrap leading-relaxed">{entry.refinedTask}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {entry.wasAiRefined && (
                            <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-medium text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                              Dirapikan AI
                            </span>
                          )}
                          {(entry.supervisor || userDefaults.supervisorName) && (
                            <span>Atasan: {entry.supervisor || userDefaults.supervisorName}</span>
                          )}
                          {entry.notes && <span>• {entry.notes}</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right align-middle">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(entry)}
                            aria-label={`Edit entri tanggal ${entry.workDate}`}
                            className="cursor-pointer rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingEntry(entry)}
                            aria-label={`Hapus entri tanggal ${entry.workDate}`}
                            className="cursor-pointer rounded-md p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Edit */}
      <ModalDialog
        open={Boolean(editingEntry)}
        onClose={() => setEditingEntry(null)}
        titleId="edit-modal-title"
        title="Ubah Catatan Timesheet"
        maxWidth="2xl"
        disableClose={editStreaming}
      >
        {editError && <AlertBanner variant="error" message={editError} className="mb-4" />}

        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <DatePickerField
              id="editDate"
              label="Tanggal"
              size="sm"
              disabled={editStreaming}
              value={editDate}
              onChange={setEditDate}
              disabledDates={disabledDatesForEdit}
              onMonthChange={ensureCalendarMonthLoaded}
            />
            <div>
              <label
                htmlFor="editStart"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Jam Mulai
              </label>
              <input
                id="editStart"
                type="time"
                disabled={editStreaming || isEditAbsent}
                value={editStartTime}
                onChange={(e) => setEditStartTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/60 dark:disabled:text-slate-500"
              />
            </div>
            <div>
              <label
                htmlFor="editEnd"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Jam Berakhir
              </label>
              <input
                id="editEnd"
                type="time"
                disabled={editStreaming || isEditAbsent}
                value={editEndTime}
                onChange={(e) => setEditEndTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/60 dark:disabled:text-slate-500"
              />
            </div>
            <SelectDropdown
              id="editStatus"
              label="Status"
              size="sm"
              disabled={editStreaming}
              value={editStatus}
              onChange={(e) => handleEditStatusChange(e.target.value as AttendanceStatus)}
              options={ATTENDANCE_OPTIONS}
            />
          </div>

          {isEditAbsent && (
            <p className="rounded-lg border border-yellow-300 bg-yellow-50 px-3 py-2 text-xs font-medium text-yellow-900 dark:border-yellow-800 dark:bg-yellow-950/50 dark:text-yellow-200">
              Untuk status Cuti, Sakit, Izin, atau Libur, jam mulai/berakhir dinonaktifkan.
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="editSup"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Atasan (Opsional)
              </label>
              <input
                id="editSup"
                type="text"
                disabled={editStreaming}
                value={editSupervisor}
                onChange={(e) => setEditSupervisor(e.target.value)}
                placeholder="Default profil"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
            <div>
              <label
                htmlFor="editNotes"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Keterangan Lainnya (Opsional)
              </label>
              <input
                id="editNotes"
                type="text"
                disabled={editStreaming}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <AiTaskField
            id="editTask"
            label={isEditAbsent ? "Keterangan" : "Uraian Pekerjaan"}
            value={editTask}
            onChange={setEditTask}
            onRawTaskCaptured={(raw) => setEditRawTaskBackup(raw)}
            onAiAppliedChange={(applied) => setEditWasAiRefined(applied)}
            onStreamingChange={setEditStreaming}
            onQuotaRefresh={refreshQuota}
            remainingQuota={quota.remainingToday}
            dailyLimit={quota.dailyLimit}
            aiMode={quota.aiMode}
            disableRefine={isSelectedEditDateFilled}
            disableRefineReason={
              isSelectedEditDateFilled
                ? `Tanggal ${formatWorkDateIndonesian(editDate)} sudah terisi.`
                : undefined
            }
          />

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={editStreaming}
              onClick={() => setEditingEntry(null)}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingEdit || editStreaming}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {savingEdit && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{savingEdit ? "Menyimpan..." : "Simpan Perubahan"}</span>
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Konfirmasi Hapus */}
      <ModalDialog
        open={Boolean(deletingEntry)}
        onClose={() => setDeletingEntry(null)}
        titleId="delete-modal-title"
        title="Hapus Catatan Timesheet?"
        maxWidth="md"
        disableClose={deleting}
      >
        {deletingEntry && (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Entri pada tanggal{" "}
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {formatWorkDateIndonesian(deletingEntry.workDate)}
              </span>{" "}
              akan dihapus secara permanen dan tidak dapat dikembalikan.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeletingEntry(null)}
                className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{deleting ? "Menghapus..." : "Ya, Hapus"}</span>
              </button>
            </div>
          </>
        )}
      </ModalDialog>
    </div>
  );
}
