import AccountModeration from "./AccountModeration";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSuperAdmin } from "../../../lib/admin-auth";

export default async function UserDetailsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { supabase } = await requireSuperAdmin();
    const { id } = await params;

    const { data, error } = await supabase.rpc("admin_get_users");

    if (error) {
        return (
            <main className="min-h-screen bg-[#090d14] text-white p-8">
                <Link href="/users">Back to Users</Link>
                <p className="text-red-400 mt-6">
                    Unable to load user details.
                </p>
            </main>
        );
    }

    const user = Array.isArray(data)
        ? data.find(row => row.user_id === id)
        : null;

    if (!user) notFound();

    // LIVEXA_ADMIN_POLICY_HISTORY_V1
    const { data: policyData, error: policyError } =
        await supabase.rpc(
            "admin_get_user_policy_acceptance",
            { p_user_id: id }
        );

    type PolicyRecord = {
        policy_type: string;
        version: string;
        title: string;
        accepted?: boolean;
        accepted_at: string | null;
        acceptance_source: string | null;
        acceptance_id?: string;
        policy_status?: string;
    };

    type PolicyHistory = {
        user_id: string;
        enforcement_enabled: boolean;
        policy_ready: boolean;
        age_declaration: {
            minimum_age: number;
            declared_at: string;
        } | null;
        current_policies: PolicyRecord[];
        acceptance_history: PolicyRecord[];
    };

    const policy = policyData as PolicyHistory | null;

    const policyUnavailable =
        !!policyError ||
        !policy ||
        policy.user_id !== id ||
        typeof policy.enforcement_enabled !== "boolean" ||
        typeof policy.policy_ready !== "boolean" ||
        !Array.isArray(policy.current_policies) ||
        !Array.isArray(policy.acceptance_history);

    const policyDate = (value?: string | null) =>
        value
            ? new Date(value).toLocaleString("en-GB", {
                timeZone: "UTC"
            }) + " UTC"
            : "—";

    const policySource = (value?: string | null) => {
        switch (value) {
            case "registration":
                return "Registration";
            case "existing_user":
                return "Existing User";
            case "policy_update":
                return "Policy Update";
            default:
                return value || "—";
        }
    };

    const { data: auditData, error: auditError } = await supabase.rpc(
        "admin_get_user_audit_logs",
        { p_user_id: id }
    );

    type AuditLog = {
        id: string;
        admin_user_id: string;
        admin_email: string | null;
        action: string;
        reason: string;
        created_at: string;
    };

    const auditLogs: AuditLog[] = Array.isArray(auditData)
        ? auditData
        : [];

    const { data: history, error: historyError } = await supabase.rpc(
        "admin_get_user_transactions",
        { p_user_id: id }
    );

    type Transaction = {
        recharge_id?: string;
        transaction_id?: string;
        provider?: string;
        gift_id?: string;
        coin_amount?: number;
        total_coin_cost?: number;
        amount_paid?: number;
        currency?: string;
        quantity?: number;
        status?: string;
        created_at: string;
    };

    const sections: {
        title: string;
        recharge: boolean;
        rows: Transaction[];
    }[] = [
        {
            title: "Coin Recharge History",
            recharge: true,
            rows: history?.recharges ?? []
        },
        {
            title: "Gifts Sent History",
            recharge: false,
            rows: history?.gifts_sent ?? []
        },
        {
            title: "Gifts Received History",
            recharge: false,
            rows: history?.gifts_received ?? []
        }
    ];

    const details = [
        ["User ID", user.user_id],
        ["Username", user.username],
        ["Display Name", user.display_name],
        ["Email Address", user.email],
        ["Registered", new Date(user.registered_at).toLocaleString("en-GB", { timeZone: "UTC" }) + " UTC"],
        ["Account Status", user.account_status],
    ];

    return (
        <main className="min-h-screen bg-[#090d14] text-white p-8">
            <Link href="/users" className="text-emerald-400 text-sm">
                Back to Users Management
            </Link>

            <h1 className="text-3xl font-bold mt-6 mb-8">
                User Details
            </h1>

            <div className="rounded-xl border border-slate-800 bg-[#121923] p-6 flex items-center gap-5">
                {user.avatar_url ? (
                    <img src={user.avatar_url} alt="" referrerPolicy="no-referrer"
                        className="w-24 h-24 rounded-full object-cover" />
                ) : (
                    <div className="w-24 h-24 rounded-full bg-slate-800 flex items-center justify-center text-3xl">
                        {(user.display_name || user.username || "?").slice(0, 1)}
                    </div>
                )}

                <div>
                    <h2 className="text-2xl font-bold">
                        {user.display_name || user.username || "No profile"}
                    </h2>
                    <p className="text-slate-400">
                        {user.username ? `@${user.username}` : "—"}
                    </p>
                    <p className={user.is_online ? "text-emerald-400 mt-2" : "text-slate-500 mt-2"}>
                        {user.is_online ? "Online" : "Offline"}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                <div className="bg-[#121923] border border-slate-800 rounded-xl p-6">
                    <p className="text-slate-400 text-sm">Coin Balance</p>
                    <h3 className="text-3xl font-bold text-amber-400 mt-3">
                        {user.coin_balance == null ? "—" : Number(user.coin_balance).toLocaleString("en-US")}
                    </h3>
                </div>

                <div className="bg-[#121923] border border-slate-800 rounded-xl p-6">
                    <p className="text-slate-400 text-sm">Presence</p>
                    <h3 className="text-2xl font-bold mt-3">
                        {user.is_online ? "Online" : "Offline"}
                    </h3>
                </div>

                <div className="bg-[#121923] border border-slate-800 rounded-xl p-6">
                    <p className="text-slate-400 text-sm">Account Status</p>
                    <h3 className={user.account_status === "Banned" ? "text-red-400 text-2xl font-bold mt-3" : "text-emerald-400 text-2xl font-bold mt-3"}>
                        {user.account_status}
                    </h3>
                </div>
            </div>

            <section className="bg-[#121923] border border-slate-800 rounded-xl p-6 mt-6">
                <h2 className="text-xl font-bold mb-5">
                    Account Information
                </h2>

                {details.map(([label, value]) => (
                    <div key={label} className="flex flex-wrap justify-between gap-3 py-4 border-b border-slate-800">
                        <span className="text-slate-400">{label}</span>
                        <span className="break-all">{value || "—"}</span>
                    </div>
                ))}
            </section>
        <section className="bg-[#121923] border border-slate-800 rounded-xl p-6 mt-6">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h2 className="text-xl font-bold">
            Policy Acceptance History
        </h2>

        {!policyUnavailable && policy && (
            <span className={
                policy.enforcement_enabled
                    ? "text-emerald-400 text-sm"
                    : "text-amber-400 text-sm"
            }>
                Enforcement: {policy.enforcement_enabled ? "Enabled" : "Disabled"}
            </span>
        )}
    </div>

    <p className="text-sm text-slate-400 mb-6">
        Read-only policy consent and age declaration records.
    </p>

    {policyUnavailable || !policy ? (
        <p className="text-red-400 py-4">
            Unable to load policy acceptance records.
        </p>
    ) : (
        <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">

                <div className="rounded-xl bg-[#090d14] border border-slate-800 p-5">
                    <p className="text-sm text-slate-400">
                        Age Declaration
                    </p>

                    <p className={
                        policy.age_declaration
                            ? "text-emerald-400 font-semibold mt-3"
                            : "text-amber-400 font-semibold mt-3"
                    }>
                        {policy.age_declaration
                            ? "18+ Declared"
                            : "Not Declared"}
                    </p>

                    <p className="text-xs text-slate-500 mt-2">
                        {policyDate(policy.age_declaration?.declared_at)}
                    </p>

                    <p className="text-xs text-slate-500 mt-2">
                        Self-declaration, not identity verification.
                    </p>
                </div>

                <div className="rounded-xl bg-[#090d14] border border-slate-800 p-5">
                    <p className="text-sm text-slate-400">
                        Current Policy Status
                    </p>

                    <p className={
                        policy.policy_ready &&
                        policy.age_declaration &&
                        policy.current_policies.length === 3 &&
                        policy.current_policies.every(row => row.accepted === true)
                            ? "text-emerald-400 font-semibold mt-3"
                            : "text-amber-400 font-semibold mt-3"
                    }>
                        {!policy.policy_ready
                            ? "Policies Not Published"
                            : policy.age_declaration &&
                              policy.current_policies.length === 3 &&
                              policy.current_policies.every(row => row.accepted === true)
                                ? "All Requirements Accepted"
                                : "Acceptance Pending"}
                    </p>
                </div>

                <div className="rounded-xl bg-[#090d14] border border-slate-800 p-5">
                    <p className="text-sm text-slate-400">
                        Recorded Acceptances
                    </p>

                    <p className="text-2xl font-bold mt-3">
                        {policy.acceptance_history.length}
                    </p>
                </div>

            </div>

            <h3 className="font-semibold mb-4">
                Current Published Policies
            </h3>

            {policy.current_policies.length === 0 ? (
                <p className="text-slate-500 text-sm py-4">
                    No published policies are available.
                </p>
            ) : (
                <div className="overflow-x-auto mb-6">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-[#18212d] text-slate-400">
                            <tr>
                                {["Policy", "Version", "Status", "Accepted At", "Source"].map(label => (
                                    <th key={label} className="p-4">{label}</th>
                                ))}
                            </tr>
                        </thead>

                        <tbody>
                            {policy.current_policies.map(row => (
                                <tr key={row.policy_type} className="border-t border-slate-800">
                                    <td className="p-4">{row.title}</td>
                                    <td className="p-4">v{row.version}</td>
                                    <td className="p-4">
                                        <span className={
                                            row.accepted
                                                ? "text-emerald-400"
                                                : "text-amber-400"
                                        }>
                                            {row.accepted ? "Accepted" : "Pending"}
                                        </span>
                                    </td>
                                    <td className="p-4 whitespace-nowrap text-slate-400">
                                        {policyDate(row.accepted_at)}
                                    </td>
                                    <td className="p-4">
                                        {policySource(row.acceptance_source)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <h3 className="font-semibold mt-6 mb-4">
                Complete Acceptance History
            </h3>

            {policy.acceptance_history.length === 0 ? (
                <p className="text-slate-500 text-sm py-4">
                    No policy acceptances recorded.
                </p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-[#18212d] text-slate-400">
                            <tr>
                                {["Policy", "Version", "Version Status", "Accepted At", "Source"].map(label => (
                                    <th key={label} className="p-4">{label}</th>
                                ))}
                            </tr>
                        </thead>

                        <tbody>
                            {policy.acceptance_history.map(row => (
                                <tr key={row.acceptance_id} className="border-t border-slate-800">
                                    <td className="p-4">{row.title}</td>
                                    <td className="p-4">v{row.version}</td>
                                    <td className="p-4 capitalize">
                                        {row.policy_status || "—"}
                                    </td>
                                    <td className="p-4 whitespace-nowrap text-slate-400">
                                        {policyDate(row.accepted_at)}
                                    </td>
                                    <td className="p-4">
                                        {policySource(row.acceptance_source)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    )}
</section>

<AccountModeration
    key={`${user.user_id}-${user.account_status}`}
    userId={user.user_id}
    isBanned={user.account_status === "Banned"}
/>

<section className="bg-[#121923] border border-slate-800 rounded-xl p-6 mt-6">
    <h2 className="text-xl font-bold mb-2">
        Admin Action History
    </h2>

    <p className="text-sm text-slate-400 mb-5">
        Latest 50 recorded moderation actions
    </p>

    {auditError ? (
        <p className="text-red-400">
            Unable to load audit history.
        </p>
    ) : auditLogs.length === 0 ? (
        <p className="text-slate-500 py-5">
            No admin actions recorded.
        </p>
    ) : (
        <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
                <thead className="bg-[#18212d] text-slate-400">
                    <tr>
                        {["Action", "Administrator", "Reason", "Date (UTC)"].map(label => (
                            <th key={label} className="p-4">{label}</th>
                        ))}
                    </tr>
                </thead>

                <tbody>
                    {auditLogs.map(log => (
                        <tr key={log.id} className="border-t border-slate-800 hover:bg-white/5">
                            <td className="p-4 whitespace-nowrap">
                                <span className={
                                    log.action === "BAN_USER"
                                        ? "text-red-400 font-semibold"
                                        : log.action === "UNBAN_USER"
                                            ? "text-emerald-400 font-semibold"
                                            : "text-slate-300"
                                }>
                                    {log.action === "BAN_USER"
                                        ? "Account Banned"
                                        : log.action === "UNBAN_USER"
                                            ? "Account Unbanned"
                                            : log.action}
                                </span>
                            </td>

                            <td className="p-4">
                                {log.admin_email || log.admin_user_id}
                            </td>

                            <td className="p-4 break-words max-w-md">
                                {log.reason}
                            </td>

                            <td className="p-4 text-slate-400 whitespace-nowrap">
                                {new Date(log.created_at).toLocaleString("en-GB", {
                                    timeZone: "UTC"
                                })}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )}
</section>

{sections.map(section => (
    <section key={section.title} className="bg-[#121923] border border-slate-800 rounded-xl p-6 mt-6">
        <h2 className="text-xl font-bold mb-2">
            {section.title}
        </h2>

        <p className="text-sm text-slate-400 mb-5">
            Latest 50 transactions
        </p>

        {historyError ? (
            <p className="text-red-400">Unable to load transaction history.</p>
        ) : section.rows.length === 0 ? (
            <p className="text-slate-500 py-5">No transactions found.</p>
        ) : (
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left whitespace-nowrap">
                    <thead className="bg-[#18212d] text-slate-400">
                        <tr>
                            {[
                                "Transaction ID",
                                section.recharge ? "Provider" : "Gift",
                                "Coins",
                                section.recharge ? "Amount Paid" : "Quantity",
                                "Status",
                                "Date (UTC)"
                            ].map(label => (
                                <th key={label} className="p-4">{label}</th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {section.rows.map(tx => (
                            <tr key={tx.recharge_id || tx.transaction_id}
                                className="border-t border-slate-800 hover:bg-white/5">

                                <td className="p-4 text-slate-400 text-xs">
                                    {tx.recharge_id || tx.transaction_id}
                                </td>

                                <td className="p-4">
                                    {section.recharge ? tx.provider : tx.gift_id}
                                </td>

                                <td className="p-4 text-amber-400">
                                    {(section.recharge ? tx.coin_amount : tx.total_coin_cost)?.toLocaleString("en-US") ?? "—"}
                                </td>

                                <td className="p-4">
                                    {section.recharge
                                        ? tx.amount_paid == null
                                            ? "—"
                                            : `${tx.amount_paid} ${tx.currency ?? ""}`
                                        : tx.quantity ?? "—"}
                                </td>

                                <td className="p-4">
                                    <span className={
                                        ["completed", "credited"].includes(tx.status ?? "")
                                            ? "text-emerald-400"
                                            : ["failed", "refunded"].includes(tx.status ?? "")
                                                ? "text-red-400"
                                                : "text-amber-400"
                                    }>
                                        {tx.status || "—"}
                                    </span>
                                </td>

                                <td className="p-4 text-slate-400">
                                    {new Date(tx.created_at).toLocaleString("en-GB", { timeZone: "UTC" })}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        )}
    </section>
))}</main>
    );
}



