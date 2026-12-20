import * as THREE from "three";
import type { CardTextureAtlas } from "./cardTextures";
import { CENTER_TILE_INDEX } from "../engine/rules";
import { BOARD_WIDTH, CARD_H, RIVER_SCALE, RIVER_Y, getBoardCellPos } from "./constants";

export interface TabletopRig {
  group: THREE.Group;
  ambientLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  updateFrameLayout(
    centerX: number,
    centerY: number,
    visibleHalfW: number,
    visibleHalfH: number,
    isCompact: boolean,
  ): void;
  setBonusTileIndex(index: number): void;
  setThemeProgress(hardAmount: number): void;
  dispose(): void;
}

// Sunlit Cut-Paper Diorama (Normal / Daily)
const NORMAL_STAGE = new THREE.Color("#f7f0df");
const NORMAL_L1_CREAM = new THREE.Color("#ecd8ad");
const NORMAL_L2_TERRA = new THREE.Color("#d9997b");
const NORMAL_L3_SAGE = new THREE.Color("#8da885");
const NORMAL_LEDGE = new THREE.Color("#f1ddb0");
const NORMAL_KEY = new THREE.Color("#fff5e3");
const NORMAL_HEMI_SKY = new THREE.Color("#fffaf0");
const NORMAL_BG = new THREE.Color("#8da885");

// Midnight Fairytale Shadowbox (Hard Mode)
const HARD_STAGE = new THREE.Color("#3a2f47");
const HARD_L1_CREAM = new THREE.Color("#8f6273");
const HARD_L2_TERRA = new THREE.Color("#5f3c55");
const HARD_L3_SAGE = new THREE.Color("#2b2944");
const HARD_LEDGE = new THREE.Color("#6b5169");
const HARD_KEY = new THREE.Color("#ffe0db");
const HARD_HEMI_SKY = new THREE.Color("#cfb2c2");
const HARD_BG = new THREE.Color("#2b2944");

/**
 * Builds a single large extruded construction-paper sheet with a sculpted
 * scalloped cloud-corner storybook frame hole cut cleanly out of its center.
 */
function createScallopedCornerFrame(
  halfW: number,
  halfH: number,
  cornerRadiusBase: number,
  bumpCountPerCorner: number,
  bumpAmp: number,
  phaseShift: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const outerW = halfW + 18;
  const outerH = halfH + 14;

  const shape = new THREE.Shape();
  shape.moveTo(-outerW, -outerH);
  shape.lineTo(outerW, -outerH);
  shape.lineTo(outerW, outerH);
  shape.lineTo(-outerW, outerH);
  shape.closePath();

  // Superellipse-like rounded rectangle hole whose 4 corners swell smoothly with pillowy scalloped lobes
  const hole = new THREE.Path();
  const steps = 220;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const cos = Math.cos(t);
    const sin = Math.sin(t);
    // Corner weighting: strongest along diagonals (45°), flat along cardinal mid-edges
    const diagWeight = Math.pow(Math.abs(Math.sin(2 * t)), 1.45);
    // Smooth rounded cloud scallops (gentle raised cosine arches, no sharp cusps)
    const wave = 0.5 + 0.5 * Math.sin(t * bumpCountPerCorner * 2 + phaseShift);
    const softLobe = Math.pow(wave, 0.65);
    const inset = diagWeight * (cornerRadiusBase + softLobe * bumpAmp);

    // Superellipse exponent 5.5 keeps sides straight & clean while framing all 4 corners gracefully
    const p = 5.5;
    const rx = Math.sign(cos) * Math.pow(Math.abs(cos), 2 / p);
    const ry = Math.sign(sin) * Math.pow(Math.abs(sin), 2 / p);

    const x = rx * (halfW - inset * 0.85);
    const y = ry * (halfH - inset * 0.72);
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.015,
    bevelSegments: 2,
    curveSegments: 1,
  });
  return geo;
}

export function createTabletopRig(
  scene: THREE.Scene,
  atlas: CardTextureAtlas,
  _maxAnisotropy: number,
): TabletopRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose(): void }> = [];

  scene.background = NORMAL_BG.clone();

  // Warm sunlit paper-studio lighting for deep tactile shadowbox depth
  const ambientLight = new THREE.HemisphereLight(NORMAL_HEMI_SKY.getHex(), 0x7d6552, 1.08);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(NORMAL_KEY.getHex(), 1.32);
  keyLight.position.set(4.5, 6.2, 11.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 28;
  const sBound = 9.5;
  keyLight.shadow.camera.left = -sBound;
  keyLight.shadow.camera.right = sBound;
  keyLight.shadow.camera.top = sBound + 1.5;
  keyLight.shadow.camera.bottom = -sBound - 1.5;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 3.2;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xd9eeff, 0.32);
  rimLight.position.set(-6, -4, 7.5);
  scene.add(rimLight);

  // Seamless warm ivory matte construction-paper center stage
  const stageGeo = new THREE.PlaneGeometry(46, 42);
  const stageMat = new THREE.MeshStandardMaterial({
    map: atlas.getIvoryStageTexture(),
    color: NORMAL_STAGE.clone(),
    roughness: 0.96,
    metalness: 0.0,
  });
  const stage = new THREE.Mesh(stageGeo, stageMat);
  stage.position.z = -0.18;
  stage.receiveShadow = true;
  group.add(stage);
  disposables.push(stageGeo, stageMat);

  // 3 Stepped Scalloped Construction-Paper Proscenium Layers
  const frameGroup = new THREE.Group();
  group.add(frameGroup);

  const baseHW = 6.35;
  const baseHH = 4.95;

  const l1Geo = createScallopedCornerFrame(baseHW, baseHH, 1.34, 4, 0.34, 0.0, 0.08);
  const l2Geo = createScallopedCornerFrame(baseHW + 0.58, baseHH + 0.45, 1.48, 4, 0.4, 1.05, 0.09);
  const l3Geo = createScallopedCornerFrame(baseHW + 1.15, baseHH + 0.9, 1.62, 4, 0.44, 2.1, 0.1);
  disposables.push(l1Geo, l2Geo, l3Geo);

  const paperTex = atlas.getIvoryStageTexture();
  const l1Mat = new THREE.MeshStandardMaterial({
    map: paperTex,
    color: NORMAL_L1_CREAM.clone(),
    roughness: 0.95,
    metalness: 0.0,
  });
  const l2Mat = new THREE.MeshStandardMaterial({
    map: paperTex,
    color: NORMAL_L2_TERRA.clone(),
    roughness: 0.95,
    metalness: 0.0,
  });
  const l3Mat = new THREE.MeshStandardMaterial({
    map: paperTex,
    color: NORMAL_L3_SAGE.clone(),
    roughness: 0.96,
    metalness: 0.0,
  });
  disposables.push(l1Mat, l2Mat, l3Mat);

  const layer1 = new THREE.Mesh(l1Geo, l1Mat);
  layer1.position.z = -0.1;
  layer1.castShadow = true;
  layer1.receiveShadow = true;

  const layer2 = new THREE.Mesh(l2Geo, l2Mat);
  layer2.position.z = 0.02;
  layer2.castShadow = true;
  layer2.receiveShadow = true;

  const layer3 = new THREE.Mesh(l3Geo, l3Mat);
  layer3.position.z = 0.15;
  layer3.castShadow = true;
  layer3.receiveShadow = true;

  frameGroup.add(layer1, layer2, layer3);

  // Folded buttercream construction-paper River Ledge supporting the 5 River cards
  const ledgeW = BOARD_WIDTH + 0.68;
  const riverBottomY = RIVER_Y - (CARD_H * RIVER_SCALE) / 2;

  const ledgeMat = new THREE.MeshStandardMaterial({
    map: paperTex,
    color: NORMAL_LEDGE.clone(),
    roughness: 0.93,
    metalness: 0.0,
  });
  disposables.push(ledgeMat);

  // Back flat shelf strip behind the River cards
  const backStripGeo = new THREE.BoxGeometry(ledgeW, 0.34, 0.08);
  const backStrip = new THREE.Mesh(backStripGeo, ledgeMat);
  backStrip.position.set(0, riverBottomY + 0.14, -0.12);
  backStrip.castShadow = true;
  backStrip.receiveShadow = true;
  group.add(backStrip);
  disposables.push(backStripGeo);

  // Raised folded front shelf lip right BELOW the River card bottom edges (never occludes cards!)
  const lipGeo = new THREE.BoxGeometry(ledgeW + 0.06, 0.22, 0.2);
  const lip = new THREE.Mesh(lipGeo, ledgeMat);
  lip.position.set(0, riverBottomY - 0.13, -0.02);
  lip.castShadow = true;
  lip.receiveShadow = true;
  group.add(lip);
  disposables.push(lipGeo);

  // Delicate stitched "RIVER ↓" paper label centered right on the front lip
  const tabCanvas = document.createElement("canvas");
  tabCanvas.width = 256;
  tabCanvas.height = 56;
  const tctx = tabCanvas.getContext("2d")!;
  tctx.fillStyle = "#faf3e2";
  tctx.fillRect(0, 0, 256, 56);
  tctx.strokeStyle = "#c9a870";
  tctx.lineWidth = 4;
  tctx.setLineDash([8, 6]);
  tctx.strokeRect(5, 5, 246, 46);
  tctx.setLineDash([]);
  tctx.fillStyle = "#6e4f28";
  tctx.font = '900 28px "Trebuchet MS", "Avenir Next", system-ui, sans-serif';
  tctx.textAlign = "center";
  tctx.textBaseline = "middle";
  tctx.fillText("RIVER ↓", 128, 30);
  const tabTex = new THREE.CanvasTexture(tabCanvas);
  tabTex.colorSpace = THREE.SRGBColorSpace;
  const tabGeo = new THREE.PlaneGeometry(1.02, 0.22);
  const tabMat = new THREE.MeshStandardMaterial({ map: tabTex, roughness: 0.92 });
  const tab = new THREE.Mesh(tabGeo, tabMat);
  tab.position.set(0, riverBottomY - 0.13, 0.09);
  group.add(tab);
  disposables.push(tabTex, tabGeo, tabMat);

  // Golden ×2 Bonus Star tile medallion seated under the active bonus board cell + crisp top-right ×2 sticker
  const bonusGroup = new THREE.Group();
  const bonusGeo = new THREE.PlaneGeometry(1.18, 1.5);
  const bonusMat = new THREE.MeshStandardMaterial({
    map: atlas.getBonusStarMedallionTexture(),
    transparent: true,
    roughness: 0.72,
    metalness: 0.15,
    emissive: new THREE.Color(0x9a6d12),
    emissiveIntensity: 0.18,
  });
  const bonusMedallion = new THREE.Mesh(bonusGeo, bonusMat);
  bonusMedallion.position.set(0, 0, -0.14);
  bonusMedallion.receiveShadow = true;
  bonusGroup.add(bonusMedallion);

  const badgeCanvas = document.createElement("canvas");
  badgeCanvas.width = 128;
  badgeCanvas.height = 64;
  const bctx = badgeCanvas.getContext("2d")!;
  bctx.fillStyle = "#E59F1D";
  bctx.beginPath();
  bctx.roundRect(4, 4, 120, 56, 28);
  bctx.fill();
  bctx.strokeStyle = "#FFF9E5";
  bctx.lineWidth = 6;
  bctx.stroke();
  bctx.fillStyle = "#FFFDF5";
  bctx.font = '900 32px "Trebuchet MS", system-ui, sans-serif';
  bctx.textAlign = "center";
  bctx.textBaseline = "middle";
  bctx.fillText("★×2", 64, 34);
  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  const badgeGeo = new THREE.PlaneGeometry(0.56, 0.28);
  const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true });
  const bonusBadge = new THREE.Mesh(badgeGeo, badgeMat);
  bonusBadge.position.set(0.32, 0.68, 0.085);
  bonusGroup.add(bonusBadge);

  const initBonusPos = getBoardCellPos(CENTER_TILE_INDEX);
  bonusGroup.position.set(initBonusPos.x, initBonusPos.y, 0);
  group.add(bonusGroup);
  disposables.push(bonusGeo, bonusMat, badgeTex, badgeGeo, badgeMat);

  scene.add(group);
  const tmpBg = new THREE.Color();

  return {
    group,
    ambientLight,
    keyLight,
    rimLight,
    setBonusTileIndex(index) {
      const p = getBoardCellPos(index);
      bonusGroup.position.set(p.x, p.y, 0);
    },
    updateFrameLayout(centerX, centerY, visibleHalfW, visibleHalfH, isCompact) {
      frameGroup.position.set(centerX, centerY, 0);
      if (isCompact) {
        // Keep mobile / split-screen sides pulled out so cards & tickets stay 100% unobstructed
        const targetSX = Math.max(0.62, (visibleHalfW + 0.55) / baseHW);
        const targetSY = Math.max(1.0, (visibleHalfH - 0.12) / baseHH);
        frameGroup.scale.set(targetSX, targetSY, 1);
      } else {
        // Lush storybook scalloped proscenium framing all 4 corners on desktop 16:9
        const targetSX = Math.max(0.95, (visibleHalfW - 0.35) / baseHW);
        const targetSY = Math.max(0.96, (visibleHalfH - 0.15) / baseHH);
        frameGroup.scale.set(targetSX, targetSY, 1);
      }
    },
    setThemeProgress(hardAmount) {
      const t = Math.min(1, Math.max(0, hardAmount));
      stageMat.color.lerpColors(NORMAL_STAGE, HARD_STAGE, t);
      l1Mat.color.lerpColors(NORMAL_L1_CREAM, HARD_L1_CREAM, t);
      l2Mat.color.lerpColors(NORMAL_L2_TERRA, HARD_L2_TERRA, t);
      l3Mat.color.lerpColors(NORMAL_L3_SAGE, HARD_L3_SAGE, t);
      ledgeMat.color.lerpColors(NORMAL_LEDGE, HARD_LEDGE, t);
      keyLight.color.lerpColors(NORMAL_KEY, HARD_KEY, t);
      ambientLight.color.lerpColors(NORMAL_HEMI_SKY, HARD_HEMI_SKY, t);
      ambientLight.intensity = THREE.MathUtils.lerp(1.08, 0.92, t);
      keyLight.intensity = THREE.MathUtils.lerp(1.32, 1.24, t);
      tmpBg.lerpColors(NORMAL_BG, HARD_BG, t);
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(tmpBg);
      }
    },
    dispose() {
      scene.remove(group, ambientLight, keyLight, rimLight);
      for (const d of disposables) d.dispose();
    },
  };
}
