import type { ReactNode } from "react";
import { AppNavbar } from "@/components/AppNavbar";
import { requirePageSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requirePageSession();

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f8fa] dark:bg-slate-950">
      <AppNavbar user={session.user} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
