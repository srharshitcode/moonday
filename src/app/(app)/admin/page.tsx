import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getServerAdminStatus } from "@/utils/adminAuth";
import { fetchAdminOverviewPayload } from "@/utils/adminOverview";
import { DEVICE_ID_COOKIE, sanitizeDeviceId } from "@/utils/deviceInfo";
import AdminPanelClient from "./AdminPanelClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Panel • MoonDay",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const { user, isAdmin, displayName } = await getServerAdminStatus();

  if (!user) {
    redirect("/login");
  }

  if (!isAdmin) {
    notFound();
  }

  const cookieStore = await cookies();
  const currentDeviceId = sanitizeDeviceId(
    cookieStore.get(DEVICE_ID_COOKIE)?.value,
  );

  const initialData = await fetchAdminOverviewPayload(
    user,
    displayName,
    currentDeviceId,
  );

  return <AdminPanelClient initialData={initialData} />;
}
