"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { createClient } from "@/lib/supabase/server";

export async function updateRewardedAdSettings(
  formData: FormData
) {
  await requireSuperAdmin();

  const readInteger = (
    name: string,
    min: number,
    max: number
  ) => {
    const raw = formData.get(name);

    if (
      typeof raw !== "string" ||
      !/^\d+$/.test(raw)
    ) {
      throw new Error("Invalid reward configuration");
    }

    const value = Number(raw);

    if (
      !Number.isSafeInteger(value) ||
      value < min ||
      value > max
    ) {
      throw new Error("Invalid reward configuration");
    }

    return value;
  };

  let payload;

  try {
    payload = {
      p_enabled: formData.get("enabled") === "on",
      p_home_enabled:
        formData.get("home_enabled") === "on",
      p_solo_live_enabled:
        formData.get("solo_live_enabled") === "on",
      p_multi_guest_enabled:
        formData.get("multi_guest_enabled") === "on",
      p_pk_battle_enabled:
        formData.get("pk_battle_enabled") === "on",

      p_coins_per_ad:
        readInteger("coins_per_ad", 1, 10000),

      p_daily_ad_limit:
        readInteger("daily_ad_limit", 1, 100),

      p_cooldown_seconds:
        readInteger("cooldown_seconds", 0, 86400),

      p_daily_coin_budget:
        readInteger("daily_coin_budget", 0, 1000000000),

      p_minimum_account_age_days:
        readInteger("minimum_account_age_days", 0, 3650),
    };

    if (
      payload.p_enabled &&
      payload.p_daily_coin_budget < payload.p_coins_per_ad
    ) {
      throw new Error("Insufficient daily reward budget");
    }
  } catch {
    redirect("/rewarded-ads?result=invalid-settings");
  }

  const supabase = await createClient();

  const { error } = await supabase.rpc(
    "admin_update_rewarded_ad_settings",
    payload
  );

  if (error) {
    redirect("/rewarded-ads?result=save-failed");
  }

  revalidatePath("/rewarded-ads");

  redirect("/rewarded-ads?result=saved");
}


export async function updateRewardedAdProviderSettings(
  formData: FormData
) {
  await requireSuperAdmin();

  const readId = (name: string) => {
    const value = formData.get(name);

    if (typeof value !== "string") {
      return null;
    }

    return value.trim() || null;
  };

  const supabase = await createClient();

  const { error } = await supabase.rpc(
    "admin_update_rewarded_ad_provider_settings",
    {
      p_android_app_id: readId("android_app_id"),
      p_android_rewarded_ad_unit_id:
        readId("android_rewarded_ad_unit_id"),
      p_ios_app_id: readId("ios_app_id"),
      p_ios_rewarded_ad_unit_id:
        readId("ios_rewarded_ad_unit_id"),
    }
  );

  if (error) {
    redirect("/rewarded-ads?result=provider-save-failed");
  }

  revalidatePath("/rewarded-ads");

  redirect("/rewarded-ads?result=provider-saved");
}
