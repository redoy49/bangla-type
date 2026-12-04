"use client";

import type { FinalResult } from "@/lib/engines/coreEngine";
import type { TestSettings } from "@/lib/types";

export async function exportScorecardPng(params: {
  result: FinalResult;
  settings: TestSettings;
  skillScore: number;
  skillLevel: string;
  nickname?: string;
}): Promise<void> {
  await document.fonts.ready;

  const width = 1200;
  const height = 630;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Background (#0A0A0A) + warm accent glow
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(600, 60, 20, 600, 120, 480);
  glow.addColorStop(0, "rgba(217, 119, 87, 0.22)");
  glow.addColorStop(1, "rgba(217, 119, 87, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer recessed tray
  roundRect(ctx, 64, 58, width - 128, height - 116, 24);
  ctx.fillStyle = "#0d0d0f";
  ctx.fill();
  ctx.strokeStyle = "#242429";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner surface
  roundRect(ctx, 76, 70, width - 152, height - 140, 18);
  ctx.fillStyle = "#141417";
  ctx.fill();
  ctx.strokeStyle = "rgba(217, 119, 87, 0.38)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header brand + logo mark
  roundRect(ctx, 116, 110, 42, 42, 10);
  ctx.strokeStyle = "#f2f2f2";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#f2f2f2";
  ctx.font = '700 22px "SolaimanLipi", "Noto Serif Bengali", sans-serif';
  ctx.fillText("ব", 127, 139);
  ctx.fillStyle = "#d97757";
  ctx.fillRect(146, 120, 3.5, 22);

  ctx.fillStyle = "#f2f2f2";
  ctx.font = '700 28px "Geist Mono", monospace';
  ctx.fillText("Bangla", 174, 141);
  const banglaW = ctx.measureText("Bangla").width;
  ctx.fillStyle = "#d97757";
  ctx.fillText("Type", 174 + banglaW, 141);

  // Mode badge on top-right
  const { settings } = params;
  const modeLabel = `${
    settings.language === "bangla"
      ? settings.keyboardMode === "bijoy"
        ? "BIJOY BAYANNO"
        : "AVRO PHONETIC"
      : "ENGLISH"
  } · ${settings.testMode.toUpperCase()}`;
  ctx.fillStyle = "#9a9a9a";
  ctx.font = '600 16px "Geist Mono", monospace';
  const badgeW = ctx.measureText(modeLabel).width + 32;
  roundRect(ctx, width - 116 - badgeW, 112, badgeW, 38, 19);
  ctx.fillStyle = "#1f1f24";
  ctx.fill();
  ctx.fillStyle = "#d97757";
  ctx.fillText(modeLabel, width - 116 - badgeW + 16, 137);

  if (params.nickname) {
    ctx.fillStyle = "#9a9a9a";
    ctx.font = '500 20px "Geist Mono", monospace';
    ctx.fillText(`@${params.nickname}`, 116, 195);
  }

  // 4-Column Stat Grid
  const cols = [
    { label: "WPM", val: String(params.result.wpm), accent: true },
    { label: "ACCURACY", val: `${params.result.accuracy}%`, accent: false },
    { label: "CONSISTENCY", val: `${params.result.consistency}%`, accent: false },
    { label: "SKILL SCORE", val: `${params.skillScore}`, accent: true },
  ];

  const gridTop = 225;
  const colW = (width - 232) / 4;
  cols.forEach((c, idx) => {
    const x = 116 + idx * colW;
    ctx.fillStyle = "#6b6b73";
    ctx.font = '600 14px "Geist Mono", monospace';
    ctx.fillText(c.label, x, gridTop);

    ctx.fillStyle = c.accent ? "#d97757" : "#f2f2f2";
    ctx.font = '700 66px "Geist Mono", monospace';
    ctx.fillText(c.val, x, gridTop + 72);
  });

  // WPM sparkline
  const samples = params.result.wpmSamples;
  if (samples.length >= 2) {
    const max = Math.max(...samples, 1);
    const min = Math.min(...samples, 0);
    const span = Math.max(1, max - min);
    const sx = 116;
    const sy = 375;
    const sw = width - 232;
    const sh = 76;

    ctx.beginPath();
    samples.forEach((v, i) => {
      const px = sx + (i / (samples.length - 1)) * sw;
      const py = sy + sh - ((v - min) / span) * sh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = "#d97757";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  // Footer
  ctx.fillStyle = "#9a9a9a";
  ctx.font = '500 18px "Geist Mono", monospace';
  ctx.fillText(
    `Rank: ${params.skillLevel}  ·  Raw ${params.result.rawWpm} WPM  ·  ${params.result.cpm} CPM`,
    116,
    518
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png")
  );
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `banglatype-${params.result.wpm}wpm.png`;
  a.click();
  URL.revokeObjectURL(url);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
