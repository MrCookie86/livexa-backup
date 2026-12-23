"use client";

import { useState } from "react";
import { PlayCircle } from "lucide-react";
import VapPreviewPlayer from "./VapPreviewPlayer";
import type { VapConfig } from "../../lib/vap-config";

type PreviewData = {
  thumbnailUrl: string;
  animationUrl: string;
  audioUrl: string | null;
  config: VapConfig;
  durationMs: number;
};

export default function GiftPreviewPanel({
  giftId,
}: {
  giftId: string;
}) {
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadPreview = async () => {
    setLoading(true);
    setError("");
    setPreview(null);

    try {
      const response = await fetch("/api/gifts/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gift_id: giftId }),
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Preview unavailable");
      }

      setPreview(data);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Preview failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mt-6 space-y-5 rounded-2xl border border-white/10 bg-[#111823] p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Gift Preview</h2>
          <p className="mt-1 text-sm text-slate-400">
            Preview registered assets before publishing.
          </p>
        </div>

        <button
          type="button"
          onClick={loadPreview}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl bg-[#39ef92] px-5 py-3 font-semibold text-black disabled:opacity-50"
        >
          <PlayCircle size={18} />
          {loading ? "Preparing..." : "Preview Gift"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {preview && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <img
              src={preview.thumbnailUrl}
              alt="Gift thumbnail"
              className="h-28 w-28 rounded-xl border border-white/10 object-contain"
            />

            <div className="space-y-3 rounded-xl bg-black/20 p-4 text-sm">
              <p>VAP Version: {preview.config.v}</p>
              <p>Resolution: {preview.config.w} x {preview.config.h}</p>
              <p>Frame Rate: {preview.config.fps} FPS</p>
              <p>Frames: {preview.config.f}</p>
              <p>Duration: {(preview.durationMs / 1000).toFixed(2)}s</p>
              <p>Audio: {preview.audioUrl ? "Available" : "Not uploaded"}</p>
              <p className="text-[#39ef92]">
                VAP configuration validated
              </p>
            </div>
          </div>

          <VapPreviewPlayer
            animationUrl={preview.animationUrl}
            audioUrl={preview.audioUrl}
            config={preview.config}
          />
        </div>
      )}
    </section>
  );
}
