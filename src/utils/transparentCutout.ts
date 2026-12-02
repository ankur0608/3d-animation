/**
 * Jewelry Transparency & Compositing Utility
 * Multi-pass flood-fill to isolate jewelry from studio backgrounds:
 * 1. Removes outer white studio background
 * 2. Removes turntable pedestal shadows and glass reflections under the ring
 * 3. Clears the interior ring hole so the user's real skin is visible through the band
 * 4. Applies edge anti-aliasing and metal color grading (Yellow Gold, White Gold/Platinum, Rose Gold)
 */

export type MetalTone = "yellow-gold" | "white-gold" | "rose-gold";

const cutoutCache = new Map<string, HTMLCanvasElement>();

/**
 * Removes studio background, turntable pedestal reflections, and the interior finger hole
 */
export function removeStudioBackground(
  image: HTMLImageElement | HTMLCanvasElement
): HTMLCanvasElement {
  const width = image.width;
  const height = image.height;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.drawImage(image, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let queueHead = 0;
  let queueTail = 0;

  // Outer background check:
  // 1. Studio white background
  // 2. Turntable glass shadow / acrylic pedestal reflection below the ring (y > height * 0.68)
  const isOuterBg = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];

    // High brightness studio white
    if (r >= 222 && g >= 222 && b >= 222) return true;

    // Turntable shadow / reflection below the ring band
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max > 0 ? (max - min) / max : 0;
    if (y > height * 0.67 && sat < 0.12 && min > 130) {
      return true;
    }

    return false;
  };

  // PASS 1: Seed all outer perimeter borders
  for (let x = 0; x < width; x++) {
    if (isOuterBg(x, 0)) {
      visited[0 * width + x] = 1;
      queue[queueTail++] = 0 * width + x;
    }
    if (isOuterBg(x, height - 1)) {
      visited[(height - 1) * width + x] = 1;
      queue[queueTail++] = (height - 1) * width + x;
    }
  }

  for (let y = 0; y < height; y++) {
    if (!visited[y * width] && isOuterBg(0, y)) {
      visited[y * width] = 1;
      queue[queueTail++] = y * width;
    }
    if (!visited[y * width + width - 1] && isOuterBg(width - 1, y)) {
      visited[y * width + width - 1] = 1;
      queue[queueTail++] = y * width + width - 1;
    }
  }

  // Flood fill outer boundary
  while (queueHead < queueTail) {
    const current = queue[queueHead++];
    const cx = current % width;
    const cy = Math.floor(current / width);

    const neighbors = [
      cx > 0 ? current - 1 : -1,
      cx < width - 1 ? current + 1 : -1,
      cy > 0 ? current - width : -1,
      cy < height - 1 ? current + width : -1,
    ];

    for (const nIndex of neighbors) {
      if (nIndex >= 0 && !visited[nIndex]) {
        const nx = nIndex % width;
        const ny = Math.floor(nIndex / width);
        if (isOuterBg(nx, ny)) {
          visited[nIndex] = 1;
          queue[queueTail++] = nIndex;
        }
      }
    }
  }

  // PASS 2: Clear the interior ring hole (where the finger passes through)
  // Scan the central box inside the ring loop for unvisited bright pixels
  const startX = Math.floor(width * 0.32);
  const endX = Math.floor(width * 0.68);
  const startY = Math.floor(height * 0.42);
  const endY = Math.floor(height * 0.68);

  for (let y = startY; y < endY; y += 6) {
    for (let x = startX; x < endX; x += 6) {
      const nIdx = y * width + x;
      if (!visited[nIdx]) {
        const pIdx = nIdx * 4;
        const r = data[pIdx];
        const g = data[pIdx + 1];
        const b = data[pIdx + 2];
        // Near-white or pale shadow inside the hole
        if (r >= 208 && g >= 208 && b >= 208) {
          visited[nIdx] = 1;
          queue[queueTail++] = nIdx;
        }
      }
    }
  }

  // Flood fill interior hole
  while (queueHead < queueTail) {
    const current = queue[queueHead++];
    const cx = current % width;
    const cy = Math.floor(current / width);

    const neighbors = [
      cx > 0 ? current - 1 : -1,
      cx < width - 1 ? current + 1 : -1,
      cy > 0 ? current - width : -1,
      cy < height - 1 ? current + width : -1,
    ];

    for (const nIndex of neighbors) {
      if (nIndex >= 0 && !visited[nIndex]) {
        const pIdx = nIndex * 4;
        const r = data[pIdx];
        const g = data[pIdx + 1];
        const b = data[pIdx + 2];
        if (r >= 205 && g >= 205 && b >= 205) {
          visited[nIndex] = 1;
          queue[queueTail++] = nIndex;
        }
      }
    }
  }

  // PASS 3: Apply transparency with anti-aliasing edge falloff
  for (let i = 0; i < width * height; i++) {
    const pIdx = i * 4;
    if (visited[i]) {
      data[pIdx + 3] = 0; // Transparent
    } else {
      const r = data[pIdx];
      const g = data[pIdx + 1];
      const b = data[pIdx + 2];
      const avg = (r + g + b) / 3;

      // Soft anti-aliasing along outer perimeter
      if (avg > 232) {
        const factor = Math.max(0, Math.min(1, (255 - avg) / 23));
        data[pIdx + 3] = Math.round(data[pIdx + 3] * factor);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Applies metal color grading to the isolated ring cutout
 */
export function applyMetalColorGrading(
  sourceCanvas: HTMLCanvasElement,
  metal: MetalTone
): HTMLCanvasElement {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;

  const outCanvas = document.createElement("canvas");
  outCanvas.width = width;
  outCanvas.height = height;
  const ctx = outCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return outCanvas;

  ctx.drawImage(sourceCanvas, 0, 0);

  if (metal === "yellow-gold") {
    return outCanvas;
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 10) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const isGoldPixel = r > b + 15 && g > b + 5 && delta > 12;

    if (metal === "white-gold") {
      if (isGoldPixel) {
        const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
        data[i] = Math.min(255, Math.round(luminance * 1.05 + 10));
        data[i + 1] = Math.min(255, Math.round(luminance * 1.05 + 10));
        data[i + 2] = Math.min(255, Math.round(luminance * 1.08 + 15));
      }
    } else if (metal === "rose-gold") {
      if (isGoldPixel) {
        const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
        data[i] = Math.min(255, Math.round(luminance * 1.15 + 20));
        data[i + 1] = Math.min(255, Math.round(luminance * 0.88 + 5));
        data[i + 2] = Math.min(255, Math.round(luminance * 0.82 + 5));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return outCanvas;
}

/**
 * Returns a cached cutout canvas for an image element and metal type
 */
export async function getProcessedRingCanvas(
  imageSrc: string,
  metal: MetalTone
): Promise<HTMLCanvasElement> {
  const cacheKey = `${imageSrc}_${metal}`;
  if (cutoutCache.has(cacheKey)) {
    return cutoutCache.get(cacheKey)!;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const baseKey = `${imageSrc}_clean_base`;
      let baseCutout = cutoutCache.get(baseKey);
      if (!baseCutout) {
        baseCutout = removeStudioBackground(img);
        cutoutCache.set(baseKey, baseCutout);
      }

      const colored = applyMetalColorGrading(baseCutout, metal);
      cutoutCache.set(cacheKey, colored);
      resolve(colored);
    };
    img.onerror = (err) => reject(err);
    img.src = imageSrc;
  });
}
