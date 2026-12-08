import * as THREE from 'three';
import { EnemyKind } from '../types';

export interface SoldierCostumePalette {
  uniform: number;
  vest: number;
  helmet: number;
  visor: number;
  glove: number;
}

export interface SoldierRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseColors: number[];
  applyCostumePalette: (colors: SoldierCostumePalette) => void;
  dispose: () => void;
}

export function createSoldier3DRig(kind: EnemyKind | 'player'): SoldierRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors: number[] = [];

  const trackMat = (mat: THREE.MeshStandardMaterial, flashable = true) => {
    disposables.push(mat);
    if (flashable) {
      flashMaterials.push(mat);
      baseColors.push(mat.color.getHex());
    }
    return mat;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposables.push(geo);
    return geo;
  };

  const palettes: Record<
    EnemyKind | 'player',
    {
      uniform: number;
      vest: number;
      helmet: number;
      visor: number;
      scale: number;
    }
  > = {
    player: { uniform: 0x3b4d36, vest: 0x1e293b, helmet: 0xd97706, visor: 0x38bdf8, scale: 1.0 },
    scout: { uniform: 0x456b1c, vest: 0x2f4714, helmet: 0x65a30d, visor: 0xfde047, scale: 1.0 },
    rusher: { uniform: 0x7f1d1d, vest: 0x450a0a, helmet: 0xdc2626, visor: 0xfca5a5, scale: 0.98 },
    heavy: { uniform: 0x1e293b, vest: 0x0f172a, helmet: 0x475569, visor: 0xfb923c, scale: 1.28 },
    sniper: { uniform: 0x365314, vest: 0x1a2e05, helmet: 0x4d7c0f, visor: 0xef4444, scale: 1.0 },
    boss: { uniform: 0x6b1d1d, vest: 0x240909, helmet: 0xb91c1c, visor: 0xfbbf24, scale: 1.85 },
  };

  const pal = palettes[kind];
  const uniformMat = trackMat(new THREE.MeshStandardMaterial({ color: pal.uniform, roughness: 0.85, metalness: 0.05 }));
  const vestMat = trackMat(new THREE.MeshStandardMaterial({ color: pal.vest, roughness: 0.72, metalness: 0.15 }));
  const helmetMat = trackMat(new THREE.MeshStandardMaterial({ color: pal.helmet, roughness: 0.42, metalness: 0.35 }));
  const visorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.visor,
      emissive: pal.visor,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.6,
    }),
    false
  );
  const bootMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82, metalness: 0.1 }), false);
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc2906e, roughness: 0.7, metalness: 0.02 }), false);
  const gunMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.3, metalness: 0.85 }), false);

  // Legs (pivot at hip y = 0.86 so feet sit flush at y = 0)
  const makeLeg = (xOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.86, 0);

    const thigh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.095, 0.42, 8)), uniformMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const shin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.08, 0.36, 8)), uniformMat);
    shin.position.y = -0.58;
    shin.castShadow = true;
    legPivot.add(shin);

    const boot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.13, 0.24)), bootMat);
    boot.position.set(0, -0.795, 0.04);
    boot.castShadow = true;
    legPivot.add(boot);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  group.add(leftLeg);
  group.add(rightLeg);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.86;
  group.add(torso);

  // Waist belt
  const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.11, 0.28)), bootMat);
  belt.position.y = 0.05;
  torso.add(belt);

  // Tactical Vest / Chest
  const chest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.50, 0.56, 0.30)), vestMat);
  chest.position.y = 0.36;
  chest.castShadow = true;
  torso.add(chest);

  // Backpack / Radio pack
  const backpack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.44, 0.16)), uniformMat);
  backpack.position.set(0, 0.38, -0.21);
  backpack.castShadow = true;
  torso.add(backpack);

  // Heavy / Boss armored shoulder pauldrons
  if (kind === 'heavy' || kind === 'boss') {
    for (const s of [-1, 1]) {
      const pauldron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.20, 0.26)), helmetMat);
      pauldron.position.set(s * 0.33, 0.54, 0);
      pauldron.castShadow = true;
      torso.add(pauldron);
    }
  }

  // Sniper ghillie hood/cape
  if (kind === 'sniper') {
    const cape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.64, 0.08)), uniformMat);
    cape.position.set(0, 0.28, -0.22);
    cape.rotation.x = 0.12;
    torso.add(cape);
  }

  // Head + Helmet + Tactical Visor
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0.02);
  torso.add(head);

  const face = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 12, 12)), skinMat);
  face.position.y = 0.06;
  head.add(face);

  const helmet = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.175, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    helmetMat
  );
  helmet.position.y = 0.08;
  helmet.castShadow = true;
  head.add(helmet);

  const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.075, 0.08)), visorMat);
  visor.position.set(0, 0.08, 0.13);
  head.add(visor);

  // Both articulated arms holding weapon forward (+Z)
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 8, 8)), uniformMat);
    shoulder.position.set(s * 0.30, 0.56, 0.02);
    torso.add(shoulder);

    const upperArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.065, 0.28, 8)), uniformMat);
    upperArm.position.set(s * 0.31, 0.44, 0.11);
    upperArm.rotation.x = -0.65;
    upperArm.rotation.z = s * 0.15;
    torso.add(upperArm);

    const forearm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.054, 0.28, 8)), uniformMat);
    forearm.position.set(s * 0.19, 0.36, 0.30);
    forearm.rotation.x = Math.PI / 2 - 0.18;
    forearm.rotation.y = -s * 0.45;
    torso.add(forearm);

    const glove = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.056, 8, 8)), bootMat);
    glove.position.set(s === -1 ? -0.02 : 0.03, 0.36, s === -1 ? 0.44 : 0.30);
    torso.add(glove);
  }

  // Detailed 3D weapon in hands (pointing +Z)
  if (kind === 'boss') {
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.18, 0.52)), gunMat);
    body.position.set(0, 0.38, 0.42);
    torso.add(body);
    for (const bx of [-0.055, 0.055]) {
      const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.55, 10)), gunMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(bx, 0.38, 0.72);
      torso.add(barrel);
    }
  } else {
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.10, 0.42)), gunMat);
    body.position.set(0.02, 0.38, 0.42);
    torso.add(body);

    const barrelLen = kind === 'sniper' ? 0.55 : kind === 'heavy' ? 0.42 : 0.28;
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.022, barrelLen, 8)),
      gunMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.02, 0.40, 0.62 + barrelLen * 0.35);
    torso.add(barrel);

    const mag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.14, 0.07)), bootMat);
    mag.position.set(0.02, 0.29, 0.45);
    mag.rotation.x = 0.2;
    torso.add(mag);
  }

  // Contact shadow disc grounded at y = 0.02
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.46, 20));
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  disposables.push(shadowMat);
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.02;
  group.add(shadowMesh);

  group.scale.setScalar(pal.scale);

  return {
    group,
    leftLeg,
    rightLeg,
    torso,
    head,
    flashMaterials,
    baseColors,
    applyCostumePalette: (colors: SoldierCostumePalette) => {
      uniformMat.color.setHex(colors.uniform);
      vestMat.color.setHex(colors.vest);
      helmetMat.color.setHex(colors.helmet);
      visorMat.color.setHex(colors.visor);
      visorMat.emissive.setHex(colors.visor);
      bootMat.color.setHex(colors.glove);
      baseColors[0] = colors.uniform;
      baseColors[1] = colors.vest;
      baseColors[2] = colors.helmet;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
