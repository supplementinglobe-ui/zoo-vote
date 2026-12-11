import { NextResponse } from "next/server";
import {
  clearAdminSession,
  isAdmin,
  setAdminSession,
  verifyPassword,
} from "@/lib/auth";

export async function GET() {
  return NextResponse.json({ authenticated: await isAdmin() });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const password = typeof body?.password === "string" ? body.password.trim() : "";
    if (!password) {
      return NextResponse.json({ error: "กรุณากรอกรหัสผ่าน" }, { status: 400 });
    }

    if (verifyPassword(password, process.env.ADMIN_PASSWORD)) {
      await setAdminSession();
      return NextResponse.json({ authenticated: true });
    }

    return NextResponse.json({ error: "รหัสผ่านไม่ถูกต้อง" }, { status: 401 });
  } catch {
    return NextResponse.json({ error: "เกิดข้อผิดพลาดในการเข้าสู่ระบบ" }, { status: 500 });
  }
}

export async function DELETE() {
  await clearAdminSession();
  return NextResponse.json({ ok: true });
}
