// Generates public/icons/*.png — the MT Motors monogram — without any image
// dependencies. Draws the mark into a raw RGBA buffer and encodes a PNG
// (deflate via zlib) so the PWA ships real icons at any size.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const INK = [10, 11, 13];
const INK_2 = [18, 20, 24];
const ACCENT = [200, 164, 106];
const WHITE = [245, 246, 247];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function mix(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Signed distance to a rounded rectangle, in pixels. */
function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function drawIcon(size, { maskable = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const pad = maskable ? 0 : size * 0.09;
  const inner = size - pad * 2;
  const radius = maskable ? size * 0.5 : inner * 0.24;

  // Monogram geometry: "M" and "T" as geometric strokes.
  const stroke = Math.max(2, inner * 0.085);
  const mLeft = size * 0.285;
  const mRight = size * 0.585;
  const top = size * (maskable ? 0.375 : 0.345);
  const bottom = size * (maskable ? 0.625 : 0.655);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let color = INK;
      let alpha = 1;

      if (maskable) {
        // Full-bleed background for the maskable variant.
        color = mix(INK, INK_2, clamp01((px + py) / (size * 1.4)));
      } else {
        const d = sdRoundRect(px, py, size / 2, size / 2, inner / 2, inner / 2, radius);
        alpha = clamp01(0.5 - d);
        const grad = clamp01((px * 0.4 + py) / (size * 1.25));
        color = mix(INK, INK_2, grad);
        // Hairline border in silver.
        const border = Math.abs(d + 1.5) < 1.2 ? clamp01(1.2 - Math.abs(d + 1.5)) : 0;
        if (border > 0) color = mix(color, [90, 96, 104], border * 0.85);
      }

      // M glyph: two verticals + two diagonals.
      let inM = false;
      const vertL = Math.abs(px - mLeft) < stroke / 2 && py > top && py < bottom;
      const vertR = Math.abs(px - mRight) < stroke / 2 && py > top && py < bottom;
      const mid = (mLeft + mRight) / 2;
      const half = (mRight - mLeft) / 2;
      const t = (py - top) / (bottom - top);
      const diagL = t >= 0 && t <= 0.62 && Math.abs(px - (mLeft + half * t * 0.98)) < stroke / 2;
      const diagR = t >= 0 && t <= 0.62 && Math.abs(px - (mRight - half * t * 0.98)) < stroke / 2;
      if (vertL || vertR || diagL || diagR) inM = true;

      // T glyph to the right, accent coloured.
      const tLeft = mRight + inner * 0.075;
      const tRight = tLeft + inner * 0.2;
      const tBar = py > top && py < top + stroke && px > tLeft && px < tRight;
      const tStem = Math.abs(px - (tLeft + tRight) / 2) < stroke / 2 && py > top && py < bottom;

      if (inM) color = WHITE;
      if (tBar || tStem) color = ACCENT;

      const i = (y * size + x) * 4;
      buf[i] = color[0];
      buf[i + 1] = color[1];
      buf[i + 2] = color[2];
      buf[i + 3] = Math.round(alpha * 255);
    }
  }
  return encodePng(size, size, buf);
}

mkdirSync(resolve(root, 'public/icons'), { recursive: true });

const outputs = [
  ['public/icons/icon-192.png', 192, {}],
  ['public/icons/icon-512.png', 512, {}],
  ['public/icons/icon-maskable-512.png', 512, { maskable: true }],
  ['public/icons/apple-touch-icon.png', 180, { maskable: true }],
  ['public/icons/favicon-32.png', 32, {}],
];

for (const [file, size, opts] of outputs) {
  writeFileSync(resolve(root, file), drawIcon(size, opts));
  console.log(`wrote ${file} (${size}x${size})`);
}
