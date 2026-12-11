import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { getResultsSnapshot } from "@/lib/ranking";

export const dynamic = "force-dynamic";

async function guardAdmin() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export async function GET() {
  const denied = await guardAdmin();
  if (denied) return denied;

  try {
    const snapshot = await getResultsSnapshot();
    return NextResponse.json(snapshot);
  } catch (err) {
    console.error("GET /api/admin/results error:", err);
    return NextResponse.json({ error: "โหลดผลคะแนนไม่สำเร็จ" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const denied = await guardAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const orderedIds = Array.isArray(body?.orderedIds)
      ? body.orderedIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];

    if (orderedIds.length < 2) {
      return NextResponse.json({ error: "ต้องระบุอย่างน้อย 2 รายชื่อ" }, { status: 400 });
    }

    const sql = getSql();
    await Promise.all(
      orderedIds.map((id: number, idx: number) =>
        sql`
          update contestants
          set tie_break_priority = ${orderedIds.length - idx}, updated_at = now()
          where id = ${id}
        `
      )
    );

    const snapshot = await getResultsSnapshot();
    return NextResponse.json(snapshot);
  } catch (err) {
    console.error("PATCH /api/admin/results error:", err);
    return NextResponse.json({ error: "บันทึกลำดับคะแนนเท่ากันไม่สำเร็จ" }, { status: 500 });
  }
}
