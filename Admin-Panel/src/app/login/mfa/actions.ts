"use server";

import { redirect } from "next/navigation";
import { getAdminAccess } from "@/lib/admin-auth";

export async function verifyAdminMfa(formData: FormData) {
  const access = await getAdminAccess();
  if (access.status === "ok") redirect("/");
  if (access.status !== "mfa") redirect("/login?error=access_denied");

  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{6}$/.test(code)) redirect("/login/mfa?error=invalid");

  const { data, error } = await access.supabase.auth.mfa.listFactors();
  const factor = data?.totp.find(f => f.status === "verified");
  if (error || !factor) redirect("/login/mfa?error=setup");
  const result = await access.supabase.auth.mfa.challengeAndVerify({
    factorId: factor.id, code,
  });
  if (result.error) redirect("/login/mfa?error=invalid");
  // The destination verifies identity, role and signed AAL independently.
  redirect("/");
}
