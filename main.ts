// Melody in Frame — make.fun entry (v3, dependency-free)
// Competition: u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2
//
// The two earlier entries failed in the grading sandbox: it has no
// Pillow and no system fonts, so a PIL renderer exits at import.
// This version renders the same programme-card design with nothing
// but Node's standard library: a hand-built raster canvas, a stroke
// font drawn from polylines, and a PNG written via node:zlib.
//
// The card: eight note tiles for the SYMPHONY Prelude melody of
// kiowayyy.ai (A5 E4 A5 C4 D4 G5 A4 D5), a staff strip, and the
// Melody No. — Prelude Pass #550 — in a gold seal.
// Output: /output/entry.png (1024x768, deterministic, no network).

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

// ---------------------------------------------------------------- canvas
const W = 1024;
const H = 768;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const PAPER: RGB = [246, 239, 221];
const INK: RGB = [29, 39, 53];
const INK_SOFT: RGB = [84, 96, 112];
const GOLD: RGB = [166, 124, 44];
const GOLD_PALE: RGB = [243, 229, 195];
const TILE_LIGHT: RGB = [255, 253, 246];
const LINE: RGB = [176, 164, 132];

function put(x: number, y: number, c: RGB): void {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || yi < 0 || xi >= W || yi >= H) return;
  const i = (yi * W + xi) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function fillAll(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}

function rect(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  for (let y = Math.round(y0); y <= Math.round(y1); y++)
    for (let x = Math.round(x0); x <= Math.round(x1); x++) put(x, y, c);
}

function disc(cx: number, cy: number, r: number, c: RGB): void {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) put(x, y, c);
    }
}

function ring(cx: number, cy: number, r: number, wdt: number, c: RGB): void {
  const ro = r + wdt / 2;
  const ri = r - wdt / 2;
  for (let y = Math.floor(cy - ro); y <= cy + ro; y++)
    for (let x = Math.floor(cx - ro); x <= cx + ro; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= ro && d >= ri) put(x, y, c);
    }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) put(x, y, c);
    }
}

// A thick segment: stamp discs along it.
function seg(x0: number, y0: number, x1: number, y1: number, wdt: number,
             c: RGB): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(len / Math.max(1, wdt / 3)));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, wdt / 2, c);
  }
}

function polyline(pts: number[][], wdt: number, c: RGB): void {
  if (pts.length === 1) {
    disc(pts[0][0], pts[0][1], Math.max(1.6, wdt / 2), c);
    return;
  }
  for (let i = 0; i + 1 < pts.length; i++)
    seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], wdt, c);
}

// One quarter of a ring, in the quadrant (qx, qy) from the centre —
// the visible arc of a rounded corner, without spilling outside.
function arc(cx: number, cy: number, r: number, wdt: number, c: RGB,
             qx: number, qy: number): void {
  const ro = r + wdt / 2;
  const ri = r - wdt / 2;
  for (let y = Math.floor(cy - ro); y <= cy + ro; y++)
    for (let x = Math.floor(cx - ro); x <= cx + ro; x++) {
      if ((x - cx) * qx < 0 || (y - cy) * qy < 0) continue;
      const d = Math.hypot(x - cx, y - cy);
      if (d <= ro && d >= ri) put(x, y, c);
    }
}

function roundedRect(x0: number, y0: number, x1: number, y1: number,
                     r: number, fill: RGB, edge: RGB, edgeW: number): void {
  rect(x0 + r, y0, x1 - r, y1, fill);
  rect(x0, y0 + r, x1, y1 - r, fill);
  disc(x0 + r, y0 + r, r, fill);
  disc(x1 - r, y0 + r, r, fill);
  disc(x0 + r, y1 - r, r, fill);
  disc(x1 - r, y1 - r, r, fill);
  // Edge: four sides plus the four corner arcs.
  seg(x0 + r, y0, x1 - r, y0, edgeW, edge);
  seg(x0 + r, y1, x1 - r, y1, edgeW, edge);
  seg(x0, y0 + r, x0, y1 - r, edgeW, edge);
  seg(x1, y0 + r, x1, y1 - r, edgeW, edge);
  arc(x0 + r, y0 + r, r, edgeW, edge, -1, -1);
  arc(x1 - r, y0 + r, r, edgeW, edge, 1, -1);
  arc(x0 + r, y1 - r, r, edgeW, edge, -1, 1);
  arc(x1 - r, y1 - r, r, edgeW, edge, 1, 1);
}

// ------------------------------------------------------------------ font
// Stroke glyphs on a 10-wide grid: cap height y 0..14, x-height
// y 5..14, descenders to y 18. Each glyph is a list of polylines.
type Glyph = number[][][];
const FONT: Record<string, Glyph> = {
  A: [[[0, 14], [5, 0], [10, 14]], [[2.4, 9], [7.6, 9]]],
  B: [[[0, 14], [0, 0], [6, 0], [8.5, 2], [8.5, 5], [6, 7], [0, 7]],
      [[6, 7], [9, 9], [9, 12], [6.5, 14], [0, 14]]],
  C: [[[9, 3], [6, 0.5], [3, 0.5], [0.5, 4], [0.5, 10], [3, 13.5],
       [6, 13.5], [9, 11]]],
  D: [[[0, 14], [0, 0], [5, 0], [9, 3], [10, 7], [9, 11], [5, 14], [0, 14]]],
  E: [[[10, 0], [0, 0], [0, 14], [10, 14]], [[0, 7], [7, 7]]],
  G: [[[9.5, 3], [6, 0.5], [3, 0.5], [0.5, 4], [0.5, 10], [3, 13.5],
       [6.5, 13.5], [9.5, 10.5], [9.5, 7.5], [6, 7.5]]],
  H: [[[0, 14], [0, 0]], [[10, 0], [10, 14]], [[0, 7], [10, 7]]],
  I: [[[5, 0], [5, 14]], [[2, 0], [8, 0]], [[2, 14], [8, 14]]],
  K: [[[0, 14], [0, 0]], [[9.5, 0], [1, 7.5]], [[2.5, 6], [10, 14]]],
  L: [[[0, 0], [0, 14], [10, 14]]],
  M: [[[0, 14], [0, 0], [5, 6], [10, 0], [10, 14]]],
  N: [[[0, 14], [0, 0], [10, 14], [10, 0]]],
  O: [[[5, 0], [8, 1], [10, 4], [10, 10], [8, 13], [5, 14], [2, 13],
       [0, 10], [0, 4], [2, 1], [5, 0]]],
  P: [[[0, 14], [0, 0], [7, 0], [9.5, 2.5], [9.5, 5], [7, 7.5], [0, 7.5]]],
  R: [[[0, 14], [0, 0], [7, 0], [9.5, 2.5], [9.5, 5], [7, 7.5], [0, 7.5]],
      [[6, 7.5], [10, 14]]],
  S: [[[9, 2], [6, 0], [3, 0.5], [1, 3], [2.5, 6], [7.5, 8], [9, 11],
       [6.5, 14], [3, 14], [0.5, 12]]],
  T: [[[0, 0], [10, 0]], [[5, 0], [5, 14]]],
  U: [[[0, 0], [0, 9], [2, 13], [5, 14], [8, 13], [10, 9], [10, 0]]],
  V: [[[0, 0], [5, 14], [10, 0]]],
  Y: [[[0, 0], [5, 6], [10, 0]], [[5, 6], [5, 14]]],
  a: [[[8, 5], [8, 14]],
      [[8, 7], [5, 5], [2, 5.5], [0.5, 9], [0.5, 12], [2, 14], [5, 14],
       [8, 12]]],
  b: [[[0, 0], [0, 14]],
      [[0, 8], [3, 5], [6, 5], [8, 8], [8, 11.5], [6, 14], [3, 14],
       [0, 11.5]]],
  c: [[[8, 6.5], [5, 5], [2, 5.5], [0.5, 9], [0.5, 11.5], [2, 14],
       [5, 14], [8, 12.5]]],
  d: [[[8, 0], [8, 14]],
      [[8, 8], [5, 5], [2, 5], [0, 8], [0, 11.5], [2, 14], [5, 14],
       [8, 11.5]]],
  e: [[[0.5, 9.5], [8, 9.5], [8, 8], [6, 5], [2.5, 5], [0.5, 8],
       [0.5, 11.5], [2.5, 14], [6, 14], [8, 12]]],
  f: [[[8, 1.5], [5.5, 0], [3, 1.5], [3, 14]], [[0.5, 5], [6.5, 5]]],
  g: [[[8, 5], [8, 15.5], [6, 18], [2, 18], [0.5, 16.5]],
      [[8, 8], [5, 5], [2, 5], [0, 8], [0, 11.5], [2, 14], [5, 14],
       [8, 11.5]]],
  h: [[[0, 0], [0, 14]],
      [[0, 9], [2, 5.5], [5, 5], [7.5, 7], [8, 10], [8, 14]]],
  i: [[[4, 5], [4, 14]], [[4, 1.2]]],
  k: [[[0, 0], [0, 14]], [[7.5, 5], [0.5, 10]], [[1.5, 9], [8, 14]]],
  l: [[[3.5, 0], [3.5, 14]]],
  m: [[[0, 14], [0, 5]],
      [[0, 8], [2, 5.5], [4.5, 5.5], [6, 8], [6, 14]],
      [[6, 8], [7.5, 5.5], [9.5, 6], [10, 9], [10, 14]]],
  n: [[[0, 14], [0, 5]],
      [[0, 8], [2, 5.5], [5, 5], [7, 7], [7.5, 10], [7.5, 14]]],
  o: [[[4, 5], [6.5, 5.5], [8, 8], [8, 11], [6.5, 13.5], [4, 14],
       [1.5, 13.5], [0, 11], [0, 8], [1.5, 5.5], [4, 5]]],
  p: [[[0, 18], [0, 5]],
      [[0, 8], [3, 5], [6, 5], [8, 8], [8, 11.5], [6, 14], [3, 14],
       [0, 11.5]]],
  r: [[[0, 14], [0, 5]], [[0, 8], [2.5, 5.5], [5.5, 5], [7, 6.5]]],
  s: [[[7.5, 6], [5, 5], [2, 5.5], [1, 8], [3, 10.5], [6.5, 11.5],
       [7.5, 13], [5, 14], [1.5, 13.5], [0.5, 12]]],
  t: [[[4, 1], [4, 12], [6, 14], [8, 13.5]], [[1, 5], [7, 5]]],
  u: [[[0, 5], [0, 11], [2, 13.5], [4.5, 14], [8, 11], [8, 5]],
      [[8, 10], [8, 14]]],
  v: [[[0, 5], [4, 14], [8, 5]]],
  w: [[[0, 5], [2, 14], [4.5, 7], [7, 14], [9.5, 5]]],
  y: [[[0, 5], [4.5, 12], [8, 5]], [[4.5, 12], [3.5, 16], [1, 18]]],
  "0": [[[5, 0], [8, 1], [9, 4], [9, 10], [8, 13], [5, 14], [2, 13],
         [1, 10], [1, 4], [2, 1], [5, 0]]],
  "1": [[[3, 3], [6.5, 0], [6.5, 14]], [[2.5, 14], [10, 14]]],
  "2": [[[1.5, 3], [3, 0.5], [6.5, 0], [9, 2.5], [8.5, 6], [1, 13.5],
         [0.5, 14], [9.5, 14]]],
  "3": [[[1.5, 2], [4, 0], [7, 0], [8.5, 3], [6, 6.5], [8.5, 8.5],
         [8.5, 11.5], [6, 14], [2.5, 14], [0.5, 12]]],
  "4": [[[7, 14], [7, 0], [0.5, 10], [10, 10]]],
  "5": [[[9, 0], [2, 0], [1.5, 6], [4, 5], [7.5, 6], [9, 9], [7.5, 13],
         [4, 14], [1, 12.5]]],
  "6": [[[8.5, 2], [6, 0.5], [3, 2], [1, 6], [1, 10], [3, 13.5], [6, 14],
         [8.5, 12], [8.5, 8.5], [6.5, 6], [3, 6], [1.2, 8.5]]],
  "7": [[[1, 0], [9.5, 0], [4.5, 14]]],
  "8": [[[5, 0], [7.5, 1], [8, 4], [5, 7], [2, 4], [2.5, 1], [5, 0]],
        [[5, 7], [8.5, 9], [8.5, 12], [5, 14], [1.5, 12], [1.5, 9], [5, 7]]],
  ".": [[[2, 13.2]]],
  ",": [[[3.4, 11]], [[3.4, 12.5], [2.4, 16]]],
  "/": [[[1, 14], [8, 0]]],
  "-": [[[1, 7], [7, 7]]],
  " ": [],
};

const ADVANCE = 11; // grid units per character cell

function textWidth(text: string, scale: number, tracking: number): number {
  if (text.length === 0) return 0;
  return (text.length * ADVANCE - 1) * scale + (text.length - 1) * tracking;
}

function drawText(text: string, cx: number, topY: number, scale: number,
                  wdt: number, c: RGB, tracking = 0): void {
  let x = cx - textWidth(text, scale, tracking) / 2;
  for (const ch of text) {
    const glyph = FONT[ch];
    if (glyph) {
      for (const stroke of glyph) {
        const pts = stroke.map(([gx, gy]) => [x + gx * scale, topY + gy * scale]);
        polyline(pts, wdt, c);
      }
    }
    x += ADVANCE * scale + tracking;
  }
}

// ------------------------------------------------------------------- PNG
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++)
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcData = new Uint8Array(4 + data.length);
  crcData.set(out.subarray(4, 8), 0);
  crcData.set(data, 4);
  view.setUint32(8 + data.length, crc32(crcData));
  return out;
}

function encodePng(): Uint8Array {
  const raw = new Uint8Array((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (W * 3 + 1) + 1);
  }
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, W);
  view.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [sig, chunk("IHDR", ihdr),
                 chunk("IDAT", deflateSync(raw, { level: 9 })),
                 chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

// ----------------------------------------------------------------- scene
const NOTES = ["A5", "E4", "A5", "C4", "D4", "G5", "A4", "D5"];
const BEATS = [0.5, 1.0, 0.5, 1.0, 0.5, 0.5, 0.5, 1.0];
const STEP_OF: Record<string, number> =
  { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };

function stepOf(name: string): number {
  return (Number(name[1]) - 4) * 7 + STEP_OF[name[0]];
}

function frame(): void {
  seg(18, 18, W - 18, 18, 3, INK);
  seg(18, H - 18, W - 18, H - 18, 3, INK);
  seg(18, 18, 18, H - 18, 3, INK);
  seg(W - 18, 18, W - 18, H - 18, 3, INK);
  seg(28, 28, W - 28, 28, 1, GOLD);
  seg(28, H - 28, W - 28, H - 28, 1, GOLD);
  seg(28, 28, 28, H - 28, 1, GOLD);
  seg(W - 28, 28, W - 28, H - 28, 1, GOLD);
}

function tile(x: number, y: number, w: number, h: number, idx: number,
              name: string, beats: number): void {
  const fill = idx % 2 === 0 ? TILE_LIGHT : GOLD_PALE;
  roundedRect(x, y, x + w, y + h, 14, fill, GOLD, 2);
  drawText(String(idx + 1), x + w / 2, y + 14, 1.35, 2, INK_SOFT);
  drawText(name, x + w / 2, y + 42, 3.1, 3, INK);
  drawText(beats < 1 ? "1/2 beat" : "1 beat", x + w / 2, y + 110, 1.05, 1.6,
           INK_SOFT);
}

function staffStrip(left: number, right: number, top: number): void {
  const gap = 13;
  const e4 = top + 4 * gap;
  for (let i = 0; i < 5; i++)
    seg(left, e4 - i * gap, right, e4 - i * gap, 2, LINE);
  const span = (right - left) / 8;
  for (let i = 0; i < 8; i++) {
    const cx = left + span * (i + 0.5);
    const cy = e4 - ((stepOf(NOTES[i]) - 2) * gap) / 2;
    if (stepOf(NOTES[i]) <= 0 || stepOf(NOTES[i]) >= 12)
      seg(cx - 17, cy, cx + 17, cy, 2, LINE);
    ellipse(cx, cy, 9, 6, INK);
    if (stepOf(NOTES[i]) < 6) seg(cx + 8, cy, cx + 8, cy - 30, 2, INK);
    else seg(cx - 8, cy, cx - 8, cy + 30, 2, INK);
  }
}

function main(): void {
  fillAll(PAPER);
  frame();

  drawText("SYMPHONY PRELUDE", W / 2, 50, 1.9, 2.4, GOLD, 6);
  drawText("Your Melody", W / 2, 86, 4.1, 3.6, INK);
  drawText("the eight notes of kiowayyy.ai, in the order they play",
           W / 2, 168, 1.5, 1.8, INK_SOFT);

  const tileW = 104;
  const tileH = 148;
  const tileGap = 12;
  const x0 = (W - (8 * tileW + 7 * tileGap)) / 2;
  for (let i = 0; i < 8; i++)
    tile(x0 + i * (tileW + tileGap), 208, tileW, tileH, i, NOTES[i], BEATS[i]);

  staffStrip(120, W - 120, 402);
  drawText("the same melody, on the staff", W / 2, 486, 1.35, 1.8, INK_SOFT);

  ring(W / 2, 592, 52, 3, GOLD);
  ring(W / 2, 592, 44, 1, GOLD);
  drawText("550", W / 2, 574, 2.6, 3, GOLD);
  drawText("Melody No. 550 - Prelude Pass", W / 2, 656, 1.9, 2.6, INK);
  drawText("registered on BNB Chain - soulbound - kiowayyy.ai",
           W / 2, 700, 1.45, 1.8, INK_SOFT);

  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/entry.png", encodePng());
}

main();
