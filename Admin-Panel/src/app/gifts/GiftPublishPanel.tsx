"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Rocket, ShieldCheck, Loader2 } from "lucide-react";

export default function GiftPublishPanel({
  giftId,
  giftName,
  coinPrice,
}: {
  giftId: string;
  giftName: string;
  coinPrice: number;
}) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [published, setPublished] = useState(false);

  async function publish() {
    if (busy || published) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/gifts/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gift_id: giftId }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Publishing failed");
      }

      setPublished(true);
      setConfirm(false);
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Publishing failed"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-[#111823] border border-[#222936] rounded-xl p-7 mt-6">
      <div className="flex items-center gap-3 mb-4">
        <ShieldCheck className="text-[#39ef92]" size={25} />
        <h2 className="text-xl font-semibold">
          Gift Publishing
        </h2>
      </div>

      <p className="text-gray-400 text-sm mb-5">
        Publish this gift to make it available in the live gift catalog.
        Server-side validation is required.
      </p>

      <button
        disabled={busy || published}
        onClick={() => {
          setError("");
          setConfirm(true);
        }}
        className="flex items-center gap-2 bg-[#39ef92] text-black font-semibold px-5 py-3 rounded-xl disabled:opacity-50"
      >
        <Rocket size={18} />
        {published ? "Published" : "Publish Gift"}
      </button>

      {confirm && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-5">
          <div role="dialog" aria-modal="true" className="bg-[#111823] border border-[#303a48] rounded-2xl p-7 w-full max-w-md">
            <h3 className="text-xl font-bold mb-4">
              Confirm Gift Publishing
            </h3>

            <div className="bg-[#090e17] rounded-xl p-4 mb-4">
              <p className="font-semibold">{giftName}</p>
              <p className="text-[#39ef92] mt-2">
                {coinPrice.toLocaleString()} Coins
              </p>
            </div>

            <p className="text-gray-400 text-sm mb-5">
              This gift will become available to eligible app users
              after successful server validation.
            </p>

            {error && (
              <p className="text-red-400 text-sm mb-4">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-3">
              <button
                disabled={busy}
                onClick={() => setConfirm(false)}
                className="px-4 py-3 rounded-lg bg-[#222936] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                disabled={busy}
                onClick={publish}
                className="flex items-center gap-2 px-4 py-3 rounded-lg bg-[#39ef92] text-black font-semibold disabled:opacity-50"
              >
                {busy && <Loader2 size={18} className="animate-spin" />}
                {busy ? "Validating..." : "Confirm Publish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
