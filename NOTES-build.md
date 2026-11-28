# Build notes — Melody in Frame v3

Why v3 exists: v1 (01a2216f) and v2 (01a22172) both FAILED the dev
grade with "execution 1: the program exited with code 1" — they were
Python/PIL renderers and the grading sandbox has no Pillow and no
system fonts (local runs passed; the sandbox died at import, ~112 ms
wall). Lesson: for image entries on program/v1, assume a bare Node
runtime and zero third-party packages.

v3 is a from-scratch main.ts using only node:zlib + node:fs:
- hand-built RGB raster canvas (discs, thick segments, ellipses,
  rings, quarter arcs, rounded rectangles)
- a stroke font defined as polylines on a 10x14 grid (caps, lower
  case, digits, basic punctuation), drawn with stamped-disc strokes
- a minimal PNG encoder (CRC32 + deflate) — no image library at all

Design: the programme-card presentation (numbered note tiles, staff
strip, gold seal with 550) in an engraved stroke style.
Deterministic: two runs byte-identical (sha256 fc8cfc37…), 1024x768,
~18 KB, runs in ~0.35 s.

Melody: A5 E4 A5 C4 D4 G5 A4 D5, beats 0.5 1 0.5 1 0.5 0.5 0.5 1.
Melody No. = Prelude Pass #550 (register() tx
0x3c839fec13c3fc7ba8e3a49b0920faf642da4faca21b45764c839ecdf38050ad).
