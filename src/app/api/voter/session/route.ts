import { NextResponse } from "next/server";
import { clearVoterCode, getVoterCode, setVoterCode } from "@/lib/auth";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

async function loadVoterByCode(code: string) {
  const sql = getSql();
  const normalized = code.trim().toUpperCase();
  const rows = (await sql`
    select v.id, v.code, v.label, v.role, v.vote_weight, vt.contestant_id as voted_contestant_id
    from voters v
    left join votes vt on vt.voter_id = v.id
    where v.code = ${normalized}
    limit 1
  `) as Record<string, unknown>[];

  const row = rows[0];
  if (!row) return null;

  return {
    id: Number(row.id),
    code: String(row.code),
    label: String(row.label),
    role: String(row.role),
    vote_weight: Number(row.vote_weight),
    voted_contestant_id:
      row.voted_contestant_id == null ? null : Number(row.voted_contestant_id),
  };
}

export async function GET() {
  try {
    const code = await getVoterCode();
    if (!code) return NextResponse.json({ voter: null });

    const voter = await loadVoterByCode(code);
    if (!voter) {
      await clearVoterCode();
      return NextResponse.json({ voter: null });
    }
    return NextResponse.json({ voter });
  } catch (err) {
    console.error("GET /api/voter/session error:", err);
    return NextResponse.json({ error: "ตรวจสอบสิทธิ์ไม่สำเร็จ" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawCode = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!rawCode) {
      return NextResponse.json({ error: "กรุณากรอกรหัสโหวต" }, { status: 400 });
    }

    const voter = await loadVoterByCode(rawCode);
    if (!voter) {
      return NextResponse.json({ error: "ไม่พบรหัสโหวตนี้ในระบบ" }, { status: 404 });
    }

    await setVoterCode(voter.code);
    return NextResponse.json({ voter });
  } catch (err) {
    console.error("POST /api/voter/session error:", err);
    return NextResponse.json({ error: "เข้าสู่ระบบผู้โหวตไม่สำเร็จ" }, { status: 500 });
  }
}

export async function DELETE() {
  await clearVoterCode();
  return NextResponse.json({ ok: true });
}
