import { redirect } from "next/navigation";

export default function StaffLoginRedirectPage() {
  redirect("/admin/login");
}
