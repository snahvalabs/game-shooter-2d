import * as THREE from 'three';

export interface TacticalMaterialPalette {
  gunmetalDark: THREE.MeshStandardMaterial;
  gunmetalSteel: THREE.MeshStandardMaterial;
  gunBarrelChrome: THREE.MeshStandardMaterial;
  polymerMatte: THREE.MeshStandardMaterial;
  polymerTan: THREE.MeshStandardMaterial;
  woodWalnut: THREE.MeshStandardMaterial;
  opticGlass: THREE.MeshPhysicalMaterial;
  redDotGlow: THREE.MeshBasicMaterial;
  launcherAccent: THREE.MeshStandardMaterial;
  brassShell: THREE.MeshStandardMaterial;
  sleeveCamo: THREE.MeshStandardMaterial;
  skinTone: THREE.MeshStandardMaterial;
  gloveDark: THREE.MeshStandardMaterial;
  gloveKnuckle: THREE.MeshStandardMaterial;
  watchFace: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createWeaponMaterialPalette(isSoftwareGl: boolean): TacticalMaterialPalette {
  const gunmetalDark = new THREE.MeshStandardMaterial({
    color: 0x1e242b,
    metalness: 0.85,
    roughness: 0.28,
  });
  const gunmetalSteel = new THREE.MeshStandardMaterial({
    color: 0x3b444f,
    metalness: 0.9,
    roughness: 0.22,
  });
  const gunBarrelChrome = new THREE.MeshStandardMaterial({
    color: 0x6b7785,
    metalness: 0.95,
    roughness: 0.16,
  });
  const polymerMatte = new THREE.MeshStandardMaterial({
    color: 0x14171a,
    metalness: 0.08,
    roughness: 0.78,
  });
  const polymerTan = new THREE.MeshStandardMaterial({
    color: 0x7c6a4c,
    metalness: 0.05,
    roughness: 0.74,
  });
  const woodWalnut = new THREE.MeshStandardMaterial({
    color: 0x5c361c,
    metalness: 0.04,
    roughness: 0.62,
  });
  const opticGlass = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    metalness: 0.05,
    roughness: 0.06,
    transmission: 0,
    transparent: true,
    opacity: isSoftwareGl ? 0.12 : 0.16,
    depthWrite: false,
    ior: 1.5,
    clearcoat: 0.65,
  });
  const redDotGlow = new THREE.MeshBasicMaterial({
    color: 0xf87171,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const launcherAccent = new THREE.MeshStandardMaterial({
    color: 0xc2410c,
    metalness: 0.35,
    roughness: 0.45,
  });
  const brassShell = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.92,
    roughness: 0.2,
  });
  const sleeveCamo = new THREE.MeshStandardMaterial({
    color: 0x364932,
    metalness: 0.02,
    roughness: 0.88,
  });
  const skinTone = new THREE.MeshStandardMaterial({
    color: 0xc69472,
    metalness: 0.02,
    roughness: 0.68,
  });
  const gloveDark = new THREE.MeshStandardMaterial({
    color: 0x1b1f23,
    metalness: 0.08,
    roughness: 0.82,
  });
  const gloveKnuckle = new THREE.MeshStandardMaterial({
    color: 0x343b42,
    metalness: 0.25,
    roughness: 0.5,
  });
  const watchFace = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
  });

  const all = [
    gunmetalDark,
    gunmetalSteel,
    gunBarrelChrome,
    polymerMatte,
    polymerTan,
    woodWalnut,
    opticGlass,
    redDotGlow,
    launcherAccent,
    brassShell,
    sleeveCamo,
    skinTone,
    gloveDark,
    gloveKnuckle,
    watchFace,
  ];

  return {
    gunmetalDark,
    gunmetalSteel,
    gunBarrelChrome,
    polymerMatte,
    polymerTan,
    woodWalnut,
    opticGlass,
    redDotGlow,
    launcherAccent,
    brassShell,
    sleeveCamo,
    skinTone,
    gloveDark,
    gloveKnuckle,
    watchFace,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}

export function createFieldGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich tactical field turf base
  ctx.fillStyle = '#233b27';
  ctx.fillRect(0, 0, size, size);

  // Subtle mowed turf bands
  ctx.fillStyle = '#28432d';
  const bandW = size / 8;
  for (let i = 0; i < 8; i += 2) {
    ctx.fillRect(i * bandW, 0, bandW, size);
  }

  // Natural grass blade micro-noise
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(56, 94, 58, 0.35)' : 'rgba(18, 34, 21, 0.35)';
    ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 4);
  }

  // Subtle tactical grid markings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDirtRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4a3d2d';
  ctx.fillRect(0, 0, size, size);

  let seed = 9182;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(95, 79, 59, 0.45)' : 'rgba(38, 30, 22, 0.4)';
    ctx.beginPath();
    ctx.arc(x, y, 1 + rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCrateWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(0, 0, size, size);

  // Horizontal wood planks
  ctx.strokeStyle = '#5c3818';
  ctx.lineWidth = 4;
  for (let y = 32; y < size; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Outer frame + diagonal brace
  ctx.strokeStyle = '#4a2b10';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, size - 22, size - 22);

  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(22, 22);
  ctx.lineTo(size - 22, size - 22);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
