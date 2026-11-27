"use client";

import { useRef, useState } from "react";
import { Loader2, RotateCcw, Sparkles, Square } from "lucide-react";
import { AlertBanner } from "./ui/AlertBanner";

interface AiTaskFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  onRawTaskCaptured?: (rawTask: string) => void;
  onAiAppliedChange?: (applied: boolean) => void;
  onStreamingChange?: (streaming: boolean) => void;
  onQuotaRefresh?: () => Promise<void>;
  remainingQuota: number;
  dailyLimit: number;
  aiMode: "mock" | "ollama";
  placeholder?: string;
  disableRefine?: boolean;
  disableRefineReason?: string;
}

export function AiTaskField({
  id,
  label,
  value,
  onChange,
  onRawTaskCaptured,
  onAiAppliedChange,
  onStreamingChange,
  onQuotaRefresh,
  remainingQuota,
  dailyLimit,
  aiMode,
  placeholder,
  disableRefine = false,
  disableRefineReason,
}: AiTaskFieldProps) {
  const [streaming, setStreaming] = useState(false);
  const [undoBackup, setUndoBackup] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  function setStreamingState(next: boolean) {
    setStreaming(next);
    onStreamingChange?.(next);
  }

  async function handleRefineWithAi() {
    if (disableRefine) {
      setAiError(disableRefineReason || "Tanggal yang dipilih sudah memiliki catatan timesheet.");
      return;
    }

    const trimmed = value.trim();
    if (trimmed.length < 3) {
      setAiError("Tulis minimal 3 karakter sebelum menggunakan fitur Rapikan dengan AI.");
      return;
    }

    setAiError(null);
    const originalSnapshot = value;
    setUndoBackup(originalSnapshot);
    onRawTaskCaptured?.(originalSnapshot);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setStreamingState(true);

    try {
      const response = await fetch("/api/ai/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ rawTask: trimmed }),
      });

      if (!response.ok || !response.body) {
        const errBody = (await response.json().catch(() => ({}))) as { error?: string };
        setAiError(errBody.error || "Gagal merapikan teks dengan AI.");
        setUndoBackup(null);
        onChange(originalSnapshot);
        onAiAppliedChange?.(false);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";
      onChange("");

      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(chunk, { stream: true });
        onChange(accumulated);
      }
      accumulated += decoder.decode();
      if (accumulated.trim().length > 0) {
        onChange(accumulated);
        onAiAppliedChange?.(true);
      } else {
        onChange(originalSnapshot);
        setUndoBackup(null);
        onAiAppliedChange?.(false);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        onChange(originalSnapshot);
        setUndoBackup(null);
        onAiAppliedChange?.(false);
      } else {
        setAiError("Koneksi streaming AI terputus. Teks asli Anda telah dipulihkan.");
        onChange(originalSnapshot);
        setUndoBackup(null);
        onAiAppliedChange?.(false);
      }
    } finally {
      abortControllerRef.current = null;
      setStreamingState(false);
      await onQuotaRefresh?.();
    }
  }

  function handleCancelStream() {
    abortControllerRef.current?.abort();
  }

  function handleUndo() {
    if (undoBackup === null) return;
    onChange(undoBackup);
    setUndoBackup(null);
    setAiError(null);
    onAiAppliedChange?.(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </label>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {aiMode === "mock" ? "Mode AI: Mock" : "Mode AI: Ollama"}
          </span>
          <span
            className={`rounded-md border px-2 py-0.5 font-medium tabular-nums ${
              remainingQuota <= 3
                ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            Sisa kuota AI: {remainingQuota} / {dailyLimit}
          </span>
          <span className="tabular-nums">{value.length} / 2.000</span>
        </div>
      </div>

      <textarea
        id={id}
        rows={4}
        maxLength={2000}
        required
        disabled={streaming}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          if (undoBackup !== null && e.target.value === undoBackup) {
            setUndoBackup(null);
            onAiAppliedChange?.(false);
          }
        }}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-800/60 dark:disabled:text-slate-400"
      />

      {aiError && <AlertBanner variant="error" message={aiError} compact />}

      <div className="flex flex-wrap items-center gap-2">
        {!streaming ? (
          <button
            type="button"
            onClick={handleRefineWithAi}
            disabled={disableRefine || value.trim().length < 3 || remainingQuota <= 0}
            title={
              disableRefine
                ? (disableRefineReason || "Tanggal yang dipilih sudah terisi")
                : value.trim().length < 3
                  ? "Isi uraian pekerjaan minimal 3 karakter terlebih dahulu"
                  : remainingQuota <= 0
                    ? "Kuota AI harian sudah habis"
                    : undefined
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Rapikan dengan AI</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Sedang merapikan teks...</span>
            </span>
            <button
              type="button"
              onClick={handleCancelStream}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-900/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
            >
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>Batalkan</span>
            </button>
          </div>
        )}

        {!streaming && undoBackup !== null && (
          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembalikan Teks Asli (Undo)</span>
          </button>
        )}
      </div>
    </div>
  );
}
