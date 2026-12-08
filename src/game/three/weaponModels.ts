import * as THREE from 'three';
import { WeaponId } from '../types';
import { TacticalMaterialPalette } from './materials';

export interface WeaponViewModel {
  root: THREE.Group;
  weaponPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  magGroup: THREE.Group | null;
  pumpGroup: THREE.Group | null;
  muzzlePoint: THREE.Object3D;
  restPos: THREE.Vector3;
  adsPos: THREE.Vector3;
  adsFov: number;
  leftRestPos: THREE.Vector3;
}

/**
 * Builds an articulated full tactical arm + forearm + wrist + gloved hand + fingers.
 * Origin is at the hand palm grip point (0,0,0), extending backward/downward toward the shoulder!
 */
function buildArticulatedArm(
  side: 'left' | 'right',
  mat: TacticalMaterialPalette
): THREE.Group {
  const arm = new THREE.Group();
  const s = side === 'left' ? -1 : 1;

  // Gloved Palm gripping the weapon
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.072, 0.088), mat.gloveDark);
  palm.position.set(0, 0, 0);
  arm.add(palm);

  // Knuckle guard plate
  const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.022, 0.052), mat.gloveKnuckle);
  knuckle.position.set(s * 0.008, 0.032, -0.015);
  arm.add(knuckle);

  // Articulated 4 wrapped fingers
  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.052, 0.018), mat.gloveDark);
    finger.position.set(-s * 0.032, -0.005, -0.028 + i * 0.02);
    finger.rotation.z = s * 0.45;
    arm.add(finger);
  }

  // Thumb wrapping over top/side
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.055), mat.gloveDark);
  thumb.position.set(-s * 0.025, 0.035, -0.025);
  thumb.rotation.set(0.25, -s * 0.35, 0);
  arm.add(thumb);

  // Bare wrist / cuff transition
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.06, 10), mat.skinTone);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.set(s * 0.01, -0.01, 0.07);
  arm.add(wrist);

  // Tactical watch on left wrist
  if (side === 'left') {
    const watchStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.024, 12), mat.polymerMatte);
    watchStrap.rotation.x = Math.PI / 2;
    watchStrap.position.set(-0.01, -0.01, 0.068);
    arm.add(watchStrap);

    const watchScreen = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.02), mat.watchFace);
    watchScreen.position.set(-0.012, 0.027, 0.068);
    arm.add(watchScreen);
  }

  // Forearm (rolled combat sleeve extending toward elbow)
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.32, 12), mat.sleeveCamo);
  forearm.rotation.x = Math.PI / 2 - 0.16;
  forearm.rotation.z = s * 0.22;
  forearm.position.set(s * 0.065, -0.048, 0.24);
  arm.add(forearm);

  // Elbow pad
  const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 10), mat.gloveKnuckle);
  elbowPad.scale.set(1, 0.85, 1.15);
  elbowPad.position.set(s * 0.125, -0.088, 0.39);
  arm.add(elbowPad);

  // Upper arm extending back toward shoulder so entire arm is visible on screen
  const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.34, 12), mat.sleeveCamo);
  upperArm.rotation.x = Math.PI / 2 + 0.12;
  upperArm.rotation.z = s * 0.28;
  upperArm.position.set(s * 0.20, -0.068, 0.54);
  arm.add(upperArm);

  return arm;
}

export function createWeaponViewModel(
  weaponId: WeaponId,
  mat: TacticalMaterialPalette
): WeaponViewModel {
  const root = new THREE.Group();
  const weaponPivot = new THREE.Group();
  root.add(weaponPivot);

  const leftArm = buildArticulatedArm('left', mat);
  const rightArm = buildArticulatedArm('right', mat);
  weaponPivot.add(leftArm);
  weaponPivot.add(rightArm);

  let magGroup: THREE.Group | null = null;
  let pumpGroup: THREE.Group | null = null;
  const muzzlePoint = new THREE.Object3D();

  // Common orientation: weapon points along -Z, +Y is up, +X is right.
  if (weaponId === 'rifle') {
    // Upper + Lower Receiver
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.082, 0.34), mat.gunmetalDark);
    upper.position.set(0, 0.02, -0.02);
    weaponPivot.add(upper);

    // Top Picatinny Rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.44), mat.gunmetalSteel);
    rail.position.set(0, 0.068, -0.10);
    weaponPivot.add(rail);

    // M-LOK Slotted Handguard
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.068, 0.30), mat.polymerTan);
    handguard.position.set(0, 0.02, -0.34);
    weaponPivot.add(handguard);

    // Fluted Steel Barrel + Flash Hider
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.28, 12), mat.gunBarrelChrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, -0.58);
    weaponPivot.add(barrel);

    const flashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.018, 0.07, 10), mat.gunmetalDark);
    flashHider.rotation.x = Math.PI / 2;
    flashHider.position.set(0, 0.025, -0.73);
    weaponPivot.add(flashHider);

    // Buffer Tube + Adjustable Tactical Stock
    const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10), mat.gunmetalSteel);
    bufferTube.rotation.x = Math.PI / 2;
    bufferTube.position.set(0, 0.02, 0.25);
    weaponPivot.add(bufferTube);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.125, 0.16), mat.polymerTan);
    stock.position.set(0, -0.01, 0.33);
    weaponPivot.add(stock);

    // Pistol Grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.125, 0.056), mat.polymerMatte);
    grip.position.set(0, -0.065, 0.09);
    grip.rotation.x = 0.28;
    weaponPivot.add(grip);

    // Curved Magazine
    magGroup = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.17, 0.068), mat.polymerTan);
    magBody.position.set(0, -0.09, -0.055);
    magBody.rotation.x = -0.18;
    magGroup.add(magBody);
    weaponPivot.add(magGroup);

    // Open-Window Holographic Sight Hood + Transparent Glass + Hollow Reticle Ring
    const holoMount = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.014, 0.092), mat.gunmetalDark);
    holoMount.position.set(0, 0.078, -0.03);
    weaponPivot.add(holoMount);

    for (const side of [-1, 1]) {
      const holoWall = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.048, 0.082), mat.gunmetalDark);
      holoWall.position.set(side * 0.025, 0.106, -0.03);
      weaponPivot.add(holoWall);
    }

    const holoTop = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.006, 0.082), mat.gunmetalDark);
    holoTop.position.set(0, 0.132, -0.03);
    weaponPivot.add(holoTop);

    const holoGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.042), mat.opticGlass);
    holoGlass.position.set(0, 0.104, -0.03);
    weaponPivot.add(holoGlass);

    const holoReticle = new THREE.Mesh(new THREE.RingGeometry(0.0036, 0.0054, 20), mat.redDotGlow);
    holoReticle.position.set(0, 0.104, -0.029);
    weaponPivot.add(holoReticle);

    // Angled Foregrip
    const afg = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.095), mat.polymerMatte);
    afg.position.set(0, -0.03, -0.32);
    weaponPivot.add(afg);

    muzzlePoint.position.set(0, 0.025, -0.77);
    weaponPivot.add(muzzlePoint);

    // Position both hands naturally on the rifle
    rightArm.position.set(0.015, -0.065, 0.10);
    rightArm.rotation.set(0.15, -0.08, 0.08);
    leftArm.position.set(-0.018, -0.028, -0.31);
    leftArm.rotation.set(0.06, 0.24, -0.15);
  } else if (weaponId === 'shotgun') {
    // Steel Receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.088, 0.30), mat.gunmetalSteel);
    receiver.position.set(0, 0.02, -0.02);
    weaponPivot.add(receiver);

    // Heavy Barrel + Under-barrel Magazine Tube
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.56, 12), mat.gunmetalDark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.044, -0.44);
    weaponPivot.add(barrel);

    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 12), mat.gunBarrelChrome);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, 0.0, -0.40);
    weaponPivot.add(magTube);

    // Walnut Stock + Grip
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.115, 0.28), mat.woodWalnut);
    stock.position.set(0, -0.025, 0.24);
    stock.rotation.x = 0.12;
    weaponPivot.add(stock);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.11, 0.056), mat.woodWalnut);
    grip.position.set(0, -0.06, 0.09);
    grip.rotation.x = 0.34;
    weaponPivot.add(grip);

    // Ribbed Pump Forend (slides back on fire)
    pumpGroup = new THREE.Group();
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.18, 12), mat.polymerMatte);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, -0.004, -0.34);
    pumpGroup.add(pump);
    for (let r = 0; r < 5; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.004, 6, 14), mat.gunmetalDark);
      rib.position.set(0, -0.004, -0.40 + r * 0.03);
      pumpGroup.add(rib);
    }
    weaponPivot.add(pumpGroup);

    // Side Saddle Shell Holder (4 red shells)
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.048, 8), mat.launcherAccent);
      shell.position.set(-0.041, 0.025, -0.07 + sIdx * 0.026);
      weaponPivot.add(shell);
    }

    // Iron Front Bead Sight
    const frontSight = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), mat.redDotGlow);
    frontSight.position.set(0, 0.072, -0.69);
    weaponPivot.add(frontSight);

    muzzlePoint.position.set(0, 0.044, -0.73);
    weaponPivot.add(muzzlePoint);

    rightArm.position.set(0.015, -0.062, 0.095);
    rightArm.rotation.set(0.14, -0.08, 0.08);
    leftArm.position.set(-0.015, -0.024, -0.34);
    leftArm.rotation.set(0.05, 0.22, -0.14);
    pumpGroup.add(leftArm);
  } else if (weaponId === 'smg') {
    // Compact Tactical Receiver
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.085, 0.28), mat.polymerMatte);
    body.position.set(0, 0.02, -0.05);
    weaponPivot.add(body);

    const upperSlide = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.04, 0.30), mat.gunmetalSteel);
    upperSlide.position.set(0, 0.06, -0.06);
    weaponPivot.add(upperSlide);

    // Suppressor Barrel
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 14), mat.gunmetalDark);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.032, -0.30);
    weaponPivot.add(suppressor);

    // Folding Wire Stock
    const wireTop = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.20, 8), mat.gunBarrelChrome);
    wireTop.rotation.x = Math.PI / 2;
    wireTop.position.set(0, 0.04, 0.19);
    weaponPivot.add(wireTop);

    const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.024), mat.polymerMatte);
    buttPlate.position.set(0, 0.0, 0.29);
    weaponPivot.add(buttPlate);

    // Grip & Vertical Foregrip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.115, 0.052), mat.polymerMatte);
    grip.position.set(0, -0.06, 0.05);
    grip.rotation.x = 0.22;
    weaponPivot.add(grip);

    const vfg = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.095, 10), mat.polymerMatte);
    vfg.position.set(0, -0.055, -0.17);
    weaponPivot.add(vfg);

    // Long Extended Stick Magazine
    magGroup = new THREE.Group();
    const stickMag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.21, 0.045), mat.gunmetalDark);
    stickMag.position.set(0, -0.12, -0.075);
    stickMag.rotation.x = 0.14;
    magGroup.add(stickMag);
    weaponPivot.add(magGroup);

    // Reflex Micro Sight (Open window + hollow translucent ring)
    const reflexRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.003, 8, 20), mat.gunmetalDark);
    reflexRing.position.set(0, 0.105, -0.03);
    weaponPivot.add(reflexRing);

    const reflexGlass = new THREE.Mesh(new THREE.CircleGeometry(0.022, 18), mat.opticGlass);
    reflexGlass.position.set(0, 0.105, -0.03);
    weaponPivot.add(reflexGlass);

    const reflexDot = new THREE.Mesh(new THREE.RingGeometry(0.0032, 0.005, 18), mat.redDotGlow);
    reflexDot.position.set(0, 0.105, -0.029);
    weaponPivot.add(reflexDot);

    muzzlePoint.position.set(0, 0.032, -0.42);
    weaponPivot.add(muzzlePoint);

    rightArm.position.set(0.014, -0.062, 0.055);
    rightArm.rotation.set(0.12, -0.08, 0.08);
    leftArm.position.set(-0.016, -0.052, -0.17);
    leftArm.rotation.set(0.08, 0.24, -0.14);
  } else if (weaponId === 'sniper') {
    // Precision Chassis Frame
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.078, 0.48), mat.polymerTan);
    chassis.position.set(0, 0.015, -0.06);
    weaponPivot.add(chassis);

    // Heavy Free-Float Match Barrel + Muzzle Brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.62, 12), mat.gunBarrelChrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.035, -0.58);
    weaponPivot.add(barrel);

    const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.038, 0.075), mat.gunmetalDark);
    muzzleBrake.position.set(0, 0.035, -0.90);
    weaponPivot.add(muzzleBrake);

    // Bolt Action Handle
    const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 8), mat.gunBarrelChrome);
    boltStem.rotation.z = Math.PI / 2;
    boltStem.position.set(0.045, 0.032, 0.02);
    weaponPivot.add(boltStem);

    const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), mat.gunmetalDark);
    boltKnob.position.set(0.075, 0.025, 0.02);
    weaponPivot.add(boltKnob);

    // Precision Cheek-Rest Stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.11, 0.24), mat.polymerMatte);
    stock.position.set(0, 0.0, 0.28);
    weaponPivot.add(stock);

    // Pistol Grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.12, 0.055), mat.polymerMatte);
    grip.position.set(0, -0.06, 0.10);
    grip.rotation.x = 0.22;
    weaponPivot.add(grip);

    // Box Magazine
    magGroup = new THREE.Group();
    const sniperMag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.105, 0.088), mat.gunmetalSteel);
    sniperMag.position.set(0, -0.06, -0.05);
    magGroup.add(sniperMag);
    weaponPivot.add(magGroup);

    // High-Magnification Long Scope + Dual Rings + Glass Lenses
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.30, 14), mat.gunmetalDark);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.095, -0.05);
    weaponPivot.add(scopeTube);

    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.09, 14), mat.gunmetalDark);
    scopeBell.rotation.x = Math.PI / 2;
    scopeBell.position.set(0, 0.095, -0.22);
    weaponPivot.add(scopeBell);

    const scopeLens = new THREE.Mesh(new THREE.CircleGeometry(0.021, 14), mat.opticGlass);
    scopeLens.position.set(0, 0.095, 0.101);
    weaponPivot.add(scopeLens);

    // Folded Bipod Legs
    for (const side of [-1, 1]) {
      const bipod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), mat.gunmetalSteel);
      bipod.rotation.x = Math.PI / 2;
      bipod.position.set(side * 0.04, -0.015, -0.35);
      weaponPivot.add(bipod);
    }

    muzzlePoint.position.set(0, 0.035, -0.94);
    weaponPivot.add(muzzlePoint);

    rightArm.position.set(0.015, -0.062, 0.105);
    rightArm.rotation.set(0.14, -0.08, 0.08);
    leftArm.position.set(-0.016, -0.028, -0.25);
    leftArm.rotation.set(0.06, 0.25, -0.15);
  } else {
    // GL-40 Grenade Launcher (Rotary drum + heavy rifled barrel)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.085, 0.36), mat.gunmetalDark);
    frame.position.set(0, 0.02, -0.04);
    weaponPivot.add(frame);

    // Revolving Grenade Drum
    magGroup = new THREE.Group();
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.14, 16), mat.gunmetalSteel);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.005, -0.06);
    magGroup.add(drum);
    for (let g = 0; g < 6; g++) {
      const ang = (g / 6) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), mat.launcherAccent);
      tip.position.set(Math.cos(ang) * 0.042, -0.005 + Math.sin(ang) * 0.042, -0.13);
      magGroup.add(tip);
    }
    weaponPivot.add(magGroup);

    // Heavy Rifled Barrel + Warning Collar
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.36, 16), mat.gunmetalDark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, -0.36);
    weaponPivot.add(barrel);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.045, 16), mat.launcherAccent);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.028, -0.52);
    weaponPivot.add(collar);

    // Stock + Dual Grips
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.11, 0.20), mat.polymerMatte);
    stock.position.set(0, 0.0, 0.24);
    weaponPivot.add(stock);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.115, 0.055), mat.polymerMatte);
    grip.position.set(0, -0.065, 0.10);
    grip.rotation.x = 0.25;
    weaponPivot.add(grip);

    const foregrip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.11, 10), mat.polymerMatte);
    foregrip.position.set(0, -0.065, -0.32);
    weaponPivot.add(foregrip);

    // Open-Frame Leaf Ladder Sight (clear window to see enemies)
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.048, 0.01), mat.gunmetalSteel);
      post.position.set(side * 0.018, 0.092, -0.22);
      weaponPivot.add(post);
    }
    const ladderTop = new THREE.Mesh(new THREE.BoxGeometry(0.041, 0.005, 0.01), mat.gunmetalSteel);
    ladderTop.position.set(0, 0.116, -0.22);
    weaponPivot.add(ladderTop);
    const ladderReticle = new THREE.Mesh(new THREE.RingGeometry(0.0038, 0.0058, 18), mat.redDotGlow);
    ladderReticle.position.set(0, 0.095, -0.219);
    weaponPivot.add(ladderReticle);

    muzzlePoint.position.set(0, 0.028, -0.56);
    weaponPivot.add(muzzlePoint);

    rightArm.position.set(0.016, -0.066, 0.105);
    rightArm.rotation.set(0.15, -0.08, 0.08);
    leftArm.position.set(-0.016, -0.065, -0.32);
    leftArm.rotation.set(0.08, 0.24, -0.14);
  }

  // Offset weaponPivot slightly right & down from eye center so BOTH full arms + hands + gun look natural
  const restPos = new THREE.Vector3(0.18, -0.21, -0.36);
  const adsMap: Record<WeaponId, { pos: THREE.Vector3; fov: number }> = {
    rifle: { pos: new THREE.Vector3(0, -0.104, -0.24), fov: 50 },
    shotgun: { pos: new THREE.Vector3(0, -0.088, -0.26), fov: 58 },
    smg: { pos: new THREE.Vector3(0, -0.105, -0.22), fov: 54 },
    sniper: { pos: new THREE.Vector3(0, -0.095, -0.20), fov: 26 },
    launcher: { pos: new THREE.Vector3(0, -0.095, -0.25), fov: 52 },
  };
  const adsCfg = adsMap[weaponId];
  weaponPivot.position.copy(restPos);

  return {
    root,
    weaponPivot,
    leftArm,
    rightArm,
    magGroup,
    pumpGroup,
    muzzlePoint,
    restPos,
    adsPos: adsCfg.pos,
    adsFov: adsCfg.fov,
    leftRestPos: leftArm.position.clone(),
  };
}
