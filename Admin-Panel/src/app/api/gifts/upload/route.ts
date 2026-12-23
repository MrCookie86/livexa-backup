import { NextRequest, NextResponse } from "next/server";
import { getAdminAccess } from "../../../../lib/admin-auth";
import { uploadGiftAsset } from "../../../../lib/gift-asset-upload";
import type { GiftAssetType } from "../../../../lib/gift-asset-upload";



export async function POST(request: NextRequest) {
  try {
    const access = await getAdminAccess();
    if (access.status !== "ok") {
      return NextResponse.json(
        { error: "Admin authentication and MFA required" },
        { status: access.status === "unauthorized" ? 401 : 403,
          headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const origin = request.headers.get("origin");

    if (!process.env.LIVEXA_ADMIN_ORIGIN || origin !== process.env.LIVEXA_ADMIN_ORIGIN) {
      return NextResponse.json(
        { error: "Invalid request origin" },
        { status: 403 }
      );
    }

    const contentLength = Number(
      request.headers.get("content-length")
    );

    if (
      !Number.isSafeInteger(contentLength) ||
      contentLength <= 0 ||
      contentLength > 53477376
    ) {
      return NextResponse.json(
        { error: "Invalid upload size" },
        { status: 413 }
      );
    }

    const formData = await request.formData();

    const giftId = String(formData.get("gift_id") ?? "");
    const assetType = String(formData.get("asset_type") ?? "");
    const file = formData.get("file");

    if (
      !(file instanceof File) ||
      !["thumbnail", "animation", "audio", "config"].includes(assetType)
    ) {
      return NextResponse.json(
        { error: "Invalid asset request" },
        { status: 400 }
      );
    }

    const result = await uploadGiftAsset(
      giftId,
      assetType as GiftAssetType,
      file
    );

    return NextResponse.json(result);

  } catch (error) {
    console.error("[GiftUpload]", error);

    return NextResponse.json(
      { error: "Gift asset upload failed" },
      { status: 400 }
    );
  }
}
