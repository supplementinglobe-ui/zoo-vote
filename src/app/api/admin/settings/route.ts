import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getSql, mapSettings } from "@/lib/db";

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
    const rows = (await sql`select * from app_settings where id = 1 limit 1`) as Record<
      string,
      unknown
    >[];
    return NextResponse.json({ settings: mapSettings(rows[0]) });
  } catch (err) {
    console.error("GET /api/admin/settings error:", err);
    return NextResponse.json({ error: "โหลดการตั้งค่าไม่สำเร็จ" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const denied = await guardAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const sql = getSql();
    const currentRows = (await sql`select * from app_settings where id = 1 limit 1`) as Record<
      string,
      unknown
    >[];
    const cur = mapSettings(currentRows[0]);

    const eventTitle =
      typeof body.event_title === "string" && body.event_title.trim()
        ? body.event_title.trim()
        : cur.event_title;
    const votingStatus =
      body.voting_status === "preparing" ||
      body.voting_status === "open" ||
      body.voting_status === "closed"
        ? body.voting_status
        : cur.voting_status;
    const stageMode =
      body.stage_mode === "standby" ||
      body.stage_mode === "reveal" ||
      body.stage_mode === "summary"
        ? body.stage_mode
        : cur.stage_mode;
    const n = Number(body.stage_revealed_count);
    const stageRevealedCount =
      body.stage_revealed_count !== undefined && Number.isInteger(n) && n >= 0 && n <= 10
        ? n
        : cur.stage_revealed_count;

    const rows = (await sql`
      update app_settings
      set event_title = ${eventTitle},
          voting_status = ${votingStatus},
          stage_mode = ${stageMode},
          stage_revealed_count = ${stageRevealedCount},
          updated_at = now()
      where id = 1
      returning *
    `) as Record<string, unknown>[];

    return NextResponse.json({ settings: mapSettings(rows[0]) });
  } catch (err) {
    console.error("PATCH /api/admin/settings error:", err);
    return NextResponse.json({ error: "บันทึกการตั้งค่าไม่สำเร็จ" }, { status: 500 });
  }
}
