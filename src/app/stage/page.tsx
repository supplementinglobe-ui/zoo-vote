import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { isAdmin } from "@/lib/auth";
import StageRevealClient from "@/components/StageRevealClient";

export const dynamic = "force-dynamic";

export default async function StagePage() {
  if (!(await isAdmin())) redirect("/admin/login?next=/stage");

  const hdrs = await headers();
  const host = hdrs.get("host") ?? "localhost:3000";
  const proto = hdrs.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`).replace(/\/$/, "");
  const galleryQr = await QRCode.toDataURL(baseUrl, {
    width: 360,
    margin: 2,
    color: { dark: "#01428D", light: "#FFFFFF" },
  });

  return <StageRevealClient galleryUrl={baseUrl} galleryQr={galleryQr} />;
}
