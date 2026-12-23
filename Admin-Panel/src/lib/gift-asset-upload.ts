import "server-only";
import { parseVapConfig } from "./vap-config";

import { createClient } from "./supabase/server";
import { requireSuperAdmin } from "./admin-auth";

const MAX_FILE_SIZE = 52428800;

const ASSET_TYPES = {
  thumbnail: {
    "image/png": "thumbnail.png",
    "image/webp": "thumbnail.webp",
  },
  animation: {
    "video/mp4": "animation.mp4",
  },
  audio: {
    "audio/mpeg": "audio.mp3",
    "audio/mp4": "audio.m4a",
    "audio/x-m4a": "audio.m4a",
  },
  config: {
    "application/json": "config.json",
  },
} as const;

export type GiftAssetType = keyof typeof ASSET_TYPES;

export async function uploadGiftAsset(
  giftId: string,
  assetType: GiftAssetType,
  file: File
) {
  await requireSuperAdmin();

  if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(giftId)) {
    throw new Error("Invalid gift ID");
  }

  if (!Object.prototype.hasOwnProperty.call(ASSET_TYPES, assetType)) {
    throw new Error("Invalid asset type");
  }

  if (!file || file.size <= 0 || file.size > MAX_FILE_SIZE) {
    throw new Error("Invalid file size");
  }

  const formats = ASSET_TYPES[assetType] as Record<string, string>;
  const filename = formats[file.type];

  if (!filename) {
    throw new Error("Unsupported file format");
  }

  if (assetType === "config") {
    JSON.parse(await file.text());
  }

  if (assetType === "animation") {
    const config = parseVapConfig(await file.arrayBuffer());

    console.log("[GiftVAPValidation]", {
      giftId,
      width: config.w,
      height: config.h,
      fps: config.fps,
      frames: config.f,
      durationMs: Math.round(config.f / config.fps * 1000),
    });
  }

  const supabase = await createClient();

  const { data: catalog, error: catalogError } =
    await supabase.rpc("admin_get_gift_catalog");

  if (catalogError || !catalog) {
    throw new Error("Unable to verify gift draft");
  }

  const gift = catalog.find(
    (item: {
      gift_id: string;
      asset_source: string;
      enabled: boolean;
      sendable: boolean;
      asset_ready: boolean;
    }) =>
      item.gift_id === giftId &&
      item.asset_source === "remote" &&
      item.enabled === false &&
      item.sendable === false &&
      item.asset_ready === false
  );

  if (!gift) {
    throw new Error("Editable gift draft not found");
  }

  const path = `${giftId}/v${gift.asset_version}/${filename}`;

  const { error } = await supabase.storage
    .from("gift-assets")
    .upload(path, file, {
      contentType: file.type,
      upsert: false,
      cacheControl: "3600",
    });

  if (error) {
    throw new Error(error.message);
  }

  return {
    success: true,
    assetType,
    path,
    assetVersion: gift.asset_version,
  };
}
