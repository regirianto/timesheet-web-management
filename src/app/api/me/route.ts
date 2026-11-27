import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api-helpers";
import { getAiQuotaSummary } from "@/lib/ai-quota";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authResult = await requireApiSession(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const quota = await getAiQuotaSummary(authResult.session.user.id);

  return NextResponse.json({
    user: authResult.session.user,
    aiMode: quota.aiMode,
    aiQuota: {
      dailyLimit: quota.dailyLimit,
      usedToday: quota.usedToday,
      remainingToday: quota.remainingToday,
    },
  });
}
