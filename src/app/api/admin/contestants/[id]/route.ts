import { del } from "@vercel/blob";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getSql, mapContestant } from "@/lib/db";

async function guardAdmin() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await guardAdmin();
  if (denied) return denied;

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID ไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const sql = getSql();
    const existingRows = (await sql`select * from contestants where id = ${id} limit 1`) as Record<
      string,
      unknown
    >[];
    if (!existingRows[0]) {
      return NextResponse.json({ error: "ไม่พบผู้เข้าประกวด" }, { status: 404 });
    }
    const cur = mapContestant(existingRows[0]);

    const fullName =
      typeof body.full_name === "string" && body.full_name.trim()
        ? body.full_name.trim()
        : cur.full_name;
    const nickname =
      body.nickname !== undefined
        ? typeof body.nickname === "string"
          ? body.nickname.trim() || null
          : null
        : cur.nickname;
    const costumeName =
      body.costume_name !== undefined
        ? typeof body.costume_name === "string"
          ? body.costume_name.trim() || null
          : null
        : cur.costume_name;
    const isActive = typeof body.is_active === "boolean" ? body.is_active : cur.is_active;
    const nextNum = Number(body.number);
    const number =
      body.number !== undefined && Number.isInteger(nextNum) && nextNum >= 1
        ? nextNum
        : cur.number;
    const nextPrio = Number(body.tie_break_priority);
    const tieBreakPriority =
      body.tie_break_priority !== undefined && Number.isInteger(nextPrio)
        ? nextPrio
        : cur.tie_break_priority;
    const hasVideoUrl = body.video_url !== undefined;
    const videoUrl = hasVideoUrl
      ? typeof body.video_url === "string" && body.video_url.startsWith("https://")
        ? body.video_url.trim()
        : null
      : cur.video_url;
    const videoPath =
      body.video_path !== undefined
        ? typeof body.video_path === "string"
          ? body.video_path.trim() || null
          : null
        : hasVideoUrl && videoUrl === null
          ? null
          : cur.video_path;

    const rows = (await sql`
      update contestants
      set number = ${number},
          full_name = ${fullName},
          nickname = ${nickname},
          costume_name = ${costumeName},
          is_active = ${isActive},
          tie_break_priority = ${tieBreakPriority},
          video_url = ${videoUrl},
          video_path = ${videoPath},
          updated_at = now()
      where id = ${id}
      returning *
    `) as Record<string, unknown>[];

    if (hasVideoUrl && cur.video_url && cur.video_url !== videoUrl) {
      await del(cur.video_url).catch(() => {});
    }

    return NextResponse.json({ contestant: mapContestant(rows[0]) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("duplicate key") || msg.includes("23505")) {
      return NextResponse.json({ error: "หมายเลขซ้ำกับผู้เข้าประกวดคนอื่น" }, { status: 409 });
    }
    console.error("PATCH /api/admin/contestants/[id] error:", err);
    return NextResponse.json({ error: "แก้ไขผู้เข้าประกวดไม่สำเร็จ" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await guardAdmin();
  if (denied) return denied;

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID ไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    const sql = getSql();
    const rows = (await sql`
      delete from contestants where id = ${id} returning photo_url, video_url
    `) as Record<string, unknown>[];
    const oldPhoto = rows[0]?.photo_url ? String(rows[0].photo_url) : null;
    const oldVideo = rows[0]?.video_url ? String(rows[0].video_url) : null;
    if (oldPhoto) await del(oldPhoto).catch(() => {});
    if (oldVideo) await del(oldVideo).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/contestants/[id] error:", err);
    return NextResponse.json({ error: "ลบผู้เข้าประกวดไม่สำเร็จ" }, { status: 500 });
  }
}
