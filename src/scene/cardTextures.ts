import * as THREE from "three";
import { RANK_LABELS } from "../engine/rules";
import type { ModifierCard, ModifierKind, Rank, Suit } from "../engine/types";
import { SUIT_PALETTES } from "./constants";

// Chunky storybook playing-card texture aspect (1 : 1.32)
const TEX_W = 512;
const TEX_H = 676;

// Horizontal scalloped admission-ticket modifier aspect (1.12 : 0.78)
const MOD_TEX_W = 560;
const MOD_TEX_H = 390;

const ROUND_FONT = '"Trebuchet MS", "Avenir Next", "Arial Rounded MT Bold", system-ui, sans-serif';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPaperFibers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  alpha = 0.04,
  count = 700,
): void {
  ctx.save();
  let s = seed | 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const rad = 0.8 + rand() * 2.0;
    ctx.fillStyle =
      rand() > 0.45
        ? `rgba(128, 102, 70, ${alpha})`
        : `rgba(255, 252, 245, ${alpha * 1.4})`;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function traceSuitPath(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  size: number,
): void {
  const s = size;
  ctx.beginPath();
  if (suit === 0) {
    // Bold storybook Spade
    ctx.moveTo(0, -s * 0.92);
    ctx.bezierCurveTo(s * 0.56, -s * 0.36, s * 0.98, 0.0, s * 0.78, s * 0.38);
    ctx.bezierCurveTo(s * 0.6, s * 0.68, s * 0.2, s * 0.62, s * 0.14, s * 0.42);
    ctx.lineTo(s * 0.28, s * 0.9);
    ctx.lineTo(-s * 0.28, s * 0.9);
    ctx.lineTo(-s * 0.14, s * 0.42);
    ctx.bezierCurveTo(-s * 0.2, s * 0.62, -s * 0.6, s * 0.68, -s * 0.78, s * 0.38);
    ctx.bezierCurveTo(-s * 0.98, 0.0, -s * 0.56, -s * 0.36, 0, -s * 0.92);
  } else if (suit === 1) {
    // Plump matte gouache Heart
    ctx.moveTo(0, s * 0.86);
    ctx.bezierCurveTo(-s * 1.06, s * 0.16, -s * 0.98, -s * 0.74, -s * 0.44, -s * 0.78);
    ctx.bezierCurveTo(-s * 0.12, -s * 0.82, 0, -s * 0.44, 0, -s * 0.32);
    ctx.bezierCurveTo(0, -s * 0.44, s * 0.12, -s * 0.82, s * 0.44, -s * 0.78);
    ctx.bezierCurveTo(s * 0.98, -s * 0.74, s * 1.06, s * 0.16, 0, s * 0.86);
  } else if (suit === 2) {
    // Plump Clover Sage Club
    ctx.arc(0, -s * 0.42, s * 0.42, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.42 + s * 0.39, s * 0.14);
    ctx.arc(-s * 0.42, s * 0.14, s * 0.39, 0, Math.PI * 2);
    ctx.moveTo(s * 0.42 + s * 0.39, s * 0.14);
    ctx.arc(s * 0.42, s * 0.14, s * 0.39, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.14, s * 0.24);
    ctx.lineTo(s * 0.14, s * 0.24);
    ctx.lineTo(s * 0.3, s * 0.9);
    ctx.lineTo(-s * 0.3, s * 0.9);
    ctx.closePath();
  } else {
    // Soft faceted Diamond
    ctx.moveTo(0, -s * 0.92);
    ctx.quadraticCurveTo(s * 0.34, -s * 0.3, s * 0.78, 0);
    ctx.quadraticCurveTo(s * 0.34, s * 0.3, 0, s * 0.92);
    ctx.quadraticCurveTo(-s * 0.34, s * 0.3, -s * 0.78, 0);
    ctx.quadraticCurveTo(-s * 0.34, -s * 0.3, 0, -s * 0.92);
  }
}

function drawCutPaperSuit(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  highlight: string,
  withDropShadow = false,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (withDropShadow) {
    ctx.save();
    ctx.translate(8, 12);
    traceSuitPath(ctx, suit, size);
    ctx.fillStyle = "rgba(62, 46, 30, 0.24)";
    ctx.fill();
    ctx.restore();
  }

  traceSuitPath(ctx, suit, size);
  const grad = ctx.createLinearGradient(-size, -size, size, size);
  grad.addColorStop(0, highlight);
  grad.addColorStop(0.65, fill);
  grad.addColorStop(1, fill);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle crisp top-left paper-cut catch-light
  if (withDropShadow) {
    ctx.strokeStyle = "rgba(255, 252, 245, 0.42)";
    ctx.lineWidth = Math.max(2, size * 0.032);
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  ctx.restore();
}

export class CardTextureAtlas {
  private faceCache = new Map<string, THREE.CanvasTexture>();
  private modCache = new Map<string, THREE.CanvasTexture>();
  private backTexture: THREE.CanvasTexture | null = null;
  private sideTexture: THREE.CanvasTexture | null = null;
  private stageTexture: THREE.CanvasTexture | null = null;
  private maxAnisotropy: number;

  constructor(maxAnisotropy = 4) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
  }

  private configureTexture(canvas: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * 3-Layer Die-Cut Construction-Paper Playing Card Face.
   * Features a physically recessed center window with multi-pass top/left inner drop shadow
   * and a thick pop-up matte gouache suit emblem inside!
   */
  public getPlayingCardFace(suit: Suit, rank: Rank, isPreview = false): THREE.CanvasTexture {
    const key = `${suit}-${rank}-${isPreview ? "p" : "n"}`;
    const cached = this.faceCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement("canvas");
    canvas.width = TEX_W;
    canvas.height = TEX_H;
    const ctx = canvas.getContext("2d")!;
    const pal = SUIT_PALETTES[suit];
    const rankStr = RANK_LABELS[rank];

    // Layer 3 (outer card mat): warm matte cotton-ivory construction paper
    ctx.fillStyle = isPreview ? "#FFF8DC" : "#FAF3E2";
    ctx.fillRect(0, 0, TEX_W, TEX_H);
    drawPaperFibers(ctx, TEX_W, TEX_H, suit * 113 + rank * 41 + 17, 0.042, 800);

    // Subtle matte outer paper edge rim
    roundRectPath(ctx, 10, 10, TEX_W - 20, TEX_H - 20, 40);
    ctx.strokeStyle = isPreview ? "#E0A62C" : "rgba(182, 162, 130, 0.45)";
    ctx.lineWidth = isPreview ? 12 : 4;
    ctx.stroke();

    // Layer 2 (physically recessed center die-cut paper window!)
    const winX = 112;
    const winY = 122;
    const winW = TEX_W - winX * 2;
    const winH = TEX_H - winY * 2;
    const winR = 26;

    // Backing sheet inside recessed window (darker warm sand paper)
    roundRectPath(ctx, winX, winY, winW, winH, winR);
    ctx.fillStyle = isPreview ? "#F7EBBE" : "#EBE0C7";
    ctx.fill();
    drawPaperFibers(ctx, TEX_W, TEX_H, suit * 37 + rank * 19 + 5, 0.03, 350);

    // Deep realistic inner cutout drop shadow clipped strictly inside window!
    ctx.save();
    roundRectPath(ctx, winX, winY, winW, winH, winR);
    ctx.clip();

    // Cast shadow from top & left cut-paper wall
    ctx.shadowColor = "rgba(62, 44, 24, 0.34)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 10;
    ctx.shadowOffsetY = 14;
    roundRectPath(ctx, winX - 24, winY - 24, winW + 48, winH + 48, winR + 14);
    ctx.strokeStyle = "#FAF3E2";
    ctx.lineWidth = 44;
    ctx.stroke();
    ctx.restore();

    // Subtle top-left bevel wall edge inside the cutout window
    roundRectPath(ctx, winX, winY, winW, winH, winR);
    ctx.strokeStyle = "rgba(130, 104, 72, 0.35)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Catch-light along bottom/right window lip
    ctx.save();
    roundRectPath(ctx, winX - 2, winY - 2, winW + 4, winH + 4, winR + 2);
    ctx.strokeStyle = "rgba(255, 252, 244, 0.85)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Layer 1 (pop-up die-cut suit emblem floating inside the recessed window!)
    drawCutPaperSuit(
      ctx,
      suit,
      TEX_W / 2,
      TEX_H / 2 + 2,
      106,
      pal.ink,
      pal.accent,
      true,
    );

    // Bold rounded storybook corner index (Top-Left: large rank + mini suit stacked neatly)
    ctx.fillStyle = pal.ink;
    ctx.font = `900 ${rankStr === "10" ? 82 : 96}px ${ROUND_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(rankStr, 62, 34);
    drawCutPaperSuit(ctx, suit, 62, 162, 26, pal.ink, pal.accent, false);

    // Bottom-Right symmetrical rotated index
    ctx.save();
    ctx.translate(TEX_W, TEX_H);
    ctx.rotate(Math.PI);
    ctx.fillStyle = pal.ink;
    ctx.font = `900 ${rankStr === "10" ? 82 : 96}px ${ROUND_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(rankStr, 62, 34);
    drawCutPaperSuit(ctx, suit, 62, 162, 26, pal.ink, pal.accent, false);
    ctx.restore();

    // Tiny subtle stitched accent dots for Aces & Face cards
    if (rank === 0 || rank >= 10) {
      ctx.fillStyle = pal.border;
      for (const [dx, dy] of [
        [TEX_W / 2, 66],
        [TEX_W / 2, TEX_H - 66],
      ]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = this.configureTexture(canvas);
    this.faceCache.set(key, tex);
    return tex;
  }

  public getCardBack(): THREE.CanvasTexture {
    if (this.backTexture) return this.backTexture;

    const canvas = document.createElement("canvas");
    canvas.width = TEX_W;
    canvas.height = TEX_H;
    const ctx = canvas.getContext("2d")!;

    ctx.fillStyle = "#FAF3E2";
    ctx.fillRect(0, 0, TEX_W, TEX_H);
    drawPaperFibers(ctx, TEX_W, TEX_H, 2026, 0.04, 650);

    roundRectPath(ctx, 32, 32, TEX_W - 64, TEX_H - 64, 30);
    ctx.fillStyle = "#8AA582";
    ctx.fill();

    roundRectPath(ctx, 54, 54, TEX_W - 108, TEX_H - 108, 22);
    ctx.strokeStyle = "#FAF3E2";
    ctx.lineWidth = 6;
    ctx.setLineDash([16, 12]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Terracotta inner diamond medallion
    ctx.save();
    ctx.translate(TEX_W / 2, TEX_H / 2);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#D79678";
    roundRectPath(ctx, -110, -110, 220, 220, 24);
    ctx.fill();
    ctx.restore();

    // Ivory circle rosette with 4 gouache suits
    ctx.fillStyle = "#FAF3E2";
    ctx.beginPath();
    ctx.arc(TEX_W / 2, TEX_H / 2, 108, 0, Math.PI * 2);
    ctx.fill();
    drawCutPaperSuit(ctx, 0, TEX_W / 2 - 42, TEX_H / 2 - 40, 28, SUIT_PALETTES[0].ink, SUIT_PALETTES[0].accent);
    drawCutPaperSuit(ctx, 1, TEX_W / 2 + 42, TEX_H / 2 - 40, 28, SUIT_PALETTES[1].ink, SUIT_PALETTES[1].accent);
    drawCutPaperSuit(ctx, 2, TEX_W / 2 - 42, TEX_H / 2 + 40, 28, SUIT_PALETTES[2].ink, SUIT_PALETTES[2].accent);
    drawCutPaperSuit(ctx, 3, TEX_W / 2 + 42, TEX_H / 2 + 40, 28, SUIT_PALETTES[3].ink, SUIT_PALETTES[3].accent);

    this.backTexture = this.configureTexture(canvas);
    return this.backTexture;
  }

  public getCardSide(): THREE.CanvasTexture {
    if (this.sideTexture) return this.sideTexture;
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#E9DEC6";
    ctx.fillRect(0, 0, 64, 64);
    drawPaperFibers(ctx, 64, 64, 7, 0.05, 80);
    this.sideTexture = this.configureTexture(canvas);
    return this.sideTexture;
  }

  /**
   * Scalloped Die-Cut Craft Admission Ticket Modifier Texture (560 x 390).
   */
  public getModifierTexture(mod: ModifierCard): THREE.CanvasTexture {
    const key: ModifierKind = mod.kind;
    const cached = this.modCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement("canvas");
    canvas.width = MOD_TEX_W;
    canvas.height = MOD_TEX_H;
    const ctx = canvas.getContext("2d")!;

    let fill = "#7AA36E"; // Clover Sage for Rank Up
    let rim = "#B6CFAF";
    let deep = "#496D3F";
    let tag = "RANK UP";

    if (mod.category === "value_neg") {
      fill = "#DA6D62"; // Poppy Terracotta for Rank Down
      rim = "#F0B6AE";
      deep = "#9A3931";
      tag = "RANK DOWN";
    } else if (mod.kind === "add_3") {
      fill = "#DFAA49"; // Honey Gold highlight on +3
      rim = "#F5D999";
      deep = "#996917";
      tag = "BIG BOOST";
    } else if (mod.category === "suit") {
      fill = "#34859A"; // Cobalt Teal for Suit Cycle
      rim = "#99CFD9";
      deep = "#1D5665";
      tag = mod.amount === 1 ? "NEXT SUIT" : "PREV SUIT";
    } else if (mod.category === "swap") {
      fill = "#8E69A1"; // Soft Storybook Plum for Swap
      rim = "#CAB3D6";
      deep = "#563A66";
      tag = "ADJ. SWAP";
    }

    // Thick matte gouache ticket stock
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, MOD_TEX_W, MOD_TEX_H);
    drawPaperFibers(ctx, MOD_TEX_W, MOD_TEX_H, key.length * 149 + 3, 0.055, 650);

    // Subtle inset double ticket frame matching scalloped perimeter
    roundRectPath(ctx, 56, 36, MOD_TEX_W - 112, MOD_TEX_H - 72, 24);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 7;
    ctx.stroke();

    roundRectPath(ctx, 72, 52, MOD_TEX_W - 144, MOD_TEX_H - 104, 18);
    ctx.strokeStyle = "rgba(255, 250, 240, 0.55)";
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 9]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small decorative side ticket punch holes
    ctx.fillStyle = deep;
    ctx.globalAlpha = 0.25;
    for (const [hx, hy] of [
      [104, MOD_TEX_H / 2],
      [MOD_TEX_W - 104, MOD_TEX_H / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(hx, hy, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Center bold cutout emblem
    const cx = MOD_TEX_W / 2;
    const cy = MOD_TEX_H / 2 - 18;

    if (mod.category === "value_pos" || mod.category === "value_neg") {
      // Die-cut raised ivory numeral casting soft drop shadow onto colored ticket paper
      ctx.save();
      ctx.font = `900 186px ${ROUND_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(38, 24, 16, 0.28)";
      ctx.fillText(mod.label, cx + 6, cy + 10);
      ctx.fillStyle = "#FCF7EA";
      ctx.fillText(mod.label, cx, cy);
      ctx.restore();
    } else if (mod.category === "suit") {
      // Crystal clear circular 4-suit rotation ring with white cutout arrow
      const clockwise = (mod.amount ?? 1) > 0;
      const ringR = 86;

      ctx.save();
      ctx.strokeStyle = "rgba(252, 247, 234, 0.45)";
      ctx.lineWidth = 7;
      ctx.setLineDash([10, 9]);
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Directional arrow chevrons
      const angles = [-Math.PI / 4, Math.PI / 4, (3 * Math.PI) / 4, (-3 * Math.PI) / 4];
      for (const a of angles) {
        const ax = cx + Math.cos(a) * ringR;
        const ay = cy + Math.sin(a) * ringR;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(a + (clockwise ? Math.PI / 2 : -Math.PI / 2));
        ctx.fillStyle = "#FCF7EA";
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(-9, -11);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-9, 11);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      const suitPos: [Suit, number, number][] = [
        [0, cx, cy - ringR],
        [1, cx + ringR, cy],
        [2, cx, cy + ringR],
        [3, cx - ringR, cy],
      ];
      for (const [s, sx, sy] of suitPos) {
        ctx.fillStyle = "#FCF7EA";
        ctx.beginPath();
        ctx.arc(sx, sy, 28, 0, Math.PI * 2);
        ctx.fill();
        drawCutPaperSuit(ctx, s, sx, sy, 18, SUIT_PALETTES[s].ink, SUIT_PALETTES[s].accent);
      }

      ctx.fillStyle = "#FCF7EA";
      ctx.font = `900 84px ${ROUND_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(mod.label, cx, cy + 4);
    } else {
      // Crisp bidirectional cutout swap arrows (inspired directly by Concept 2!)
      ctx.save();
      const drawArrow = (y: number, dir: 1 | -1) => {
        ctx.fillStyle = "rgba(38, 24, 16, 0.25)";
        ctx.save();
        ctx.translate(4, 7);
        ctx.beginPath();
        if (dir === 1) {
          ctx.moveTo(cx - 102, y - 16);
          ctx.lineTo(cx + 38, y - 16);
          ctx.lineTo(cx + 38, y - 38);
          ctx.lineTo(cx + 104, y);
          ctx.lineTo(cx + 38, y + 38);
          ctx.lineTo(cx + 38, y + 16);
          ctx.lineTo(cx - 102, y + 16);
        } else {
          ctx.moveTo(cx + 102, y - 16);
          ctx.lineTo(cx - 38, y - 16);
          ctx.lineTo(cx - 38, y - 38);
          ctx.lineTo(cx - 104, y);
          ctx.lineTo(cx - 38, y + 38);
          ctx.lineTo(cx - 38, y + 16);
          ctx.lineTo(cx + 102, y + 16);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = "#FCF7EA";
        ctx.beginPath();
        if (dir === 1) {
          ctx.moveTo(cx - 102, y - 16);
          ctx.lineTo(cx + 38, y - 16);
          ctx.lineTo(cx + 38, y - 38);
          ctx.lineTo(cx + 104, y);
          ctx.lineTo(cx + 38, y + 38);
          ctx.lineTo(cx + 38, y + 16);
          ctx.lineTo(cx - 102, y + 16);
        } else {
          ctx.moveTo(cx + 102, y - 16);
          ctx.lineTo(cx - 38, y - 16);
          ctx.lineTo(cx - 38, y - 38);
          ctx.lineTo(cx - 104, y);
          ctx.lineTo(cx - 38, y + 38);
          ctx.lineTo(cx - 38, y + 16);
          ctx.lineTo(cx + 102, y + 16);
        }
        ctx.closePath();
        ctx.fill();
      };
      drawArrow(cy - 36, 1);
      drawArrow(cy + 36, -1);
      ctx.restore();
    }

    // Crisp bottom micro label pill inside ticket
    ctx.fillStyle = "rgba(255, 250, 240, 0.9)";
    roundRectPath(ctx, cx - 104, MOD_TEX_H - 96, 208, 38, 19);
    ctx.fill();
    ctx.fillStyle = deep;
    ctx.font = `900 22px ${ROUND_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, cx, MOD_TEX_H - 76);

    const tex = this.configureTexture(canvas);
    this.modCache.set(key, tex);
    return tex;
  }

  /**
   * Seamless matte warm-ivory fibrous construction paper stage surface (zero striping).
   */
  public getIvoryStageTexture(): THREE.CanvasTexture {
    if (this.stageTexture) return this.stageTexture;

    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;

    ctx.fillStyle = "#F7F0DF";
    ctx.fillRect(0, 0, 512, 512);
    drawPaperFibers(ctx, 512, 512, 9001, 0.036, 1500);

    // Subtle organic fiber threads (short faint strokes, uniform across tile)
    ctx.strokeStyle = "rgba(155, 132, 100, 0.045)";
    ctx.lineWidth = 1;
    let s = 1337;
    const rand = () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < 220; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const ang = rand() * Math.PI * 2;
      const len = 4 + rand() * 9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }

    const tex = this.configureTexture(canvas, true);
    tex.repeat.set(5, 5);
    this.stageTexture = tex;
    return tex;
  }

  public dispose(): void {
    for (const tex of this.faceCache.values()) tex.dispose();
    for (const tex of this.modCache.values()) tex.dispose();
    this.faceCache.clear();
    this.modCache.clear();
    this.backTexture?.dispose();
    this.sideTexture?.dispose();
    this.stageTexture?.dispose();
  }
}
