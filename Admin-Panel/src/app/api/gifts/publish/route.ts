import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { getAdminAccess } from "../../../../lib/admin-auth";
import { parseVapConfig } from "../../../../lib/vap-config";

export async function POST(request: NextRequest) {
  try {
    if (!process.env.LIVEXA_ADMIN_ORIGIN || request.headers.get("origin") !== process.env.LIVEXA_ADMIN_ORIGIN) {
      return NextResponse.json(
        { error: "Invalid request origin" },
        { status: 403 }
      );
    }

    const access = await getAdminAccess();
    if (access.status !== "ok") {
      return NextResponse.json(
        { error: "Admin authentication and MFA required" },
        { status: access.status === "unauthorized" ? 401 : 403,
          headers: { "Cache-Control": "private, no-store" } }
      );
    }
    const { supabase, user } = access;

    const body = await request.json();
    const giftId = body?.gift_id;

    if (
      typeof giftId !== "string" ||
      !/^[a-z0-9][a-z0-9-]{2,79}$/.test(giftId)
    ) {
      return NextResponse.json(
        { error: "Invalid gift ID" },
        { status: 400 }
      );
    }

    const { data: gifts, error: catalogError } =
      await supabase.rpc("admin_get_gift_catalog");

    if (catalogError) {
      throw new Error("Catalog unavailable");
    }

    const gift = gifts?.find(
      (item: { gift_id: string }) => item.gift_id === giftId
    );

    if (
      !gift ||
      gift.asset_source !== "remote" ||
      gift.enabled ||
      gift.sendable ||
      gift.asset_ready ||
      !gift.thumbnail_url ||
      !gift.animation_url
    ) {
      return NextResponse.json(
        { error: "Registered draft gift required" },
        { status: 409 }
      );
    }

    const { data: animation, error: downloadError } =
      await supabase.storage
        .from("gift-assets")
        .download(gift.animation_url);

    if (downloadError || !animation) {
      throw new Error("Animation unavailable");
    }

    let durationMs: number;

    try {
      const config = parseVapConfig(
        await animation.arrayBuffer()
      );

      durationMs = Math.round(
        config.f / config.fps * 1000
      );

      if (
        !Number.isSafeInteger(durationMs) ||
        durationMs <= 0 ||
        Math.abs(durationMs - gift.duration_ms) > 100
      ) {
        throw new Error("Duration mismatch");
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid VAP animation or duration mismatch" },
        { status: 422 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key) {
      throw new Error("Publishing credentials unavailable");
    }

    const service = createServiceClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data, error } = await service.rpc(
      "server_publish_validated_gift",
      {
        p_gift_id: giftId,
        p_admin_id: user.id,
        p_asset_version: gift.asset_version,
        p_animation_url: gift.animation_url,
        p_duration_ms: gift.duration_ms,
        p_updated_at: gift.updated_at,
      }
    );

    if (error || !data?.success) {
      console.error("[GiftPublish]", error?.code);
      return NextResponse.json(
        { error: "Publishing rejected" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        giftId,
        durationMs,
        status: "published",
      },
      {
        headers: { "Cache-Control": "private, no-store" },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to publish gift" },
      { status: 500 }
    );
  }
}

