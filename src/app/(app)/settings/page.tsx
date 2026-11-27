import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { ProfileSettingsForm } from "@/components/ProfileSettingsForm";
import { requirePageSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { user } = await requirePageSession();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Pengaturan Akun &amp; Format Timesheet
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Sesuaikan identitas karyawan, jam kerja default, penandatangan, serta format cetak PDF sesuai kebutuhan tim Anda.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Profil Karyawan &amp; Preferensi Cetak
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Email: {user.email} • Akses sistem: {user.role}
            </p>
          </div>
        </div>
        <ProfileSettingsForm user={user} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Ubah Password</h2>
        <p className="mt-1 mb-5 text-sm text-slate-500 dark:text-slate-400">
          Gunakan password minimal 8 karakter yang sulit ditebak.
        </p>
        <ChangePasswordForm />
      </section>
    </div>
  );
}
