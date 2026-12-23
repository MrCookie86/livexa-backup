import { connection } from "next/server";
import Link from "next/link";
import { requireSuperAdmin } from "../../lib/admin-auth";

export default async function UsersPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; presence?: string; status?: string; page?: string }>;
}) {
    await connection();
    const params = await searchParams;
    const { supabase } = await requireSuperAdmin();
    const { data, error } = await supabase.rpc("admin_get_users");

    const allUsers = Array.isArray(data) ? data : [];
    const q = typeof params.q === "string" ? params.q.trim().toLowerCase() : "";

    const filtered = allUsers.filter(user => {
        const matchesSearch = [
            user.username,
            user.display_name,
            user.email,
            user.user_id
        ].some(value => String(value ?? "").toLowerCase().includes(q));

        const matchesPresence =
            params.presence === "online" ? user.is_online :
            params.presence === "offline" ? !user.is_online : true;

        const matchesStatus =
            params.status === "active" ? user.account_status === "Active" :
            params.status === "banned" ? user.account_status === "Banned" : true;

        return matchesSearch && matchesPresence && matchesStatus;
    });

    const pageSize = 20;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const requestedPage = Number(params.page);
    const page = Number.isSafeInteger(requestedPage)
        ? Math.min(totalPages, Math.max(1, requestedPage))
        : 1;

    const users = filtered.slice((page - 1) * pageSize, page * pageSize);

    const pageUrl = (n: number) => "/users?" + new URLSearchParams({
        q,
        presence: params.presence || "all",
        status: params.status || "all",
        page: String(n)
    }).toString();

    return (
        <main className="min-h-screen bg-[#090d14] text-white p-8">
            <Link href="/" className="text-emerald-400 text-sm">
                ← Back to Dashboard
            </Link>

            <h1 className="text-3xl font-bold mt-6">
                Users Management
            </h1>

            <p className="text-slate-400 mt-2 mb-8">
                {error ? "Unable to load users" : `${allUsers.length} registered accounts`}
            </p>

            <form action="/users" method="get" className="flex flex-wrap gap-3 mb-6">
    <input
        name="q"
        defaultValue={q}
        placeholder="Search username, email or User ID..."
        className="flex-1 min-w-[240px] bg-[#121923] border border-slate-700 rounded-lg px-4 py-3 outline-none focus:border-emerald-500"
    />

    <select name="presence" defaultValue={params.presence || "all"} className="bg-[#121923] border border-slate-700 rounded-lg px-4">
        <option value="all">All Users</option>
        <option value="online">Online</option>
        <option value="offline">Offline</option>
    </select>

    <select name="status" defaultValue={params.status || "all"} className="bg-[#121923] border border-slate-700 rounded-lg px-4">
        <option value="all">All Status</option>
        <option value="active">Active</option>
        <option value="banned">Banned</option>
    </select>

    <button type="submit" className="bg-emerald-500 text-black font-semibold rounded-lg px-6 py-3">
        Search
    </button>

    <Link href="/users" className="border border-slate-700 rounded-lg px-5 py-3">
        Reset
    </Link>
</form>

<p className="text-sm text-slate-400 mb-4">
    {error ? "Unable to load results" : `${filtered.length} matching users`}
</p>

<div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#121923]">
                <table className="w-full text-sm text-left whitespace-nowrap">
                    <thead className="bg-[#18212d] text-slate-400">
                        <tr>
                            {["User", "Email", "Presence", "Coins", "Registered", "Status", "Actions"].map(label => (
                                <th key={label} className="p-4 font-medium">{label}</th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {users.map(user => (
                            <tr key={user.user_id} className="border-t border-slate-800 hover:bg-white/5">
                                <td className="p-4">
                                    <div className="flex items-center gap-3">
                                        {user.avatar_url ? (
                                            <img
                                                src={user.avatar_url}
                                                alt=""
                                                referrerPolicy="no-referrer"
                                                className="w-11 h-11 rounded-full object-cover"
                                            />
                                        ) : (
                                            <div className="w-11 h-11 rounded-full bg-slate-800 flex items-center justify-center text-slate-400">
                                                {(user.display_name || user.username || "?").slice(0, 1)}
                                            </div>
                                        )}

                                        <div>
                                            <div className="font-semibold">
                                                {user.display_name || "—"}
                                            </div>
                                            <div className="text-slate-400 text-xs">
                                                {user.username ? `@${user.username}` : "—"}
                                            </div>
                                        </div>
                                    </div>
                                </td>

                                <td className="p-4 text-slate-300">{user.email || "—"}</td>

                                <td className="p-4">
                                    <span className={user.is_online ? "text-emerald-400" : "text-slate-500"}>
                                        {user.is_online ? "Online" : "Offline"}
                                    </span>
                                </td>

                                <td className="p-4 text-amber-400">
                                    {user.coin_balance == null ? "—" : Number(user.coin_balance).toLocaleString("en-US")}
                                </td>

                                <td className="p-4 text-slate-400">
                                    {new Date(user.registered_at).toLocaleDateString("en-GB", { timeZone: "UTC" })}
                                </td>

                                <td className="p-4">
                                    <span className={user.account_status === "Banned" ? "text-red-400" : "text-emerald-400"}>
                                        {user.account_status}
                                    </span>
                                </td>
                            <td className="p-4">
    <Link
        href={`/users/${user.user_id}`}
        className="inline-flex px-4 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 font-medium"
    >
        Manage
    </Link>
</td></tr>
                        ))}
                    </tbody>
                </table>
            </div>
        <div className="flex items-center justify-between mt-6">
    <span className="text-sm text-slate-400">
        Page {page} of {totalPages}
    </span>

    <div className="flex gap-3">
        {page > 1 && (
            <Link href={pageUrl(page - 1)} className="border border-slate-700 rounded-lg px-4 py-2">
                Previous
            </Link>
        )}

        {page < totalPages && (
            <Link href={pageUrl(page + 1)} className="border border-emerald-500 text-emerald-400 rounded-lg px-4 py-2">
                Next
            </Link>
        )}
    </div>
</div>
</main>
    );
}



