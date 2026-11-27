import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

function getHandler() {
  return toNextJsHandler(getAuth());
}

export async function GET(request: Request) {
  return getHandler().GET(request);
}

export async function POST(request: Request) {
  const { pathname } = new URL(request.url);
  if (pathname.endsWith("/sign-up/email") || pathname.includes("/sign-up")) {
    return NextResponse.json(
      { error: "Pendaftaran publik dinonaktifkan. Hubungi Administrator untuk pembuatan akun." },
      { status: 403 },
    );
  }
  return getHandler().POST(request);
}
