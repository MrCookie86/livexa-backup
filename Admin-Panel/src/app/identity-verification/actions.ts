"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/admin-auth";

export async function reviewIdentity(formData: FormData) {
  const { supabase } = await requireSuperAdmin();
  const id = String(formData.get("user_id") ?? "");
  const revision = Number(formData.get("revision"));
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
      !Number.isSafeInteger(revision) || revision < 1 || revision > 2147483647 ||
      !["reviewed", "review_required", "rejected"].includes(decision) || reason.length < 5 || reason.length > 500) {
    redirect("/identity-verification?result=invalid");
  }
  const { error } = await supabase.rpc("livexa_kyc_admin_review_v1", {
    p_user_id: id, p_revision: revision, p_decision: decision, p_reason: reason,
  });
  if (error) redirect("/identity-verification?result=failed");
  revalidatePath("/identity-verification");
  redirect("/identity-verification?result=saved");
}
