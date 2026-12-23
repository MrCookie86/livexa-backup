"use server";

import { createClient } from "@/lib/supabase/server";

async function enrollmentClient() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user ||
      user.email?.toLowerCase() !== "philippecooke@outlook.com") {
    throw new Error("Access denied");
  }

  const { data: role } = await supabase
    .from("admin_roles")
    .select("role,is_active")
    .eq("user_id", user.id)
    .eq("role", "super_admin")
    .eq("is_active", false)
    .maybeSingle();

  if (!role) throw new Error("Access denied");
  return supabase;
}

export async function startEnrollment() {
  const supabase = await enrollmentClient();
  const factors = await supabase.auth.mfa.listFactors();

  if (factors.error) throw new Error("Unable to check authenticator");

  if (factors.data.totp.some(f => f.status === "verified")) {
    return { verified: true as const };
  }

  const result = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "LIVEXA Admin " + Date.now()
  });

  if (result.error || !result.data) {
    throw new Error("Unable to create authenticator");
  }

  return {
    verified: false as const,
    factorId: result.data.id,
    qr: result.data.totp.qr_code
  };
}

export async function finishEnrollment(factorId: string, code: string) {
  const supabase = await enrollmentClient();

  if (!/^\d{6}$/.test(code)) return false;

  const result = await supabase.auth.mfa.challengeAndVerify({
    factorId,
    code
  });

  if (result.error) return false;

  const claims = await supabase.auth.getClaims();
  return !claims.error && claims.data?.claims?.aal === "aal2";
}