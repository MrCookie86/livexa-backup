"use client";

import { useState } from "react";
import { ImagePlus, Film, Music, FileJson, UploadCloud } from "lucide-react";

const assets = [
  { id: "thumbnail", name: "Gift Thumbnail", format: "PNG / WebP", accept: ".png,.webp", icon: ImagePlus },
  { id: "animation", name: "VAP Animation", format: "MP4", accept: ".mp4", icon: Film },
  { id: "audio", name: "Gift Audio", format: "MP3 / M4A", accept: ".mp3,.m4a", icon: Music },
  { id: "config", name: "VAP Configuration", format: "JSON", accept: ".json", icon: FileJson },
];

export default function GiftAssetUploader({
  giftId,
}: {
  giftId: string;
}) {
  const [files, setFiles] = useState<Record<string, File>>({});
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [uploaded, setUploaded] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [registered, setRegistered] = useState(false);

  async function uploadAsset(assetType: string) {
    const file = files[assetType];

    if (!file || busy || uploaded[assetType]) return;

    setErrors(prev => ({ ...prev, [assetType]: "" }));

    if (file.size <= 0 || file.size > 52428800) {
      setErrors(prev => ({
        ...prev,
        [assetType]: "Invalid file size. Maximum 50 MB.",
      }));
      return;
    }

    setBusy(assetType);
    setRegistered(false);
    setMessage("");
    setProgress(prev => ({ ...prev, [assetType]: 0 }));

    const body = new FormData();
    body.append("gift_id", giftId);
    body.append("asset_type", assetType);
    body.append("file", file);

    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        xhr.open("POST", "/api/gifts/upload");
        xhr.timeout = 300000;

        xhr.upload.onprogress = event => {
          if (event.lengthComputable) {
            setProgress(prev => ({
              ...prev,
              [assetType]: Math.min(
                99,
                Math.round(event.loaded / event.total * 100)
              ),
            }));
          }
        };

        xhr.onload = () => {
          try {
            const result = JSON.parse(xhr.responseText);

            if (xhr.status >= 200 && xhr.status < 300 && result.success) {
              resolve();
            } else {
              reject(new Error(result.error || "Upload failed"));
            }
          } catch {
            reject(new Error("Invalid upload response"));
          }
        };

        xhr.onerror = () => reject(new Error("Network error"));
        xhr.ontimeout = () => reject(new Error("Upload timed out"));

        xhr.send(body);
      });

      setProgress(prev => ({ ...prev, [assetType]: 100 }));
      setUploaded(prev => ({ ...prev, [assetType]: true }));

    } catch (error) {
      setErrors(prev => ({
        ...prev,
        [assetType]: error instanceof Error ? error.message : "Upload failed",
      }));
    } finally {
      setBusy(null);
    }
  }

  async function registerAssets() {
    if (busy) return;

    setBusy("register");
    setMessage("");

    try {
      const response = await fetch("/api/gifts/register-assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gift_id: giftId }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Registration failed");
      }

      setRegistered(true);
      setMessage("Gift assets registered successfully. Gift remains unpublished.");

    } catch (error) {
      setRegistered(false);
      setMessage(error instanceof Error ? error.message : "Registration failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="bg-[#111823] border border-[#222936] rounded-xl p-7">
      <h2 className="text-xl font-semibold mb-2">Gift Asset Upload</h2>
      <p className="text-gray-400 text-sm mb-6">
        Upload assets for {giftId}. Maximum 50 MB per file.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {assets.map(asset => (
          <div key={asset.id} className="bg-[#090e17] border border-[#293242] rounded-xl p-5">

            <div className="flex items-center gap-3 mb-5">
              <div className="bg-[#16382b] text-[#39ef92] p-3 rounded-xl">
                <asset.icon size={24} />
              </div>
              <div>
                <h3 className="font-semibold">{asset.name}</h3>
                <p className="text-gray-500 text-xs">{asset.format}</p>
              </div>
            </div>

            <input
              type="file"
              accept={asset.accept}
              disabled={!!busy || uploaded[asset.id]}
              onChange={event => {
                const file = event.target.files?.[0];

                setFiles(prev => {
                  const next = { ...prev };
                  if (file) next[asset.id] = file;
                  else delete next[asset.id];
                  return next;
                });
              }}
              className="w-full text-sm text-gray-400 file:mr-3 file:border-0 file:rounded-lg file:bg-[#16382b] file:text-[#39ef92] file:px-3 file:py-2"
            />

            <div className="h-2 bg-[#222936] rounded-full mt-5 overflow-hidden">
              <div
                className="h-full bg-[#39ef92] transition-all"
                style={{ width: `${progress[asset.id] || 0}%` }}
              />
            </div>

            <div className="flex items-center justify-between mt-4">
              <span className="text-sm text-gray-400">
                {uploaded[asset.id]
                  ? "Uploaded successfully"
                  : busy === asset.id && progress[asset.id] === 99
                    ? "Processing..."
                    : `${progress[asset.id] || 0}%`}
              </span>

              <button
                type="button"
                disabled={!files[asset.id] || !!busy || uploaded[asset.id]}
                onClick={() => uploadAsset(asset.id)}
                className="flex items-center gap-2 bg-[#16382b] text-[#39ef92] rounded-lg px-4 py-2 text-sm disabled:opacity-40"
              >
                <UploadCloud size={16} />
                {uploaded[asset.id] ? "Uploaded" : "Upload"}
              </button>
            </div>

            {errors[asset.id] && (
              <p className="text-red-400 text-xs mt-3">
                {errors[asset.id]}
              </p>
            )}
          </div>
        ))}
      </div>

      {message && (
        <p className={`mt-5 text-sm ${registered ? "text-[#39ef92]" : "text-red-400"}`}>
          {message}
        </p>
      )}

      <div className="flex justify-end mt-6">
        <button
          type="button"
          disabled={!!busy || registered}
          onClick={registerAssets}
          className="bg-[#39ef92] text-[#08150e] font-semibold rounded-lg px-6 py-3 text-sm disabled:opacity-40"
        >
          {busy === "register" ? "Registering..." : "Register Gift Assets"}
        </button>
      </div>
    </section>
  );
}
