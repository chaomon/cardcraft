import * as THREE from "three";
import { CARD_CORNER_R, CARD_D, CARD_H, CARD_W, MOD_D, MOD_H, MOD_W } from "./constants";

export type HaloMode = "none" | "selected" | "hover" | "match" | "swap_neighbor" | "snip" | "craft_partner";

const HALO_COLORS: Record<Exclude<HaloMode, "none">, number> = {
  selected: 0xe6ae4c,
  hover: 0x3f9eb2,
  match: 0xffcf40,
  swap_neighbor: 0x22c8d8,
  snip: 0xd64d4d,
  craft_partner: 0xf59e0b,
};

function createRoundedCardShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Genuine scalloped die-cut craft admission ticket silhouette with concave corner notches
 * and rhythmic side perforations matching Concept 2!
 */
function createScallopedTicketShape(w: number, h: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const notch = 0.088;
  const scallopR = 0.056;
  const s = new THREE.Shape();

  // Bottom edge (left-to-right) with corner notches
  s.moveTo(-hw + notch, -hh);
  s.lineTo(hw - notch, -hh);
  // Bottom-right concave notch
  s.absarc(hw, -hh, notch, Math.PI, Math.PI / 2, true);

  // Right scalloped edge (bottom-to-top)
  const rightCount = 3;
  const edgeSpan = h - notch * 2;
  const step = edgeSpan / rightCount;
  for (let i = 0; i < rightCount; i++) {
    const cy = -hh + notch + step * (i + 0.5);
    const y0 = -hh + notch + step * i;
    const y1 = -hh + notch + step * (i + 1);
    s.lineTo(hw, cy - scallopR);
    s.absarc(hw, cy, scallopR, -Math.PI / 2, Math.PI / 2, true);
    s.lineTo(hw, y1);
    void y0;
  }

  // Top-right concave notch
  s.absarc(hw, hh, notch, -Math.PI / 2, Math.PI, true);
  // Top edge (right-to-left)
  s.lineTo(-hw + notch, hh);
  // Top-left concave notch
  s.absarc(-hw, hh, notch, 0, -Math.PI / 2, true);

  // Left scalloped edge (top-to-bottom)
  for (let i = rightCount - 1; i >= 0; i--) {
    const cy = -hh + notch + step * (i + 0.5);
    const y0 = -hh + notch + step * i;
    s.lineTo(-hw, cy + scallopR);
    s.absarc(-hw, cy, scallopR, Math.PI / 2, -Math.PI / 2, true);
    s.lineTo(-hw, y0);
  }

  // Bottom-left concave notch
  s.absarc(-hw, -hh, notch, Math.PI / 2, 0, true);
  s.closePath();
  return s;
}

/**
 * Normalizes ShapeGeometry UVs cleanly into [0, 1] x [0, 1] across the bounding width & height.
 */
function createNormalizedFaceGeo(shape: THREE.Shape, w: number, h: number, curveSegments = 10): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(shape, curveSegments);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + w / 2) / w, (y + h / 2) / h);
  }
  uv.needsUpdate = true;
  return geo;
}

interface CardGeoSet {
  body: THREE.ExtrudeGeometry;
  face: THREE.ShapeGeometry;
  halo: THREE.ShapeGeometry;
  faceOffsetZ: number;
  haloOffsetZ: number;
}

let playingGeoSet: CardGeoSet | null = null;
let modifierGeoSet: CardGeoSet | null = null;

function getPlayingGeoSet(): CardGeoSet {
  if (!playingGeoSet) {
    const shape = createRoundedCardShape(CARD_W, CARD_H, CARD_CORNER_R);
    const bevel = 0.008;
    const body = new THREE.ExtrudeGeometry(shape, {
      depth: CARD_D,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      curveSegments: 8,
    });
    body.translate(0, 0, -CARD_D / 2);

    const face = createNormalizedFaceGeo(shape, CARD_W, CARD_H, 8);
    const haloShape = createRoundedCardShape(CARD_W + 0.13, CARD_H + 0.13, CARD_CORNER_R + 0.05);
    const halo = createNormalizedFaceGeo(haloShape, CARD_W + 0.13, CARD_H + 0.13, 8);

    playingGeoSet = {
      body,
      face,
      halo,
      faceOffsetZ: CARD_D / 2 + bevel + 0.002,
      haloOffsetZ: -(CARD_D / 2 + bevel + 0.012),
    };
  }
  return playingGeoSet;
}

function getModifierGeoSet(): CardGeoSet {
  if (!modifierGeoSet) {
    const shape = createScallopedTicketShape(MOD_W, MOD_H);
    const bevel = 0.007;
    const body = new THREE.ExtrudeGeometry(shape, {
      depth: MOD_D,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      curveSegments: 10,
    });
    body.translate(0, 0, -MOD_D / 2);

    const face = createNormalizedFaceGeo(shape, MOD_W, MOD_H, 10);
    const haloShape = createRoundedCardShape(MOD_W + 0.14, MOD_H + 0.14, 0.12);
    const halo = createNormalizedFaceGeo(haloShape, MOD_W + 0.14, MOD_H + 0.14, 8);

    modifierGeoSet = {
      body,
      face,
      halo,
      faceOffsetZ: MOD_D / 2 + bevel + 0.002,
      haloOffsetZ: -(MOD_D / 2 + bevel + 0.012),
    };
  }
  return modifierGeoSet;
}

/**
 * Tactile die-cut 3D construction-paper card or scalloped admission ticket.
 * Extruded rounded body casts soft shadows; planar front/back faces render crisp HiDPI artwork.
 */
export class Card3D {
  public readonly id: string;
  public readonly group: THREE.Group;
  public readonly mesh: THREE.Mesh; // Raycast target (front face + body hitbox)
  private readonly bodyMesh: THREE.Mesh;
  private readonly backMesh: THREE.Mesh;
  public readonly halo: THREE.Mesh;
  public readonly frontMat: THREE.MeshStandardMaterial;
  private readonly backMat: THREE.MeshStandardMaterial;
  private readonly edgeMat: THREE.MeshStandardMaterial;
  private readonly haloMat: THREE.MeshBasicMaterial;

  public targetPos = new THREE.Vector3();
  public targetRot = new THREE.Euler();
  public targetScale = 1;
  public lerpSpeed = 14;
  public isSpringEnabled = true;

  public zone: "board" | "river" | "hand";
  public index: number;
  private haloMode: HaloMode = "none";

  constructor(
    id: string,
    zone: "board" | "river" | "hand",
    index: number,
    frontTex: THREE.Texture,
    backTex: THREE.Texture,
    sideTex: THREE.Texture,
  ) {
    this.id = id;
    this.zone = zone;
    this.index = index;
    const geoSet = zone === "hand" ? getModifierGeoSet() : getPlayingGeoSet();

    this.group = new THREE.Group();

    this.edgeMat = new THREE.MeshStandardMaterial({
      map: sideTex,
      color: zone === "hand" ? 0xf2e4cc : 0xe9dec6,
      roughness: 0.94,
      metalness: 0.0,
    });
    this.frontMat = new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.88,
      metalness: 0.0,
    });
    this.backMat = new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.9,
      metalness: 0.0,
    });

    // Extruded thick cardstock silhouette
    this.bodyMesh = new THREE.Mesh(geoSet.body, this.edgeMat);
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;
    this.bodyMesh.userData = { cardId: id, zone, index };
    this.group.add(this.bodyMesh);

    // Front artwork face (+Z) — primary raycast mesh
    this.mesh = new THREE.Mesh(geoSet.face, this.frontMat);
    this.mesh.position.z = geoSet.faceOffsetZ;
    this.mesh.receiveShadow = true;
    this.mesh.userData = { cardId: id, zone, index };
    this.group.add(this.mesh);

    // Decorative back face (-Z)
    this.backMesh = new THREE.Mesh(geoSet.face, this.backMat);
    this.backMesh.position.z = -geoSet.faceOffsetZ;
    this.backMesh.rotation.y = Math.PI;
    this.backMesh.receiveShadow = true;
    this.group.add(this.backMesh);

    // Soft glow halo underneath card for selection / hover / swap / snip
    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0xe6ae4c,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.halo = new THREE.Mesh(geoSet.halo, this.haloMat);
    this.halo.position.z = geoSet.haloOffsetZ;
    this.group.add(this.halo);
  }

  public setMeta(zone: "board" | "river" | "hand", index: number): void {
    this.zone = zone;
    this.index = index;
    this.mesh.userData.zone = zone;
    this.mesh.userData.index = index;
    this.bodyMesh.userData.zone = zone;
    this.bodyMesh.userData.index = index;
  }

  public setFrontTexture(tex: THREE.Texture): void {
    if (this.frontMat.map !== tex) {
      this.frontMat.map = tex;
      this.frontMat.needsUpdate = true;
    }
  }

  public setHalo(mode: HaloMode): void {
    if (this.haloMode === mode) return;
    this.haloMode = mode;
    if (mode === "none") {
      this.haloMat.opacity = 0;
    } else {
      this.haloMat.color.setHex(HALO_COLORS[mode]);
      this.haloMat.opacity = mode === "hover" ? 0.62 : mode === "match" ? 0.92 : 0.78;
    }
  }

  public snapToTarget(): void {
    this.group.position.copy(this.targetPos);
    this.group.rotation.copy(this.targetRot);
    this.group.scale.setScalar(this.targetScale);
  }

  public update(dt: number, elapsed: number): void {
    if (
      this.haloMode === "swap_neighbor" ||
      this.haloMode === "snip" ||
      this.haloMode === "match" ||
      this.haloMode === "craft_partner"
    ) {
      this.haloMat.opacity = 0.6 + 0.3 * Math.sin(elapsed * 7.2);
    }
    if (!this.isSpringEnabled) return;

    const k = 1 - Math.exp(-this.lerpSpeed * dt);
    this.group.position.lerp(this.targetPos, k);
    this.group.rotation.x += (this.targetRot.x - this.group.rotation.x) * k;
    this.group.rotation.y += (this.targetRot.y - this.group.rotation.y) * k;
    this.group.rotation.z += (this.targetRot.z - this.group.rotation.z) * k;
    const nextScale = this.group.scale.x + (this.targetScale - this.group.scale.x) * k;
    this.group.scale.setScalar(nextScale);
  }

  public dispose(): void {
    this.frontMat.dispose();
    this.backMat.dispose();
    this.edgeMat.dispose();
    this.haloMat.dispose();
  }
}
