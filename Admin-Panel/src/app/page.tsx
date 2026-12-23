export const dynamic = "force-dynamic";

import { connection } from "next/server";
import DashboardAutoRefresh from "./DashboardAutoRefresh";
import { getVerifiedActiveLiveRooms } from "../lib/active-live-rooms";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { logout } from "@/app/login/actions";

import {
  LayoutDashboard, Users, Radio, Swords, Gift,
  Wallet, Coins, Banknote, Building2, Flag,
  ChartNoAxesCombined, ShieldCheck, Settings,
  Bell, Search, CircleUserRound, Activity,
  DollarSign, ChevronDown
} from "lucide-react";

const menu = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Users", icon: Users },
  { name: "LIVE Rooms", icon: Radio },
  { name: "PK Battles", icon: Swords },
  { name: "Gift Management", icon: Gift },
  { name: "Rewarded Ads", icon: Coins },
  { name: "Wallet", icon: Wallet },
  { name: "Coin Recharge", icon: Coins },
  { name: "Withdrawals", icon: Banknote },
  { name: "Agencies", icon: Building2 },
  { name: "Reports", icon: Flag },
  { name: "Analytics", icon: ChartNoAxesCombined },
  { name: "Identity Verification", icon: ShieldCheck },
  { name: "Security", icon: ShieldCheck },
  { name: "Settings", icon: Settings },
];

const stats = [
  { name: "Total Users", icon: Users },
  { name: "Active LIVE Rooms", icon: Radio },
  { name: "Online Users", icon: Activity },
  { name: "Monthly Revenue", icon: DollarSign },
  { name: "Coins Purchased", icon: Coins },
  { name: "Pending Withdrawals", icon: Wallet },
];

export default async function Dashboard() {
    await connection();
  const { user, supabase } = await requireSuperAdmin();

  const { data: totalUsers, error: totalUsersError } =
    await supabase.rpc("admin_get_total_users");

  const activeLiveRooms = await getVerifiedActiveLiveRooms();

  const { data: onlineUsers, error: onlineUsersError } =
    await supabase.rpc("admin_get_online_users");

  const { data: monthlyRevenue, error: monthlyRevenueError } =
    await supabase.rpc("admin_get_monthly_revenue");

  const [dashboardStats, providerStatus] = await Promise.all([
    supabase.rpc("livexa_admin_dashboard_stats_v1"),
    supabase.rpc("livexa_payout_admin_status_v1")
  ]);

  const financial = dashboardStats.error
    ? null
    : dashboardStats.data;

  const counts = financial?.withdrawal_status_counts;

  const pendingWithdrawals = counts
    ? ["requested", "approved", "processing", "reconciliation_required"]
        .reduce((sum, status) => sum + Number(counts[status] ?? 0), 0)
    : null;

  const recentTransactions = Array.isArray(financial?.recent_transactions)
    ? financial.recent_transactions
    : null;

  const providers = providerStatus.error
    ? null
    : providerStatus.data?.providers;

  const databaseVerified =
    !totalUsersError && totalUsers != null;

  const systemStatus = [
    {
      name: "Supabase Database",
      status: databaseVerified ? "Verified" : "Unavailable"
    },
    {
      name: "LiveKit Server",
      status: activeLiveRooms != null ? "Verified" : "Unavailable"
    },
    {
      name: "Gift Engine",
      status: "Runtime test pending"
    },
    {
      name: "Payment Gateway",
      status: !Array.isArray(providers)
        ? "Unavailable"
        : providers.some(p => p.enabled && p.commercial_approved)
          ? "Configured"
          : "Disabled"
    }
  ];
  return (
    <div className="min-h-screen bg-[#090d14] text-white flex font-sans">
      <DashboardAutoRefresh />

      <aside className="w-64 shrink-0 border-r border-[#222936] bg-[#10151e] min-h-screen p-5">

        <div className="flex items-center gap-3 mb-10">
          <ShieldCheck className="text-[#39ef92]" size={34} />
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              LIVEXA
            </h1>
            <p className="text-[10px] tracking-[3px] text-[#39ef92]">
              SUPER ADMIN
            </p>
          </div>
        </div>

        <p className="text-[10px] tracking-widest text-gray-500 mb-4">
          MANAGEMENT
        </p>

        <nav className="space-y-1">
          {menu.map((item, i) => (
            <a
              key={item.name}
              href={item.name === "Users" ? "/users" : item.name === "Gift Management" ? "/gifts" : item.name === "Rewarded Ads" ? "/rewarded-ads" : item.name === "Withdrawals" ? "/financial-management" : item.name === "Identity Verification" ? "/identity-verification" : item.name === "Dashboard" ? "/" : undefined}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm ${
                i === 0
                  ? "bg-[#16382b] text-[#39ef92]"
                  : "text-gray-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <item.icon size={19} />
              {item.name}
            </a>
          ))}
        </nav>

      </aside>

      <main className="flex-1 min-w-0">

        <header className="h-20 border-b border-[#222936] flex items-center justify-between px-8 bg-[#10151e]">

          <div className="flex items-center gap-3 text-gray-500">
            <Search size={19} />
            <span className="text-sm">Search admin panel</span>
          </div>

          <div className="flex items-center gap-5">
            <Bell size={21} className="text-gray-400" />
            <CircleUserRound size={32} className="text-[#39ef92]" />
            <div>
              <p className="text-sm font-semibold">Super Admin</p>
              <p className="text-xs text-gray-500">{user.email}</p>
            </div>
            <form action={logout}>
      <button type="submit" className="border border-red-900 bg-red-950/30 text-red-400 px-4 py-2 rounded-lg text-sm cursor-pointer">
        Logout
      </button>
    </form>
          </div>

        </header>

        <section className="p-8">

          <h2 className="text-3xl font-bold">
            Dashboard Overview
          </h2>

          <p className="text-gray-500 mt-2 mb-8">
            LIVEXA management and financial overview
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">

            {stats.map((item) => (
              <div
                key={item.name}
                className="bg-[#111823] border border-[#222936] rounded-xl p-6"
              >
                <div className="flex justify-between items-center">
                  <p className="text-sm text-gray-400">
                    {item.name}
                  </p>

                  <div className="bg-[#16382b] p-3 rounded-xl">
                    <item.icon size={22} className="text-[#39ef92]" />
                  </div>
                </div>

                <h3 className="text-4xl font-bold mt-5">
                  {item.name === "Total Users" && !totalUsersError && totalUsers != null
      ? Number(totalUsers).toLocaleString("en-US")
      : item.name === "Active LIVE Rooms" && activeLiveRooms != null
        ? Number(activeLiveRooms).toLocaleString("en-US")
        : item.name === "Online Users" && !onlineUsersError && onlineUsers != null
          ? Number(onlineUsers).toLocaleString("en-US")
          : item.name === "Monthly Revenue" && !monthlyRevenueError && monthlyRevenue != null
            ? Number(monthlyRevenue).toLocaleString("en-US", { style: "currency", currency: "USD" })
        : item.name === "Coins Purchased" && financial?.coins_purchased != null
          ? Number(financial.coins_purchased).toLocaleString("en-US")
          : item.name === "Pending Withdrawals" && pendingWithdrawals != null
            ? pendingWithdrawals.toLocaleString("en-US")
            : "\u2014"}
                </h3>

                <p className="text-xs text-gray-600 mt-3">
                  {item.name === "Total Users"
      ? totalUsersError || totalUsers == null
        ? "Unable to load user count"
        : "Registered accounts"
      : item.name === "Active LIVE Rooms"
        ? activeLiveRooms == null
          ? "Unable to load LIVE rooms"
          : "Verified LIVE rooms"
        : item.name === "Online Users"
          ? onlineUsersError || onlineUsers == null
            ? "Unable to load online users"
            : "Verified online users"
          : item.name === "Monthly Revenue"
            ? monthlyRevenueError || monthlyRevenue == null
              ? "Unable to load revenue"
              : "Monthly gross purchases (USD)"
          : financial == null ? "Unable to load financial statistics" : item.name === "Coins Purchased" ? "Lifetime verified purchases" : "Pending withdrawal requests"}
                </p>

              </div>
            ))}

          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 mt-6">

            <div className="xl:col-span-2 bg-[#111823] border border-[#222936] rounded-xl p-6">

              <h3 className="font-semibold text-lg">
                Revenue Analytics
              </h3>

              <p className="text-sm text-gray-500 mt-2">
                Coin purchases and platform revenue
              </p>

              <div className="h-64 flex flex-col items-center justify-center text-gray-600">
                <ChartNoAxesCombined size={48} />
                <p className="mt-4 text-sm">
                  Revenue chart not yet configured
                </p>
              </div>

            </div>

            <div className="bg-[#111823] border border-[#222936] rounded-xl p-6">

              <h3 className="font-semibold text-lg mb-6">
                System Status
              </h3>

              {systemStatus.map(({ name, status }) => (
                <div
                  key={name}
                  className="flex items-center justify-between py-5 border-b border-[#222936]"
                >
                  <span className="text-sm text-gray-400">
                    {name}
                  </span>

                  <span className="text-xs text-gray-500">
                    {status}
                  </span>
                </div>
              ))}

            </div>

          </div>

          <div className="bg-[#111823] border border-[#222936] rounded-xl p-6 mt-6">

            <h3 className="font-semibold text-lg">
              Recent Transactions
            </h3>

            <div className="grid grid-cols-5 text-xs text-gray-500 border-b border-[#222936] py-5 mt-3">
              <span>Transaction ID</span>
              <span>User</span>
              <span>Coins</span>
              <span>Amount</span>
              <span>Status</span>
            </div>

            {recentTransactions == null ? (
              <p className="text-center text-sm text-gray-500 py-12">
                Unable to load transactions
              </p>
            ) : recentTransactions.length === 0 ? (
              <p className="text-center text-sm text-gray-500 py-12">
                No verified purchase transactions
              </p>
            ) : recentTransactions.map((r: {
              recharge_id: string;
              user_id: string;
              coin_amount: number;
              amount_paid: number;
              currency: string;
              status: string;
            }) => (
              <div key={r.recharge_id}
                className="grid grid-cols-5 gap-3 text-xs py-4 border-b border-[#222936]">
                <span className="truncate" title={r.recharge_id}>{r.recharge_id}</span>
                <span className="truncate" title={r.user_id}>{r.user_id}</span>
                <span>{Number(r.coin_amount).toLocaleString("en-US")}</span>
                <span>{Number(r.amount_paid).toLocaleString("en-US")} {r.currency}</span>
                <span>{r.status}</span>
              </div>
            ))}

          </div>

        </section>

      </main>

    </div>
  );
}












