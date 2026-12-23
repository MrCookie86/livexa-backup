import { ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { getAdminAccess } from "@/lib/admin-auth";
import { verifyAdminMfa } from "./actions";
import { logout } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminMfaPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const access = await getAdminAccess();
  if (access.status === "ok") redirect("/");
  if (access.status !== "mfa") redirect("/login?error=access_denied");

  const { data, error } = await access.supabase.auth.mfa.listFactors();
  const ready = !error && !!data?.totp.some(f => f.status === "verified");
  const params = await searchParams;

  return (
    <main className="min-h-screen bg-[#090d14] text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#111823] border border-[#222936] rounded-2xl p-9 shadow-2xl">
        <ShieldCheck size={48} className="text-[#39ef92] mx-auto mb-5" />
        <h1 className="text-2xl font-bold text-center">LIVEXA Admin</h1>
        <p className="text-gray-400 text-center text-sm mt-3 mb-6">Two-step verification</p>
        {ready ? (
          <form action={verifyAdminMfa} className="space-y-4">
            <label htmlFor="code" className="text-sm text-gray-400">Authenticator code</label>
            <input id="code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code"
              pattern="[0-9]{6}" maxLength={6} required autoFocus
              className="block w-full bg-[#090d14] border border-[#303846] rounded-lg p-4 text-center text-2xl tracking-widest"
              placeholder="000000" />
            {params.error && <p role="alert" className="text-red-400 text-sm">Code not accepted. Try a current code.</p>}
            <button className="w-full bg-[#39ef92] text-black font-bold rounded-lg py-4">Verify and continue</button>
          </form>
        ) : (
          <p role="alert" className="text-sm text-red-300">
            A verified authenticator is required. Contact the portal owner for secure setup.
          </p>
        )}
        <form action={logout} className="mt-6 text-center">
          <button className="text-gray-400 text-sm underline">Sign out</button>
        </form>
      </div>
    </main>
  );
}
