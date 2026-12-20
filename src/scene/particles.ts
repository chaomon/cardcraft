import * as THREE from "three";
import { getBoardCellPos } from "./constants";

const MAX_PARTICLES = 180;

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
}

/**
 * Zero-GC InstancedMesh paper-confetti system for tactile match/modify/snip bursts.
 */
export class PaperParticleSystem {
  public readonly mesh: THREE.InstancedMesh;
  private readonly particles: Particle[];
  private readonly dummy = new THREE.Object3D();
  private cursor = 0;

  constructor() {
    const geo = new THREE.PlaneGeometry(0.14, 0.1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      pos: new THREE.Vector3(0, 0, -100),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      rotVel: new THREE.Vector3(),
      age: 0,
      life: 1,
      size: 1,
      color: new THREE.Color(0xffffff),
    }));

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.dummy.position.set(0, 0, -100);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public burst(origin: THREE.Vector3, colors: readonly string[], count = 18, speed = 3.2): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      const radial = (0.3 + Math.random() * 0.9) * speed;
      p.active = true;
      p.pos.set(
        origin.x + (Math.random() - 0.5) * 0.4,
        origin.y + (Math.random() - 0.5) * 0.4,
        origin.z + 0.15,
      );
      p.vel.set(
        Math.cos(angle) * radial,
        Math.sin(angle) * radial * 0.9 + 1.2,
        1.8 + Math.random() * 2.2,
      );
      p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.rotVel.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
      );
      p.age = 0;
      p.life = 0.55 + Math.random() * 0.5;
      p.size = 0.75 + Math.random() * 0.9;
      p.color.set(colors[i % colors.length]);
      this.mesh.setColorAt(this.cursor === 0 ? MAX_PARTICLES - 1 : this.cursor - 1, p.color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.position.set(0, 0, -100);
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      // Air drag + light flutter gravity
      p.vel.x *= Math.exp(-2.4 * dt);
      p.vel.y = p.vel.y * Math.exp(-2.0 * dt) - 4.8 * dt;
      p.vel.z -= 6.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      p.rot.z += p.rotVel.z * dt;

      const t = p.age / p.life;
      const scale = p.size * (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85);
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.copy(p.rot);
      this.dummy.scale.setScalar(Math.max(0.01, scale));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (anyDirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/**
 * Glowing golden ribbon strips connecting the 5 cards of previewed or matched poker lines.
 */
export class MatchLineRibbons {
  public readonly group = new THREE.Group();
  private ribbons: THREE.Mesh[] = [];
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly geo: THREE.PlaneGeometry;

  constructor(color = 0xffcf40, opacity = 0.72) {
    this.geo = new THREE.PlaneGeometry(1, 0.22);
    this.mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    });
  }

  public setLines(lines: ReadonlyArray<{ cardIndices: readonly number[] }>, z = 0.015): void {
    while (this.ribbons.length < lines.length) {
      const m = new THREE.Mesh(this.geo, this.mat);
      this.group.add(m);
      this.ribbons.push(m);
    }
    for (let i = 0; i < this.ribbons.length; i++) {
      const mesh = this.ribbons[i];
      if (i >= lines.length) {
        mesh.visible = false;
        continue;
      }
      const indices = lines[i].cardIndices;
      const a = getBoardCellPos(indices[0]);
      const b = getBoardCellPos(indices[indices.length - 1]);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) + 1.15;
      mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, z);
      mesh.rotation.z = Math.atan2(dy, dx);
      mesh.scale.set(len, 1, 1);
      mesh.visible = true;
    }
  }

  public clear(): void {
    for (const m of this.ribbons) m.visible = false;
  }

  public dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
