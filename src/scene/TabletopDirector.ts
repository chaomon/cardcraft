import * as THREE from "three";
import type { SoundEngine } from "../audio/soundEngine";
import { getCraftRecipe } from "../engine/crafting";
import { previewMove } from "../engine/preview";
import { getAdjacentIndices } from "../engine/rules";
import type {
  CraftRecipe,
  GameEvent,
  GameState,
  MatchedLine,
  MovePreview,
  PlayingCard,
} from "../engine/types";
import { Card3D } from "./cardMesh";
import { CardTextureAtlas } from "./cardTextures";
import {
  BOARD_CENTER_Y,
  BOARD_WIDTH,
  CARD_H,
  DIORAMA_CONFETTI_COLORS,
  HAND_Y,
  MOD_H,
  RIVER_SCALE,
  RIVER_Y,
  SUIT_PALETTES,
  deterministicRotation,
  getBoardCellPos,
  getBoardRowY,
  getHandSlotPose,
  getRiverCellPos,
} from "./constants";
import { MatchLineRibbons, PaperParticleSystem } from "./particles";
import { createTabletopRig, type TabletopRig } from "./tabletop";

export type InteractionMode = "normal" | "snip";

export interface SelectionSnapshot {
  selectedModifierIndex: number | null;
  swapFirstIndex: number | null;
  isDragging: boolean;
  interactionMode: InteractionMode;
}

export interface ScreenCallout {
  id: string;
  screenX: number;
  screenY: number;
  title: string;
  score: number;
  wave: number;
  isBig: boolean;
}

export interface CraftPreviewSnapshot {
  firstIndex: number;
  secondIndex: number;
  recipe: CraftRecipe;
}

export interface TabletopCallbacks {
  onApplyModifier: (modifierIndex: number, boardIndex: number) => void;
  onApplySwap: (modifierIndex: number, firstIndex: number, secondIndex: number) => void;
  onApplyWild: (modifierIndex: number, boardIndex: number) => void;
  onApplyClone: (modifierIndex: number, sourceIndex: number, targetIndex: number) => void;
  onCraftTickets: (firstIndex: number, secondIndex: number) => void;
  onSnipCard: (boardIndex: number) => void;
  onDevMutateCard?: (boardIndex: number, prop: "rank" | "suit", delta: number) => void;
  onSelectionChange: (sel: SelectionSnapshot) => void;
  onHoverPreview: (preview: MovePreview | null, boardIndex: number | null) => void;
  onCraftHoverPreview: (craft: CraftPreviewSnapshot | null) => void;
  onAnimationChange: (isAnimating: boolean) => void;
  onWaveProgress: (score: number, gauge: number, wave: number) => void;
  onCallout: (callout: ScreenCallout) => void;
}

interface TimedTween {
  elapsed: number;
  duration: number;
  update: (t: number) => void;
  done: () => void;
}

const DRAG_PLANE = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.92);
const DRAG_THRESHOLD_PX = 8;

export class TabletopDirector {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly atlas: CardTextureAtlas;
  private readonly tabletop: TabletopRig;
  private readonly particles: PaperParticleSystem;
  private readonly matchRibbons: MatchLineRibbons;
  private readonly previewRibbons: MatchLineRibbons;
  private readonly sound: SoundEngine;
  private readonly callbacks: TabletopCallbacks;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly tmpVec3 = new THREE.Vector3();

  private boardCards: (Card3D | null)[] = new Array(25).fill(null);
  private riverCards: (Card3D | null)[] = new Array(5).fill(null);
  private handCards: Card3D[] = [];
  private transientCards: Card3D[] = [];

  private state: GameState | null = null;
  private isWelcomeIdle = true;
  private isAnimating = false;
  private isCompact = false;
  private isDevMode = false;

  private interactionMode: InteractionMode = "normal";
  private selectedModifierIndex: number | null = null;
  private swapFirstIndex: number | null = null;
  private hoveredBoardIndex: number | null = null;
  private hoveredHandIndex: number | null = null;
  private hoveredCraftPartnerIndex: number | null = null;
  private previewedCardBackup: { boardIndex: number; card: PlayingCard } | null = null;

  // Pointer / Drag tracking
  private activePointerId: number | null = null;
  private pointerDownPos = { x: 0, y: 0 };
  private pointerDownHandIndex: number | null = null;
  private isDragging = false;
  private dragLastWorld = new THREE.Vector3();
  private dragVelocity = new THREE.Vector2();

  // Camera base & juice
  private baseCamPos = new THREE.Vector3(0, 0, 14);
  private baseCamTarget = new THREE.Vector3(0, 0, 0);
  private parallaxTarget = new THREE.Vector2();
  private parallaxCurrent = new THREE.Vector2();
  private shakeIntensity = 0;
  private themeHardCurrent = 0;
  private themeHardTarget = 0;

  private tweens: TimedTween[] = [];
  private rafId: number | null = null;
  private lastTime = 0;
  private elapsedTime = 0;
  private resizeObserver: ResizeObserver;
  private viewportResizeHandler: () => void;
  private contextLostHandler: (e: Event) => void;
  private contextRestoredHandler: () => void;
  private disposed = false;

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    callbacks: TabletopCallbacks,
  ) {
    this.container = container;
    this.sound = sound;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 60);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.touchAction = "none";
    this.renderer.domElement.setAttribute("aria-label", "CardCraft 3D Tabletop");
    this.container.appendChild(this.renderer.domElement);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.atlas = new CardTextureAtlas(maxAniso);
    this.tabletop = createTabletopRig(this.scene, this.atlas, maxAniso);

    this.particles = new PaperParticleSystem();
    this.scene.add(this.particles.mesh);

    this.matchRibbons = new MatchLineRibbons(0xffd036, 0.85);
    this.scene.add(this.matchRibbons.group);

    this.previewRibbons = new MatchLineRibbons(0x38bdf8, 0.45);
    this.scene.add(this.previewRibbons.group);

    this.contextLostHandler = (e) => {
      e.preventDefault();
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    };
    this.contextRestoredHandler = () => {
      this.lastTime = performance.now();
      this.loop(this.lastTime);
    };
    this.renderer.domElement.addEventListener("webglcontextlost", this.contextLostHandler);
    this.renderer.domElement.addEventListener("webglcontextrestored", this.contextRestoredHandler);

    this.bindPointerEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.viewportResizeHandler = () => this.handleResize();
    window.visualViewport?.addEventListener("resize", this.viewportResizeHandler);
    this.handleResize();

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  public setDevMode(enabled: boolean): void {
    this.isDevMode = enabled;
  }

  public refreshFraming(): void {
    this.handleResize();
  }

  public setWelcomeIdle(idle: boolean): void {
    this.isWelcomeIdle = idle;
    if (idle) {
      this.clearSelection();
    }
    this.updateCameraFraming();
  }

  public setInteractionMode(mode: InteractionMode): void {
    if (this.isAnimating) return;
    if (this.interactionMode === mode) return;
    this.interactionMode = mode;
    if (mode === "snip") {
      this.selectedModifierIndex = null;
      this.swapFirstIndex = null;
      this.clearPreview();
    }
    this.refreshHalos();
    this.layoutAllTargets();
    this.emitSelection();
  }

  public clearSelection(): void {
    this.interactionMode = "normal";
    this.selectedModifierIndex = null;
    this.swapFirstIndex = null;
    this.isDragging = false;
    this.pointerDownHandIndex = null;
    this.clearPreview();
    this.refreshHalos();
    this.layoutAllTargets();
    this.emitSelection();
  }

  private getFaceTex(card: PlayingCard, isPreview = false): THREE.CanvasTexture {
    if (card.isWild) return this.atlas.getWildPlayingCardFace(isPreview);
    return this.atlas.getPlayingCardFace(card.suit, card.rank, isPreview);
  }

  public syncStateImmediate(state: GameState): void {
    this.state = state;
    this.themeHardTarget = state.mode === "hard" ? 1 : 0;
    this.tabletop.setBonusTileIndex(state.bonusTileIndex);
    this.clearAllCards();
    this.matchRibbons.clear();
    this.previewRibbons.clear();
    this.clearSelection();

    const backTex = this.atlas.getCardBack();
    const sideTex = this.atlas.getCardSide();

    // Board
    this.boardCards = state.board.map((card, i) => {
      const c3d = new Card3D(
        card.id,
        "board",
        i,
        this.getFaceTex(card),
        backTex,
        sideTex,
      );
      this.scene.add(c3d.group);
      return c3d;
    });

    // River
    this.riverCards = state.river.map((card, col) => {
      const c3d = new Card3D(
        card.id,
        "river",
        col,
        this.getFaceTex(card),
        backTex,
        sideTex,
      );
      this.scene.add(c3d.group);
      return c3d;
    });

    // Hand
    this.handCards = state.hand.map((mod, i) => {
      const c3d = new Card3D(
        mod.id,
        "hand",
        i,
        this.atlas.getModifierTexture(mod),
        backTex,
        sideTex,
      );
      this.scene.add(c3d.group);
      return c3d;
    });

    this.layoutAllTargets();
    for (const c of this.boardCards) c?.snapToTarget();
    for (const c of this.riverCards) c?.snapToTarget();
    for (const c of this.handCards) c.snapToTarget();
    this.refreshHalos();
  }

  public async playEvents(events: GameEvent[], settledState: GameState): Promise<void> {
    if (this.disposed) return;
    this.isAnimating = true;
    this.callbacks.onAnimationChange(true);
    this.clearPreview();
    this.selectedModifierIndex = null;
    this.swapFirstIndex = null;
    this.interactionMode = "normal";
    this.isDragging = false;
    this.emitSelection();
    this.refreshHalos();

    let runningScore = this.state?.score ?? settledState.score;

    try {
      for (const evt of events) {
        if (this.disposed) return;
        await this.choreographEvent(evt, (delta) => {
          runningScore += delta;
          return runningScore;
        });
      }
    } finally {
      this.matchRibbons.clear();
      this.state = settledState;
      this.themeHardTarget = settledState.mode === "hard" ? 1 : 0;
      this.ensureMeshesMatchState(settledState);
      this.layoutAllTargets();
      this.refreshHalos();
      this.isAnimating = false;
      this.callbacks.onAnimationChange(false);
    }
  }

  private async choreographEvent(
    evt: GameEvent,
    addScore: (delta: number) => number,
  ): Promise<void> {
    switch (evt.type) {
      case "CARD_MODIFIED": {
        const modCard = this.handCards[evt.modifierIndex];
        const target = this.boardCards[evt.boardIndex];
        const cell = getBoardCellPos(evt.boardIndex);

        if (modCard) {
          this.handCards.splice(evt.modifierIndex, 1);
          this.reindexHand();
          this.transientCards.push(modCard);
          modCard.isSpringEnabled = false;
          const startPos = modCard.group.position.clone();
          const startRot = modCard.group.rotation.clone();
          await this.tween(0.18, (t) => {
            const e = 1 - Math.pow(1 - t, 3);
            modCard.group.position.lerpVectors(
              startPos,
              new THREE.Vector3(cell.x, cell.y, 0.55),
              e,
            );
            modCard.group.position.z += Math.sin(t * Math.PI) * 0.45;
            modCard.group.scale.setScalar(1 - 0.55 * e);
            modCard.group.rotation.z = startRot.z * (1 - e);
          });
          this.removeTransient(modCard);
          this.layoutHandTargets();
        }

        if (target) {
          this.sound.playFlip();
          target.isSpringEnabled = false;
          const baseZRot = deterministicRotation(target.id);
          let swappedFace = false;
          const nextTex = this.atlas.getPlayingCardFace(evt.after.suit, evt.after.rank);
          await this.tween(0.28, (t) => {
            const flipAngle = t * Math.PI * 2;
            const lift = Math.sin(t * Math.PI) * 0.65;
            target.group.position.set(cell.x, cell.y, lift);
            target.group.rotation.set(0, flipAngle, baseZRot);
            target.group.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.08);
            if (!swappedFace && t >= 0.25) {
              swappedFace = true;
              target.setFrontTexture(nextTex);
            }
          });
          target.group.rotation.set(0, 0, baseZRot);
          target.isSpringEnabled = true;
          this.particles.burst(
            new THREE.Vector3(cell.x, cell.y, 0.2),
            [SUIT_PALETTES[evt.after.suit].accent, "#FFE082", "#FFFFFF"],
            14,
            2.6,
          );
        }
        return;
      }

      case "CARDS_SWAPPED": {
        const modCard = this.handCards[evt.modifierIndex];
        if (modCard) {
          this.handCards.splice(evt.modifierIndex, 1);
          this.reindexHand();
          this.removeTransientOrAdd(modCard);
          this.layoutHandTargets();
        }
        const a = this.boardCards[evt.fromIndex];
        const b = this.boardCards[evt.toIndex];
        const posA = getBoardCellPos(evt.fromIndex);
        const posB = getBoardCellPos(evt.toIndex);

        if (a && b) {
          this.sound.playSwap();
          a.isSpringEnabled = false;
          b.isSpringEnabled = false;
          await this.tween(0.32, (t) => {
            const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            const arc = Math.sin(t * Math.PI);
            a.group.position.set(
              THREE.MathUtils.lerp(posA.x, posB.x, e),
              THREE.MathUtils.lerp(posA.y, posB.y, e),
              arc * 0.65,
            );
            b.group.position.set(
              THREE.MathUtils.lerp(posB.x, posA.x, e),
              THREE.MathUtils.lerp(posB.y, posA.y, e),
              arc * 0.16,
            );
            a.group.rotation.z = arc * 0.18;
            b.group.rotation.z = -arc * 0.12;
          });
          a.isSpringEnabled = true;
          b.isSpringEnabled = true;
          this.boardCards[evt.fromIndex] = b;
          this.boardCards[evt.toIndex] = a;
          b.setMeta("board", evt.fromIndex);
          a.setMeta("board", evt.toIndex);
          this.layoutBoardTargets();
        }
        return;
      }

      case "CARD_WILDED": {
        const modCard = this.handCards[evt.modifierIndex];
        const target = this.boardCards[evt.boardIndex];
        const cell = getBoardCellPos(evt.boardIndex);
        if (modCard) {
          this.handCards.splice(evt.modifierIndex, 1);
          this.reindexHand();
          this.removeTransientOrAdd(modCard);
          this.layoutHandTargets();
        }
        if (target) {
          this.sound.playWildStamp();
          target.isSpringEnabled = false;
          const baseZRot = deterministicRotation(target.id);
          let swappedFace = false;
          const nextTex = this.atlas.getWildPlayingCardFace(false);
          await this.tween(0.32, (t) => {
            const flipAngle = t * Math.PI * 2;
            const lift = Math.sin(t * Math.PI) * 0.72;
            target.group.position.set(cell.x, cell.y, lift);
            target.group.rotation.set(0, flipAngle, baseZRot);
            target.group.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.14);
            if (!swappedFace && t >= 0.25) {
              swappedFace = true;
              target.setFrontTexture(nextTex);
            }
          });
          target.group.rotation.set(0, 0, baseZRot);
          target.isSpringEnabled = true;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.12);
          this.particles.burst(
            new THREE.Vector3(cell.x, cell.y, 0.25),
            ["#FDE047", "#E6AE4C", "#FFFFFF", "#F59E0B"],
            26,
            4.0,
          );
        }
        return;
      }

      case "CARD_CLONED": {
        const modCard = this.handCards[evt.modifierIndex];
        if (modCard) {
          this.handCards.splice(evt.modifierIndex, 1);
          this.reindexHand();
          this.removeTransientOrAdd(modCard);
          this.layoutHandTargets();
        }
        const src = this.boardCards[evt.sourceIndex];
        const dst = this.boardCards[evt.targetIndex];
        const dstPos = getBoardCellPos(evt.targetIndex);
        if (src) {
          src.setHalo("match");
        }
        if (dst) {
          this.sound.playFlip();
          dst.isSpringEnabled = false;
          const baseZRot = deterministicRotation(dst.id);
          let swappedFace = false;
          const nextTex = this.getFaceTex(evt.after, false);
          await this.tween(0.3, (t) => {
            const lift = Math.sin(t * Math.PI) * 0.65;
            dst.group.position.set(dstPos.x, dstPos.y, lift);
            dst.group.rotation.set(0, t * Math.PI * 2, baseZRot);
            if (!swappedFace && t >= 0.25) {
              swappedFace = true;
              dst.setFrontTexture(nextTex);
            }
          });
          dst.group.rotation.set(0, 0, baseZRot);
          dst.isSpringEnabled = true;
          this.particles.burst(
            new THREE.Vector3(dstPos.x, dstPos.y, 0.2),
            ["#D98043", "#F6C9A2", "#FFFFFF"],
            18,
            3.2,
          );
        }
        src?.setHalo("none");
        return;
      }

      case "TICKETS_CRAFTED": {
        const low = Math.min(evt.firstIndex, evt.secondIndex);
        const high = Math.max(evt.firstIndex, evt.secondIndex);
        const a = this.handCards[low];
        const b = this.handCards[high];
        const targetPose = getHandSlotPose(low, Math.max(1, this.handCards.length - 1), this.isCompact);
        const mergeVec = new THREE.Vector3(targetPose.x, targetPose.y + 0.35, targetPose.z + 0.5);

        this.sound.playCraft();
        if (a && b) {
          a.isSpringEnabled = false;
          b.isSpringEnabled = false;
          const startA = a.group.position.clone();
          const startB = b.group.position.clone();
          await this.tween(0.24, (t) => {
            const e = t * t * (3 - 2 * t);
            a.group.position.lerpVectors(startA, mergeVec, e);
            b.group.position.lerpVectors(startB, mergeVec, e);
            a.group.rotation.z = e * 0.3;
            b.group.rotation.z = -e * 0.3;
            a.group.scale.setScalar(1 - e * 0.35);
            b.group.scale.setScalar(1 - e * 0.35);
          });
          this.scene.remove(a.group);
          this.scene.remove(b.group);
          a.dispose();
          b.dispose();
        }
        this.handCards.splice(high, 1);
        const craftedMesh = new Card3D(
          evt.crafted.id,
          "hand",
          low,
          this.atlas.getModifierTexture(evt.crafted),
          this.atlas.getCardBack(),
          this.atlas.getCardSide(),
        );
        craftedMesh.group.position.copy(mergeVec);
        craftedMesh.group.scale.setScalar(1.32);
        this.scene.add(craftedMesh.group);
        this.handCards.splice(low, 1, craftedMesh);
        this.reindexHand();
        this.layoutHandTargets();
        this.particles.burst(mergeVec, ["#FDE047", "#E6AE4C", "#FFFFFF", "#5FA06B"], 22, 3.6);
        await this.wait(0.22);
        return;
      }

      case "ORDER_COMPLETED": {
        this.sound.playOrderComplete();
        const projected = this.projectToScreen(0, BOARD_CENTER_Y + 0.5, 0.8);
        this.callbacks.onCallout({
          id: `order-${evt.order.id}-${performance.now()}`,
          screenX: projected.x,
          screenY: projected.y,
          title: `ORDER: ${evt.order.title}!`,
          score: evt.bonusPoints,
          wave: 1,
          isBig: true,
        });
        if (evt.rewardTicket) {
          const c3d = new Card3D(
            evt.rewardTicket.id,
            "hand",
            this.handCards.length,
            this.atlas.getModifierTexture(evt.rewardTicket),
            this.atlas.getCardBack(),
            this.atlas.getCardSide(),
          );
          c3d.group.position.set(0, BOARD_CENTER_Y + 0.6, 1.3);
          c3d.group.scale.setScalar(0.35);
          c3d.lerpSpeed = 10;
          this.scene.add(c3d.group);
          this.handCards.push(c3d);
          this.layoutHandTargets();
        }
        await this.wait(0.32);
        return;
      }

      case "BONUS_TILE_MOVED": {
        this.tabletop.setBonusTileIndex(evt.toIndex);
        const pos = getBoardCellPos(evt.toIndex);
        this.particles.burst(new THREE.Vector3(pos.x, pos.y, 0.1), ["#FDE047", "#E6AE4C", "#FFFFFF"], 12, 2.2);
        return;
      }

      case "CARD_SNIPPED": {
        const card = this.boardCards[evt.boardIndex];
        const pos = getBoardCellPos(evt.boardIndex);
        if (card) {
          this.sound.playSnip();
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.18);
          this.particles.burst(
            new THREE.Vector3(pos.x, pos.y, 0.2),
            ["#EF4444", "#FFF5E4", SUIT_PALETTES[evt.card.suit].accent],
            26,
            4.2,
          );
          card.isSpringEnabled = false;
          await this.tween(0.24, (t) => {
            card.group.scale.set(1 - t * 0.9, 1 + t * 0.2, 1 - t);
            card.group.position.z = t * 0.8;
            card.group.rotation.z += 0.18;
          });
          this.scene.remove(card.group);
          card.dispose();
          this.boardCards[evt.boardIndex] = null;
        }
        return;
      }

      case "HAND_REDRAWN": {
        this.sound.playRedraw();
        const oldCards = this.handCards.slice();
        this.handCards = [];
        // Whisk old cards out
        await this.tween(0.22, (t) => {
          const e = t * t;
          for (const c of oldCards) {
            c.isSpringEnabled = false;
            c.group.position.x -= e * 5.2;
            c.group.position.z += e * 0.4;
            c.group.rotation.z -= e * 0.6;
          }
        });
        for (const c of oldCards) {
          this.scene.remove(c.group);
          c.dispose();
        }

        const backTex = this.atlas.getCardBack();
        const sideTex = this.atlas.getCardSide();
        this.handCards = evt.drawn.map((mod, i) => {
          const c3d = new Card3D(
            mod.id,
            "hand",
            i,
            this.atlas.getModifierTexture(mod),
            backTex,
            sideTex,
          );
          const pose = getHandSlotPose(i, evt.drawn.length, this.isCompact);
          c3d.group.position.set(pose.x + 5.0, pose.y, pose.z + 0.5);
          c3d.group.rotation.set(0, Math.PI, pose.rotZ + 0.35);
          c3d.targetPos.set(pose.x, pose.y, pose.z);
          c3d.targetRot.set(0, 0, pose.rotZ);
          c3d.targetScale = pose.scale;
          c3d.lerpSpeed = 12;
          this.scene.add(c3d.group);
          return c3d;
        });
        await this.wait(0.28);
        return;
      }

      case "MATCH_WAVE": {
        const bestLine = evt.lines.reduce((a, b) => (b.baseScore > a.baseScore ? b : a));
        this.sound.playMatch(bestLine.handRank, evt.wave);
        this.matchRibbons.setLines(evt.lines, 0.02);

        const nextScore = addScore(evt.waveScore);
        this.callbacks.onWaveProgress(nextScore, evt.gaugeAfter, evt.wave);
        this.shakeIntensity = Math.max(
          this.shakeIntensity,
          Math.min(0.28, 0.08 + evt.wave * 0.045 + (bestLine.baseScore >= 1000 ? 0.08 : 0)),
        );

        // Emit floating callouts at projected line midpoints
        for (const line of evt.lines) {
          const midIdx = line.cardIndices[Math.floor(line.cardIndices.length / 2)];
          const midPos = getBoardCellPos(midIdx);
          const projected = this.projectToScreen(midPos.x, midPos.y, 0.5);
          this.callbacks.onCallout({
            id: `${evt.wave}-${line.lineIndex}-${performance.now()}`,
            screenX: projected.x,
            screenY: projected.y,
            title: line.handName,
            score: line.finalScore,
            wave: evt.wave,
            isBig: line.baseScore >= 600 || evt.wave >= 2,
          });
        }

        // Glow + lift matched cards
        const matchedMeshes: Card3D[] = [];
        for (const idx of evt.clearedIndices) {
          const c = this.boardCards[idx];
          if (c) {
            c.setHalo("match");
            c.isSpringEnabled = false;
            matchedMeshes.push(c);
          }
        }

        await this.tween(0.38, (t) => {
          const pop = Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5);
          for (const c of matchedMeshes) {
            c.group.position.z = pop * 0.45;
            c.group.scale.setScalar(1 + pop * 0.12);
          }
        });

        // Pop & burst confetti
        for (const idx of evt.clearedIndices) {
          const pos = getBoardCellPos(idx);
          this.particles.burst(
            new THREE.Vector3(pos.x, pos.y, 0.3),
            DIORAMA_CONFETTI_COLORS,
            15,
            3.5,
          );
        }

        await this.tween(0.22, (t) => {
          for (const c of matchedMeshes) {
            c.group.scale.setScalar(Math.max(0.01, (1 - t) * 1.12));
            c.group.position.z = 0.45 + t * 0.6;
            c.group.rotation.z += t * 0.16;
          }
        });

        for (const idx of evt.clearedIndices) {
          const c = this.boardCards[idx];
          if (c) {
            this.scene.remove(c.group);
            c.dispose();
            this.boardCards[idx] = null;
          }
        }
        this.matchRibbons.clear();

        // Deal awarded modifiers smoothly into hand
        if (evt.modifiersAwarded.length > 0) {
          const backTex = this.atlas.getCardBack();
          const sideTex = this.atlas.getCardSide();
          for (const mod of evt.modifiersAwarded) {
            const c3d = new Card3D(
              mod.id,
              "hand",
              this.handCards.length,
              this.atlas.getModifierTexture(mod),
              backTex,
              sideTex,
            );
            c3d.group.position.set(0, BOARD_CENTER_Y, 1.4);
            c3d.group.scale.setScalar(0.35);
            c3d.lerpSpeed = 11;
            this.scene.add(c3d.group);
            this.handCards.push(c3d);
          }
          this.layoutHandTargets();
        }
        return;
      }

      case "GRAVITY_STEP": {
        const backTex = this.atlas.getCardBack();
        const sideTex = this.atlas.getCardSide();
        const newBoard: (Card3D | null)[] = this.boardCards.slice();
        const animItems: Array<{
          mesh: Card3D;
          fromX: number;
          fromY: number;
          fromZ: number;
          toX: number;
          toY: number;
          toZ: number;
          fromScale: number;
          toScale: number;
          dist: number;
        }> = [];

        // Clear vacated board and river references carefully using card id lookup
        const meshById = new Map<string, Card3D>();
        for (const c of this.boardCards) {
          if (c) meshById.set(c.id, c);
        }
        for (const c of this.riverCards) {
          if (c) meshById.set(c.id, c);
        }

        // First mark destination slots from falls
        let maxDist = 1;
        for (const fall of evt.falls) {
          const targetIdx = fall.toRow * 5 + fall.col;
          const dest = getBoardCellPos(targetIdx);
          const dist = Math.max(1, fall.toRow - fall.fromRow);
          if (dist > maxDist) maxDist = dist;

          let mesh = meshById.get(fall.card.id);
          let fromX = dest.x;
          let fromY = getBoardRowY(fall.fromRow);
          let fromZ = 0.05;
          let fromScale = 1;

          if (fall.source === "river") {
            const rp = getRiverCellPos(fall.col);
            fromX = rp.x;
            fromY = rp.y;
            fromZ = 0.06;
            fromScale = RIVER_SCALE;
            this.riverCards[fall.col] = null;
          }

          if (fall.source === "deck" || !mesh) {
            mesh = new Card3D(
              fall.card.id,
              "board",
              targetIdx,
              this.atlas.getPlayingCardFace(fall.card.suit, fall.card.rank),
              backTex,
              sideTex,
            );
            fromY = RIVER_Y + (Math.abs(fall.fromRow) - 1) * 1.45 + 1.3;
            fromZ = 0.14;
            mesh.group.position.set(fromX, fromY, fromZ);
            this.scene.add(mesh.group);
          }

          mesh.setMeta("board", targetIdx);
          mesh.setHalo("none");
          mesh.isSpringEnabled = false;
          newBoard[targetIdx] = mesh;

          animItems.push({
            mesh,
            fromX,
            fromY,
            fromZ,
            toX: dest.x,
            toY: dest.y,
            toZ: 0,
            fromScale,
            toScale: 1,
            dist,
          });
        }

        // Deal new River cards above tray
        for (const deal of evt.newRiver) {
          const rp = getRiverCellPos(deal.col);
          const riverMesh = new Card3D(
            deal.card.id,
            "river",
            deal.col,
            this.atlas.getPlayingCardFace(deal.card.suit, deal.card.rank),
            backTex,
            sideTex,
          );
          riverMesh.isSpringEnabled = false;
          riverMesh.group.position.set(rp.x, rp.y + 1.6, 0.18);
          riverMesh.group.scale.setScalar(RIVER_SCALE);
          this.scene.add(riverMesh.group);
          this.riverCards[deal.col] = riverMesh;

          animItems.push({
            mesh: riverMesh,
            fromX: rp.x,
            fromY: rp.y + 1.6,
            fromZ: 0.18,
            toX: rp.x,
            toY: rp.y,
            toZ: 0,
            fromScale: RIVER_SCALE,
            toScale: RIVER_SCALE,
            dist: 1.5,
          });
        }

        this.boardCards = newBoard;

        if (animItems.length > 0) {
          const duration = Math.min(0.46, 0.2 + maxDist * 0.055);
          await this.tween(duration, (t) => {
            // Smooth cubic ease-out with subtle tactile landing settle
            const e = 1 - Math.pow(1 - t, 3);
            for (const item of animItems) {
              item.mesh.group.position.set(
                THREE.MathUtils.lerp(item.fromX, item.toX, e),
                THREE.MathUtils.lerp(item.fromY, item.toY, e),
                THREE.MathUtils.lerp(item.fromZ, item.toZ, e),
              );
              item.mesh.group.scale.setScalar(
                THREE.MathUtils.lerp(item.fromScale, item.toScale, e),
              );
            }
          });
          this.sound.playGravityThud(animItems.length);
          for (const item of animItems) {
            item.mesh.isSpringEnabled = true;
          }
          this.layoutBoardTargets();
        }
        return;
      }

      case "GAME_OVER": {
        this.sound.playGameOver();
        return;
      }

      case "TURN_ENDED":
        return;
    }
  }

  private removeTransientOrAdd(card: Card3D): void {
    this.transientCards.push(card);
    card.isSpringEnabled = false;
    this.tween(0.18, (t) => {
      card.group.scale.setScalar(Math.max(0.01, 1 - t));
      card.group.position.z += 0.04;
    }).then(() => {
      this.removeTransient(card);
    });
  }

  private removeTransient(card: Card3D): void {
    const idx = this.transientCards.indexOf(card);
    if (idx !== -1) this.transientCards.splice(idx, 1);
    this.scene.remove(card.group);
    card.dispose();
  }

  private ensureMeshesMatchState(state: GameState): void {
    const backTex = this.atlas.getCardBack();
    const sideTex = this.atlas.getCardSide();

    this.themeHardTarget = state.mode === "hard" ? 1 : 0;
    this.tabletop.setBonusTileIndex(state.bonusTileIndex);
    // Ensure board has exact card IDs and face textures
    for (let i = 0; i < 25; i++) {
      const data = state.board[i];
      const existing = this.boardCards[i];
      if (!existing || existing.id !== data.id) {
        if (existing) {
          this.scene.remove(existing.group);
          existing.dispose();
        }
        const c3d = new Card3D(
          data.id,
          "board",
          i,
          this.getFaceTex(data),
          backTex,
          sideTex,
        );
        this.scene.add(c3d.group);
        this.boardCards[i] = c3d;
      } else {
        existing.setMeta("board", i);
        existing.setFrontTexture(this.getFaceTex(data));
        existing.isSpringEnabled = true;
      }
    }

    // Ensure river matches
    for (let col = 0; col < 5; col++) {
      const data = state.river[col];
      const existing = this.riverCards[col];
      if (!existing || existing.id !== data.id) {
        if (existing) {
          this.scene.remove(existing.group);
          existing.dispose();
        }
        const c3d = new Card3D(
          data.id,
          "river",
          col,
          this.atlas.getPlayingCardFace(data.suit, data.rank),
          backTex,
          sideTex,
        );
        this.scene.add(c3d.group);
        this.riverCards[col] = c3d;
      } else {
        existing.setMeta("river", col);
        existing.setFrontTexture(this.atlas.getPlayingCardFace(data.suit, data.rank));
        existing.isSpringEnabled = true;
      }
    }

    // Ensure hand matches
    const handMismatch =
      this.handCards.length !== state.hand.length ||
      this.handCards.some((c, i) => c.id !== state.hand[i].id);
    if (handMismatch) {
      for (const c of this.handCards) {
        this.scene.remove(c.group);
        c.dispose();
      }
      this.handCards = state.hand.map((mod, i) => {
        const c3d = new Card3D(
          mod.id,
          "hand",
          i,
          this.atlas.getModifierTexture(mod),
          backTex,
          sideTex,
        );
        this.scene.add(c3d.group);
        return c3d;
      });
    } else {
      this.handCards.forEach((c, i) => {
        c.setMeta("hand", i);
        c.isSpringEnabled = true;
      });
    }
  }

  private clearAllCards(): void {
    for (const c of this.boardCards) {
      if (c) {
        this.scene.remove(c.group);
        c.dispose();
      }
    }
    for (const c of this.riverCards) {
      if (c) {
        this.scene.remove(c.group);
        c.dispose();
      }
    }
    for (const c of this.handCards) {
      this.scene.remove(c.group);
      c.dispose();
    }
    for (const c of this.transientCards) {
      this.scene.remove(c.group);
      c.dispose();
    }
    this.boardCards = new Array(25).fill(null);
    this.riverCards = new Array(5).fill(null);
    this.handCards = [];
    this.transientCards = [];
  }

  private reindexHand(): void {
    this.handCards.forEach((c, i) => c.setMeta("hand", i));
  }

  private layoutAllTargets(): void {
    this.layoutBoardTargets();
    this.layoutHandTargets();
  }

  private layoutBoardTargets(): void {
    for (let i = 0; i < 25; i++) {
      const c = this.boardCards[i];
      if (!c) continue;
      const pos = getBoardCellPos(i);
      const rotZ = deterministicRotation(c.id, 0.03);
      const isSwapOrigin = i === this.swapFirstIndex;
      const isHovered =
        i === this.hoveredBoardIndex &&
        (this.selectedModifierIndex !== null || this.interactionMode === "snip");

      c.targetPos.set(pos.x, pos.y, isSwapOrigin ? 0.25 : isHovered ? 0.14 : 0);
      c.targetRot.set(0, 0, isSwapOrigin ? 0 : rotZ);
      c.targetScale = isSwapOrigin ? 1.07 : isHovered ? 1.04 : 1;
    }

    for (let col = 0; col < 5; col++) {
      const r = this.riverCards[col];
      if (!r) continue;
      const pos = getRiverCellPos(col);
      r.targetPos.set(pos.x, pos.y, 0);
      r.targetRot.set(0, 0, deterministicRotation(r.id, 0.024));
      r.targetScale = RIVER_SCALE;
    }
  }

  private layoutHandTargets(): void {
    const total = this.handCards.length;
    for (let i = 0; i < total; i++) {
      const c = this.handCards[i];
      if (this.isDragging && i === this.selectedModifierIndex) continue;
      const pose = getHandSlotPose(i, total, this.isCompact);
      const isSel = i === this.selectedModifierIndex;
      const isHover = i === this.hoveredHandIndex && !this.isAnimating && !this.isWelcomeIdle;
      c.targetPos.set(
        pose.x,
        pose.y + (isSel ? 0.28 : isHover ? 0.16 : 0),
        pose.z + (isSel ? 0.35 : isHover ? 0.18 : 0),
      );
      c.targetRot.set(isSel ? 0.06 : 0, 0, isSel ? 0 : pose.rotZ);
      c.targetScale = pose.scale * (isSel ? 1.12 : isHover ? 1.06 : 1);
    }
  }

  private refreshHalos(): void {
    const validSwapNeighbors =
      this.swapFirstIndex !== null ? new Set(getAdjacentIndices(this.swapFirstIndex)) : null;

    for (let i = 0; i < 25; i++) {
      const c = this.boardCards[i];
      if (!c) continue;
      if (this.interactionMode === "snip") {
        c.setHalo(i === this.hoveredBoardIndex ? "snip" : "none");
      } else if (this.swapFirstIndex !== null) {
        if (i === this.swapFirstIndex) c.setHalo("selected");
        else if (validSwapNeighbors?.has(i)) c.setHalo("swap_neighbor");
        else c.setHalo("none");
      } else if (this.selectedModifierIndex !== null && i === this.hoveredBoardIndex) {
        c.setHalo("hover");
      } else {
        c.setHalo("none");
      }
    }

    for (let i = 0; i < this.handCards.length; i++) {
      const c = this.handCards[i];
      if (i === this.selectedModifierIndex) {
        c.setHalo("selected");
      } else if (i === this.hoveredCraftPartnerIndex) {
        c.setHalo("craft_partner");
      } else if (
        this.state &&
        this.selectedModifierIndex !== null &&
        this.state.hand[this.selectedModifierIndex] &&
        this.state.hand[i] &&
        getCraftRecipe(this.state.hand[this.selectedModifierIndex], this.state.hand[i]) !== null
      ) {
        c.setHalo("craft_partner");
      } else if (i === this.hoveredHandIndex && !this.isAnimating && !this.isWelcomeIdle) {
        c.setHalo("hover");
      } else {
        c.setHalo("none");
      }
    }
  }

  private clearPreview(): void {
    if (this.previewedCardBackup) {
      const { boardIndex, card } = this.previewedCardBackup;
      const mesh = this.boardCards[boardIndex];
      if (mesh) {
        mesh.setFrontTexture(this.getFaceTex(card, false));
      }
      this.previewedCardBackup = null;
    }
    this.previewRibbons.clear();
    this.callbacks.onHoverPreview(null, null);
    this.callbacks.onCraftHoverPreview(null);
  }

  private updateHoverPreview(boardIndex: number | null): void {
    this.clearPreview();
    if (
      !this.state ||
      this.isAnimating ||
      this.isWelcomeIdle ||
      boardIndex === null ||
      this.selectedModifierIndex === null
    ) {
      return;
    }

    const mod = this.state.hand[this.selectedModifierIndex];
    if (!mod) return;

    let preview: MovePreview;
    if (mod.category === "swap" || mod.category === "clone") {
      if (this.swapFirstIndex === null) {
        preview = previewMove(this.state, this.selectedModifierIndex, boardIndex);
        this.callbacks.onHoverPreview(preview, boardIndex);
        return;
      }
      preview = previewMove(
        this.state,
        this.selectedModifierIndex,
        this.swapFirstIndex,
        boardIndex,
      );
      if (mod.category === "clone" && preview.valid && preview.previewCard) {
        const original = this.state.board[boardIndex];
        const mesh = this.boardCards[boardIndex];
        if (mesh) {
          this.previewedCardBackup = { boardIndex, card: original };
          mesh.setFrontTexture(this.getFaceTex(preview.previewCard, true));
        }
      }
      if (preview.valid && preview.matchedLines.length > 0) {
        this.previewRibbons.setLines(preview.matchedLines, 0.014);
      }
      this.callbacks.onHoverPreview(preview, boardIndex);
      return;
    }

    preview = previewMove(this.state, this.selectedModifierIndex, boardIndex);
    if (preview.valid && preview.previewCard) {
      const original = this.state.board[boardIndex];
      const mesh = this.boardCards[boardIndex];
      if (mesh) {
        this.previewedCardBackup = { boardIndex, card: original };
        mesh.setFrontTexture(this.getFaceTex(preview.previewCard, true));
      }
      if (preview.matchedLines.length > 0) {
        this.previewRibbons.setLines(preview.matchedLines, 0.014);
      }
    }
    this.callbacks.onHoverPreview(preview, boardIndex);
  }

  private emitSelection(): void {
    this.callbacks.onSelectionChange({
      selectedModifierIndex: this.selectedModifierIndex,
      swapFirstIndex: this.swapFirstIndex,
      isDragging: this.isDragging,
      interactionMode: this.interactionMode,
    });
  }

  private projectToScreen(x: number, y: number, z: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: (v.x * 0.5 + 0.5) * rect.width,
      y: (-v.y * 0.5 + 0.5) * rect.height,
    };
  }

  private bindPointerEvents(): void {
    const el = this.renderer.domElement;

    const getHit = (clientX: number, clientY: number) => {
      const rect = el.getBoundingClientRect();
      this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);

      // Check hand first (higher Z)
      const handMeshes = this.handCards.map((c) => c.mesh);
      const handHits = this.raycaster.intersectObjects(handMeshes, false);
      if (handHits.length > 0) {
        const idx = handHits[0].object.userData.index as number;
        return { zone: "hand" as const, index: idx };
      }

      const boardMeshes = this.boardCards.filter((c): c is Card3D => c !== null).map((c) => c.mesh);
      const boardHits = this.raycaster.intersectObjects(boardMeshes, false);
      if (boardHits.length > 0) {
        const idx = boardHits[0].object.userData.index as number;
        return { zone: "board" as const, index: idx };
      }

      return null;
    };

    const getHandHitIgnoring = (clientX: number, clientY: number, ignoreIndex: number): number | null => {
      const rect = el.getBoundingClientRect();
      this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const otherMeshes = this.handCards
        .filter((_, idx) => idx !== ignoreIndex)
        .map((c) => c.mesh);
      const hits = this.raycaster.intersectObjects(otherMeshes, false);
      return hits.length > 0 ? (hits[0].object.userData.index as number) : null;
    };

    const getBoardHitIgnoringHand = (clientX: number, clientY: number): number | null => {
      const rect = el.getBoundingClientRect();
      this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const boardMeshes = this.boardCards.filter((c): c is Card3D => c !== null).map((c) => c.mesh);
      const boardHits = this.raycaster.intersectObjects(boardMeshes, false);
      return boardHits.length > 0 ? (boardHits[0].object.userData.index as number) : null;
    };

    el.addEventListener("pointerdown", (e) => {
      this.sound.unlock();
      if (this.isAnimating || this.isWelcomeIdle || !this.state || this.state.isGameOver) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;

      this.activePointerId = e.pointerId;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.pointerDownHandIndex = null;
      this.isDragging = false;
      el.setPointerCapture?.(e.pointerId);

      const hit = getHit(e.clientX, e.clientY);

      if (hit?.zone === "hand" && this.interactionMode === "normal") {
        this.pointerDownHandIndex = hit.index;
      }
    });

    el.addEventListener("pointermove", (e) => {
      if (this.isAnimating || this.isWelcomeIdle || !this.state || this.state.isGameOver) {
        el.style.cursor = "default";
        return;
      }

      // Active drag handling
      if (this.activePointerId === e.pointerId && this.pointerDownHandIndex !== null) {
        const dist = Math.hypot(
          e.clientX - this.pointerDownPos.x,
          e.clientY - this.pointerDownPos.y,
        );
        if (!this.isDragging && dist > DRAG_THRESHOLD_PX) {
          this.isDragging = true;
          this.selectedModifierIndex = this.pointerDownHandIndex;
          this.swapFirstIndex = null;
          this.sound.playSelect();
          const dragged = this.handCards[this.selectedModifierIndex];
          if (dragged) {
            this.dragLastWorld.copy(dragged.group.position);
          }
          this.emitSelection();
        }
        if (this.isDragging && this.selectedModifierIndex !== null) {
          const rect = el.getBoundingClientRect();
          this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          this.raycaster.setFromCamera(this.pointerNdc, this.camera);
          if (this.raycaster.ray.intersectPlane(DRAG_PLANE, this.tmpVec3)) {
            const dragged = this.handCards[this.selectedModifierIndex];
            if (dragged) {
              this.dragVelocity.set(
                this.tmpVec3.x - this.dragLastWorld.x,
                this.tmpVec3.y - this.dragLastWorld.y,
              );
              this.dragLastWorld.copy(this.tmpVec3);
              dragged.targetPos.set(this.tmpVec3.x, this.tmpVec3.y, 0.92);
              dragged.targetRot.set(
                THREE.MathUtils.clamp(-this.dragVelocity.y * 1.4, -0.42, 0.42),
                THREE.MathUtils.clamp(this.dragVelocity.x * 1.6, -0.45, 0.45),
                0,
              );
              dragged.targetScale = 1.1;
            }
          }

          // Check drag-over another hand ticket for In-Hand Crafting / Fusion!
          const otherHandHit = getHandHitIgnoring(e.clientX, e.clientY, this.selectedModifierIndex);
          const dragMod = this.state.hand[this.selectedModifierIndex];
          const partnerMod = otherHandHit !== null ? this.state.hand[otherHandHit] : null;
          const recipe = dragMod && partnerMod ? getCraftRecipe(dragMod, partnerMod) : null;

          if (recipe && otherHandHit !== null) {
            if (this.hoveredCraftPartnerIndex !== otherHandHit) {
              this.hoveredCraftPartnerIndex = otherHandHit;
              this.hoveredBoardIndex = null;
              this.clearPreview();
              this.callbacks.onCraftHoverPreview({
                firstIndex: this.selectedModifierIndex,
                secondIndex: otherHandHit,
                recipe,
              });
              this.sound.playHover();
              this.refreshHalos();
            }
            el.style.cursor = "copy";
            return;
          } else if (this.hoveredCraftPartnerIndex !== null) {
            this.hoveredCraftPartnerIndex = null;
            this.callbacks.onCraftHoverPreview(null);
            this.refreshHalos();
          }

          const boardHit = getBoardHitIgnoringHand(e.clientX, e.clientY);
          if (boardHit !== this.hoveredBoardIndex) {
            this.hoveredBoardIndex = boardHit;
            if (boardHit !== null) this.sound.playDragSlide();
            this.updateHoverPreview(boardHit);
            this.layoutBoardTargets();
            this.refreshHalos();
          }
          el.style.cursor = "grabbing";
          return;
        }
      }

      // Passive hover (desktop) + subtle shadowbox depth parallax
      if (e.pointerType === "mouse") {
        const rect = el.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.parallaxTarget.set(nx * 0.14, ny * 0.1);
      }

      const hit = getHit(e.clientX, e.clientY);
      const nextHandHover = hit?.zone === "hand" ? hit.index : null;
      const nextBoardHover = hit?.zone === "board" ? hit.index : null;

      if (nextHandHover !== this.hoveredHandIndex) {
        this.hoveredHandIndex = nextHandHover;
        if (nextHandHover !== null) this.sound.playHover();
        this.layoutHandTargets();
        this.refreshHalos();
      }
      if (nextBoardHover !== this.hoveredBoardIndex) {
        this.hoveredBoardIndex = nextBoardHover;
        this.updateHoverPreview(nextBoardHover);
        this.layoutBoardTargets();
        this.refreshHalos();
      }

      el.style.cursor = hit ? "pointer" : "default";
    });

    const handleRelease = (e: PointerEvent) => {
      if (this.activePointerId !== e.pointerId) return;
      this.activePointerId = null;
      el.releasePointerCapture?.(e.pointerId);

      if (this.isAnimating || this.isWelcomeIdle || !this.state || this.state.isGameOver) {
        this.isDragging = false;
        this.pointerDownHandIndex = null;
        return;
      }

      // Drop from drag
      if (this.isDragging && this.selectedModifierIndex !== null) {
        const modIdx = this.selectedModifierIndex;
        const mod = this.state.hand[modIdx];
        const craftTarget = getHandHitIgnoring(e.clientX, e.clientY, modIdx);
        const boardHit = getBoardHitIgnoringHand(e.clientX, e.clientY);
        this.isDragging = false;
        this.pointerDownHandIndex = null;
        this.hoveredCraftPartnerIndex = null;
        this.clearPreview();

        // In-hand drag-to-craft drop
        if (craftTarget !== null && mod && this.state.hand[craftTarget]) {
          const recipe = getCraftRecipe(mod, this.state.hand[craftTarget]);
          if (recipe) {
            this.callbacks.onCraftTickets(modIdx, craftTarget);
            return;
          }
        }

        if (boardHit !== null && mod) {
          if (mod.category === "swap" || mod.category === "clone") {
            this.swapFirstIndex = boardHit;
            this.sound.playSelect();
            this.layoutAllTargets();
            this.refreshHalos();
            this.emitSelection();
            return;
          }
          if (mod.category === "wild") {
            this.callbacks.onApplyWild(modIdx, boardHit);
            return;
          }
          this.callbacks.onApplyModifier(modIdx, boardHit);
          return;
        }
        // Dropped outside board: keep modifier cleanly snapped back in hand
        this.selectedModifierIndex = null;
        this.layoutAllTargets();
        this.refreshHalos();
        this.emitSelection();
        return;
      }

      this.pointerDownHandIndex = null;

      // Clean tap/click
      const hit = getHit(e.clientX, e.clientY);

      if (!hit) {
        if (this.selectedModifierIndex !== null || this.interactionMode === "snip") {
          this.sound.playCancel();
          this.clearSelection();
        }
        return;
      }

      if (hit.zone === "hand") {
        if (this.interactionMode === "snip") {
          this.interactionMode = "normal";
        }
        if (this.selectedModifierIndex === hit.index) {
          this.sound.playCancel();
          this.selectedModifierIndex = null;
          this.swapFirstIndex = null;
        } else {
          this.sound.playSelect();
          this.selectedModifierIndex = hit.index;
          this.swapFirstIndex = null;
        }
        this.clearPreview();
        this.layoutAllTargets();
        this.refreshHalos();
        this.emitSelection();
        return;
      }

      // Board card clicked
      const boardIndex = hit.index;

      if (this.isDevMode && this.callbacks.onDevMutateCard) {
        if (e.shiftKey) {
          this.callbacks.onDevMutateCard(boardIndex, "rank", 1);
          return;
        }
        if (e.altKey) {
          this.callbacks.onDevMutateCard(boardIndex, "suit", 1);
          return;
        }
        if (e.metaKey || e.ctrlKey) {
          this.callbacks.onDevMutateCard(boardIndex, "rank", -1);
          return;
        }
      }

      if (this.interactionMode === "snip") {
        this.callbacks.onSnipCard(boardIndex);
        return;
      }

      if (this.selectedModifierIndex === null) return;
      const mod = this.state.hand[this.selectedModifierIndex];
      if (!mod) return;

      if (mod.category === "swap" || mod.category === "clone") {
        if (this.swapFirstIndex === null) {
          this.swapFirstIndex = boardIndex;
          this.sound.playSelect();
          this.layoutBoardTargets();
          this.refreshHalos();
          this.emitSelection();
        } else if (this.swapFirstIndex === boardIndex) {
          this.swapFirstIndex = null;
          this.sound.playCancel();
          this.layoutBoardTargets();
          this.refreshHalos();
          this.emitSelection();
        } else {
          const validNeighbors = getAdjacentIndices(this.swapFirstIndex);
          if (validNeighbors.includes(boardIndex)) {
            if (mod.category === "swap") {
              this.callbacks.onApplySwap(
                this.selectedModifierIndex,
                this.swapFirstIndex,
                boardIndex,
              );
            } else {
              this.callbacks.onApplyClone(
                this.selectedModifierIndex,
                this.swapFirstIndex,
                boardIndex,
              );
            }
          } else {
            this.swapFirstIndex = boardIndex;
            this.sound.playSelect();
            this.layoutBoardTargets();
            this.refreshHalos();
            this.emitSelection();
          }
        }
        return;
      }

      if (mod.category === "wild") {
        this.callbacks.onApplyWild(this.selectedModifierIndex, boardIndex);
        return;
      }

      this.callbacks.onApplyModifier(this.selectedModifierIndex, boardIndex);
    };

    el.addEventListener("pointerup", handleRelease);
    el.addEventListener("pointercancel", handleRelease);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // Exact 1:1 match with CSS @media (max-width: 720px)
    this.isCompact = w <= 720;
    this.updateCameraFraming();
    if (this.state) {
      this.layoutHandTargets();
    }
  }

  private measureSafeInsets(w: number, h: number): {
    padTopPx: number;
    padBottomPx: number;
    padLeftPx: number;
    padRightPx: number;
  } {
    const topHudEl = document.querySelector(".top-hud");
    const dockEl = document.querySelector(".special-dock");

    const topHudBottom = topHudEl ? topHudEl.getBoundingClientRect().bottom : 0;
    if (this.isCompact) {
      const dockTop = dockEl ? dockEl.getBoundingClientRect().top : h - 68;
      return {
        padTopPx: Math.min(h * 0.24, Math.max(76, topHudBottom + 10)),
        padBottomPx: Math.min(h * 0.24, Math.max(72, h - dockTop + 14)),
        padLeftPx: 10,
        padRightPx: 10,
      };
    }

    const dockLeft = dockEl ? dockEl.getBoundingClientRect().left : w - 108;
    return {
      padTopPx: Math.min(h * 0.18, Math.max(72, topHudBottom + 8)),
      padBottomPx: 18,
      padLeftPx: 22,
      padRightPx: Math.min(w * 0.18, Math.max(106, w - dockLeft + 18)),
    };
  }

  private updateCameraFraming(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = this.camera.aspect;
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfV = Math.tan(fovRad / 2);
    const tanHalfH = tanHalfV * aspect;

    // Exact world content bounds covering River, 5x5 grid, and scalloped ticket hand
    const contentTopY = RIVER_Y + (CARD_H * RIVER_SCALE) / 2 + 0.16;
    const contentBottomY = HAND_Y - MOD_H / 2 - 0.28;
    const contentSpanY = contentTopY - contentBottomY;
    const contentCenterY = (contentTopY + contentBottomY) / 2;
    const contentSpanX = BOARD_WIDTH + 0.72;

    const { padTopPx, padBottomPx, padLeftPx, padRightPx } = this.measureSafeInsets(w, h);
    const safeFracW = Math.max(0.4, (w - padLeftPx - padRightPx) / w);
    const safeFracH = Math.max(0.4, (h - padTopPx - padBottomPx) / h);

    const distForV = contentSpanY / safeFracH / (2 * tanHalfV);
    const distForH = contentSpanX / safeFracW / (2 * tanHalfH);
    const distance = Math.max(distForV, distForH) * (this.isWelcomeIdle ? 1.06 : 1.015);

    const visibleHalfH = distance * tanHalfV;
    const visibleHalfW = distance * tanHalfH;

    // Shift camera target so the playable content centers cleanly inside the unobstructed safe rectangle
    const shiftYWorld = ((padTopPx - padBottomPx) / h) * visibleHalfH;
    const shiftXWorld = ((padRightPx - padLeftPx) / w) * visibleHalfW;
    const camTargetX = shiftXWorld;
    const camTargetY = contentCenterY + shiftYWorld;

    this.baseCamTarget.set(camTargetX, camTargetY, 0);
    this.baseCamPos.set(camTargetX, camTargetY - (this.isCompact ? 0.32 : 0.72), distance);

    // Keep 3-layer scalloped shadowbox framing the visible viewport
    this.tabletop.updateFrameLayout(camTargetX, camTargetY, visibleHalfW, visibleHalfH, this.isCompact);
  }

  private tween(duration: number, update: (t: number) => void): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.push({ elapsed: 0, duration, update, done: resolve });
    });
  }

  private wait(duration: number): Promise<void> {
    return this.tween(duration, () => {});
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsedTime += dt;

    // Smooth Hard Mode lighting transition
    this.themeHardCurrent += (this.themeHardTarget - this.themeHardCurrent) * (1 - Math.exp(-5 * dt));
    this.tabletop.setThemeProgress(this.themeHardCurrent);

    // Update active choreography tweens
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.elapsed += dt;
      const t = Math.min(1, tw.elapsed / tw.duration);
      tw.update(t);
      if (t >= 1) {
        this.tweens.splice(i, 1);
        tw.done();
      }
    }

    // Update card spring physics
    for (const c of this.boardCards) c?.update(dt, this.elapsedTime);
    for (const c of this.riverCards) c?.update(dt, this.elapsedTime);
    for (const c of this.handCards) c.update(dt, this.elapsedTime);

    // Gentle living camera sway on Welcome, subtle parallax on desktop, + impact shake
    this.parallaxCurrent.lerp(this.parallaxTarget, 1 - Math.exp(-5 * dt));
    let swayX = this.isCompact ? 0 : this.parallaxCurrent.x;
    let swayY = this.isCompact ? 0 : this.parallaxCurrent.y;
    if (this.isWelcomeIdle) {
      swayX = Math.sin(this.elapsedTime * 0.45) * 0.32;
      swayY = Math.cos(this.elapsedTime * 0.32) * 0.18;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.002) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-12 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(
      this.baseCamPos.x + swayX + shakeX,
      this.baseCamPos.y + swayY + shakeY,
      this.baseCamPos.z,
    );
    this.camera.lookAt(this.baseCamTarget.x, this.baseCamTarget.y, 0);

    // Particles
    this.particles.update(dt);

    // Subtle preview ribbon pulse
    if (this.previewRibbons.group.children.some((m) => m.visible)) {
      const mat = (this.previewRibbons.group.children[0] as THREE.Mesh)
        .material as THREE.MeshBasicMaterial;
      mat.opacity = 0.35 + 0.16 * Math.sin(this.elapsedTime * 6);
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    window.visualViewport?.removeEventListener("resize", this.viewportResizeHandler);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.contextLostHandler);
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.contextRestoredHandler);
    this.clearAllCards();
    this.tabletop.dispose();
    this.particles.dispose();
    this.matchRibbons.dispose();
    this.previewRibbons.dispose();
    this.atlas.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

export type { MatchedLine };
