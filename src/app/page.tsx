import { redirect } from "next/navigation";
import { getActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getActiveSession();
  if (session) {
    redirect("/dashboard");
  }
  redirect("/login");
}
