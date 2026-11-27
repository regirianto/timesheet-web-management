import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getAuth } from "./auth";
import { getDb } from "@/db";
import { user, type TimesheetApprover } from "@/db/schema";

export interface ActiveUser {
  id: string;
  name: string;
  email: string;
  nip: string | null;
  department: string | null;
  companyName: string | null;
  companyLogoUrl: string | null;
  signatureUrl: string | null;
  defaultStartTime: string | null;
  defaultEndTime: string | null;
  supervisorName: string | null;
  approvers: TimesheetApprover[];
  printTemplate: "standard" | "full_calendar";
  role: "ADMIN" | "USER";
  isActive: boolean;
}

export interface ActiveSession {
  user: ActiveUser;
  sessionId: string;
}

export async function getActiveSession(reqHeaders?: Headers): Promise<ActiveSession | null> {
  const hdrs = reqHeaders ?? (await headers());
  const sessionData = await getAuth().api.getSession({ headers: hdrs });
  if (!sessionData?.user?.id || !sessionData?.session?.id) {
    return null;
  }

  const [dbUser] = await getDb()
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      nip: user.nip,
      department: user.department,
      companyName: user.companyName,
      companyLogoUrl: user.companyLogoUrl,
      signatureUrl: user.signatureUrl,
      defaultStartTime: user.defaultStartTime,
      defaultEndTime: user.defaultEndTime,
      supervisorName: user.supervisorName,
      approvers: user.approvers,
      printTemplate: user.printTemplate,
      role: user.role,
      isActive: user.isActive,
      banned: user.banned,
    })
    .from(user)
    .where(eq(user.id, sessionData.user.id))
    .limit(1);

  if (!dbUser || !dbUser.isActive || dbUser.banned) {
    return null;
  }

  return {
    sessionId: sessionData.session.id,
    user: {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      nip: dbUser.nip,
      department: dbUser.department,
      companyName: dbUser.companyName,
      companyLogoUrl: dbUser.companyLogoUrl,
      signatureUrl: dbUser.signatureUrl,
      defaultStartTime: dbUser.defaultStartTime,
      defaultEndTime: dbUser.defaultEndTime,
      supervisorName: dbUser.supervisorName,
      approvers: Array.isArray(dbUser.approvers) ? dbUser.approvers : [],
      printTemplate: dbUser.printTemplate,
      role: dbUser.role,
      isActive: dbUser.isActive,
    },
  };
}

export async function requirePageSession(): Promise<ActiveSession> {
  const active = await getActiveSession();
  if (!active) {
    redirect("/login");
  }
  return active;
}

export async function requireAdminPageSession(): Promise<ActiveSession> {
  const active = await requirePageSession();
  if (active.user.role !== "ADMIN") {
    redirect("/dashboard");
  }
  return active;
}
