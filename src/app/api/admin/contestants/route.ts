import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getSql, mapContestant } from "@/lib/db";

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
    const rows = (await sql`select * from contestants order by number asc`) as Record<
      string,
      unknown
    >[];
    return NextResponse.json({ contestants: rows.map(mapContestant) });
  } catch (err) {
    console.error("GET /api/admin/contestants error:", err);
    return NextResponse.json({ error: "โหลดรายชื่อไม่สำเร็จ" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await guardAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const sql = getSql();

    const maxRows = (await sql`
      select coalesce(max(number), 0)::int as max_num from contestants
    `) as Record<string, unknown>[];
    let nextNum = Number(maxRows[0]?.max_num ?? 0) + 1;

    if (Array.isArray(body?.bulk)) {
      const items = body.bulk
        .map((line: unknown) => (typeof line === "string" ? line.trim() : ""))
        .filter(Boolean)
        .map((line: string) => {
          const parts = line
            .split(/[,\t]+/)
            .map((s) => s.trim())
            .filter(Boolean);
          const nickname = parts.length >= 2 ? parts[0] : null;
          const full_name = parts.length >= 2 ? parts.slice(1).join(" ") : parts[0];
          return { number: nextNum++, nickname, full_name };
        });

      if (items.length === 0) {
        return NextResponse.json({ error: "ไม่มีรายชื่อให้เพิ่ม" }, { status: 400 });
      }

      const inserted = [];
      for (const item of items) {
        const rows = (await sql`
          insert into contestants (number, nickname, full_name)
          values (${item.number}, ${item.nickname}, ${item.full_name})
          returning *
        `) as Record<string, unknown>[];
        if (rows[0]) inserted.push(mapContestant(rows[0]));
      }
      return NextResponse.json({ contestants: inserted }, { status: 201 });
    }

    const fullName = typeof body?.full_name === "string" ? body.full_name.trim() : "";
    if (!fullName) {
      return NextResponse.json({ error: "กรุณากรอกชื่อ-นามสกุล" }, { status: 400 });
    }
    const number =
      body?.number !== undefined && body?.number !== "" ? Number(body.number) : nextNum;

    if (!Number.isInteger(number) || number < 1) {
      return NextResponse.json(
        { error: "หมายเลขต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป" },
        { status: 400 }
      );
    }

    const nickname = typeof body?.nickname === "string" ? body.nickname.trim() || null : null;
    const empCode =
      typeof body?.employee_code === "string" ? body.employee_code.trim() || null : null;
    const costumeName =
      typeof body?.costume_name === "string" ? body.costume_name.trim() || null : null;

    const rows = (await sql`
      insert into contestants (number, nickname, full_name, employee_code, costume_name)
      values (${number}, ${nickname}, ${fullName}, ${empCode}, ${costumeName})
      returning *
    `) as Record<string, unknown>[];

    return NextResponse.json({ contestant: mapContestant(rows[0]) }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("duplicate key") || msg.includes("23505")) {
      return NextResponse.json({ error: "หมายเลขนี้มีอยู่แล้ว" }, { status: 409 });
    }
    console.error("POST /api/admin/contestants error:", err);
    return NextResponse.json({ error: "เพิ่มผู้เข้าประกวดไม่สำเร็จ" }, { status: 500 });
  }
}
