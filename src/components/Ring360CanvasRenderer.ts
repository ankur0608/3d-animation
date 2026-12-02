// High-fidelity procedural 360-degree jewelry renderer
// Generates accurate 3D projected frames for diamond engagement rings with twisted vine bands

export type MetalType = "yellow-gold" | "white-gold" | "rose-gold";
export type DiamondShape = "pear" | "round" | "oval" | "emerald";

export interface RingStyleConfig {
  metal: MetalType;
  diamondShape: DiamondShape;
  carat: number; // e.g. 2.0
  sparkleIntensity: number; // 0 to 1
}

export const METAL_PALETTES: Record<
  MetalType,
  {
    name: string;
    primary: string;
    highlight: string;
    shadow: string;
    accent: string;
    label: string;
  }
> = {
  "yellow-gold": {
    name: "18K Yellow Gold",
    primary: "#D4AF37",
    highlight: "#FFF2A1",
    shadow: "#7A5A17",
    accent: "#E5C158",
    label: "Yellow Gold",
  },
  "white-gold": {
    name: "Platinum / White Gold",
    primary: "#D1D5DB",
    highlight: "#FFFFFF",
    shadow: "#6B7280",
    accent: "#E5E7EB",
    label: "White Gold",
  },
  "rose-gold": {
    name: "18K Rose Gold",
    primary: "#C98A7D",
    highlight: "#FFD2C9",
    shadow: "#7D4A41",
    accent: "#DE9E91",
    label: "Rose Gold",
  },
};

export class Ring360Engine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private totalFrames: number = 72; // 5 degrees per frame for ultra-smooth 60fps spin
  private frameCache: HTMLCanvasElement[] = [];
  private currentConfig: RingStyleConfig;

  constructor(canvas: HTMLCanvasElement, config: RingStyleConfig) {
    this.canvas = canvas;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Could not acquire 2D context");
    this.ctx = context;
    this.currentConfig = config;
    this.precomputeAllFrames();
  }

  public updateConfig(newConfig: RingStyleConfig) {
    this.currentConfig = newConfig;
    this.precomputeAllFrames();
  }

  public precomputeAllFrames() {
    this.frameCache = [];
    const size = Math.min(this.canvas.width, this.canvas.height) || 900;

    for (let frameIndex = 0; frameIndex < this.totalFrames; frameIndex++) {
      const offscreen = document.createElement("canvas");
      offscreen.width = size;
      offscreen.height = size;
      const offCtx = offscreen.getContext("2d")!;
      const angleRad = (frameIndex / this.totalFrames) * Math.PI * 2;

      this.renderFrameToContext(offCtx, size, size, angleRad, this.currentConfig);
      this.frameCache.push(offscreen);
    }
  }

  public drawFrame(frameIndex: number, zoom = 1, panX = 0, panY = 0) {
    const total = this.frameCache.length;
    if (total === 0) return;
    const intIndex = Math.round(frameIndex);
    const normalizedIndex = ((intIndex % total) + total) % total;
    const frameCanvas = this.frameCache[normalizedIndex] || this.frameCache[0];
    if (!frameCanvas) return;

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.save();

    // Studio background gradient
    const bgGrad = this.ctx.createRadialGradient(
      this.canvas.width / 2,
      this.canvas.height / 2,
      50,
      this.canvas.width / 2,
      this.canvas.height / 2,
      this.canvas.width / 1.5
    );
    bgGrad.addColorStop(0, "#ffffff");
    bgGrad.addColorStop(0.7, "#fdfcf9");
    bgGrad.addColorStop(1, "#f3f0e8");
    this.ctx.fillStyle = bgGrad;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Apply zoom and pan
    this.ctx.translate(this.canvas.width / 2 + panX, this.canvas.height / 2 + panY);
    this.ctx.scale(zoom, zoom);
    this.ctx.translate(-this.canvas.width / 2, -this.canvas.height / 2);

    this.ctx.drawImage(
      frameCanvas,
      0,
      0,
      frameCanvas.width,
      frameCanvas.height,
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );

    this.ctx.restore();
  }

  private renderFrameToContext(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    angle: number,
    config: RingStyleConfig
  ) {
    const palette = METAL_PALETTES[config.metal];
    const centerX = w / 2;
    const centerY = h / 2 + 30; // slightly lower for diamond crown visibility
    const ringRadius = w * 0.22;
    const bandThickness = w * 0.024;
    const tilt = 0.42; // isometric perspective tilt

    // 1. Soft Studio Contact Shadow on marble pedestal
    ctx.save();
    const shadowGrad = ctx.createRadialGradient(
      centerX + Math.sin(angle) * 10,
      centerY + ringRadius * tilt + 40,
      10,
      centerX,
      centerY + ringRadius * tilt + 40,
      ringRadius * 1.5
    );
    shadowGrad.addColorStop(0, "rgba(70, 60, 50, 0.28)");
    shadowGrad.addColorStop(0.35, "rgba(100, 90, 80, 0.12)");
    shadowGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(
      centerX + Math.sin(angle) * 8,
      centerY + ringRadius * tilt + 35,
      ringRadius * 1.35,
      ringRadius * 0.45 * tilt,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    // 2. Back half of the ring band (drawn first for depth sorting)
    this.drawVineBand(ctx, centerX, centerY, ringRadius, bandThickness, tilt, angle, palette, "back");

    // 3. Head & Prongs Back Parts
    this.drawSettingBasket(ctx, centerX, centerY, ringRadius, tilt, angle, palette, "back");

    // 4. Center Diamond Gemstone (3D Faceted with dynamic sparkle & dispersion)
    this.drawCenterDiamond(ctx, centerX, centerY, ringRadius, tilt, angle, config);

    // 5. Setting Basket Front Prongs & Petals
    this.drawSettingBasket(ctx, centerX, centerY, ringRadius, tilt, angle, palette, "front");

    // 6. Marquise Diamond Floral Side Petals
    this.drawMarquiseSideLeaves(ctx, centerX, centerY, ringRadius, tilt, angle, palette);

    // 7. Front half of the twisted vine ring band
    this.drawVineBand(ctx, centerX, centerY, ringRadius, bandThickness, tilt, angle, palette, "front");

    // 8. Dynamic Prismatic Light Flare / Sparkle
    this.drawDiamondSparkles(ctx, centerX, centerY, ringRadius, tilt, angle, config.sparkleIntensity);
  }

  // Draw intricate twisted vine band with metallic reflections
  private drawVineBand(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    thickness: number,
    tilt: number,
    angle: number,
    palette: (typeof METAL_PALETTES)[MetalType],
    layer: "back" | "front"
  ) {
    const steps = 90;
    const startStep = layer === "back" ? 0 : Math.floor(steps / 2);
    const endStep = layer === "back" ? Math.floor(steps / 2) : steps;

    // We draw two intertwining strands (the twisted vine motif)
    for (let strand = 0; strand < 2; strand++) {
      const strandOffset = strand === 0 ? 0 : Math.PI;

      ctx.save();
      ctx.lineWidth = thickness;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (let i = startStep; i <= endStep; i++) {
        // Parametric angle around the circle
        const t = (i / steps) * Math.PI * 2;
        // Apply camera yaw rotation
        const currentAngle = t + angle;

        // Depth check: z is negative for back, positive for front
        const z = Math.cos(currentAngle);
        if (layer === "back" && z > 0.05) continue;
        if (layer === "front" && z < -0.05) continue;

        // Twist oscillation
        const twistWaves = 10;
        const wave = Math.sin(t * twistWaves + strandOffset) * 6;

        // 3D coordinates
        const x3d = Math.sin(currentAngle) * (r + wave * 0.4);
        const y3d = Math.cos(currentAngle) * (r * tilt) + wave;

        const screenX = cx + x3d;
        const screenY = cy + y3d;

        // Metallic gradient based on angle and lighting (light source from top-left)
        const lightIntensity = Math.max(0.2, (Math.sin(currentAngle + Math.PI / 4) + 1) / 2);
        const grad = ctx.createLinearGradient(screenX - 10, screenY - 10, screenX + 10, screenY + 10);

        if (lightIntensity > 0.7) {
          grad.addColorStop(0, palette.highlight);
          grad.addColorStop(0.5, palette.primary);
          grad.addColorStop(1, palette.shadow);
        } else {
          grad.addColorStop(0, palette.primary);
          grad.addColorStop(0.7, palette.accent);
          grad.addColorStop(1, palette.shadow);
        }

        ctx.strokeStyle = grad;
        ctx.fillStyle = palette.accent;

        ctx.beginPath();
        ctx.arc(screenX, screenY, thickness / 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Delicate inset marquise leaf stones along the band vines
        if (i % 8 === 0 && Math.abs(z) > 0.3) {
          ctx.save();
          ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
          ctx.strokeStyle = "rgba(200, 220, 255, 0.7)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(screenX, screenY, thickness * 0.55, thickness * 0.28, currentAngle + Math.PI / 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  // Draw the intricate prong basket and crown supporting the gemstone
  private drawSettingBasket(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    tilt: number,
    angle: number,
    palette: (typeof METAL_PALETTES)[MetalType],
    layer: "back" | "front"
  ) {
    const crownCenterY = cy - r * tilt * 0.85;
    const crownX = cx + Math.sin(angle) * 5;
    const basketHeight = r * 0.38;

    ctx.save();
    const prongs = 6;
    for (let p = 0; p < prongs; p++) {
      const prongAngle = (p / prongs) * Math.PI * 2 + angle;
      const pz = Math.cos(prongAngle);

      if (layer === "back" && pz > 0.1) continue;
      if (layer === "front" && pz <= 0.1) continue;

      const px = crownX + Math.sin(prongAngle) * (r * 0.28);
      const py = crownCenterY + Math.cos(prongAngle) * (r * 0.12);

      // Gold prong strut from base to crown
      const baseProngX = crownX + Math.sin(prongAngle) * (r * 0.12);
      const baseProngY = crownCenterY + basketHeight * 0.7;

      const prongGrad = ctx.createLinearGradient(baseProngX, baseProngY, px, py);
      prongGrad.addColorStop(0, palette.shadow);
      prongGrad.addColorStop(0.5, palette.primary);
      prongGrad.addColorStop(0.8, palette.highlight);
      prongGrad.addColorStop(1, palette.accent);

      ctx.strokeStyle = prongGrad;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(baseProngX, baseProngY);
      ctx.quadraticCurveTo(
        crownX + Math.sin(prongAngle) * (r * 0.2),
        crownCenterY + basketHeight * 0.3,
        px,
        py - basketHeight
      );
      ctx.stroke();

      // Prong tip bead securing the diamond
      ctx.fillStyle = palette.highlight;
      ctx.beginPath();
      ctx.arc(px, py - basketHeight, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Draw the pear-cut or brilliant diamond with realistic facet refractions
  private drawCenterDiamond(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    tilt: number,
    angle: number,
    config: RingStyleConfig
  ) {
    const headY = cy - r * tilt * 0.85 - r * 0.38;
    const headX = cx + Math.sin(angle) * 6;
    const diamondScale = (r * 0.42 * (config.carat / 2.0)) * 0.95;

    ctx.save();
    ctx.translate(headX, headY);

    // Pear cut diamond outline (matching reference image)
    const isPear = config.diamondShape === "pear";
    const aspectY = isPear ? 1.4 : 1.0;
    const diamondRotation = Math.sin(angle) * 0.12;
    ctx.rotate(diamondRotation);

    // Gemstone back pavilion glow & internal dispersion
    const innerGlow = ctx.createRadialGradient(0, 0, 5, 0, 0, diamondScale * 1.2);
    innerGlow.addColorStop(0, "rgba(255, 255, 255, 0.98)");
    innerGlow.addColorStop(0.3, "rgba(235, 245, 255, 0.92)");
    innerGlow.addColorStop(0.65, "rgba(220, 235, 250, 0.85)");
    innerGlow.addColorStop(0.85, "rgba(240, 230, 255, 0.7)");
    innerGlow.addColorStop(1, "rgba(200, 215, 235, 0.5)");

    // Outer contour path
    ctx.beginPath();
    if (isPear) {
      // Pear shape path: rounded bottom lobe, pointed tip top
      ctx.moveTo(0, -diamondScale * aspectY);
      ctx.bezierCurveTo(
        diamondScale * 0.9,
        -diamondScale * 0.4,
        diamondScale * 0.95,
        diamondScale * 0.6,
        0,
        diamondScale * 0.9
      );
      ctx.bezierCurveTo(
        -diamondScale * 0.95,
        diamondScale * 0.6,
        -diamondScale * 0.9,
        -diamondScale * 0.4,
        0,
        -diamondScale * aspectY
      );
    } else {
      // Brilliant round
      ctx.arc(0, 0, diamondScale, 0, Math.PI * 2);
    }
    ctx.closePath();

    ctx.fillStyle = innerGlow;
    ctx.shadowColor = "rgba(180, 210, 240, 0.45)";
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Prismatic Diamond Facets
    const facetAngles = 16;
    for (let f = 0; f < facetAngles; f++) {
      const fa = (f / facetAngles) * Math.PI * 2;
      const dynamicHue = (Math.sin(angle * 2 + fa * 3) + 1) * 30; // spectral dispersion
      const brightness = Math.max(0.15, (Math.cos(fa + angle * 2) + 1) / 2);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);

      const rad1 = diamondScale * (isPear ? (fa > Math.PI ? 1.2 : 0.85) : 0.95);
      const fx1 = Math.cos(fa) * rad1 * 0.7;
      const fy1 = Math.sin(fa) * rad1 * (isPear ? 1.1 : 0.7);

      const faNext = fa + (Math.PI * 2) / facetAngles;
      const rad2 = diamondScale * (isPear ? (faNext > Math.PI ? 1.2 : 0.85) : 0.95);
      const fx2 = Math.cos(faNext) * rad2 * 0.7;
      const fy2 = Math.sin(faNext) * rad2 * (isPear ? 1.1 : 0.7);

      ctx.lineTo(fx1, fy1);
      ctx.lineTo(fx2, fy2);
      ctx.closePath();

      // Prismatic color gradient per facet
      const facetGrad = ctx.createLinearGradient(0, 0, fx1, fy1);
      if (brightness > 0.75) {
        facetGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        facetGrad.addColorStop(0.5, `hsla(${200 + dynamicHue}, 80%, 90%, 0.9)`);
        facetGrad.addColorStop(1, `hsla(${50 + dynamicHue}, 90%, 92%, 0.85)`);
      } else if (brightness > 0.4) {
        facetGrad.addColorStop(0, "rgba(240, 245, 255, 0.8)");
        facetGrad.addColorStop(0.7, "rgba(215, 230, 248, 0.75)");
        facetGrad.addColorStop(1, "rgba(180, 205, 230, 0.7)");
      } else {
        facetGrad.addColorStop(0, "rgba(210, 225, 240, 0.65)");
        facetGrad.addColorStop(1, "rgba(160, 185, 210, 0.7)");
      }

      ctx.fillStyle = facetGrad;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 0.8;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Diamond Table facet (flat octagon/pear top facet)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, diamondScale * 0.45, diamondScale * (isPear ? 0.65 : 0.45), 0, 0, Math.PI * 2);
    const tableGrad = ctx.createLinearGradient(
      -diamondScale * 0.3,
      -diamondScale * 0.3,
      diamondScale * 0.3,
      diamondScale * 0.3
    );
    tableGrad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
    tableGrad.addColorStop(0.4, "rgba(245, 250, 255, 0.88)");
    tableGrad.addColorStop(1, "rgba(225, 240, 255, 0.78)");
    ctx.fillStyle = tableGrad;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    ctx.lineWidth = 1.2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  // Draw marquise diamond side petals flanking the center stone (as in the uploaded photo)
  private drawMarquiseSideLeaves(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    tilt: number,
    angle: number,
    palette: (typeof METAL_PALETTES)[MetalType]
  ) {
    const headY = cy - r * tilt * 0.85 - r * 0.26;
    const leafOffsets = [
      { side: -1, xOff: -r * 0.32, yOff: r * 0.05, rot: -0.65, scale: 0.9 },
      { side: -1, xOff: -r * 0.22, yOff: -r * 0.08, rot: -0.3, scale: 0.75 },
      { side: 1, xOff: r * 0.32, yOff: r * 0.05, rot: 0.65, scale: 0.9 },
      { side: 1, xOff: r * 0.22, yOff: -r * 0.08, rot: 0.3, scale: 0.75 },
    ];

    leafOffsets.forEach((leaf) => {
      // Perspective projection with camera rotation
      const leafAngle = angle + (leaf.side < 0 ? Math.PI * 0.2 : -Math.PI * 0.2);
      const depth = Math.cos(leafAngle);
      const projectedX = cx + leaf.xOff * Math.cos(angle) + leaf.side * 4;
      const projectedY = headY + leaf.yOff + depth * 6;

      ctx.save();
      ctx.translate(projectedX, projectedY);
      ctx.rotate(leaf.rot + Math.sin(angle) * 0.2);
      ctx.scale(leaf.scale, leaf.scale);

      // Gold marquise bezel cup
      ctx.fillStyle = palette.primary;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Marquise diamond facet
      const mGrad = ctx.createLinearGradient(-10, -5, 10, 5);
      mGrad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
      mGrad.addColorStop(0.5, "rgba(225, 240, 255, 0.92)");
      mGrad.addColorStop(1, "rgba(200, 220, 245, 0.85)");
      ctx.fillStyle = mGrad;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.quadraticCurveTo(0, -6.5, 14, 0);
      ctx.quadraticCurveTo(0, 6.5, -14, 0);
      ctx.fill();
      ctx.stroke();

      // Marquise center split facet
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.restore();
    });
  }

  // Draw natural diamond flare starbursts that twinkle during rotation
  private drawDiamondSparkles(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    tilt: number,
    angle: number,
    sparkleIntensity: number
  ) {
    if (sparkleIntensity <= 0) return;

    // Trigger sparkles at specific angle glints
    const glintCycle = (Math.sin(angle * 6) + 1) / 2;
    if (glintCycle < 0.6) return;

    const sparkleStrength = (glintCycle - 0.6) * 2.5 * sparkleIntensity;
    const crownY = cy - r * tilt * 0.85 - r * 0.42;
    const sparkleX = cx + Math.sin(angle * 3) * (r * 0.15);
    const sparkleY = crownY + Math.cos(angle * 2) * (r * 0.1);

    ctx.save();
    ctx.translate(sparkleX, sparkleY);

    const radius = 22 * sparkleStrength;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
    grad.addColorStop(0.2, "rgba(240, 250, 255, 0.85)");
    grad.addColorStop(0.5, "rgba(200, 230, 255, 0.4)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");

    // 4-point star flare
    ctx.fillStyle = grad;
    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2 + angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Center bright core
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, 3 * sparkleStrength, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
