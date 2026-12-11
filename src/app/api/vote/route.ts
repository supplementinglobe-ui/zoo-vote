import { NextResponse } from "next/server";
import { getVoterCode } from "@/lib/auth";
import { getSql } from "@/lib/db";

const ERROR_MESSAGES: Record<string, { message: string; status: number }> = {
  VOTING_CLOSED: { message: "ขณะนี้ไม่ได้เปิดรับโหวต", status: 403 },
  INVALID_CODE: { message: "รหัสโหวตไม่ถูกต้องหรือถูกลบแล้ว", status: 401 },
  CONTESTANT_NOT_AVAILABLE: { message: "ผู้เข้าประกวดนี้ยังไม่พร้อมรับโหวต", status: 400 },
};

function mapDbError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  for (const [key, mapped] of Object.entries(ERROR_MESSAGES)) {
    if (msg.includes(key)) return mapped;
  }
  return { message: "บันทึกโหวตไม่สำเร็จ กรุณาลองใหม่", status: 500 };
}

export async function POST(req: Request) {
  try {
    const code = await getVoterCode();
    if (!code) {
      return NextResponse.json({ error: "กรุณากรอกรหัสผู้มีสิทธิโหวตก่อน" }, { status: 401 });
    }

    const body = await req.json();
    const contestantId = Number(body?.contestant_id);
    if (!Number.isInteger(contestantId) || contestantId <= 0) {
      return NextResponse.json({ error: "ข้อมูลผู้เข้าประกวดไม่ถูกต้อง" }, { status: 400 });
    }

    const sql = getSql();
    const rows = (await sql`
      select contestant_id, contestant_number, changed
      from upsert_vote(${code}, ${contestantId}::bigint)
    `) as Record<string, unknown>[];

    const row = rows[0];
    return NextResponse.json({
      contestant_id: Number(row.contestant_id),
      contestant_number: Number(row.contestant_number),
      changed: Boolean(row.changed),
    });
  } catch (err) {
    const mapped = mapDbError(err);
    if (mapped.status === 500) console.error("POST /api/vote error:", err);
    return NextResponse.json({ error: mapped.message }, { status: mapped.status });
  }
}

export async function DELETE() {
  try {
    const code = await getVoterCode();
    if (!code) {
      return NextResponse.json({ error: "กรุณากรอกรหัสผู้มีสิทธิโหวตก่อน" }, { status: 401 });
    }

    const sql = getSql();
    await sql`select revoke_vote(${code})`;
    return NextResponse.json({ ok: true });
  } catch (err) {
    const mapped = mapDbError(err);
    if (mapped.status === 500) console.error("DELETE /api/vote error:", err);
    return NextResponse.json({ error: mapped.message }, { status: mapped.status });
  }
}
