import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

// Verify identity with Auth, then active role, then the signed session's MFA level.
export async function getAdminAccess() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "unauthorized" as const };

  const { data: admin, error } = await supabase
    .from("admin_roles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .eq("role", "super_admin")
    .eq("is_active", true)
    .maybeSingle();
  if (error || !admin) return { status: "denied" as const };

  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claims?.claims || claims.claims.sub !== user.id)
    return { status: "unauthorized" as const };

  if (claims.claims.aal !== "aal2")
    return { status: "mfa" as const, supabase };
  return { status: "ok" as const, user, admin, supabase };
}

export async function requireSuperAdmin() {
  const access = await getAdminAccess();
  if (access.status === "unauthorized") redirect("/login");
  if (access.status === "denied") redirect("/login?error=access_denied");
  if (access.status === "mfa") redirect("/login/mfa");
  const { user, admin, supabase } = access;
  return { user, admin, supabase };
}
