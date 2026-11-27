import { z } from "zod";

export const workDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
  .refine((val) => {
    const [y, m, d] = val.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, "Tanggal tidak valid");

export const timeStringSchema = z
  .string()
  .trim()
  .regex(/^([01]?\d|2[0-3]):[0-5]\d$/, "Format jam harus HH:MM (misal 08:30)")
  .nullable()
  .optional();

export const attendanceStatusSchema = z.enum(["HADIR", "CUTI", "SAKIT", "IZIN", "LIBUR"]);

export const printTemplateSchema = z.enum(["standard", "full_calendar"]);

export const createTimesheetSchema = z.object({
  workDate: workDateSchema,
  startTime: timeStringSchema,
  endTime: timeStringSchema,
  attendanceStatus: attendanceStatusSchema.default("HADIR"),
  supervisor: z.string().trim().max(120, "Nama atasan maksimal 120 karakter").nullable().optional(),
  notes: z.string().trim().max(255, "Keterangan maksimal 255 karakter").nullable().optional(),
  rawTask: z.string().max(2000, "Catatan mentah maksimal 2.000 karakter").nullable().optional(),
  refinedTask: z
    .string()
    .trim()
    .min(3, "Deskripsi tugas minimal 3 karakter")
    .max(2000, "Deskripsi tugas maksimal 2.000 karakter"),
  wasAiRefined: z.boolean().default(false),
});

export const updateTimesheetSchema = z
  .object({
    workDate: workDateSchema.optional(),
    startTime: timeStringSchema,
    endTime: timeStringSchema,
    attendanceStatus: attendanceStatusSchema.optional(),
    supervisor: z.string().trim().max(120).nullable().optional(),
    notes: z.string().trim().max(255).nullable().optional(),
    rawTask: z.string().max(2000, "Catatan mentah maksimal 2.000 karakter").nullable().optional(),
    refinedTask: z
      .string()
      .trim()
      .min(3, "Deskripsi tugas minimal 3 karakter")
      .max(2000, "Deskripsi tugas maksimal 2.000 karakter")
      .optional(),
    wasAiRefined: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "Minimal satu kolom harus diperbarui");

export const aiRefineSchema = z.object({
  rawTask: z
    .string()
    .trim()
    .min(3, "Catatan tugas minimal 3 karakter sebelum dirapikan AI")
    .max(2000, "Catatan tugas maksimal 2.000 karakter"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Password lama wajib diisi"),
  newPassword: z
    .string()
    .min(8, "Password baru minimal 8 karakter")
    .max(128, "Password baru maksimal 128 karakter"),
});

export const approverItemSchema = z.object({
  label: z
    .string()
    .trim()
    .min(2, "Label persetujuan minimal 2 karakter")
    .max(60, "Label persetujuan maksimal 60 karakter")
    .default("Disetujui oleh"),
  name: z
    .string()
    .trim()
    .min(2, "Nama approval minimal 2 karakter")
    .max(120, "Nama approval maksimal 120 karakter"),
  title: z.string().trim().max(120, "Jabatan approval maksimal 120 karakter").default(""),
});

const imageDataUrlSchema = (label: string) =>
  z
    .string()
    .max(350_000, `Ukuran ${label} terlalu besar (maksimal ~250 KB)`)
    .refine(
      (val) => /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val),
      `Format ${label} harus gambar PNG, JPG, atau WebP`,
    )
    .nullable()
    .optional();

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(120),
  nip: z.string().trim().max(50, "NIP maksimal 50 karakter").nullable().optional(),
  department: z.string().trim().max(100, "Jabatan/Role maksimal 100 karakter").nullable().optional(),
  companyName: z.string().trim().max(120, "Nama instansi/perusahaan maksimal 120 karakter").nullable().optional(),
  companyLogoUrl: imageDataUrlSchema("logo"),
  signatureUrl: imageDataUrlSchema("tanda tangan"),
  defaultStartTime: timeStringSchema,
  defaultEndTime: timeStringSchema,
  supervisorName: z.string().trim().max(120).nullable().optional(),
  approvers: z
    .array(approverItemSchema)
    .max(6, "Maksimal 6 penandatangan approval")
    .default([]),
  printTemplate: printTemplateSchema.default("full_calendar"),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(120, "Nama maksimal 120 karakter"),
  email: z.string().trim().email("Format email tidak valid").max(255),
  nip: z.string().trim().max(50, "NIP maksimal 50 karakter").nullable().optional(),
  department: z.string().trim().max(100, "Jabatan/divisi maksimal 100 karakter").nullable().optional(),
  role: z.enum(["ADMIN", "USER"]).default("USER"),
  password: z
    .string()
    .min(8, "Password awal minimal 8 karakter")
    .max(128, "Password maksimal 128 karakter"),
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(120).optional(),
    nip: z.string().trim().max(50).nullable().optional(),
    department: z.string().trim().max(100).nullable().optional(),
    role: z.enum(["ADMIN", "USER"]).optional(),
    isActive: z.boolean().optional(),
    resetPassword: z
      .string()
      .min(8, "Password baru minimal 8 karakter")
      .max(128)
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "Tidak ada perubahan yang dikirim");

export const monthYearQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});
