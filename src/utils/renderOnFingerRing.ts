/**
 * High-Fidelity On-Finger Ring Renderer
 * Produces a photorealistic, studio-grade engagement ring overlay designed specifically
 * for on-finger virtual try-on, featuring accurate diamond pavilion facets, prong claws,
 * and botanical twisted vine shanks that wrap naturally across the finger.
 */

import { MetalType, DiamondShape, METAL_PALETTES } from "@/components/Ring360CanvasRenderer";

export interface OnFingerRingConfig {
  metal: MetalType;
  shape: DiamondShape;
  carat: number;
  viewPerspective: "on-finger" | "angle-3d" | "turntable";
  sparkle: boolean;
}

const onFingerCache = new Map<string, HTMLCanvasElement>();

export function drawOnFingerRing(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  config: OnFingerRingConfig
) {
  ctx.clearRect(0, 0, w, h);
  const palette = METAL_PALETTES[config.metal];

  const cx = w / 2;
  const cy = h / 2 + 10;
  const scale = (config.carat / 2.0) * 0.9 + 0.1;
  const bandWidth = w * 0.44;
  const bandThickness = 8;

  ctx.save();

  // 1. Soft Realistic Contact Shadow onto the finger surface
  ctx.save();
  ctx.filter = "blur(10px)";
  ctx.fillStyle = "rgba(45, 30, 20, 0.45)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 22, bandWidth * 0.42, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Twisted Botanical Vine Band (curves gently across the finger)
  // Left and right shanks
  for (let strand = 0; strand < 2; strand++) {
    const offset = strand === 0 ? -2.5 : 2.5;

    const bandGrad = ctx.createLinearGradient(cx - bandWidth / 2, cy, cx + bandWidth / 2, cy);
    bandGrad.addColorStop(0, palette.shadow);
    bandGrad.addColorStop(0.2, palette.primary);
    bandGrad.addColorStop(0.5, palette.highlight);
    bandGrad.addColorStop(0.8, palette.primary);
    bandGrad.addColorStop(1, palette.shadow);

    ctx.strokeStyle = bandGrad;
    ctx.lineWidth = bandThickness * 0.85;
    ctx.lineCap = "round";

    ctx.beginPath();
    // Curvature mimicking natural cylinder of human finger
    ctx.moveTo(cx - bandWidth / 2, cy + 18 + offset);
    ctx.bezierCurveTo(
      cx - bandWidth * 0.28,
      cy + 2 + offset,
      cx + bandWidth * 0.28,
      cy + 2 + offset,
      cx + bandWidth / 2,
      cy + 18 + offset
    );
    ctx.stroke();

    // Secondary twisted tendril wire
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = palette.highlight;
    ctx.beginPath();
    ctx.moveTo(cx - bandWidth / 2, cy + 16 - offset);
    ctx.bezierCurveTo(
      cx - bandWidth * 0.25,
      cy + 6 - offset,
      cx + bandWidth * 0.25,
      cy + 6 - offset,
      cx + bandWidth / 2,
      cy + 16 - offset
    );
    ctx.stroke();
  }

  // 3. Marquise Diamond Leaf Petals flanking the center diamond
  const leafAngles = [-35, -18, 18, 35];
  for (const deg of leafAngles) {
    const rad = (deg * Math.PI) / 180;
    const dist = bandWidth * 0.22;
    const lx = cx + Math.sin(rad) * dist;
    const ly = cy + Math.cos(rad) * 6 - 2;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rad * 0.8);

    // Gold bezel collar
    ctx.fillStyle = palette.primary;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Brilliant marquise accent diamond facet
    const diamondGrad = ctx.createLinearGradient(-5, -5, 5, 5);
    diamondGrad.addColorStop(0, "#ffffff");
    diamondGrad.addColorStop(0.4, "#e0f2fe");
    diamondGrad.addColorStop(0.8, "#bae6fd");
    diamondGrad.addColorStop(1, "#ffffff");

    ctx.fillStyle = diamondGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Facet glint
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.restore();
  }

  // 4. Center Setting Head Basket (Petite Prongs)
  const headRadius = 26 * scale;
  const headGrad = ctx.createRadialGradient(cx, cy - 6, 2, cx, cy - 6, headRadius * 1.4);
  headGrad.addColorStop(0, palette.highlight);
  headGrad.addColorStop(0.7, palette.primary);
  headGrad.addColorStop(1, palette.shadow);

  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 6, headRadius * 0.7, headRadius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5. Center Diamond (Faceted Brilliant Cut according to selected Shape)
  drawGemstoneFacets(ctx, cx, cy - 14, scale, config.shape);

  // 6. Solid Gold Claw Prongs holding the center diamond
  drawProngClaws(ctx, cx, cy - 14, scale, config.shape, palette);

  // 7. Dynamic Prismatic Sparkle Glints
  if (config.sparkle) {
    drawLightSparkles(ctx, cx, cy - 18, scale);
  }

  ctx.restore();
}

function drawGemstoneFacets(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  shape: DiamondShape
) {
  ctx.save();
  ctx.translate(cx, cy);

  const diamondWidth = 52 * scale;
  const diamondHeight = 72 * scale;

  // Diamond Base Pavilion Glow
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, diamondHeight * 0.75);
  glow.addColorStop(0, "#ffffff");
  glow.addColorStop(0.3, "#f0fdf4");
  glow.addColorStop(0.65, "#e0f2fe");
  glow.addColorStop(0.9, "#bae6fd");
  glow.addColorStop(1, "#f8fafc");

  ctx.fillStyle = glow;
  ctx.strokeStyle = "rgba(200, 230, 255, 0.85)";
  ctx.lineWidth = 1;

  ctx.beginPath();
  if (shape === "pear") {
    // Elegant Pear Silhouette pointing upwards along the finger
    ctx.moveTo(0, -diamondHeight * 0.58); // Top pointed tip
    ctx.bezierCurveTo(
      diamondWidth * 0.55,
      -diamondHeight * 0.25,
      diamondWidth * 0.6,
      diamondHeight * 0.42,
      0,
      diamondHeight * 0.48 // Rounded base
    );
    ctx.bezierCurveTo(
      -diamondWidth * 0.6,
      diamondHeight * 0.42,
      -diamondWidth * 0.55,
      -diamondHeight * 0.25,
      0,
      -diamondHeight * 0.58
    );
  } else if (shape === "round") {
    ctx.arc(0, 0, diamondWidth * 0.55, 0, Math.PI * 2);
  } else if (shape === "oval") {
    ctx.ellipse(0, 0, diamondWidth * 0.46, diamondHeight * 0.52, 0, 0, Math.PI * 2);
  } else {
    // Emerald cut (Octagonal stepped table)
    const ew = diamondWidth * 0.45;
    const eh = diamondHeight * 0.5;
    const corner = 8 * scale;
    ctx.moveTo(-ew + corner, -eh);
    ctx.lineTo(ew - corner, -eh);
    ctx.lineTo(ew, -eh + corner);
    ctx.lineTo(ew, eh - corner);
    ctx.lineTo(ew - corner, eh);
    ctx.lineTo(-ew + corner, eh);
    ctx.lineTo(-ew, eh - corner);
    ctx.lineTo(-ew, -eh + corner);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Internal Table and Star Facets (Brilliant Light Refraction)
  const tableGrad = ctx.createLinearGradient(
    -diamondWidth * 0.3,
    -diamondHeight * 0.3,
    diamondWidth * 0.3,
    diamondHeight * 0.3
  );
  tableGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  tableGrad.addColorStop(0.3, "rgba(235, 248, 255, 0.85)");
  tableGrad.addColorStop(0.6, "rgba(255, 255, 255, 0.95)");
  tableGrad.addColorStop(0.85, "rgba(224, 242, 254, 0.75)");
  tableGrad.addColorStop(1, "rgba(255, 255, 255, 0.98)");

  ctx.fillStyle = tableGrad;
  ctx.strokeStyle = "rgba(180, 215, 250, 0.6)";
  ctx.lineWidth = 0.8;

  // Star facets pattern
  ctx.beginPath();
  ctx.moveTo(0, -diamondHeight * 0.32);
  ctx.lineTo(diamondWidth * 0.24, -diamondHeight * 0.08);
  ctx.lineTo(diamondWidth * 0.2, diamondHeight * 0.24);
  ctx.lineTo(0, diamondHeight * 0.32);
  ctx.lineTo(-diamondWidth * 0.2, diamondHeight * 0.24);
  ctx.lineTo(-diamondWidth * 0.24, -diamondHeight * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Prismatic cross-hatch scintillation lines
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -diamondHeight * 0.5);
  ctx.lineTo(0, diamondHeight * 0.42);
  ctx.moveTo(-diamondWidth * 0.35, 0);
  ctx.lineTo(diamondWidth * 0.35, 0);
  ctx.stroke();

  ctx.restore();
}

function drawProngClaws(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  shape: DiamondShape,
  palette: (typeof METAL_PALETTES)[MetalType]
) {
  ctx.save();
  ctx.translate(cx, cy);

  const dw = 52 * scale;
  const dh = 72 * scale;

  let prongs: { x: number; y: number }[] = [];
  if (shape === "pear") {
    prongs = [
      { x: 0, y: -dh * 0.58 }, // V-tip prong at pear apex
      { x: dw * 0.42, y: -dh * 0.18 },
      { x: dw * 0.4, y: dh * 0.32 },
      { x: -dw * 0.4, y: dh * 0.32 },
      { x: -dw * 0.42, y: -dh * 0.18 },
    ];
  } else if (shape === "round") {
    prongs = [
      { x: -dw * 0.35, y: -dw * 0.35 },
      { x: dw * 0.35, y: -dw * 0.35 },
      { x: dw * 0.35, y: dw * 0.35 },
      { x: -dw * 0.35, y: dw * 0.35 },
    ];
  } else {
    prongs = [
      { x: -dw * 0.35, y: -dh * 0.4 },
      { x: dw * 0.35, y: -dh * 0.4 },
      { x: dw * 0.35, y: dh * 0.4 },
      { x: -dw * 0.35, y: dh * 0.4 },
    ];
  }

  for (const p of prongs) {
    const prongGrad = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, 3.5);
    prongGrad.addColorStop(0, palette.highlight);
    prongGrad.addColorStop(0.7, palette.primary);
    prongGrad.addColorStop(1, palette.shadow);

    ctx.fillStyle = prongGrad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Delicate highlight glint
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(p.x - 0.8, p.y - 0.8, 1.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawLightSparkles(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number) {
  ctx.save();
  ctx.translate(cx, cy);

  const sparkles = [
    { x: -14 * scale, y: -18 * scale, size: 7 * scale },
    { x: 12 * scale, y: 8 * scale, size: 9 * scale },
    { x: -4 * scale, y: 14 * scale, size: 5 * scale },
  ];

  for (const s of sparkles) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(255, 240, 200, 0.9)";
    ctx.lineWidth = 1;

    // 4-point star sparkle
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - s.size);
    ctx.quadraticCurveTo(s.x, s.y, s.x + s.size, s.y);
    ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + s.size);
    ctx.quadraticCurveTo(s.x, s.y, s.x - s.size, s.y);
    ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - s.size);
    ctx.fill();
  }

  ctx.restore();
}

export function getOnFingerRingCanvas(config: OnFingerRingConfig): HTMLCanvasElement {
  const cacheKey = `onfinger_${config.metal}_${config.shape}_${config.carat}_${config.sparkle}`;
  if (onFingerCache.has(cacheKey)) {
    return onFingerCache.get(cacheKey)!;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 600;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx) {
    drawOnFingerRing(ctx, 600, 600, config);
  }
  onFingerCache.set(cacheKey, canvas);
  return canvas;
}
