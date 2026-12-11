import { NextResponse } from "next/server";
import { generateVoterCode, isAdmin } from "@/lib/auth";
import { getSql, mapVoter } from "@/lib/db";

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
    const sql = getSql();
    const rows = (await sql`
      select v.*, (vt.voter_id is not null) as has_voted
      from voters v
      left join votes vt on vt.voter_id = v.id
      order by v.role asc, v.id asc
    `) as Record<string, unknown>[];

    return NextResponse.json({ voters: rows.map(mapVoter) });
  } catch (err) {
    console.error("GET /api/admin/voters error:", err);
    return NextResponse.json({ error: "โหลดรายชื่อผู้มีสิทธิโหวตไม่สำเร็จ" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await guardAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const role = body?.role === "executive" ? "executive" : "voter";
    const voteWeight = Math.max(1, Math.min(20, Math.floor(Number(body?.vote_weight) || 1)));

    const labels: string[] = [];
    if (Array.isArray(body?.labels)) {
      for (const item of body.labels) {
        if (typeof item === "string" && item.trim()) labels.push(item.trim());
      }
    } else if (typeof body?.label === "string" && body.label.trim()) {
      labels.push(body.label.trim());
    } else if (Number.isInteger(Number(body?.count)) && Number(body.count) > 0) {
      const count = Math.min(100, Number(body.count));
      const prefix = role === "executive" ? "ผู้บริหาร" : "ผู้มีสิทธิโหวต";
      for (let i = 1; i <= count; i++) labels.push(`${prefix} #${i}`);
    }

    if (labels.length === 0) {
      return NextResponse.json({ error: "กรุณาระบุชื่อหรือจำนวนผู้มีสิทธิโหวต" }, { status: 400 });
    }

    const sql = getSql();
    const existing = (await sql`select code from voters`) as Record<string, unknown>[];
    const used = new Set(existing.map((r) => String(r.code)));

    const inserted = [];
    for (const label of labels) {
      let code = generateVoterCode(6);
      while (used.has(code)) code = generateVoterCode(6);
      used.add(code);
      const rows = (await sql`
        insert into voters (code, label, role, vote_weight)
        values (${code}, ${label}, ${role}, ${voteWeight})
        returning *
      `) as Record<string, unknown>[];
      if (rows[0]) inserted.push(mapVoter(rows[0]));
    }

    return NextResponse.json({ voters: inserted }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/voters error:", err);
    return NextResponse.json({ error: "สร้างรหัสผู้มีสิทธิโหวตไม่สำเร็จ" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const denied = await guardAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const id = Number(body?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID ไม่ถูกต้อง" }, { status: 400 });
    }

    const sql = getSql();
    const existingRows = (await sql`select * from voters where id = ${id} limit 1`) as Record<
      string,
      unknown
    >[];
    if (!existingRows[0]) {
      return NextResponse.json({ error: "ไม่พบผู้มีสิทธิโหวต" }, { status: 404 });
    }
    const cur = mapVoter(existingRows[0]);

    const label =
      typeof body.label === "string" && body.label.trim() ? body.label.trim() : cur.label;
    const role = body.role === "executive" || body.role === "voter" ? body.role : cur.role;
    const w = Math.floor(Number(body.vote_weight));
    const voteWeight =
      body.vote_weight !== undefined && w >= 1 && w <= 20 ? w : cur.vote_weight;

    const rows = (await sql`
      update voters
      set label = ${label}, role = ${role}, vote_weight = ${voteWeight}
      where id = ${id}
      returning *
    `) as Record<string, unknown>[];

    return NextResponse.json({ voter: mapVoter(rows[0]) });
  } catch (err) {
    console.error("PATCH /api/admin/voters error:", err);
    return NextResponse.json({ error: "แก้ไขข้อมูลผู้มีสิทธิโหวตไม่สำเร็จ" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const denied = await guardAdmin();
  if (denied) return denied;

  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID ไม่ถูกต้อง" }, { status: 400 });
    }

    const sql = getSql();
    await sql`delete from voters where id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/voters error:", err);
    return NextResponse.json({ error: "ลบผู้มีสิทธิโหวตไม่สำเร็จ" }, { status: 500 });
  }
}
