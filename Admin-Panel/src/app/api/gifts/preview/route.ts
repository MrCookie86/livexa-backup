import { NextRequest, NextResponse } from "next/server";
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
    const { supabase } = access;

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
      throw new Error("Unable to read gift catalog");
    }

    const gift = gifts?.find(
      (item: { gift_id: string }) => item.gift_id === giftId
    );

    if (
      !gift ||
      gift.asset_source !== "remote" ||
      !gift.thumbnail_url ||
      !gift.animation_url
    ) {
      return NextResponse.json(
        { error: "Registered gift assets not found" },
        { status: 404 }
      );
    }

    const storage = supabase.storage.from("gift-assets");

    const { data: animation, error: downloadError } =
      await storage.download(gift.animation_url);

    if (downloadError || !animation) {
      throw new Error("Unable to download VAP animation");
    }

    let config;

    try {
      config = parseVapConfig(await animation.arrayBuffer());
    } catch {
      return NextResponse.json(
        { error: "Invalid or unsupported VAP animation" },
        { status: 422 }
      );
    }

    const sign = async (path: string | null) => {
      if (!path) return null;

      const { data, error } =
        await storage.createSignedUrl(path, 300);

      if (error || !data?.signedUrl) {
        throw new Error("Unable to authorize preview asset");
      }

      return data.signedUrl;
    };

    const [thumbnailUrl, animationUrl, audioUrl] =
      await Promise.all([
        sign(gift.thumbnail_url),
        sign(gift.animation_url),
        sign(gift.audio_url),
      ]);

    return NextResponse.json(
      {
        success: true,
        giftId,
        thumbnailUrl,
        animationUrl,
        audioUrl,
        config,
        durationMs: Math.round(config.f / config.fps * 1000),
        expiresIn: 300,
      },
      {
        headers: { "Cache-Control": "private, no-store" },
      }
    );

  } catch (error) {
    console.error("[GiftPreview]", error);

    return NextResponse.json(
      { error: "Unable to prepare gift preview" },
      { status: 500 }
    );
  }
}
