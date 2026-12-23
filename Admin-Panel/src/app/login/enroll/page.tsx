import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logout } from "../actions";
import Enrollment from "./enrollment";

export const dynamic = "force-dynamic";

export default async function EnrollmentPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user ||
      user.email?.toLowerCase() !== "philippecooke@outlook.com") {
    redirect("/login?error=access_denied");
  }

  const { data: role } = await supabase
    .from("admin_roles")
    .select("role,is_active")
    .eq("user_id", user.id)
    .eq("role", "super_admin")
    .maybeSingle();

  if (!role) redirect("/login?error=access_denied");
  if (role.is_active) redirect("/login/mfa");

  return (
    <main className="min-h-screen bg-[#090d14] text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#111823] border border-[#222936] rounded-2xl p-9">
        <h1 className="text-2xl font-bold text-center">LIVEXA Admin</h1>
        <Enrollment />
        <form action={logout} className="mt-6 text-center">
          <button className="text-gray-400 underline">Sign out</button>
        </form>
      </div>
    </main>
  );
}