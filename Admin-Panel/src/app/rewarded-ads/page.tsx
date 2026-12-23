import { Suspense } from "react";
import { connection } from "next/server";
import { updateRewardedAdSettings, updateRewardedAdProviderSettings } from "./actions";
import Link from "next/link";
import {
  ArrowLeft, Clapperboard, Coins,
  Users, ShieldCheck, Settings, Activity
} from "lucide-react";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { createClient } from "@/lib/supabase/server";

export default function RewardedAdsPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  return (
    <Suspense fallback={
      <main className="min-h-screen bg-[#0b0f14] p-8 text-gray-400">
        Loading Rewarded Ads...
      </main>
    }>
      <RewardedAdsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RewardedAdsContent({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const { result } = await searchParams;
  await connection();
  await requireSuperAdmin();

  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "admin_get_rewarded_ad_settings"
  );

  const settings = data?.[0];

  if (error || !settings) {
    return (
      <main className="min-h-screen bg-[#0b0f14] p-8 text-white">
        <Link href="/" className="text-gray-400">
          Back to Dashboard
        </Link>
        <p className="mt-6 text-red-400">
          Unable to load reward settings.
        </p>
      </main>
    );
  }

  const { data: auditLogs, error: auditError } =
    await supabase.rpc(
      "admin_get_rewarded_ad_audit_logs",
      { p_limit: 50 }
    );

  const { data: reconciliationQueue, error: reconciliationError } =
    await supabase.rpc(
      "admin_get_rewarded_ad_reconciliation_queue",
      { p_limit: 50 }
    );

  const {
    data: providerRows,
    error: providerError
  } = await supabase.rpc(
    "admin_get_rewarded_ad_provider_settings"
  );

  const provider = providerRows?.[0];

  const {
    data: analytics,
    error: analyticsError
  } = await supabase.rpc(
    "admin_get_rewarded_ad_analytics"
  );

  const metrics = [
    {
      name: "Completed Ads",
      icon: Clapperboard,
      value: analyticsError ? "Unavailable" :
        Number(analytics?.total_rewarded_ads ?? 0).toLocaleString(),
      detail: "Lifetime verified rewards"
    },
    {
      name: "Ad Revenue",
      icon: Activity,
      value: "Not connected",
      detail: "AdMob reporting pending"
    },
    {
      name: "Reward Coins Issued",
      icon: Coins,
      value: analyticsError ? "Unavailable" :
        Number(analytics?.total_coins_issued ?? 0).toLocaleString(),
      detail: "Lifetime coins credited"
    },
    {
      name: "Unique Reward Users",
      icon: Users,
      value: analyticsError ? "Unavailable" :
        Number(analytics?.total_unique_users ?? 0).toLocaleString(),
      detail: "Lifetime unique users"
    },
  ];

  const placements = [
    { name: "Home Screen", enabled: settings.home_enabled },
    { name: "Solo LIVE Header", enabled: settings.solo_live_enabled },
    { name: "Multi-Guest Header", enabled: settings.multi_guest_enabled },
    { name: "PK Battle Header", enabled: settings.pk_battle_enabled },
  ];

  const dailyBudget = Number(settings.daily_coin_budget ?? 0);
  const dailyCoins = Number(analytics?.today_coins_issued ?? 0);
  const dailyBudgetPercent = dailyBudget > 0
    ? Math.min(100, (dailyCoins / dailyBudget) * 100)
    : 0;
  return (
    <main className="min-h-screen bg-[#0b0f14] p-8 text-white">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white"
      >
        <ArrowLeft size={16} />
        Back to Dashboard
      </Link>

      <header className="my-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="rounded-xl bg-emerald-500/10 p-4">
            <Clapperboard className="text-emerald-400" size={30} />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Rewarded Ads</h1>
            <p className="mt-1 text-sm text-gray-400">
              Video rewards and advertisement management
            </p>
          </div>
        </div>

        <span className={`rounded-full px-4 py-2 text-sm ${
          settings.enabled
            ? "bg-emerald-500/10 text-emerald-400"
            : "bg-red-500/10 text-red-400"
        }`}>
          {settings.enabled ? "System Enabled" : "System Disabled"}
        </span>
      </header>

      {result === "saved" && (
  <div role="status" className="mb-6 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-400">
    Reward settings saved successfully.
  </div>
)}

{result === "invalid-settings" && (
  <div role="alert" className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
    Invalid reward configuration. Please check your settings and daily budget.
  </div>
)}

{result === "save-failed" && (
  <div role="alert" className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
    Unable to save reward settings. Please try again.
  </div>
)}

<section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ name, icon: Icon, value, detail }) => (
  <div key={name} className="rounded-xl border border-white/10 bg-[#111820] p-5">
    <Icon className="mb-4 text-emerald-400" size={22} />
    <p className="text-sm text-gray-400">{name}</p>
    <p className="mt-2 text-2xl font-bold">{value}</p>
    <p className="mt-2 text-xs text-gray-500">{detail}</p>
  </div>
))}
      </section>

      <form
  action={updateRewardedAdSettings}
  className="mt-6 space-y-6"
>
  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111820] p-6">
    <div>
      <h2 className="text-lg font-semibold">
        Rewarded Ads Master Control
      </h2>
      <p className="mt-1 text-sm text-gray-400">
        Enable or disable the complete reward system
      </p>
    </div>

    <label className="relative inline-flex cursor-pointer items-center">
      <input
        type="checkbox"
        name="enabled"
        aria-label="Enable rewarded ads"
        defaultChecked={settings.enabled}
        className="peer sr-only"
      />
      <span className="h-7 w-12 rounded-full bg-gray-700 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400 peer-checked:bg-emerald-500 after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
    </label>
  </div>

  <div className="grid gap-6 lg:grid-cols-2">
    <section className="rounded-xl border border-white/10 bg-[#111820] p-6">
      <h2 className="mb-6 flex items-center gap-2 text-lg font-semibold">
        <Settings size={20} className="text-emerald-400" />
        Reward Configuration
      </h2>

      {[
        {
          name: "home_enabled",
          label: "Home Screen",
          enabled: settings.home_enabled,
          count: analytics?.home_rewarded_ads
        },
        {
          name: "solo_live_enabled",
          label: "Solo LIVE Header",
          enabled: settings.solo_live_enabled,
          count: analytics?.solo_live_rewarded_ads
        },
        {
          name: "multi_guest_enabled",
          label: "Multi-Guest Header",
          enabled: settings.multi_guest_enabled,
          count: analytics?.multi_guest_rewarded_ads
        },
        {
          name: "pk_battle_enabled",
          label: "PK Battle Header",
          enabled: settings.pk_battle_enabled,
          count: analytics?.pk_battle_rewarded_ads
        },
      ].map((item) => (
        <div key={item.name} className="flex items-center justify-between border-b border-white/5 py-5">
          <div>
            <p className="text-sm text-gray-300">{item.label}</p>
            <p className="mt-1 text-xs text-gray-500">
              {analyticsError
                ? "Count unavailable"
                : `${Number(item.count ?? 0).toLocaleString()} rewarded ads`}
            </p>
          </div>

          <label className="relative inline-flex cursor-pointer items-center">
            <input
              type="checkbox"
              name={item.name}
              aria-label={item.label}
              defaultChecked={item.enabled}
              className="peer sr-only"
            />
            <span className="h-7 w-12 rounded-full bg-gray-700 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400 peer-checked:bg-emerald-500 after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
          </label>
        </div>
      ))}

      <p className="mt-5 text-xs text-gray-500">
        Placements remain inactive while master control is disabled.
        No automatic advertisements.
      </p>
    </section>
  </div>

  <div className="flex justify-end">
    <button
      type="submit"
      className="rounded-lg bg-emerald-500 px-8 py-3 font-semibold text-black hover:bg-emerald-400"
    >
      Save Reward Settings
    </button>
  </div>
</form>

<section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
  <div className="mb-6">
    <h2 className="text-xl font-semibold text-white">
      AdMob Provider Configuration
    </h2>
    <p className="mt-2 text-sm text-slate-400">
      Configure Android and iOS rewarded advertisements.
      Production activation requires verified SSV integration.
    </p>
  </div>

  {result === "provider-saved" && (
    <div className="mb-4 rounded-xl border border-emerald-800 bg-emerald-950/40 p-4 text-emerald-400">
      AdMob configuration saved successfully.
      Provider remains disabled.
    </div>
  )}

  {result === "provider-save-failed" && (
    <div className="mb-4 rounded-xl border border-red-800 bg-red-950/40 p-4 text-red-400">
      Configuration could not be saved. Check the AdMob IDs.
    </div>
  )}

  {providerError || !provider ? (
    <p className="text-red-400">
      Unable to load provider configuration.
    </p>
  ) : (
    <>
      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-sm text-slate-400">Provider Status</p>
          <p className={`mt-2 font-semibold ${provider.enabled ? "text-emerald-400" : "text-amber-400"}`}>
            {provider.enabled ? "Enabled" : "Disabled"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-sm text-slate-400">SSV Verification</p>
          <p className={`mt-2 font-semibold ${provider.ssv_verified ? "text-emerald-400" : "text-amber-400"}`}>
            {provider.ssv_verified ? "Verified" : "Pending Verification"}
          </p>
        </div>
      </div>

      <form action={updateRewardedAdProviderSettings}>
        <div className="grid gap-6 lg:grid-cols-2">
          {(["android", "ios"] as const).map((platform) => (
            <div
              key={platform}
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-5"
            >
              <h3 className="mb-5 font-semibold text-white">
                {platform === "android" ? "Android" : "iOS"}
              </h3>

              <label className="mb-2 block text-sm text-slate-400">
                AdMob App ID
              </label>
              <input
                type="text"
                name={`${platform}_app_id`}
                defaultValue={provider[`${platform}_app_id`] ?? ""}
                placeholder="Not configured"
                autoComplete="off"
                maxLength={64}
                className="mb-5 w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white"
              />

              <label className="mb-2 block text-sm text-slate-400">
                Rewarded Ad Unit ID
              </label>
              <input
                type="text"
                name={`${platform}_rewarded_ad_unit_id`}
                defaultValue={provider[`${platform}_rewarded_ad_unit_id`] ?? ""}
                placeholder="Not configured"
                autoComplete="off"
                maxLength={64}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white"
              />
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Saving configuration disables the provider and resets SSV verification.
          </p>

          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500"
          >
            Save Provider Configuration
          </button>
        </div>
      </form>
    </>
  )}
</section>

<section className="mt-8 rounded-xl border border-white/10 bg-[#111820] p-6">
  <h2 className="text-lg font-semibold">
    Admin Action History
  </h2>

  <p className="mt-1 mb-6 text-sm text-gray-400">
    Verified reward configuration changes
  </p>

  {auditError ? (
    <p className="text-sm text-red-400">
      Unable to load audit history.
    </p>
  ) : !auditLogs?.length ? (
    <p className="text-sm text-gray-500">
      No configuration changes recorded.
    </p>
  ) : (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-white/10 text-gray-400">
          <tr>
            <th className="p-3">Date (UTC)</th>
            <th className="p-3">Admin ID</th>
            <th className="p-3">Action</th>
            <th className="p-3">Changes</th>
          </tr>
        </thead>

        <tbody>
          {auditLogs.map((log: {
            id: string;
            admin_user_id: string;
            action: string;
            previous_state: Record<string, unknown>;
            new_state: Record<string, unknown>;
            created_at: string;
          }) => {
            const changes = Object.keys(log.new_state).filter(
              (key) =>
                key !== "updated_at" &&
                log.previous_state[key] !== log.new_state[key]
            );
  return (
              <tr key={log.id} className="border-b border-white/5">
                <td className="whitespace-nowrap p-3 text-gray-400">
                  {new Date(log.created_at).toISOString().slice(0, 19).replace("T", " ")}
                </td>

                <td className="p-3 text-xs text-gray-400">
                  {log.admin_user_id}
                </td>

                <td className="p-3 text-emerald-400">
                  Settings Updated
                </td>

                <td className="p-3">
                  {changes.length === 0 ? (
                    <span className="text-gray-500">
                      No values changed
                    </span>
                  ) : (
                    changes.map((key) => (
                      <div key={key} className="mb-1 text-xs">
                        <span className="text-gray-400">
                          {key.replace(/_/g, " ")}:
                        </span>{" "}
                        {String(log.previous_state[key])}
                        {" -> "}
                        <span className="text-emerald-400">
                          {String(log.new_state[key])}
                        </span>
                      </div>
                    ))
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  )}
</section>
    <section className="mt-8 rounded-2xl border border-gray-800 bg-[#111720] p-6">
  <div className="mb-5">
    <h2 className="text-xl font-semibold text-white">
      Failed Reward Reconciliation
    </h2>
    <p className="mt-1 text-sm text-gray-400">
      Unresolved advertisement rewards requiring review.
    </p>
  </div>

  {reconciliationError ? (
    <p className="text-sm text-red-400">
      Unable to load reconciliation queue.
    </p>
  ) : !reconciliationQueue?.length ? (
    <div className="rounded-xl border border-gray-800 bg-[#0b0f14] p-6">
      <p className="font-medium text-emerald-400">
        No unresolved reward cases
      </p>
      <p className="mt-2 text-sm text-gray-500">
        No failed rewards currently require reconciliation.
      </p>
    </div>
  ) : (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-gray-800 text-gray-400">
          <tr>
            <th className="p-3">User ID</th>
            <th className="p-3">Reward Coins</th>
            <th className="p-3">Attempts</th>
            <th className="p-3">Reason</th>
            <th className="p-3">Received (UTC)</th>
            <th className="p-3">Recovery Deadline (UTC)</th>
            <th className="p-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {reconciliationQueue.map((item: {
            callback_id: string;
            user_id: string;
            reward_coins: number;
            processing_attempts: number;
            reconciliation_reason: string;
            last_error: string | null;
            received_at: string;
            recovery_until: string;
          }) => (
            <tr
              key={item.callback_id}
              className="border-b border-gray-800 text-gray-300"
            >
              <td className="p-3 font-mono text-xs">
                {item.user_id}
              </td>
              <td className="p-3 font-semibold text-amber-400">
                {item.reward_coins}
              </td>
              <td className="p-3">
                {item.processing_attempts}
              </td>
              <td className="p-3">
                <p>
                  {item.reconciliation_reason.replace(/_/g, " ")}
                </p>
                {item.last_error && (
                  <p className="mt-1 text-xs text-gray-500">
                    {item.last_error}
                  </p>
                )}
              </td>
              <td className="p-3 whitespace-nowrap">
                {new Date(item.received_at).toISOString()}
              </td>
              <td className="p-3 whitespace-nowrap">
                {new Date(item.recovery_until).toISOString()}
              </td>
              <td className="p-3">
                <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-400">
                  Review Required
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )}

  <p className="mt-5 text-xs text-gray-500">
    Manual reward approval is not enabled.
  </p>
</section>

      <section className="mt-6 rounded-xl border border-white/10 bg-[#111820] p-6">
        <h2 className="mb-6 text-lg font-semibold">
          Daily Reward Statistics (UTC)
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Today's Rewarded Ads",
              value: analyticsError ? "Unavailable" :
                Number(analytics?.today_rewarded_ads ?? 0).toLocaleString()
            },
            {
              label: "Today's Coins Issued",
              value: analyticsError ? "Unavailable" :
                dailyCoins.toLocaleString()
            },
            {
              label: "Today's Unique Users",
              value: analyticsError ? "Unavailable" :
                Number(analytics?.today_unique_users ?? 0).toLocaleString()
            },
            {
              label: "Daily Budget Used",
              value: analyticsError || dailyBudget <= 0
                ? "Unavailable"
                : `${dailyBudgetPercent.toFixed(1)}%`
            }
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-white/10 bg-[#0b0f14] p-4">
              <p className="text-sm text-gray-400">{item.label}</p>
              <p className="mt-3 text-2xl font-bold">{item.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-6">
          <div className="mb-2 flex justify-between text-xs text-gray-400">
            <span>Daily coin budget</span>
            <span>
              {dailyBudget > 0
                ? `${dailyCoins.toLocaleString()} / ${dailyBudget.toLocaleString()} coins`
                : "Budget not configured"}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-gray-800">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${dailyBudgetPercent}%` }}
            />
          </div>
        </div>

        <p className="mt-4 text-xs text-gray-500">
          Statistics use UTC budget dates and verified reward transactions.
        </p>
      </section>
    </main>
  );
}




