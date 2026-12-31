import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { getServerAdminStatus } from "@/utils/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  const { user, isAdmin } = await getServerAdminStatus();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const url = new URL(request.url);
  const scope = url.searchParams.get("scope");
  const supabase = await createClient();

  if (scope === "journal") {
    const { data, error } = await supabase
      .from("journal_activity_logs")
      .delete()
      .not("id", "is", null)
      .select("id");
    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 },
      );
    }
    return NextResponse.json({
      ok: true,
      cleared: "journal",
      deletedCount: data?.length ?? 0,
    });
  }

  if (scope === "login") {
    const { data, error } = await supabase
      .from("login_activity_events")
      .delete()
      .not("id", "is", null)
      .select("id");
    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 },
      );
    }
    return NextResponse.json({
      ok: true,
      cleared: "login",
      deletedCount: data?.length ?? 0,
    });
  }

  return NextResponse.json(
    { ok: false, error: "Invalid scope" },
    { status: 400 },
  );
}
