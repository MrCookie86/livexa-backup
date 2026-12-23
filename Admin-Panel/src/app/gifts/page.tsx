import { connection } from "next/server";
import Link from "next/link";
import { Gift, ArrowLeft, Search, Coins, CheckCircle2, Ban, PackageCheck } from "lucide-react";
import { createClient } from "../../lib/supabase/server";
import { requireSuperAdmin } from "../../lib/admin-auth";

export const dynamic = "force-dynamic";

const giftThumbnails: Record<string, string> = {
    "legend-black-tiger":  "/gift-thumbnails/LiveSocial_Black_Tiger_Transparent.png",
    "legend-luxury-yacht":  "/gift-thumbnails/LiveSocial_Luxury_Yacht_Transparent.png",
    "basic-sweet-donut":  "/gift-thumbnails/LiveSocial_Popular_Sweet_Donut.png",
    "basic-sunshine":  "/gift-thumbnails/LiveSocial_Popular_Sunshine.png",
    "basic-cheers":  "/gift-thumbnails/LiveSocial_Popular_Cheers_Premium.png",
    "basic-surprise-box":  "/gift-thumbnails/LiveSocial_Popular_Surprise_Box.png",
    "basic-butterfly":  "/gift-thumbnails/LiveSocial_Popular_Butterfly.png",
    "legend-cosmic-kingdom":  "/gift-thumbnails/LiveSocial_Cosmic_Kingdom_Transparent.png",
    "basic-standard-heart-potion":  "/gift-thumbnails/LiveSocial_Standard_Heart_Potion.png",
    "legend-lion":  "/gift-thumbnails/LiveSocial_Lion_NoGreenHalo_16x9.png",
    "exclusive-space-shuttle":  "/gift-thumbnails/LiveSocial_Space_Shuttle_Transparent.png",
    "basic-baby-fox":  "/gift-thumbnails/LiveSocial_Popular_Baby_Fox.png",
    "basic-heart-balloons":  "/gift-thumbnails/LiveSocial_Popular_Heart_Balloons_Premium.png",
    "exclusive-cheetah":  "/gift-thumbnails/LiveSocial_Cheetah_SinglePlay_Test.png",
    "eagle":  "/gift-thumbnails/LiveSocial_Eagle_Transparent.png",
    "basic-standard-crystal-perfume":  "/gift-thumbnails/LiveSocial_Standard_Crystal_Perfume.png",
    "basic-cute-kitten":  "/gift-thumbnails/LiveSocial_Popular_Cute_Kitten_Premium.png",
    "wolf-moon":  "/gift-thumbnails/LiveSocial_Wolf_Moon_Transparent.png",
    "basic-standard-swan-love":  "/gift-thumbnails/LiveSocial_Standard_Swan_Love.png",
    "basic-standard-royal-roses":  "/gift-thumbnails/LiveSocial_Standard_Royal_Roses.png",
    "basic-happy-duck":  "/gift-thumbnails/LiveSocial_Popular_Happy_Duck.png",
    "exclusive-kitten-leopard":  "/gift-thumbnails/LiveSocial_Kitten_Leopard_Transparent.png",
    "exclusive-falcon":  "/gift-thumbnails/LiveSocial_Falcon_Transparent.png",
    "basic-baby-panda":  "/gift-thumbnails/LiveSocial_Popular_Baby_Panda.png",
    "basic-rose-premium":  "/gift-thumbnails/LiveSocial_Popular_Rose_Premium.png",
    "basic-pink-heart":  "/gift-thumbnails/LiveSocial_Popular_Pink_Heart_Premium.png",
    "basic-standard-royal-cupcake":  "/gift-thumbnails/LiveSocial_Standard_Royal_Cupcake.png",
    "basic-birthday-cupcake":  "/gift-thumbnails/LiveSocial_Popular_Birthday_Cupcake.png",
    "basic-ice-cream":  "/gift-thumbnails/LiveSocial_Popular_Ice_Cream.png",
    "dubai-desert-safari":  "/gift-thumbnails/LiveSocial-Dubai-Desert-Safari.png",
    "basic-standard-royal-headphones":  "/gift-thumbnails/LiveSocial_Standard_Royal_Headphones.png",
    "exclusive-dolphin":  "/gift-thumbnails/LiveSocial_Dolphin_Transparent.png",
    "universe-transparent-test-v1":  "/gift-thumbnails/Universe-Transparent-Test.png",
    "basic-standard-ruby-lantern":  "/gift-thumbnails/LiveSocial_Standard_Ruby_Lantern.png",
    "basic-bunny-heart":  "/gift-thumbnails/LiveSocial_Popular_Bunny_Heart_Premium.png",
    "exclusive-luxury-jets":  "/gift-thumbnails/LiveSocial_Luxury_Jets_Transparent.png",
    "basic-standard-diamond-microphone":  "/gift-thumbnails/LiveSocial_Standard_Diamond_Microphone.png",
    "basic-standard-macaron-tower":  "/gift-thumbnails/LiveSocial_Standard_Macaron_Tower.png",
    "basic-corgi":  "/gift-thumbnails/LiveSocial_Popular_Corgi_Premium.png",
    "bullet-train":  "/gift-thumbnails/LiveSocial_Bullet_Train_Transparent.png",
    "white-snow-lion":  "/gift-thumbnails/White-Snow-Lion-Clean-Top-Line.png",
    "basic-rainbow":  "/gift-thumbnails/LiveSocial_Popular_Rainbow.png",
    "basic-finger-heart":  "/gift-thumbnails/LiveSocial_Popular_Finger_Heart_Premium.png",
    "exclusive-sky-whale":  "/gift-thumbnails/LiveSocial_Sky_Whale_Transparent.png",
    "basic-mini-fireworks":  "/gift-thumbnails/LiveSocial_Popular_Mini_Fireworks_Premium.png",
    "basic-teddy-heart":  "/gift-thumbnails/LiveSocial_Popular_Teddy_Heart_Premium.png",
    "basic-standard-ruby-treasure":  "/gift-thumbnails/LiveSocial_Standard_Ruby_Treasure.png",
    "luxury-villa":  "/gift-thumbnails/LiveSocial_Luxury_Villa_Balanced_Transparent.png",
    "white-arabian-royal":  "/gift-thumbnails/LiveSocial-White-Arabian-Royal-Gift.png",
    "exclusive-royal-kitten":  "/gift-thumbnails/LiveSocial_Royal_Kitten_Transparent.png",
    "unicorn":  "/gift-thumbnails/LiveSocial_White_Unicorn_Transparent.png",
    "exclusive-dragon":  "/gift-thumbnails/LiveSocial_Dragon_Transparent.png",
    "basic-standard-golden-teddy":  "/gift-thumbnails/LiveSocial_Standard_Golden_Teddy.png",
    "exclusive-astronaut-rocket":  "/gift-thumbnails/LiveSocial_Astronaut_Rocket_Transparent.png",
    "supercar-transparent-test-v1":  "/gift-thumbnails/Supercar-Transparent-Test.png",
    "legend-jungle-kingdom":  "/gift-thumbnails/LiveSocial_Jungle_Kingdom_Transparent.png",
    "jet-dubai-green-spill":  "/gift-thumbnails/LiveSocial_Private_Jet_Transparent.png",
    "exclusive-superbike":  "/gift-thumbnails/LiveSocial_Superbike_Transparent.png",
    "basic-standard-crystal-butterfly":  "/gift-thumbnails/LiveSocial_Standard_Crystal_Butterfly.png",
    "legend-desert-falcon":  "/gift-thumbnails/LiveSocial_Desert_Falcon_Transparent.png",
    "atlantis-dubai-romantic":  "/gift-thumbnails/LiveSocial_Atlantis_Dubai_Transparent.png",
    "legend-royal-car":  "/gift-thumbnails/LiveSocial_Royal_Car_Transparent.png"
}
;

type GiftRecord = {
  gift_id: string;
  display_name: string;
  coin_price: number;
  enabled: boolean;
  sendable: boolean;
  asset_ready: boolean;
  updated_at: string;
};

export default async function GiftsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    sort?: string;
  }>;
}) {
  await connection();
  await requireSuperAdmin();

  const params = await searchParams;
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("admin_get_gift_catalog");

  const gifts = (data ?? []) as GiftRecord[];

  const query = (params.q ?? "").trim().toLowerCase();
  const status = params.status ?? "all";
  const sort = params.sort ?? "price-asc";

  const filtered = gifts
    .filter((gift) => {
      const matchesSearch =
        gift.display_name.toLowerCase().includes(query) ||
        gift.gift_id.toLowerCase().includes(query);

      const matchesStatus =
        status === "all" ||
        (status === "enabled" && gift.enabled) ||
        (status === "disabled" && !gift.enabled) ||
        (status === "sendable" && gift.sendable) ||
        (status === "not-ready" && !gift.asset_ready);

      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      if (sort === "price-desc") return b.coin_price - a.coin_price;
      if (sort === "name") return a.display_name.localeCompare(b.display_name);
      return a.coin_price - b.coin_price;
    });

  const stats = [
    { name: "Total Gifts", value: gifts.length, icon: Gift },
    { name: "Enabled Gifts", value: gifts.filter(g => g.enabled).length, icon: CheckCircle2 },
    { name: "Disabled Gifts", value: gifts.filter(g => !g.enabled).length, icon: Ban },
    { name: "Sendable Gifts", value: gifts.filter(g => g.sendable).length, icon: PackageCheck },
  ];

  return (
    <main className="min-h-screen bg-[#090e17] text-white p-8">
      <div className="max-w-[1600px] mx-auto">

        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-[#39ef92] mb-7"
        >
          <ArrowLeft size={17} />
          Back to Dashboard
        </Link>

        <div className="flex items-center gap-4 mb-8">
          <div className="bg-[#16382b] text-[#39ef92] p-4 rounded-2xl">
            <Gift size={30} />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Gift Management</h1>
            <p className="text-gray-400 text-sm mt-1">
              Manage your LIVE gift catalog and availability
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          {stats.map(item => (
            <div
              key={item.name}
              className="bg-[#111823] border border-[#222936] rounded-xl p-6"
            >
              <div className="flex items-center justify-between">
                <span className="text-gray-400 text-sm">{item.name}</span>
                <div className="bg-[#16382b] text-[#39ef92] p-3 rounded-xl">
                  <item.icon size={21} />
                </div>
              </div>
              <div className="text-4xl font-bold mt-4">
                {error ? "Ã¢â‚¬â€" : item.value.toLocaleString()}
              </div>
            </div>
          ))}
        </div>

        <section className="bg-[#111823] border border-[#222936] rounded-xl overflow-hidden">

          <div className="p-6 border-b border-[#222936]">
            <div className="flex items-center justify-between gap-4">
  <h2 className="text-xl font-semibold">Gift Catalog</h2>
  <Link
    href="/gifts/new"
    className="inline-flex items-center gap-2 bg-[#39ef92] text-[#08150e] font-semibold rounded-lg px-5 py-3 text-sm hover:bg-[#65ffa9]"
  >
    <span className="text-xl leading-none">+</span>
    Add New Gift
  </Link>
</div>
            <p className="text-sm text-gray-500 mt-1">
              Real database records
            </p>

            <form method="GET" className="flex flex-wrap items-center gap-3 mt-6">

              <div className="relative flex-1 min-w-[220px]">
                <Search size={18} className="absolute left-3 top-3.5 text-gray-500" />
                <input
                  name="q"
                  defaultValue={params.q ?? ""}
                  placeholder="Search gift name or ID..."
                  className="w-full bg-[#090e17] border border-[#293242] rounded-lg pl-10 pr-4 py-3 text-sm outline-none focus:border-[#39ef92]"
                />
              </div>

              <select
                name="status"
                defaultValue={status}
                className="bg-[#090e17] border border-[#293242] rounded-lg px-4 py-3 text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
                <option value="sendable">Sendable</option>
                <option value="not-ready">Assets Not Ready</option>
              </select>

              <select
                name="sort"
                defaultValue={sort}
                className="bg-[#090e17] border border-[#293242] rounded-lg px-4 py-3 text-sm"
              >
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name">Gift Name</option>
              </select>

              <button
                type="submit"
                className="bg-[#39ef92] text-[#08150e] font-semibold rounded-lg px-6 py-3 text-sm hover:bg-[#65ffa9]"
              >
                Apply Filters
              </button>

              <Link href="/gifts" className="text-sm text-gray-400 px-3">
                Reset
              </Link>
            </form>
          </div>

          {error ? (
            <div className="p-8 text-red-400">
              Unable to load gift catalog.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#0c121c] text-gray-400">
                    <tr>
                      {["Gift Name", "Gift ID", "Coin Price", "Status", "Sendable", "Asset Status", "Actions"].map(label => (
                        <th key={label} className="px-6 py-4 font-medium whitespace-nowrap">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {filtered.map(gift => (
                      <tr
                        key={gift.gift_id}
                        className="border-t border-[#222936] hover:bg-[#151e2b]"
                      >
                        <td className="px-6 py-4 font-semibold whitespace-nowrap">
                          <div className="flex items-center gap-3">
  <div className="w-14 h-14 shrink-0 rounded-xl bg-[#090e17] flex items-center justify-center">
    {giftThumbnails[gift.gift_id] ? (
      <img
        src={giftThumbnails[gift.gift_id]}
        alt={gift.display_name}
        loading="lazy"
        className="w-12 h-12 object-contain"
      />
    ) : (
      <span className="text-[10px] text-gray-500">No image</span>
    )}
  </div>
  <span>{gift.display_name}</span>
</div>
                        </td>

                        <td className="px-6 py-4 text-gray-500 text-xs">
                          {gift.gift_id}
                        </td>

                        <td className="px-6 py-4">
                          <span className="flex items-center gap-2 text-amber-400 font-semibold">
                            <Coins size={16} />
                            {gift.coin_price.toLocaleString()}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                            gift.enabled
                              ? "bg-[#16382b] text-[#39ef92]"
                              : "bg-red-950/50 text-red-400"
                          }`}>
                            {gift.enabled ? "Enabled" : "Disabled"}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <span className={gift.sendable ? "text-[#39ef92]" : "text-gray-500"}>
                            {gift.sendable ? "Yes" : "No"}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <span className={gift.asset_ready ? "text-[#39ef92]" : "text-amber-400"}>
                            {gift.asset_ready ? "Ready" : "Not Ready"}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Link
                            href={`/gifts/${encodeURIComponent(gift.gift_id)}`}
                            className="inline-flex items-center bg-[#16382b] text-[#39ef92] rounded-lg px-4 py-2 text-sm font-semibold hover:bg-[#20543f]"
                          >
                            Manage
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {filtered.length === 0 && (
                  <div className="p-10 text-center text-gray-500">
                    No gifts found.
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-[#222936] text-sm text-gray-500">
                Showing {filtered.length} of {gifts.length} gifts
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
