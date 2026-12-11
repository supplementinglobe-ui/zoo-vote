import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { isAdmin } from "@/lib/auth";
import { getSql, mapVoter } from "@/lib/db";
import PrintTriggerButton from "@/components/PrintTriggerButton";
import { InGlobeLogo } from "@/components/Zoo";

export const dynamic = "force-dynamic";

export default async function PrintVotersPage() {
  if (!(await isAdmin())) redirect("/admin/login?next=/admin/voters/print");

  const sql = getSql();
  const [settingsRows, voterRows] = await Promise.all([
    sql`select event_title from app_settings where id = 1 limit 1` as Promise<
      Record<string, unknown>[]
    >,
    sql`select * from voters order by role asc, id asc` as Promise<Record<string, unknown>[]>,
  ]);

  const hdrs = await headers();
  const host = hdrs.get("host") ?? "localhost:3000";
  const proto = hdrs.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`).replace(/\/$/, "");

  const eventTitle = String(settingsRows[0]?.event_title ?? "New Year Zoo Costume Award");
  const voters = voterRows.map(mapVoter);

  const cards = await Promise.all(
    voters.map(async (v) => {
      const url = `${baseUrl}/?code=${encodeURIComponent(v.code)}`;
      const qr = await QRCode.toDataURL(url, {
        width: 220,
        margin: 1,
        color: { dark: "#0B2A52", light: "#FFFFFF" },
      });
      return { ...v, qr, url };
    })
  );

  return (
    <div className="min-h-[100dvh] bg-[#EEF7FF] text-[#0B2A52] p-4 sm:p-6">
      <div className="no-print max-w-4xl mx-auto mb-6 flex items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#D6E4F2]">
        <div>
          <h1 className="font-display text-lg font-semibold text-[#0B2A52]">
            พิมพ์บัตร QR โหวต ({cards.length} ใบ)
          </h1>
          <p className="text-xs text-[#384863]">
            ลิงก์อ้างอิง {baseUrl} · ตั้งค่ากระดาษ A4 แนวตั้ง (Portrait)
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin"
            className="pressable px-3.5 py-2 rounded-lg border border-[#D6E4F2] bg-white text-sm font-medium text-[#0B2A52] hover:bg-[#F4F9FF]"
          >
            กลับศูนย์จัดการ
          </Link>
          <PrintTriggerButton />
        </div>
      </div>

      {cards.length === 0 ? (
        <div className="max-w-4xl mx-auto text-center py-16 bg-white rounded-xl border border-dashed border-[#B8C8DA] text-sm text-[#384863]">
          ยังไม่มีรายชื่อผู้มีสิทธิโหวต กรุณาสร้างในศูนย์จัดการก่อน
        </div>
      ) : (
        <div className="max-w-[210mm] mx-auto grid grid-cols-2 sm:grid-cols-3 gap-3 print:grid-cols-3 print:gap-2">
          {cards.map((card) => (
            <div
              key={card.id}
              className="break-inside-avoid rounded-xl bg-white border border-dashed border-[#0B2A52]/40 p-3.5 flex flex-col items-center text-center"
            >
              <InGlobeLogo variant="blue" className="h-6 w-auto mb-1.5" />
              <p className="text-[10px] font-medium text-[#01428D] line-clamp-1">
                บริษัท อิน โกลบ แลบบอราทอรี จำกัด
              </p>
              <p className="font-display text-[11px] font-bold text-[#0B2A52] line-clamp-1">
                {eventTitle}
              </p>
              <span
                className={`mt-1 px-2 py-0.5 rounded-md text-[10px] font-display font-semibold ${
                  card.role === "executive"
                    ? "bg-[#01428D] text-white"
                    : "bg-[#0B2A52] text-white"
                }`}
              >
                {card.role === "executive"
                  ? `ผู้บริหาร · ${card.vote_weight} คะแนน`
                  : `ผู้มีสิทธิโหวต · ${card.vote_weight} คะแนน`}
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={card.qr} alt={`QR ${card.code}`} className="w-32 h-32 my-2.5" />
              <p className="font-display text-sm font-semibold text-[#0B2A52] line-clamp-1">
                {card.label}
              </p>
              <p className="mt-1 font-mono text-base font-bold tracking-[0.22em] text-[#01428D]">
                {card.code}
              </p>
              <p className="text-[10px] text-[#384863] mt-0.5">
                สแกนเพื่อเลือกผู้เข้าประกวด 1 ท่าน
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
