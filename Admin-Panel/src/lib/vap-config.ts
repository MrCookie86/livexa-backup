export type VapFrame = [number, number, number, number];

export type VapConfig = {
  v: number;
  f: number;
  w: number;
  h: number;
  fps: number;
  videoW: number;
  videoH: number;
  aFrame: VapFrame;
  rgbFrame: VapFrame;
  isVapx: number;
};

export function parseVapConfig(buffer: ArrayBuffer): VapConfig {
  const view = new DataView(buffer);
  const decoder = new TextDecoder();
  let offset = 0;

  while (offset + 8 <= buffer.byteLength) {
    let size = view.getUint32(offset);
    let headerSize = 8;

    const type = decoder.decode(
      new Uint8Array(buffer, offset + 4, 4)
    );

    if (size === 1) {
      if (offset + 16 > buffer.byteLength) {
        throw new Error("Invalid MP4 box");
      }

      size = Number(view.getBigUint64(offset + 8));
      headerSize = 16;
    } else if (size === 0) {
      size = buffer.byteLength - offset;
    }

    if (
      !Number.isSafeInteger(size) ||
      size < headerSize ||
      offset + size > buffer.byteLength
    ) {
      throw new Error("Invalid MP4 structure");
    }

    if (type === "vapc") {
      const raw = decoder.decode(
        new Uint8Array(
          buffer,
          offset + headerSize,
          size - headerSize
        )
      );

      const info = JSON.parse(raw)?.info;

      if (!info || info.v !== 2) {
        throw new Error("Unsupported VAP configuration");
      }

      const positive = (n: unknown) =>
        typeof n === "number" &&
        Number.isSafeInteger(n) &&
        n > 0;

      if (
        ![
          info.f, info.w, info.h,
          info.fps, info.videoW, info.videoH
        ].every(positive)
      ) {
        throw new Error("Invalid VAP dimensions or timing");
      }

      const validFrame = (frame: unknown) =>
        Array.isArray(frame) &&
        frame.length === 4 &&
        frame.every(Number.isSafeInteger) &&
        frame[0] >= 0 &&
        frame[1] >= 0 &&
        frame[2] > 0 &&
        frame[3] > 0 &&
        frame[0] + frame[2] <= info.videoW &&
        frame[1] + frame[3] <= info.videoH;

      if (
        !validFrame(info.aFrame) ||
        !validFrame(info.rgbFrame)
      ) {
        throw new Error("Invalid RGB or Alpha frame");
      }

      if (info.isVapx !== 0) {
        throw new Error("Advanced VAP effects not supported");
      }

      return info as VapConfig;
    }

    offset += size;
  }

  throw new Error("Embedded VAP configuration not found");
}
