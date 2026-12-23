"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "../../../lib/supabase/server";
import { requireSuperAdmin } from "../../../lib/admin-auth";

export async function createGiftDraft(formData: FormData) {
  await requireSuperAdmin();

  const giftId = String(formData.get("gift_id") ?? "").trim();
  const displayName = String(formData.get("display_name") ?? "").trim();
  const category = String(formData.get("category") ?? "");
  const rarity = String(formData.get("rarity") ?? "");
  const coinPrice = Number(formData.get("coin_price"));
  const durationMs = Number(formData.get("duration_ms"));
  const displayOrder = Number(formData.get("display_order") ?? 0);

  const validInteger = (value: number, minimum: number) =>
    Number.isInteger(value) &&
    value >= minimum &&
    value <= 2147483647;

  if (
    !/^[a-z0-9][a-z0-9-]{2,79}$/.test(giftId) ||
    displayName.length < 2 ||
    displayName.length > 80 ||
    !["Popular", "Standard", "Luxury", "Love", "Special", "Exclusive", "Legend"].includes(category) ||
    !["Common", "Rare", "Epic", "Legendary"].includes(rarity) ||
    !validInteger(coinPrice, 1) ||
    !validInteger(durationMs, 1) ||
    !validInteger(displayOrder, 0)
  ) {
    redirect("/gifts/new?result=invalid");
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "admin_create_gift_draft",
    {
      p_gift_id: giftId,
      p_display_name: displayName,
      p_category: category,
      p_rarity: rarity,
      p_coin_price: coinPrice,
      p_duration_ms: durationMs,
      p_display_order: displayOrder,
    }
  );

  if (error || !data?.success) {
    console.error("[GiftDraft]", error?.message);

    if (error?.code === "23505") {
      redirect("/gifts/new?result=duplicate");
    }

    redirect("/gifts/new?result=failed");
  }

  revalidatePath("/gifts");

  redirect("/gifts?result=draft-created");
}
