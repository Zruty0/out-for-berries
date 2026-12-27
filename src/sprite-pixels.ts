/** Prepare straight-alpha pixels before filtering; never modify the supplied image files. */
export function cleanSpritePixels(data: Uint8ClampedArray, width: number, height: number, whiteMatte: boolean, keepParts = false): void {
  const count = width * height;
  if (data.length !== count * 4) throw new RangeError('Unexpected sprite pixel dimensions');
  const queue = new Int32Array(count);
  const adjacent = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];
  const valid = (p: number, q: number): boolean => q >= 0 && q < count && Math.abs(q % width - p % width) <= 1;
  const clear = (p: number): void => { data.fill(0, p * 4, p * 4 + 4); };

  if (whiteMatte) {
    const original = data.slice(), distance = new Uint8Array(count).fill(255);
    let head = 0, tail = 0;
    const background = (p: number): boolean => original[p * 4 + 3] === 0
      || Math.min(original[p * 4], original[p * 4 + 1], original[p * 4 + 2]) >= 245;
    const seed = (p: number): void => {
      if (distance[p] !== 0 && background(p)) { distance[p] = 0; queue[tail++] = p; }
    };
    // Only exterior white is background; enclosed highlights stay opaque.
    for (let x = 0; x < width; x++) { seed(x); seed((height - 1) * width + x); }
    for (let y = 0; y < height; y++) { seed(y * width); seed(y * width + width - 1); }
    while (head < tail) {
      const p = queue[head++];
      for (const offset of [-width, -1, 1, width]) {
        const q = p + offset;
        if (valid(p, q)) seed(q);
      }
    }
    // Narrow interior distance band, used to find uncontaminated nearby edge colors.
    head = 0;
    while (head < tail) {
      const p = queue[head++];
      if (distance[p] >= 3) continue;
      for (const offset of adjacent) {
        const q = p + offset;
        if (valid(p, q) && distance[q] === 255) { distance[q] = distance[p] + 1; queue[tail++] = q; }
      }
    }
    for (let p = 0; p < count; p++) {
      if (distance[p] === 0) { clear(p); continue; }
      if (distance[p] > 2) continue;
      const i = p * 4, x = p % width, y = Math.floor(p / width);
      const cr = 255 - original[i], cg = 255 - original[i + 1], cb = 255 - original[i + 2];
      const norm = cr * cr + cg * cg + cb * cb;
      let best = Infinity, coverage = 1;
      // Recover C = alpha * foreground + (1-alpha) * white.
      // Prefer a nearby interior color with matching hue instead of globally keying pale colors.
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const q = ny * width + nx, j = q * 4;
        if (distance[q] < 3 || original[j + 3] < 250) continue;
        const fr = 255 - original[j], fg = 255 - original[j + 1], fb = 255 - original[j + 2];
        const fn = fr * fr + fg * fg + fb * fb;
        if (fn < 64 || norm === 0) continue;
        const dot = cr * fr + cg * fg + cb * fb;
        const cost = dx * dx + dy * dy + 20 * (1 - Math.min(1, dot / Math.sqrt(norm * fn)));
        if (cost < best) { best = cost; coverage = Math.max(0, Math.min(1, dot / fn)); }
      }
      if (coverage < .01) { clear(p); continue; }
      data[i + 3] = Math.round(original[i + 3] * coverage);
      for (let c = 0; c < 3; c++) data[i + c] = Math.round((original[i + c] - 255 * (1 - coverage)) / coverage);
    }
  }

  // Keep the animal, not isolated extraction dust. Eight-connected coverage preserves thin diagonals.
  const labels = new Int32Array(count), sizes: number[] = [0];
  let label = 0, largest = 0, largestSize = 0;
  for (let p = 0; p < count; p++) {
    if (labels[p] || data[p * 4 + 3] < 32) continue;
    let head = 0, tail = 1;
    labels[p] = ++label; queue[0] = p;
    while (head < tail) {
      const current = queue[head++];
      for (const offset of adjacent) {
        const q = current + offset;
        if (valid(current, q) && !labels[q] && data[q * 4 + 3] >= 32) {
          labels[q] = label; queue[tail++] = q;
        }
      }
    }
    sizes[label] = tail;
    if (tail > largestSize) { largest = label; largestSize = tail; }
  }
  if (!largest) { data.fill(0); return; }
  const keep = new Uint8Array(count);
  // Preserve the original soft, low-alpha fringe within two source pixels of the main silhouette.
  for (let p = 0; p < count; p++) if (labels[p] === largest || (keepParts && labels[p] !== 0 && sizes[labels[p]] >= Math.max(8, largestSize * .001))) {
    const x = p % width, y = Math.floor(p / width);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      if (x + dx >= 0 && x + dx < width && y + dy >= 0 && y + dy < height)
        keep[(y + dy) * width + x + dx] = 1;
  }
  for (let p = 0; p < count; p++) if (!keep[p]) clear(p);
}
