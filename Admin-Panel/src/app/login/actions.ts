"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function login(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect("/login?error=invalid");
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    redirect("/login?error=invalid");
  }

  const { data: admin, error: roleError } = await supabase
    .from("admin_roles")
    .select("role, is_active")
    .eq("user_id", data.user.id)
    .eq("role", "super_admin")
    .eq("is_active", true)
    .maybeSingle();

  if (!admin && !roleError &&
      data.user.email?.toLowerCase() === "philippecooke@outlook.com") {
    const { data: pending, error: pendingError } = await supabase
      .from("admin_roles")
      .select("role,is_active")
      .eq("user_id", data.user.id)
      .eq("role", "super_admin")
      .eq("is_active", false)
      .maybeSingle();

    if (!pendingError && pending) {
      redirect("/login/enroll");
    }
  }

  if (roleError || !admin) {
    await supabase.auth.signOut({ scope: "local" });
    redirect("/login?error=access_denied");
  }

  redirect("/login/mfa");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
