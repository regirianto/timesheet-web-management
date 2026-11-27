import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { user } from "@/db/schema";
import {
  jsonError,
  parseJsonBody,
  requireApiSession,
  zodErrorResponse,
} from "@/lib/api-helpers";
import { updateProfileSchema } from "@/lib/validators";

export async function PATCH(request: Request) {
  const authResult = await requireApiSession(request);
  if ("response" in authResult) {
    return authResult.response;
  }

  const rawBody = await parseJsonBody(request);
  if (!rawBody) {
    return jsonError("Payload JSON tidak valid", 400);
  }

  const parsed = updateProfileSchema.safeParse(rawBody);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const data = parsed.data;
  const normalizedApprovers = data.approvers.map((item) => ({
    label: item.label.trim() || "Disetujui oleh",
    name: item.name.trim(),
    title: item.title.trim(),
  }));

  const [updated] = await getDb()
    .update(user)
    .set({
      name: data.name,
      nip: data.nip?.trim() || null,
      department: data.department?.trim() || null,
      companyName: data.companyName?.trim() || null,
      companyLogoUrl: data.companyLogoUrl || null,
      signatureUrl: data.signatureUrl || null,
      defaultStartTime: data.defaultStartTime?.trim() || null,
      defaultEndTime: data.defaultEndTime?.trim() || null,
      supervisorName: data.supervisorName?.trim() || null,
      approvers: normalizedApprovers,
      printTemplate: data.printTemplate,
      updatedAt: new Date(),
    })
    .where(eq(user.id, authResult.session.user.id))
    .returning({
      id: user.id,
      name: user.name,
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
    });

  return NextResponse.json({
    message: "Profil dan preferensi cetak timesheet berhasil disimpan.",
    profile: updated,
  });
}
