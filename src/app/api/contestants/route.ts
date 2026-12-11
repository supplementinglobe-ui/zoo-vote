import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sql = getSql();
    const [settingsRows, contestantRows] = await Promise.all([
      sql`select event_title, voting_status from app_settings where id = 1` as Promise<
        Record<string, unknown>[]
      >,
      sql`
        select id, number, nickname, prefix, full_name, costume_name, photo_url, video_url
        from contestants
        where is_active = true and photo_url is not null
        order by number asc
      ` as Promise<Record<string, unknown>[]>,
    ]);

    const settings = settingsRows[0] ?? {
      event_title: "New Year Zoo Costume Award",
      voting_status: "preparing",
    };

    const contestants = contestantRows.map((r) => ({
      id: Number(r.id),
      number: Number(r.number),
      nickname: r.nickname == null ? null : String(r.nickname),
      prefix: r.prefix == null ? null : String(r.prefix),
      full_name: String(r.full_name),
      costume_name: r.costume_name == null ? null : String(r.costume_name),
      photo_url: String(r.photo_url),
      video_url: r.video_url == null ? null : String(r.video_url),
    }));

    return NextResponse.json({
      event_title: String(settings.event_title),
      voting_status: String(settings.voting_status),
      contestants,
    });
  } catch (err) {
    console.error("GET /api/contestants error:", err);
    return NextResponse.json({ error: "โหลดรายชื่อไม่สำเร็จ" }, { status: 500 });
  }
}
