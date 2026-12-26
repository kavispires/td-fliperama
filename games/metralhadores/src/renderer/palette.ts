/**
 * The dominant colors of a sprite cell, so a mutant's death debris flies off in its own colors. Pixels are
 * bucketed coarsely; transparent pixels and the dark ink outline are skipped so the bits read as the body.
 */

const MIN_ALPHA = 200;
/** Luma below this is outline ink, not body color. */
const MIN_LUMA = 48;
const BITS = 3;

function hex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Up to `count` colors from RGBA `pixels`, most common first (empty when nothing qualifies). */
export function dominantColors(pixels: Uint8ClampedArray, count = 4): string[] {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < MIN_ALPHA) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    if (0.299 * r + 0.587 * g + 0.114 * b < MIN_LUMA) continue;
    const key = ((r >> (8 - BITS)) << (BITS * 2)) | ((g >> (8 - BITS)) << BITS) | (b >> (8 - BITS));
    const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bucket.n++;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }
  return [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
    .map((c) => hex(c.r / c.n, c.g / c.n, c.b / c.n));
}
