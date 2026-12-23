import { connection } from "next/server";
import { createGiftDraft } from "./actions";
import Link from "next/link";
import { ArrowLeft, Gift, ImagePlus, Film, Music, FileJson } from "lucide-react";
import { requireSuperAdmin } from "../../../lib/admin-auth";

export const dynamic = "force-dynamic";

const fieldClass =
  "w-full bg-[#090e17] border border-[#293242] rounded-lg px-4 py-3 text-sm outline-none focus:border-[#39ef92]";

export default async function NewGiftPage() {
  await connection();
  await requireSuperAdmin();

  const assets = [
    { name: "Gift Thumbnail", format: "PNG / WebP", accept: ".png,.webp", field: "thumbnail", icon: ImagePlus },
    { name: "VAP Animation", format: "MP4", accept: ".mp4", field: "animation", icon: Film },
    { name: "Gift Audio", format: "MP3 / M4A", accept: ".mp3,.m4a", field: "audio", icon: Music },
    { name: "VAP Configuration", format: "JSON (if required)", accept: ".json", field: "config", icon: FileJson },
  ];

  return (
    <main className="min-h-screen bg-[#090e17] text-white p-8">
      <div className="max-w-[1200px] mx-auto">

        <Link href="/gifts" className="inline-flex items-center gap-2 text-gray-400 hover:text-[#39ef92] text-sm mb-7">
          <ArrowLeft size={18} />
          Back to Gift Management
        </Link>

        <div className="flex items-center gap-4 mb-8">
          <div className="bg-[#16382b] text-[#39ef92] p-4 rounded-2xl">
            <Gift size={30} />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Add New Gift</h1>
            <p className="text-gray-400 text-sm mt-1">
              Create and configure a new LIVE gift
            </p>
          </div>
        </div>

        <form action={createGiftDraft}>
<section className="bg-[#111823] border border-[#222936] rounded-xl p-7 mb-6">
          <h2 className="text-xl font-semibold mb-6">Gift Information</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            <label className="space-y-2">
              <span className="text-sm text-gray-300">Gift Name</span>
              <input name="display_name" placeholder="Enter gift name" className={fieldClass} required />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-gray-300">Gift ID</span>
              <input name="gift_id" placeholder="unique-gift-id" className={fieldClass} required />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-gray-300">Category</span>
              <select name="category" className={fieldClass}>
                {["Popular", "Standard", "Luxury", "Love", "Special", "Exclusive", "Legend"].map(item => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="space-y-2">
              <span className="text-sm text-gray-300">Rarity</span>
              <select name="rarity" className={fieldClass}>
                {["Common", "Rare", "Epic", "Legendary"].map(item => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="space-y-2">
              <span className="text-sm text-gray-300">Coin Price</span>
              <input name="coin_price" type="number" min="1" step="1" placeholder="Enter coin price" className={fieldClass} required />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-gray-300">Duration (milliseconds)</span>
              <input name="duration_ms" type="number" min="1" step="1" placeholder="8000 = 8 seconds" className={fieldClass} required />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-gray-300">Display Order</span>
              <input name="display_order" type="number" min="0" defaultValue="0" className={fieldClass} />
            </label>

          </div>
        </section>

        <section className="bg-[#111823] border border-[#222936] rounded-xl p-7 mb-6">
          <h2 className="text-xl font-semibold mb-2">Gift Assets</h2>
          <p className="text-gray-500 text-sm mb-6">
            Maximum 50 MB per file
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {assets.map(asset => (
              <label key={asset.field} className="bg-[#090e17] border border-dashed border-[#354153] rounded-xl p-6">
                <div className="flex items-center gap-4 mb-5">
                  <div className="bg-[#16382b] text-[#39ef92] p-3 rounded-xl">
                    <asset.icon size={25} />
                  </div>
                  <div>
                    <h3 className="font-semibold">{asset.name}</h3>
                    <p className="text-gray-500 text-xs mt-1">{asset.format}</p>
                  </div>
                </div>

                <input
                  type="file" disabled
                  name={asset.field}
                  accept={asset.accept}
                  className="w-full text-sm text-gray-400 file:mr-4 file:rounded-lg file:border-0 file:bg-[#16382b] file:text-[#39ef92] file:px-4 file:py-2 file:cursor-pointer"
                />
              </label>
            ))}
          </div>
        </section>

        <section className="bg-[#111823] border border-[#222936] rounded-xl p-7">
          <h2 className="text-xl font-semibold mb-2">Gift Preview & Publishing</h2>

          <p className="text-amber-400 text-sm mb-6">
            Asset validation and publishing are not connected yet.
          </p>

          <div className="flex flex-wrap justify-end gap-3">
            <Link href="/gifts" className="border border-[#293242] rounded-lg px-6 py-3 text-sm">
              Cancel
            </Link>

            <button disabled className="bg-[#222936] text-gray-500 rounded-lg px-6 py-3 text-sm cursor-not-allowed">
              Preview Gift
            </button>

            <button type="submit" className="bg-[#16382b] text-[#39ef92] rounded-lg px-6 py-3 text-sm font-semibold hover:bg-[#20543f]">
              Save as Draft
            </button>

            <button disabled className="bg-[#16382b] text-[#39ef92]/40 rounded-lg px-6 py-3 text-sm cursor-not-allowed">
              Publish Gift
            </button>
          </div>
        </section>

        </form>
      </div>
    </main>
  );
}
