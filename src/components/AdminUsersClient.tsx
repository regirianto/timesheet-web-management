"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, Loader2, Pencil, UserPlus } from "lucide-react";
import { AlertBanner } from "./ui/AlertBanner";
import { ModalDialog } from "./ui/ModalDialog";
import { SelectDropdown, type SelectOption } from "./ui/SelectDropdown";

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  nip: string | null;
  department: string | null;
  role: "ADMIN" | "USER";
  isActive: boolean;
  aiUsedToday: number;
  createdAt: string;
}

interface AdminUsersClientProps {
  initialUsers: AdminUserItem[];
  currentAdminId: string;
  aiDailyLimit: number;
}

const ROLE_CREATE_OPTIONS: SelectOption[] = [
  { value: "USER", label: "USER (Karyawan)" },
  { value: "ADMIN", label: "ADMIN (Pengelola)" },
];

const ROLE_EDIT_OPTIONS: SelectOption[] = [
  { value: "USER", label: "USER" },
  { value: "ADMIN", label: "ADMIN" },
];

export function AdminUsersClient({
  initialUsers,
  currentAdminId,
  aiDailyLimit,
}: AdminUsersClientProps) {
  const [users, setUsers] = useState<AdminUserItem[]>(initialUsers);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  // Modal Tambah
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createNip, setCreateNip] = useState("");
  const [createDepartment, setCreateDepartment] = useState("");
  const [createRole, setCreateRole] = useState<"USER" | "ADMIN">("USER");
  const [createPassword, setCreatePassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Modal Edit
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editNip, setEditNip] = useState("");
  const [editDepartment, setEditDepartment] = useState("");
  const [editRole, setEditRole] = useState<"USER" | "ADMIN">("USER");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Modal Reset Password
  const [resettingUser, setResettingUser] = useState<AdminUserItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [savingReset, setSavingReset] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const [togglingId, setTogglingId] = useState<string | null>(null);

  async function reloadUsers() {
    const res = await fetch("/api/admin/users");
    if (!res.ok) return;
    const data = (await res.json()) as { users: AdminUserItem[] };
    setUsers(data.users);
  }

  async function handleCreateUser(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName,
          email: createEmail,
          nip: createNip || null,
          department: createDepartment || null,
          role: createRole,
          password: createPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setCreateError(data.error || "Gagal menambahkan pengguna.");
        return;
      }

      setShowCreateModal(false);
      setCreateName("");
      setCreateEmail("");
      setCreateNip("");
      setCreateDepartment("");
      setCreateRole("USER");
      setCreatePassword("");
      setFeedback({ type: "success", text: "Pengguna baru berhasil ditambahkan." });
      await reloadUsers();
    } catch {
      setCreateError("Gagal terhubung ke server.");
    } finally {
      setCreating(false);
    }
  }

  function openEditModal(target: AdminUserItem) {
    setEditingUser(target);
    setEditName(target.name);
    setEditNip(target.nip ?? "");
    setEditDepartment(target.department ?? "");
    setEditRole(target.role);
    setEditError(null);
  }

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingUser) return;
    setEditError(null);
    setSavingEdit(true);

    try {
      const res = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          nip: editNip || null,
          department: editDepartment || null,
          role: editRole,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setEditError(data.error || "Gagal memperbarui profil pengguna.");
        return;
      }
      setEditingUser(null);
      setFeedback({ type: "success", text: "Data pengguna berhasil diperbarui." });
      await reloadUsers();
    } catch {
      setEditError("Gagal terhubung ke server.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleActive(target: AdminUserItem) {
    setFeedback(null);
    setTogglingId(target.id);
    try {
      const res = await fetch(`/api/admin/users/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !target.isActive }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal mengubah status pengguna." });
        return;
      }
      setFeedback({
        type: "success",
        text: `Akun ${target.name} berhasil ${!target.isActive ? "diaktifkan" : "dinonaktifkan"}.`,
      });
      await reloadUsers();
    } finally {
      setTogglingId(null);
    }
  }

  async function handleResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!resettingUser) return;
    setResetError(null);
    setSavingReset(true);

    try {
      const res = await fetch(`/api/admin/users/${resettingUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetPassword: newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setResetError(data.error || "Gagal mereset password.");
        return;
      }

      setResettingUser(null);
      setNewPassword("");
      setFeedback({
        type: "success",
        text: `Password untuk ${resettingUser.name} berhasil direset.`,
      });
    } catch {
      setResetError("Gagal terhubung ke server.");
    } finally {
      setSavingReset(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Kelola Pengguna
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Tambah akun tim, atur NIP/jabatan, nonaktifkan akun, reset password, dan pantau kuota AI harian.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateError(null);
            setShowCreateModal(true);
          }}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 sm:w-auto sm:py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Pengguna</span>
        </button>
      </div>

      {feedback && <AlertBanner variant={feedback.type} message={feedback.text} />}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* Tampilan Mobile (Card List) */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
          {users.map((u) => {
            const isSelf = u.id === currentAdminId;
            return (
              <article key={u.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {u.name}{" "}
                      {isSelf && (
                        <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          Anda
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      u.isActive
                        ? "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                        : "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                    }`}
                  >
                    {u.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span
                    className={`rounded-md px-2 py-0.5 font-semibold ${
                      u.role === "ADMIN"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                        : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {u.role}
                  </span>
                  {u.nip && <span className="tabular-nums">NIP: {u.nip}</span>}
                  {u.department && <span>• {u.department}</span>}
                  <span className="tabular-nums">
                    • AI: {u.aiUsedToday}/{aiDailyLimit}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(u)}
                    className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResettingUser(u);
                      setNewPassword("");
                      setResetError(null);
                    }}
                    className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSelf || togglingId === u.id}
                    onClick={() => handleToggleActive(u)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
                      u.isActive
                        ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-900/60"
                        : "border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
                    }`}
                  >
                    {togglingId === u.id ? "..." : u.isActive ? "Nonaktif" : "Aktifkan"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Tampilan Desktop (Table) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                <th className="px-4 py-3">Nama &amp; Email</th>
                <th className="px-4 py-3">NIP</th>
                <th className="px-4 py-3">Jabatan / Divisi</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Kuota AI</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => {
                const isSelf = u.id === currentAdminId;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {u.name}{" "}
                        {isSelf && (
                          <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            Anda
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {u.nip || "—"}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                      {u.department || "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                          u.role === "ADMIN"
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {u.aiUsedToday} / {aiDailyLimit}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          u.isActive
                            ? "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                            : "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResettingUser(u);
                            setNewPassword("");
                            setResetError(null);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reset</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSelf || togglingId === u.id}
                          onClick={() => handleToggleActive(u)}
                          title={
                            isSelf
                              ? "Anda tidak dapat menonaktifkan akun sendiri"
                              : u.isActive
                                ? "Nonaktifkan akun"
                                : "Aktifkan akun"
                          }
                          className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
                            u.isActive
                              ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-900/60"
                              : "border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
                          }`}
                        >
                          {togglingId === u.id
                            ? "..."
                            : u.isActive
                              ? "Nonaktifkan"
                              : "Aktifkan"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah Pengguna */}
      <ModalDialog
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        titleId="create-user-title"
        title="Tambah Pengguna Baru"
        disableClose={creating}
      >
        {createError && <AlertBanner variant="error" message={createError} className="mb-4" />}

        <form onSubmit={handleCreateUser} className="space-y-3.5">
          <div>
            <label
              htmlFor="cName"
              className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nama Lengkap
            </label>
            <input
              id="cName"
              type="text"
              required
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="cEmail"
              className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Email Kantor
            </label>
            <input
              id="cEmail"
              type="email"
              required
              value={createEmail}
              onChange={(e) => setCreateEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cNip"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                NIP (Opsional)
              </label>
              <input
                id="cNip"
                type="text"
                value={createNip}
                onChange={(e) => setCreateNip(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="cDept"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Jabatan / Role
              </label>
              <input
                id="cDept"
                type="text"
                value={createDepartment}
                onChange={(e) => setCreateDepartment(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <SelectDropdown
            id="cRole"
            label="Role Sistem"
            value={createRole}
            onChange={(e) => setCreateRole(e.target.value as "USER" | "ADMIN")}
            options={ROLE_CREATE_OPTIONS}
          />

          <div>
            <label
              htmlFor="cPass"
              className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Password Awal
            </label>
            <input
              id="cPass"
              type="password"
              required
              minLength={8}
              value={createPassword}
              onChange={(e) => setCreatePassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{creating ? "Menyimpan..." : "Buat Akun"}</span>
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Edit Pengguna */}
      <ModalDialog
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        titleId="edit-user-title"
        title="Ubah Data Pengguna"
        disableClose={savingEdit}
      >
        {editingUser && (
          <>
            {editError && <AlertBanner variant="error" message={editError} className="mb-4" />}

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="eName"
                  className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Nama Lengkap
                </label>
                <input
                  id="eName"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="eNip"
                    className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    NIP
                  </label>
                  <input
                    id="eNip"
                    type="text"
                    value={editNip}
                    onChange={(e) => setEditNip(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="eDept"
                    className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Jabatan / Divisi
                  </label>
                  <input
                    id="eDept"
                    type="text"
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <SelectDropdown
                  id="eRole"
                  label="Role Sistem"
                  disabled={editingUser.id === currentAdminId}
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as "USER" | "ADMIN")}
                  options={ROLE_EDIT_OPTIONS}
                />
                {editingUser.id === currentAdminId && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Role akun sendiri tidak dapat diturunkan.
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {savingEdit && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{savingEdit ? "Menyimpan..." : "Simpan"}</span>
                </button>
              </div>
            </form>
          </>
        )}
      </ModalDialog>

      {/* Modal Reset Password */}
      <ModalDialog
        open={Boolean(resettingUser)}
        onClose={() => setResettingUser(null)}
        titleId="reset-pass-title"
        title={resettingUser ? `Reset Password: ${resettingUser.name}` : "Reset Password"}
        disableClose={savingReset}
      >
        {resettingUser && (
          <>
            {resetError && <AlertBanner variant="error" message={resetError} className="mb-4" />}

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label
                  htmlFor="rPass"
                  className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Password Baru
                </label>
                <input
                  id="rPass"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setResettingUser(null)}
                  className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingReset}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {savingReset && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{savingReset ? "Menyimpan..." : "Reset Password"}</span>
                </button>
              </div>
            </form>
          </>
        )}
      </ModalDialog>
    </div>
  );
}
