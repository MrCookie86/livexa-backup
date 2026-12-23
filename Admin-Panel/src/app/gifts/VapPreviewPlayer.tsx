"use client";

import { useEffect, useRef, useState } from "react";
import type { VapConfig } from "../../lib/vap-config";

type Props = {
  animationUrl: string;
  audioUrl?: string | null;
  config: VapConfig;
};

export default function VapPreviewPlayer({
  animationUrl,
  audioUrl,
  config,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const audio = audioRef.current;

    if (!video || !canvas) return;

    const ctx = canvas.getContext("2d");

    const scratch = document.createElement("canvas");
    scratch.width = config.w;
    scratch.height = config.h;

    const scratchCtx = scratch.getContext("2d", {
      willReadFrequently: true,
    });

    if (!ctx || !scratchCtx) {
      setError("Canvas renderer unavailable");
      return;
    }

    let frame = 0;
    let disposed = false;

    const render = () => {
      if (disposed) return;

      try {
        if (video.readyState >= 2) {
          const [rx, ry, rw, rh] = config.rgbFrame;
          const [ax, ay, aw, ah] = config.aFrame;

          scratchCtx.clearRect(0, 0, config.w, config.h);

          scratchCtx.drawImage(
            video, rx, ry, rw, rh,
            0, 0, config.w, config.h
          );

          const rgb = scratchCtx.getImageData(
            0, 0, config.w, config.h
          );

          scratchCtx.clearRect(0, 0, config.w, config.h);

          scratchCtx.drawImage(
            video, ax, ay, aw, ah,
            0, 0, config.w, config.h
          );

          const alpha = scratchCtx.getImageData(
            0, 0, config.w, config.h
          );

          for (let i = 0; i < rgb.data.length; i += 4) {
            rgb.data[i + 3] = alpha.data[i];
          }

          ctx.putImageData(rgb, 0, 0);
        }

        if (!video.paused && !video.ended) {
          frame = requestAnimationFrame(render);
        }
      } catch {
        video.pause();
        audio?.pause();
        setPlaying(false);
        setError("Unable to render transparent VAP frames");
      }
    };

    const onPlay = () => {
      cancelAnimationFrame(frame);
      setPlaying(true);
      render();
    };

    const onStop = () => {
      cancelAnimationFrame(frame);
      audio?.pause();
      setPlaying(false);
    };

    const onError = () => {
      onStop();
      setError("VAP video could not be loaded");
    };

    video.addEventListener("playing", onPlay);
    video.addEventListener("pause", onStop);
    video.addEventListener("ended", onStop);
    video.addEventListener("error", onError);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      video.removeEventListener("playing", onPlay);
      video.removeEventListener("pause", onStop);
      video.removeEventListener("ended", onStop);
      video.removeEventListener("error", onError);
      video.pause();
      audio?.pause();
    };
  }, [animationUrl, audioUrl, config]);

  const play = async () => {
    const video = videoRef.current;
    const audio = audioRef.current;

    if (!video) return;

    setError("");

    try {
      video.currentTime = 0;

      if (audio) {
        audio.currentTime = 0;
      }

      await Promise.all([
        video.play(),
        audio ? audio.play() : Promise.resolve(),
      ]);
    } catch {
      video.pause();
      audio?.pause();
      setError("Unable to start gift preview");
    }
  };

  const stop = () => {
    videoRef.current?.pause();
    audioRef.current?.pause();
    setPlaying(false);
  };

  return (
    <div className="space-y-4">
      <video
        ref={videoRef}
        crossOrigin="anonymous"
        src={animationUrl}
        muted={Boolean(audioUrl)}
        playsInline
        preload="auto"
        className="hidden"
      />

      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="auto"
        />
      )}

      <div
        className="relative mx-auto overflow-hidden rounded-2xl border border-white/10"
        style={{
          maxWidth: 320,
          aspectRatio: `${config.w}/${config.h}`,
          backgroundColor: "#151e2b",
          backgroundImage:
            "conic-gradient(#263344 25%, #151e2b 0 50%, #263344 0 75%, #151e2b 0)",
          backgroundSize: "24px 24px",
        }}
      >
        <canvas
          ref={canvasRef}
          width={config.w}
          height={config.h}
          className="h-full w-full object-contain"
        />
      </div>

      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={play}
          disabled={playing}
          className="rounded-xl bg-[#39ef92] px-5 py-3 font-semibold text-black disabled:opacity-40"
        >
          Play Gift Preview
        </button>

        <button
          type="button"
          onClick={stop}
          disabled={!playing}
          className="rounded-xl border border-white/10 px-5 py-3 disabled:opacity-40"
        >
          Stop
        </button>
      </div>

      {error && (
        <p className="text-center text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
