"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, PenTool, Plus, Save, Trash2 } from "lucide-react";
import { AlertBanner } from "./ui/AlertBanner";
import { SelectDropdown } from "./ui/SelectDropdown";
import type { TimesheetApprover } from "@/db/schema";
import type { ActiveUser } from "@/lib/session";

interface ProfileSettingsFormProps {
  user: ActiveUser;
}

async function resizeImageToDataUrl(file: File, maxHeight: number): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal membaca berkas gambar"));
      el.src = objectUrl;
    });

    const scale = img.height > maxHeight ? maxHeight / img.height : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia");
    ctx.drawImage(img, 0, 0, width, height);

    const pngUrl = canvas.toDataURL("image/png");
    if (pngUrl.length <= 340_000) return pngUrl;
    return canvas.toDataURL("image/webp", 0.9);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ProfileSettingsForm({ user }: ProfileSettingsFormProps) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [nip, setNip] = useState(user.nip ?? "");
  const [department, setDepartment] = useState(user.department ?? "");
  const [companyName, setCompanyName] = useState(user.companyName ?? "");
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(user.companyLogoUrl ?? null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(user.signatureUrl ?? null);
  const [defaultStartTime, setDefaultStartTime] = useState(user.defaultStartTime ?? "08:30");
  const [defaultEndTime, setDefaultEndTime] = useState(user.defaultEndTime ?? "17:30");
  const [supervisorName, setSupervisorName] = useState(user.supervisorName ?? "");
  const [approvers, setApprovers] = useState<TimesheetApprover[]>(user.approvers ?? []);
  const [printTemplate, setPrintTemplate] = useState<"standard" | "full_calendar">(
    user.printTemplate,
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleImagePick(
    e: ChangeEvent<HTMLInputElement>,
    onLoaded: (dataUrl: string) => void,
    label: string,
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg(null);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setErrorMsg(`Format ${label} harus PNG, JPG, atau WebP.`);
      return;
    }

    try {
      const dataUrl = await resizeImageToDataUrl(file, 160);
      if (dataUrl.length > 350_000) {
        setErrorMsg(`Ukuran gambar ${label} terlalu besar setelah dikompresi. Pilih gambar yang lebih kecil.`);
        return;
      }
      onLoaded(dataUrl);
    } catch {
      setErrorMsg(`Gagal memproses gambar ${label}.`);
    }
  }

  function addApprover() {
    if (approvers.length >= 6) return;
    const defaultLabel = approvers.length === 0 ? "Disetujui oleh" : "Diketahui oleh";
    setApprovers((prev) => [...prev, { label: defaultLabel, name: "", title: "" }]);
  }

  function updateApprover(index: number, field: keyof TimesheetApprover, value: string) {
    setApprovers((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    );
  }

  function removeApprover(index: number) {
    setApprovers((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const hasIncompleteApprover = approvers.some((item) => item.name.trim().length < 2);
    if (hasIncompleteApprover) {
      setErrorMsg("Setiap baris approval wajib memiliki nama (minimal 2 karakter) atau hapus baris kosong.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          nip: nip || null,
          department: department || null,
          companyName: companyName || null,
          companyLogoUrl,
          signatureUrl,
          defaultStartTime: defaultStartTime || null,
          defaultEndTime: defaultEndTime || null,
          supervisorName: supervisorName || null,
          approvers: approvers.map((item) => ({
            label: item.label.trim() || "Disetujui oleh",
            name: item.name.trim(),
            title: item.title.trim(),
          })),
          printTemplate,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menyimpan profil timesheet.");
        return;
      }

      setSuccessMsg(data.message || "Profil dan preferensi cetak berhasil disimpan.");
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {errorMsg && <AlertBanner variant="error" message={errorMsg} />}

      {successMsg && <AlertBanner variant="success" message={successMsg} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="pName"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Nama Lengkap
          </label>
          <input
            id="pName"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="pNip"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            NIP / ID Karyawan (Opsional)
          </label>
          <input
            id="pNip"
            type="text"
            value={nip}
            onChange={(e) => setNip(e.target.value)}
            placeholder="Contoh: 22100546"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor="pDept"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Role / Jabatan / Divisi
          </label>
          <input
            id="pDept"
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Contoh: IT Frontend"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor="pCompany"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Nama Perusahaan / Header Cetak (Opsional)
          </label>
          <input
            id="pCompany"
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Contoh: ENIGMACAMP"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        {/* Upload Logo Perusahaan */}
        <div>
          <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Logo Perusahaan (Opsional)
          </span>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60">
            {companyLogoUrl ? (
              <div className="flex items-center gap-2.5">
                {/* Synchronous data URL for instant print rendering */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={companyLogoUrl}
                  alt="Pratinjau logo perusahaan"
                  className="h-11 w-auto max-w-[140px] rounded border border-slate-200 bg-white object-contain p-1"
                />
                <button
                  type="button"
                  onClick={() => setCompanyLogoUrl(null)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-900/60"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hapus</span>
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">Belum ada logo.</span>
            )}

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{companyLogoUrl ? "Ganti Logo" : "Unggah Logo"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleImagePick(e, setCompanyLogoUrl, "logo")}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* Upload Tanda Tangan Digital */}
        <div>
          <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Tanda Tangan Digital / TTD (Opsional)
          </span>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60">
            {signatureUrl ? (
              <div className="flex items-center gap-2.5">
                {/* Synchronous data URL for instant print rendering */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={signatureUrl}
                  alt="Pratinjau tanda tangan digital"
                  className="h-11 w-auto max-w-[140px] rounded border border-slate-200 bg-white object-contain p-1"
                />
                <button
                  type="button"
                  onClick={() => setSignatureUrl(null)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-900/60"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hapus</span>
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">Belum ada TTD.</span>
            )}

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
              <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{signatureUrl ? "Ganti TTD" : "Unggah TTD (PNG/JPG)"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleImagePick(e, setSignatureUrl, "tanda tangan")}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <div>
          <label
            htmlFor="pStart"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Jam Mulai Kerja Default
          </label>
          <input
            id="pStart"
            type="time"
            value={defaultStartTime}
            onChange={(e) => setDefaultStartTime(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="pEnd"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Jam Berakhir Kerja Default
          </label>
          <input
            id="pEnd"
            type="time"
            value={defaultEndTime}
            onChange={(e) => setDefaultEndTime(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="pSup"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Atasan (Default Setiap Task)
          </label>
          <input
            id="pSup"
            type="text"
            value={supervisorName}
            onChange={(e) => setSupervisorName(e.target.value)}
            placeholder="Contoh: Jeffry / IT Team Lead"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Otomatis dipakai pada setiap catatan timesheet serta kolom Atasan saat preview/export.
          </p>
        </div>

        <SelectDropdown
          id="pTemplate"
          label="Format Cetak Default"
          value={printTemplate}
          onChange={(e) => setPrintTemplate(e.target.value as "standard" | "full_calendar")}
          options={[
            {
              value: "full_calendar",
              label: "Kalender Lengkap (1–31, Jam, Durasi, Status)",
            },
            {
              value: "standard",
              label: "Ringkas (No, Hari & Tanggal, Uraian)",
            },
          ]}
        />
      </div>

      {/* Daftar Approval Dinamis */}
      <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Daftar Approval / Penandatangan ({approvers.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tambahkan 1, 2, atau lebih pejabat approval beserta nama dan jabatannya untuk area tanda tangan PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={addApprover}
            disabled={approvers.length >= 6}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Approval</span>
          </button>
        </div>

        {approvers.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
            Belum ada penandatangan approval. Klik <strong>Tambah Approval</strong> untuk menambahkan (misal: Disetujui oleh &amp; Diketahui oleh).
          </div>
        ) : (
          <div className="space-y-3">
            {approvers.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60 sm:grid-cols-12 sm:items-end"
              >
                <div className="sm:col-span-3">
                  <label
                    htmlFor={`app-label-${idx}`}
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Keterangan Approval
                  </label>
                  <input
                    id={`app-label-${idx}`}
                    type="text"
                    required
                    value={item.label}
                    onChange={(e) => updateApprover(idx, "label", e.target.value)}
                    placeholder="Disetujui oleh"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor={`app-name-${idx}`}
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Nama Approval #{idx + 1}
                  </label>
                  <input
                    id={`app-name-${idx}`}
                    type="text"
                    required
                    value={item.name}
                    onChange={(e) => updateApprover(idx, "name", e.target.value)}
                    placeholder="Contoh: Jeffry Cik Kumala"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor={`app-title-${idx}`}
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Jabatan Approval #{idx + 1}
                  </label>
                  <input
                    id={`app-title-${idx}`}
                    type="text"
                    value={item.title}
                    onChange={(e) => updateApprover(idx, "title", e.target.value)}
                    placeholder="Contoh: IT Team Lead"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => removeApprover(idx)}
                    aria-label={`Hapus approval #${idx + 1}`}
                    className="cursor-pointer rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{submitting ? "Menyimpan..." : "Simpan Pengaturan Profil"}</span>
        </button>
      </div>
    </form>
  );
}
