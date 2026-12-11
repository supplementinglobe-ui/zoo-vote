import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import AdminConsoleClient from "@/components/AdminConsoleClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await isAdmin())) redirect("/admin/login?next=/admin");
  return <AdminConsoleClient />;
}
