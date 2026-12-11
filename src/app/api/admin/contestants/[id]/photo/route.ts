import { del, put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getSql, mapContestant } from "@/lib/db";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/webp", "image/png"]);
const MAX_BYTES = 2 * 1024 * 1024;

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID ไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    const form = await req.formData();
    const file = form.get("photo");
    const costumeRaw = form.get("costume_name");
    const hasCostumeField = typeof costumeRaw === "string";
    const costumeName = hasCostumeField ? costumeRaw.trim() || null : null;

    const sql = getSql();
    const existingRows = (await sql`
      select id, number, photo_url, photo_path, costume_name
      from contestants
      where id = ${id}
      limit 1
    `) as Record<string, unknown>[];

    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: "ไม่พบผู้เข้าประกวด" }, { status: 404 });
    }

    let photoUrl = existing.photo_url == null ? null : String(existing.photo_url);
    let photoPath = existing.photo_path == null ? null : String(existing.photo_path);
    const oldUrlToDelete = photoUrl;

    if (file instanceof File && file.size > 0) {
      if (!ALLOWED_TYPES.has(file.type)) {
        return NextResponse.json(
          { error: "รองรับเฉพาะไฟล์ JPG, PNG, WebP" },
          { status: 400 }
        );
      }
      if (file.size > MAX_BYTES) {
        return NextResponse.json(
          { error: "ไฟล์รูปใหญ่เกิน 2 MB หลังย่อขนาด" },
          { status: 400 }
        );
      }

      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const pathname = `zoo-photos/c-${Number(existing.number)}-${Date.now()}.${ext}`;
      const blob = await put(pathname, file, {
        access: "public",
        contentType: file.type,
      });

      photoUrl = blob.url;
      photoPath = blob.pathname;
    }

    const nextCostume = hasCostumeField
      ? costumeName
      : existing.costume_name == null
        ? null
        : String(existing.costume_name);

    const updatedRows = (await sql`
      update contestants
      set photo_url = ${photoUrl},
          photo_path = ${photoPath},
          costume_name = ${nextCostume},
          updated_at = now()
      where id = ${id}
      returning *
    `) as Record<string, unknown>[];

    if (oldUrlToDelete && oldUrlToDelete !== photoUrl) {
      await del(oldUrlToDelete).catch(() => {});
    }

    return NextResponse.json({ contestant: mapContestant(updatedRows[0]) });
  } catch (err) {
    console.error("POST /api/admin/contestants/[id]/photo error:", err);
    return NextResponse.json({ error: "อัปโหลดรูปไม่สำเร็จ" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID ไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    const sql = getSql();
    const existingRows = (await sql`
      select photo_url from contestants where id = ${id} limit 1
    `) as Record<string, unknown>[];

    const oldUrl = existingRows[0]?.photo_url ? String(existingRows[0].photo_url) : null;

    const updatedRows = (await sql`
      update contestants
      set photo_url = null, photo_path = null, updated_at = now()
      where id = ${id}
      returning *
    `) as Record<string, unknown>[];

    if (oldUrl) {
      await del(oldUrl).catch(() => {});
    }

    return NextResponse.json({ contestant: mapContestant(updatedRows[0]) });
  } catch (err) {
    console.error("DELETE /api/admin/contestants/[id]/photo error:", err);
    return NextResponse.json({ error: "ลบรูปไม่สำเร็จ" }, { status: 500 });
  }
}
