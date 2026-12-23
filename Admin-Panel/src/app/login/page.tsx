import { ShieldCheck, LockKeyhole, Mail } from "lucide-react";
import { login } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="min-h-screen bg-[#090d14] text-white flex items-center justify-center p-6">

      <div className="w-full max-w-md bg-[#111823] border border-[#222936] rounded-2xl p-9 shadow-2xl">

        <div className="flex flex-col items-center mb-9">

          <div className="bg-[#16382b] rounded-2xl p-5 mb-5">
            <ShieldCheck size={48} className="text-[#39ef92]" />
          </div>

          <h1 className="text-3xl font-bold">LIVE SOCIAL</h1>

          <p className="text-[#39ef92] text-xs tracking-[4px] mt-2">
            SUPER ADMIN
          </p>

          <p className="text-gray-500 text-sm mt-5">
            Authorized personnel only
          </p>

        </div>

        {error && (
          <div className="bg-red-950/40 border border-red-900 rounded-lg p-3 mb-5 text-red-400 text-sm">
            {error === "access_denied"
              ? "Access denied. Super Admin permission required."
              : "Invalid email or password."}
          </div>
        )}

        <form action={login} className="space-y-5">

          <div>
            <label className="text-sm text-gray-400">Admin Email</label>

            <div className="flex items-center gap-3 bg-[#090d14] border border-[#303846] rounded-lg px-4 mt-2">
              <Mail size={18} className="text-gray-500" />

              <input
                name="email"
                type="email"
                required
                autoComplete="username"
                placeholder="Enter admin email"
                className="w-full bg-transparent py-4 outline-none text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-sm text-gray-400">Password</label>

            <div className="flex items-center gap-3 bg-[#090d14] border border-[#303846] rounded-lg px-4 mt-2">
              <LockKeyhole size={18} className="text-gray-500" />

              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter password"
                className="w-full bg-transparent py-4 outline-none text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-[#39ef92] hover:bg-[#27d77d] text-black font-bold rounded-lg py-4 mt-3 transition-colors cursor-pointer"
          >
            Secure Sign In
          </button>

        </form>

        <div className="flex justify-center items-center gap-2 text-xs text-gray-500 mt-8">
          <ShieldCheck size={15} />
          Restricted Administration Portal
        </div>

      </div>

    </main>
  );
}
