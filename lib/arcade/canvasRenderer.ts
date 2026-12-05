import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  RADAR_CENTER_X,
  RADAR_CENTER_Y,
  RADAR_CORE_RADIUS,
  SHIELD_FLOOR_Y,
  selectCoachTarget,
  type ArcadeRunState,
  type FallingTarget,
} from "@/lib/arcade/engine";

export interface RenderOptions {
  isLight: boolean;
  hintsEnabled: boolean;
  banglaFont: string;
  monoFont: string;
  reducedMotion: boolean;
}

const STARS = Array.from({ length: 42 }, (_, i) => ({
  x: ((i * 197 + 41) % (ARENA_WIDTH - 40)) + 20,
  y: ((i * 113 + 29) % (ARENA_HEIGHT - 80)) + 20,
  r: (i % 2) + 0.9,
  alpha: 0.14 + (i % 5) * 0.1,
}));

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawTargetHintPill(
  ctx: CanvasRenderingContext2D,
  target: FallingTarget,
  x: number,
  y: number,
  isLight: boolean,
  monoFont: string
): void {
  const steps = target.spec.steps;
  const label = target.spec.hintText;
  ctx.font = `700 12px ${monoFont}`;
  const textWidth = ctx.measureText(label).width;
  const pillW = Math.max(36, textWidth + 18);
  const pillH = 22;

  ctx.save();
  drawRoundedRect(ctx, x - pillW / 2, y - pillH / 2, pillW, pillH, 8);
  ctx.fillStyle = isLight ? "rgba(255, 255, 255, 0.94)" : "rgba(10, 10, 14, 0.84)";
  ctx.fill();
  ctx.lineWidth = target.stepProgress > 0 ? 1.5 : 1;
  ctx.strokeStyle =
    target.wrongFlash > 0.1
      ? "#F87171"
      : target.stepProgress > 0
        ? "#D97757"
        : isLight
          ? "rgba(24,24,27,0.16)"
          : "rgba(255,255,255,0.22)";
  ctx.stroke();

  // Colorize partial typed vs remaining steps cleanly when single-step or simple separator
  if (steps.length > 1 && target.stepProgress > 0) {
    const donePart = steps
      .slice(0, target.stepProgress)
      .map((s) => (target.spec.steps[0]?.keyLabel === s.keyLabel && s.shift ? s.keyLabel : s.display))
      .join("");
    const doneWidth = Math.min(textWidth, ctx.measureText(donePart).width);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const startX = x - textWidth / 2;
    ctx.fillStyle = isLight ? "#16A34A" : "#34D399";
    ctx.fillText(label.slice(0, Math.max(1, Math.round((doneWidth / Math.max(1, textWidth)) * label.length))), startX, y + 0.5);
    ctx.fillStyle = isLight ? "#C24A27" : "#FFB399";
    ctx.fillText(label.slice(Math.max(1, Math.round((doneWidth / Math.max(1, textWidth)) * label.length))), startX + doneWidth, y + 0.5);
  } else {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle =
      target.stepProgress > 0
        ? isLight
          ? "#C24A27"
          : "#FFB399"
        : isLight
          ? "#3F3D39"
          : "#E2E8F0";
    ctx.fillText(label, x, y + 0.5);
  }
  ctx.restore();
}

function drawCosmicOrDaylightBackdrop(
  ctx: CanvasRenderingContext2D,
  state: ArcadeRunState,
  opts: RenderOptions
): void {
  if (opts.isLight) {
    // Concept 10 Warm Daylight Paper backdrop
    ctx.fillStyle = "#EFECE5";
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    ctx.fillStyle = "rgba(24, 24, 27, 0.085)";
    for (let x = 24; x < ARENA_WIDTH; x += 28) {
      for (let y = 24; y < ARENA_HEIGHT; y += 28) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    ctx.strokeStyle = "rgba(217, 93, 57, 0.48)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, SHIELD_FLOOR_Y);
    ctx.lineTo(ARENA_WIDTH, SHIELD_FLOOR_Y);
    ctx.stroke();
    return;
  }

  // Concept 07 Cosmic Void backdrop
  ctx.fillStyle = "#07060C";
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  const violet = ctx.createRadialGradient(240, 140, 10, 240, 140, 340);
  violet.addColorStop(0, "rgba(109, 40, 217, 0.22)");
  violet.addColorStop(1, "rgba(109, 40, 217, 0)");
  ctx.fillStyle = violet;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  const coral = ctx.createRadialGradient(730, 210, 10, 730, 210, 360);
  coral.addColorStop(0, "rgba(217, 119, 87, 0.18)");
  coral.addColorStop(1, "rgba(217, 119, 87, 0)");
  ctx.fillStyle = coral;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  // Subtle starfield
  for (let i = 0; i < STARS.length; i++) {
    const s = STARS[i];
    const pulse = opts.reducedMotion ? 1 : 0.72 + 0.28 * Math.sin(state.elapsedSec * 2 + i);
    ctx.fillStyle = `rgba(255, 255, 255, ${(s.alpha * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Horizon defense arc
  ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(40, SHIELD_FLOOR_Y + 6);
  ctx.quadraticCurveTo(ARENA_WIDTH / 2, SHIELD_FLOOR_Y - 26, ARENA_WIDTH - 40, SHIELD_FLOOR_Y + 6);
  ctx.stroke();
}

function drawRadarBackdrop(
  ctx: CanvasRenderingContext2D,
  state: ArcadeRunState,
  opts: RenderOptions
): void {
  ctx.fillStyle = opts.isLight ? "#EFF4F8" : "#060A0E";
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  // Faint azimuth grid
  ctx.strokeStyle = opts.isLight ? "rgba(14, 116, 144, 0.07)" : "rgba(56, 189, 248, 0.05)";
  ctx.lineWidth = 1;
  for (let x = 0; x < ARENA_WIDTH; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ARENA_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < ARENA_HEIGHT; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA_WIDTH, y);
    ctx.stroke();
  }

  // Concentric radar rings
  const ringStroke = opts.isLight ? "rgba(2, 132, 199, 0.25)" : "rgba(56, 189, 248, 0.22)";
  const radii = [176, 126, 76, RADAR_CORE_RADIUS + 10];
  radii.forEach((r, idx) => {
    ctx.save();
    ctx.strokeStyle = ringStroke;
    ctx.lineWidth = idx === 0 ? 1.5 : 1;
    if (idx === 1) ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(RADAR_CENTER_X, RADAR_CENTER_Y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  // Crosshair axes
  ctx.strokeStyle = opts.isLight ? "rgba(2, 132, 199, 0.14)" : "rgba(56, 189, 248, 0.12)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(RADAR_CENTER_X - 186, RADAR_CENTER_Y);
  ctx.lineTo(RADAR_CENTER_X + 186, RADAR_CENTER_Y);
  ctx.moveTo(RADAR_CENTER_X, RADAR_CENTER_Y - 186);
  ctx.lineTo(RADAR_CENTER_X, RADAR_CENTER_Y + 186);
  ctx.stroke();

  // Sweeping sonar wedge
  if (!opts.reducedMotion) {
    const sweepAngle = (state.elapsedSec * 1.15) % (Math.PI * 2);
    const sweepColor = opts.isLight ? "rgba(2, 132, 199, 0.13)" : "rgba(56, 189, 248, 0.16)";
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(RADAR_CENTER_X, RADAR_CENTER_Y);
    ctx.arc(RADAR_CENTER_X, RADAR_CENTER_Y, 176, sweepAngle - 0.55, sweepAngle);
    ctx.closePath();
    ctx.fillStyle = sweepColor;
    ctx.fill();
    ctx.restore();
  }
}

function drawEmitterTurret(
  ctx: CanvasRenderingContext2D,
  state: ArcadeRunState,
  isLight: boolean
): void {
  const cx = state.skin === "radar" ? RADAR_CENTER_X : ARENA_WIDTH / 2;
  const cy = state.skin === "radar" ? RADAR_CENTER_Y : SHIELD_FLOOR_Y + 4;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.turretAngle + Math.PI / 2);

  if (state.skin === "radar") {
    ctx.fillStyle = isLight ? "#0284C7" : "#38BDF8";
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(11, 10);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
  } else if (state.skin === "cosmic" && !isLight) {
    // Glowing coral crystal prism cannon (Concept 07)
    ctx.shadowColor = "rgba(217, 119, 87, 0.7)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#D97757";
    ctx.strokeStyle = "#FFD8CA";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(15, 10);
    ctx.lineTo(-15, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Tactile matte hardware emitter (Daylight)
    drawRoundedRect(ctx, -18, -12, 36, 22, 7);
    ctx.fillStyle = isLight ? "#FFFFFF" : "#1C1A19";
    ctx.fill();
    ctx.strokeStyle = isLight ? "#D95D39" : "#E25D3B";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = isLight ? "#D95D39" : "#E25D3B";
    ctx.beginPath();
    ctx.arc(0, -1, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTarget(
  ctx: CanvasRenderingContext2D,
  target: FallingTarget,
  isPrimaryCoach: boolean,
  state: ArcadeRunState,
  opts: RenderOptions
): void {
  const isLocked = target.id === state.lockedTargetId || isPrimaryCoach;
  const isWrong = target.wrongFlash > 0.1;

  ctx.save();

  if (state.skin === "radar") {
    // Circular Sonar Blip (Concept 03)
    const r = target.radius;
    if (isLocked && !opts.reducedMotion) {
      ctx.shadowColor = isWrong ? "rgba(248,113,113,0.75)" : "rgba(217,119,87,0.65)";
      ctx.shadowBlur = 20;
    }
    ctx.beginPath();
    ctx.arc(target.x, target.y, r, 0, Math.PI * 2);
    ctx.fillStyle = opts.isLight
      ? isLocked
        ? "#FFF5F0"
        : "#FFFFFF"
      : isLocked
        ? "rgba(45, 20, 14, 0.94)"
        : "rgba(8, 22, 33, 0.92)";
    ctx.fill();
    ctx.lineWidth = isLocked ? 2.2 : 1.6;
    ctx.strokeStyle = isWrong
      ? "#F87171"
      : isLocked
        ? "#D97757"
        : opts.isLight
          ? "#0284C7"
          : "#38BDF8";
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = opts.isLight ? "#18181B" : "#FFFFFF";
    ctx.font = `700 28px ${opts.banglaFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(target.spec.glyph, target.x, target.y + 1);

    if (opts.hintsEnabled) {
      drawTargetHintPill(ctx, target, target.x, target.y + r + 14, opts.isLight, opts.monoFont);
    }
    ctx.restore();
    return;
  }

  if (state.skin === "cosmic" && !opts.isLight) {
    // Concept 07 Frosted Glass Orb
    const r = target.radius;
    if (isLocked) {
      ctx.shadowColor = isWrong ? "rgba(248,113,113,0.75)" : "rgba(217,119,87,0.65)";
      ctx.shadowBlur = 24;
    }
    const orbGrad = ctx.createRadialGradient(target.x - r * 0.32, target.y - r * 0.32, 4, target.x, target.y, r);
    orbGrad.addColorStop(0, "rgba(255, 255, 255, 0.24)");
    orbGrad.addColorStop(0.55, "rgba(255, 255, 255, 0.05)");
    orbGrad.addColorStop(1, isLocked ? "rgba(217, 119, 87, 0.24)" : "rgba(217, 119, 87, 0.11)");

    ctx.beginPath();
    ctx.arc(target.x, target.y, r, 0, Math.PI * 2);
    ctx.fillStyle = orbGrad;
    ctx.fill();
    ctx.lineWidth = isLocked ? 2 : 1.3;
    ctx.strokeStyle = isWrong
      ? "#F87171"
      : isLocked
        ? "#FDA487"
        : "rgba(255, 255, 255, 0.28)";
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = "#F8FAFC";
    ctx.font = `700 32px ${opts.banglaFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(target.spec.glyph, target.x, target.y - (opts.hintsEnabled ? 6 : 0));

    if (opts.hintsEnabled) {
      drawTargetHintPill(ctx, target, target.x, target.y + r - 8, false, opts.monoFont);
    }
    ctx.restore();
    return;
  }

  // Tactile Ceramic Tile (Light Mode Concept 10 Daylight Paper)
  const w = 78;
  const h = opts.hintsEnabled ? 84 : 74;
  const left = target.x - w / 2;
  const top = target.y - h / 2;

  if (opts.isLight) {
    // 3D paper drop extrusion
    drawRoundedRect(ctx, left, top + 4, w, h, 14);
    ctx.fillStyle = isWrong ? "#DC2626" : isLocked ? "#D95D39" : "#D6D0C4";
    ctx.fill();
  } else if (isLocked) {
    ctx.shadowColor = isWrong ? "rgba(248,113,113,0.65)" : "rgba(226,93,59,0.5)";
    ctx.shadowBlur = 20;
  }

  drawRoundedRect(ctx, left, top, w, h, 14);
  ctx.fillStyle = opts.isLight ? "#FFFFFF" : "#1D1917";
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = isLocked ? 2 : 1.2;
  ctx.strokeStyle = isWrong
    ? "#F87171"
    : isLocked
      ? opts.isLight
        ? "#D95D39"
        : "#E25D3B"
      : opts.isLight
        ? "#DED9CE"
        : "rgba(242, 235, 225, 0.16)";
  ctx.stroke();

  ctx.fillStyle = opts.isLight ? "#18181B" : "#F7F1E8";
  ctx.font = `700 32px ${opts.banglaFont}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(target.spec.glyph, target.x, target.y - (opts.hintsEnabled ? 11 : 0));

  if (opts.hintsEnabled) {
    drawTargetHintPill(ctx, target, target.x, target.y + 22, opts.isLight, opts.monoFont);
  }
  ctx.restore();
}

export function renderArcadeCanvas(
  ctx: CanvasRenderingContext2D,
  state: ArcadeRunState,
  opts: RenderOptions
): void {
  ctx.save();

  if (state.screenShake > 0.05 && !opts.reducedMotion) {
    const mag = state.screenShake * 4;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // 1. Skin Backdrop
  if (state.skin === "radar") {
    drawRadarBackdrop(ctx, state, opts);
  } else {
    drawCosmicOrDaylightBackdrop(ctx, state, opts);
  }

  const coachTarget = selectCoachTarget(state);

  // 2. Dashed lock line toward locked/active target in Radar mode
  if (state.skin === "radar" && coachTarget) {
    ctx.save();
    ctx.strokeStyle = opts.isLight ? "rgba(2,132,199,0.5)" : "rgba(56,189,248,0.55)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(RADAR_CENTER_X, RADAR_CENTER_Y);
    ctx.lineTo(coachTarget.x, coachTarget.y);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Falling / Incoming Targets
  for (const target of state.targets) {
    drawTarget(ctx, target, coachTarget?.id === target.id, state, opts);
  }

  // 4. Beams
  for (const l of state.lasers) {
    const alpha = Math.max(0, l.life / l.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = "round";
    ctx.strokeStyle = opts.isLight ? "rgba(217, 93, 57, 0.35)" : "rgba(217, 119, 87, 0.42)";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(l.fromX, l.fromY);
    ctx.lineTo(l.toX, l.toY);
    ctx.stroke();

    ctx.strokeStyle = opts.isLight ? "#D95D39" : "#FF926E";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(l.fromX, l.fromY);
    ctx.lineTo(l.toX, l.toY);
    ctx.stroke();

    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(l.fromX, l.fromY);
    ctx.lineTo(l.toX, l.toY);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Emitter Turret
  drawEmitterTurret(ctx, state, opts.isLight);

  // 6. Explosion Particles
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.shape === "shard") {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.4);
      ctx.lineTo(p.size, p.size);
      ctx.lineTo(-p.size, p.size);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. Floating Score / Miss Callouts
  for (const c of state.callouts) {
    const alpha = Math.max(0, c.life / c.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 17px ${opts.monoFont}`;
    ctx.textAlign = "center";
    ctx.fillStyle = c.isMiss
      ? "#F87171"
      : opts.isLight
        ? "#B44120"
        : "#FFE4D6";
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }

  ctx.restore();
}
