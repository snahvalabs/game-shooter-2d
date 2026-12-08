import * as THREE from 'three';
import { Obstacle, PickupKind } from '../types';
import {
  createCrateWoodTexture,
  createDirtRoadTexture,
  createFieldGroundTexture,
} from './materials';

export const ARENA_HALF_W = 46;
export const ARENA_HALF_D = 34;

export interface FieldEnvironmentResources {
  group: THREE.Group;
  dispose: () => void;
}

export function createFieldEnvironment(maxAnisotropy: number): FieldEnvironmentResources {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Extended rolling grass terrain beyond playable zone (prevents floating box in void)
  const groundTex = track(createFieldGroundTexture(maxAnisotropy));
  const groundMat = track(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const groundGeo = track(new THREE.PlaneGeometry(280, 280));
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Dirt cross-roads across the field (offset +0.02 on Y with polygonOffset to avoid Z-fighting)
  const dirtTex = track(createDirtRoadTexture(maxAnisotropy));
  const dirtMat = track(
    new THREE.MeshStandardMaterial({
      map: dirtTex,
      roughness: 0.95,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const roadEW = new THREE.Mesh(track(new THREE.PlaneGeometry(ARENA_HALF_W * 1.85, 5.2)), dirtMat);
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.position.y = 0.02;
  roadEW.receiveShadow = true;
  group.add(roadEW);

  const roadNS = new THREE.Mesh(track(new THREE.PlaneGeometry(5.2, ARENA_HALF_D * 1.85)), dirtMat);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.y = 0.022;
  roadNS.receiveShadow = true;
  group.add(roadNS);

  // Center tactical arena ring
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  const ringMesh = new THREE.Mesh(track(new THREE.RingGeometry(6.8, 7.05, 64)), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.03;
  group.add(ringMesh);

  // Perimeter tactical fence posts & rails (non-solid visual boundary at ARENA_HALF_W / ARENA_HALF_D)
  const postMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 }));
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.4 }));
  const postPositions: Array<[number, number]> = [];
  const step = 6;
  for (let x = -ARENA_HALF_W; x <= ARENA_HALF_W; x += step) {
    postPositions.push([x, -ARENA_HALF_D], [x, ARENA_HALF_D]);
  }
  for (let z = -ARENA_HALF_D + step; z < ARENA_HALF_D; z += step) {
    postPositions.push([-ARENA_HALF_W, z], [ARENA_HALF_W, z]);
  }

  const postGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 2.3, 8));
  const postInst = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
  const dummy = new THREE.Object3D();
  postPositions.forEach(([px, pz], idx) => {
    dummy.position.set(px, 1.15, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);
  });
  postInst.computeBoundingSphere();
  postInst.castShadow = true;
  group.add(postInst);

  // Perimeter horizontal fence bars
  const railNSGeo = track(new THREE.BoxGeometry(ARENA_HALF_W * 2, 0.08, 0.08));
  const railEWGeo = track(new THREE.BoxGeometry(0.08, 0.08, ARENA_HALF_D * 2));
  for (const h of [0.85, 1.85]) {
    const north = new THREE.Mesh(railNSGeo, railMat);
    north.position.set(0, h, -ARENA_HALF_D);
    const south = new THREE.Mesh(railNSGeo, railMat);
    south.position.set(0, h, ARENA_HALF_D);
    const west = new THREE.Mesh(railEWGeo, railMat);
    west.position.set(-ARENA_HALF_W, h, 0);
    const east = new THREE.Mesh(railEWGeo, railMat);
    east.position.set(ARENA_HALF_W, h, 0);
    group.add(north, south, west, east);
  }

  // Outdoor pine tree grove outside perimeter (InstancedMesh with scale + color variation)
  const treeCount = 110;
  const trunkGeo = track(new THREE.CylinderGeometry(0.28, 0.42, 2.8, 7));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x4b3525, roughness: 0.9, metalness: 0.0 }));
  const foliageGeo = track(new THREE.ConeGeometry(2.1, 5.4, 8));
  const foliageMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02 }));

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
  const color = new THREE.Color();

  let seed = 7771;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < treeCount; i++) {
    let tx = 0;
    let tz = 0;
    const side = i % 4;
    if (side === 0) {
      tx = (rand() - 0.5) * 140;
      tz = -ARENA_HALF_D - 5 - rand() * 34;
    } else if (side === 1) {
      tx = (rand() - 0.5) * 140;
      tz = ARENA_HALF_D + 5 + rand() * 34;
    } else if (side === 2) {
      tx = -ARENA_HALF_W - 5 - rand() * 34;
      tz = (rand() - 0.5) * 110;
    } else {
      tx = ARENA_HALF_W + 5 + rand() * 34;
      tz = (rand() - 0.5) * 110;
    }

    const sc = 0.85 + rand() * 0.45;
    dummy.position.set(tx, 1.4 * sc, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, (2.6 + 2.1) * sc, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    color.setHSL(0.32 + (rand() - 0.5) * 0.05, 0.36 + rand() * 0.12, 0.16 + rand() * 0.08);
    crowns.setColorAt(i, color);
  }
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  crowns.castShadow = true;
  group.add(trunks, crowns);

  return {
    group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface Obstacle3DVisual {
  group: THREE.Group;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseColors: number[];
  dispose: () => void;
}

export function createObstacle3DVisual(obs: Obstacle, maxAnisotropy: number): Obstacle3DVisual {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors: number[] = [];

  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };
  const trackMat = (mat: THREE.MeshStandardMaterial, flash = true) => {
    disposables.push(mat);
    if (flash) {
      flashMaterials.push(mat);
      baseColors.push(mat.color.getHex());
    }
    return mat;
  };

  if (obs.kind === 'concrete') {
    // Jersey-style sloped concrete barrier
    const shape = new THREE.Shape();
    const hw = obs.w / 2;
    const hh = 1.45;
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw * 0.72, hh);
    shape.lineTo(-hw * 0.72, hh);
    shape.closePath();

    const geo = track(
      new THREE.ExtrudeGeometry(shape, {
        depth: obs.h,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.06,
        bevelSegments: 2,
      })
    );
    geo.translate(0, 0, -obs.h / 2);

    const concreteMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7b8694, roughness: 0.88, metalness: 0.05 }),
      false
    );
    const mesh = new THREE.Mesh(geo, concreteMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Top hazard yellow strip
    const stripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(obs.w * 0.56, 0.08, obs.h * 0.92)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6, metalness: 0.1 }), false)
    );
    stripe.position.y = 1.48;
    group.add(stripe);
  } else if (obs.kind === 'sandbag') {
    const bagMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9b835b, roughness: 0.94, metalness: 0.02 }),
      false
    );
    const isHorizontal = obs.w >= obs.h;
    const len = isHorizontal ? obs.w : obs.h;
    const cols = Math.max(2, Math.round(len / 1.1));
    const bagLen = len / cols;

    for (let row = 0; row < 3; row++) {
      const y = 0.21 + row * 0.36;
      const offset = row % 2 === 1 ? bagLen * 0.25 : 0;
      const count = row % 2 === 1 ? Math.max(1, cols - 1) : cols;
      for (let c = 0; c < count; c++) {
        const bagGeo = track(
          new THREE.BoxGeometry(
            isHorizontal ? bagLen * 0.92 : obs.w * 0.88,
            0.34,
            isHorizontal ? obs.h * 0.88 : bagLen * 0.92
          )
        );
        const bag = new THREE.Mesh(bagGeo, bagMat);
        const posAlong = -len / 2 + bagLen / 2 + offset + c * bagLen;
        bag.position.set(isHorizontal ? posAlong : 0, y, isHorizontal ? 0 : posAlong);
        bag.rotation.y = (row % 2 === 0 ? 0.03 : -0.03);
        bag.castShadow = true;
        bag.receiveShadow = true;
        group.add(bag);
      }
    }
  } else if (obs.kind === 'crate') {
    const woodTex = track(createCrateWoodTexture(maxAnisotropy));
    const crateMat = trackMat(
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78, metalness: 0.05 })
    );
    const h = 1.65;
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(obs.w, h, obs.h)), crateMat);
    mesh.position.y = h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  } else {
    // Explosive red fuel barrel
    const radius = obs.w * 0.46;
    const height = 1.45;
    const barrelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.45 })
    );
    const bandMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.2 }),
      false
    );
    const rimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.5, metalness: 0.6 }),
      false
    );

    const body = new THREE.Mesh(track(new THREE.CylinderGeometry(radius, radius, height, 18)), barrelMat);
    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const band = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius * 1.02, radius * 1.02, 0.24, 18)),
      bandMat
    );
    band.position.y = height * 0.52;
    group.add(band);

    for (const ry of [0.1, height * 0.32, height * 0.72, height - 0.06]) {
      const rib = new THREE.Mesh(track(new THREE.TorusGeometry(radius * 1.01, 0.035, 6, 18)), rimMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = ry;
      group.add(rib);
    }
  }

  group.position.set(obs.x, 0, obs.y);
  return {
    group,
    flashMaterials,
    baseColors,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function createPickup3DVisual(kind: PickupKind): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const colors: Record<PickupKind, { box: number; accent: number }> = {
    medkit: { box: 0xf8fafc, accent: 0x10b981 },
    ammo: { box: 0x78350f, accent: 0xfbbf24 },
    shield: { box: 0x0c4a6e, accent: 0x38bdf8 },
    overdrive: { box: 0x881337, accent: 0xf43f5e },
  };
  const col = colors[kind];

  const boxMat = track(new THREE.MeshStandardMaterial({ color: col.box, roughness: 0.45, metalness: 0.25 }));
  const accMat = track(
    new THREE.MeshStandardMaterial({
      color: col.accent,
      emissive: col.accent,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.4,
    })
  );

  const crate = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 0.52, 0.75)), boxMat);
  crate.position.y = 0.45;
  crate.castShadow = true;
  group.add(crate);

  const trim = new THREE.Mesh(track(new THREE.BoxGeometry(0.80, 0.12, 0.80)), accMat);
  trim.position.y = 0.45;
  group.add(trim);

  const ring = new THREE.Mesh(
    track(new THREE.RingGeometry(0.55, 0.68, 24)),
    track(new THREE.MeshBasicMaterial({ color: col.accent, transparent: true, opacity: 0.5, side: THREE.DoubleSide }))
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  return {
    group,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
