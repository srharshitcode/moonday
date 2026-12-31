import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";

export interface AdminCheckResult {
  user: User | null;
  isAdmin: boolean;
  displayName: string;
}

export async function getServerAdminStatus(): Promise<AdminCheckResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { user: null, isAdmin: false, displayName: "there" };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, is_admin")
      .eq("id", user.id)
      .maybeSingle();

    const displayName =
      (typeof profile?.display_name === "string" &&
        profile.display_name.trim()) ||
      (typeof user.user_metadata?.display_name === "string" &&
        user.user_metadata.display_name) ||
      (typeof user.user_metadata?.full_name === "string" &&
        user.user_metadata.full_name) ||
      user.email?.split("@")[0] ||
      "there";

    return {
      user,
      isAdmin: profile?.is_admin === true,
      displayName,
    };
  } catch {
    return { user: null, isAdmin: false, displayName: "there" };
  }
}
