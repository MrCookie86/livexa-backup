import GiftPublishPanel from "../GiftPublishPanel";
import GiftPreviewPanel from "../GiftPreviewPanel";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Gift, Coins } from "lucide-react";
import { createClient } from "../../../lib/supabase/server";
import { requireSuperAdmin } from "../../../lib/admin-auth";
import GiftAssetUploader from "../GiftAssetUploader";

export const dynamic = "force-dynamic";

type GiftRecord = {
  gift_id: string;
  display_name: string;
  coin_price: number;
  category: string | null;
  rarity: string | null;
  duration_ms: number | null;
  asset_source: string;
  asset_version: number;
  enabled: boolean;
  sendable: boolean;
  asset_ready: boolean;
};

export default async function GiftDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  await requireSuperAdmin();

  const { id } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "admin_get_gift_catalog"
  );

  if (error) {
    throw new Error("Unable to load gift catalog");
  }

  const gift = (data as GiftRecord[] | null)?.find(
    item => item.gift_id === id
  );

  if (!gift) notFound();

  const editable =
    gift.asset_source === "remote" &&
    !gift.enabled &&
    !gift.sendable &&
    !gift.asset_ready;

  return (
    <main className="min-h-screen bg-[#090e17] text-white p-8">
      <div className="max-w-[1200px] mx-auto">

        <Link
          href="/gifts"
          className="inline-flex items-center gap-2 text-gray-400 hover:text-[#39ef92] text-sm mb-7"
        >
          <ArrowLeft size={18} />
          Back to Gift Management
        </Link>

        <div className="flex items-center gap-4 mb-8">
          <div className="bg-[#16382b] text-[#39ef92] p-4 rounded-2xl">
            <Gift size={32} />
          </div>

          <div>
            <h1 className="text-3xl font-bold">
              {gift.display_name}
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              {gift.gift_id}
            </p>
          </div>

          <span className="ml-auto bg-[#222936] text-gray-300 rounded-lg px-4 py-2 text-sm">
            {gift.enabled ? "Enabled" : editable ? "Draft" : "Disabled"}
          </span>
        </div>

        <section className="bg-[#111823] border border-[#222936] rounded-xl p-7 mb-6">
          <h2 className="text-xl font-semibold mb-6">
            Gift Information
          </h2>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">

            <div>
              <p className="text-gray-500 text-xs mb-2">Coin Price</p>
              <div className="flex items-center gap-2 text-[#39ef92] font-semibold">
                <Coins size={18} />
                {gift.coin_price.toLocaleString()}
              </div>
            </div>

            <div>
              <p className="text-gray-500 text-xs mb-2">Category</p>
              <p>{gift.category ?? "Not configured"}</p>
            </div>

            <div>
              <p className="text-gray-500 text-xs mb-2">Rarity</p>
              <p>{gift.rarity ?? "Not configured"}</p>
            </div>

            <div>
              <p className="text-gray-500 text-xs mb-2">Duration</p>
              <p>{gift.duration_ms ? `${gift.duration_ms / 1000}s` : "Not configured"}</p>
            </div>

            <div>
              <p className="text-gray-500 text-xs mb-2">Asset Source</p>
              <p>{gift.asset_source}</p>
            </div>

            <div>
              <p className="text-gray-500 text-xs mb-2">Asset Version</p>
              <p>V{gift.asset_version}</p>
            </div>

            <div>
              <p className="text-gray-500 text-xs mb-2">Sendable</p>
              <p>{gift.sendable ? "Yes" : "No"}</p>
            </div>

            <div>
              <p className="text-gray-500 text-xs mb-2">Asset Status</p>
              <p>{gift.asset_ready ? "Ready" : "Not Ready"}</p>
            </div>

          </div>
        </section>

        {editable ? (
          <>
  <GiftAssetUploader giftId={gift.gift_id} />
  <GiftPreviewPanel giftId={gift.gift_id} />
  <GiftPublishPanel
    giftId={gift.gift_id}
    giftName={gift.display_name}
    coinPrice={gift.coin_price}
  />
</>
        ) : (
          <section className="bg-[#111823] border border-[#222936] rounded-xl p-7">
            <p className="text-gray-400">
              Asset editing is not available for this gift.
            </p>
          </section>
        )}

      </div>
    </main>
  );
}


