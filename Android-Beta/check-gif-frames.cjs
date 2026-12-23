const fs = require("fs");

for (const file of [
  "assets/LiveSocial-Universe-9x16-Full.gif",
  "assets/unicorn-uploaded.gif"
]) {
  const b = fs.readFileSync(file);
  if (b.toString("ascii", 0, 3) !== "GIF") {
    console.log(file, "INVALID GIF HEADER");
    continue;
  }

  let p = 13, frames = 0, delays = [], gceDelay = null;
  const packed = b[10];

  if (packed & 128) p += 3 * (1 << ((packed & 7) + 1));

  while (p < b.length) {
    const block = b[p++];

    if (block === 0x3B) break;

    if (block === 0x21) {
      const label = b[p++];

      if (label === 0xF9) {
        const size = b[p++];
        if (size >= 4) {
          gceDelay = b[p + 1] | (b[p + 2] << 8);
        }
        p += size;
        p++;
      } else {
        while (p < b.length) {
          const n = b[p++];
          if (n === 0) break;
          p += n;
        }
      }
    } else if (block === 0x2C) {
      const imagePacked = b[p + 8];
      p += 9;

      if (imagePacked & 128) {
        p += 3 * (1 << ((imagePacked & 7) + 1));
      }

      p++;
      while (p < b.length) {
        const n = b[p++];
        if (n === 0) break;
        p += n;
      }

      frames++;
      if (gceDelay !== null) delays.push(gceDelay);
      gceDelay = null;
    } else {
      console.log(file, "UNKNOWN BLOCK", block, "at", p - 1);
      break;
    }
  }

  console.log(file, {
    dimensions: `${b.readUInt16LE(6)}x${b.readUInt16LE(8)}`,
    frames,
    frameDelaysFound: delays.length,
    totalDelaySeconds: (delays.reduce((a, n) => a + n, 0) / 100).toFixed(2)
  });
}
