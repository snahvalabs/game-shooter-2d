import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { tacticalAudio } from '../audio';
import { getCostumeById } from '../costumes';
import { getLevelProfile, LevelProfile, pickEnemyKindForLevel } from '../levels';
import {
  Difficulty,
  EnemyKind,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  Obstacle,
  PickupKind,
  WeaponId,
  WeaponRuntimeState,
} from '../types';
import { WEAPON_LIST, WEAPONS } from '../weapons';
import {
  ARENA_HALF_D,
  ARENA_HALF_W,
  createFieldEnvironment,
  createObstacle3DVisual,
  createPickup3DVisual,
  FieldEnvironmentResources,
  Obstacle3DVisual,
} from './fieldEnvironment';
import { createWeaponMaterialPalette, TacticalMaterialPalette } from './materials';
import { createSoldier3DRig, SoldierRig } from './soldierModels';
import { createWeaponViewModel, WeaponViewModel } from './weaponModels';

export type CameraMode = 'fps' | 'tps';

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'enemy' | 'boss' | 'pickup' | 'obstacle';
}

export interface Engine3DCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
  onPauseToggle: () => void;
  onPointerLockChange: (locked: boolean) => void;
  onCameraModeChange: (mode: CameraMode) => void;
  onRadarUpdate: (playerX: number, playerZ: number, yaw: number, blips: RadarBlip[]) => void;
}

interface Obstacle3DEntity extends Obstacle {
  visual: Obstacle3DVisual;
}

interface Enemy3DEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  yaw: number;
  walkPhase: number;
  hp: number;
  maxHp: number;
  speed: number;
  fireCooldownMs: number;
  burstLeft: number;
  burstTimerMs: number;
  sniperChargeMs: number;
  hitFlashMs: number;
  scoreValue: number;
  strafeDir: number;
  strafeTimerMs: number;
  rig: SoldierRig;
  laserLine: THREE.Line | null;
}

interface Bullet3D {
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  damage: number;
  knockback: number;
  pierceLeft: number;
  splashRadius: number;
  distanceLeft: number;
  hitIds: Set<number>;
  mesh: THREE.Mesh;
}

interface Pickup3D {
  id: number;
  kind: PickupKind;
  x: number;
  z: number;
  radius: number;
  lifeMs: number;
  bobPhase: number;
  visual: { group: THREE.Group; dispose: () => void };
}

interface Particle3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  lifeMs: number;
  maxLifeMs: number;
  gravity: number;
  mesh: THREE.Mesh;
}

interface ExplosionEffect {
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
  lifeMs: number;
  maxLifeMs: number;
  maxRadius: number;
}

// Pre-allocated math helpers outside the render loop (zero GC)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _centerNdc = new THREE.Vector2(0, 0);
const _raycaster = new THREE.Raycaster();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class FieldShooter3DEngine {
  private container: HTMLElement;
  private callbacks: Engine3DCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture;
  private fieldEnv: FieldEnvironmentResources;
  private weaponMaterials: TacticalMaterialPalette;

  private viewModels: Record<WeaponId, WeaponViewModel>;
  private playerThirdPersonRig: SoldierRig;
  private muzzleLight: THREE.PointLight;
  private muzzleFlashMesh: THREE.Mesh;
  private muzzleFlashMs = 0;

  private sharedBulletGeo: THREE.SphereGeometry;
  private sharedParticleGeo: THREE.BoxGeometry;
  private sharedCasingGeo: THREE.CylinderGeometry;
  private sharedExplosionGeo: THREE.SphereGeometry;
  private sharedRingGeo: THREE.RingGeometry;
  private sharedPlayerBulletMat: THREE.MeshBasicMaterial;
  private sharedEnemyBulletMat: THREE.MeshBasicMaterial;
  private sharedSniperLaserMat: THREE.LineBasicMaterial;

  private frameId: number | null = null;
  private isTimeoutFrame = false;
  private lastTs = 0;
  private running = false;
  private paused = false;
  private contextLost = false;
  private cameraMode: CameraMode = 'fps';

  private difficulty: Difficulty = 'normal';
  private highScore = 0;
  private bestWave = 1;

  // Player state (3D meter coordinates; arena is [-ARENA_HALF_W..ARENA_HALF_W, -ARENA_HALF_D..ARENA_HALF_D])
  private player = {
    x: 0,
    z: 6,
    vx: 0,
    vz: 0,
    radius: 0.65,
    yaw: 0, // 0 = looking along -Z
    pitch: -0.02,
    walkPhase: 0,
    hp: 100,
    maxHp: 100,
    shield: 35,
    maxShield: 75,
    baseSpeed: 10.5,
    dashCooldownMs: 0,
    dashCooldownMaxMs: 1850,
    dashActiveMs: 0,
    dashDirX: 0,
    dashDirZ: 0,
    invulnMs: 0,
    overdriveMs: 0,
  };

  // Viewmodel spring/recoil/reload/ADS animation state
  private recoilKick = 0;
  private recoilPitch = 0;
  private swapDip = 0;
  private pumpAnim = 0;
  private shakeIntensity = 0;
  private isAimingHold = false;
  private isAimingToggle = false;
  private adsProgress = 0;

  // Weapons
  private activeWeaponId: WeaponId = 'rifle';
  private weaponStates: Record<WeaponId, WeaponRuntimeState>;
  private fireTimerMs = 0;
  private semiAutoReleased = true;

  // Progression
  private score = 0;
  private wave = 1;
  private currentLevelProfile: LevelProfile = getLevelProfile(1, 'normal');
  private kills = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboTimerMs = 0;
  private shotsFired = 0;
  private shotsHit = 0;

  private waveQueue: EnemyKind[] = [];
  private spawnTimerMs = 0;
  private waveBreakMs = 0;
  private waveAnnouncement: string | null = null;
  private waveAnnouncementMs = 0;
  private pickupSpawnTimerMs = 9000;

  // World entities
  private nextId = 1;
  private obstacles: Obstacle3DEntity[] = [];
  private enemies: Enemy3DEntity[] = [];
  private bullets: Bullet3D[] = [];
  private pickups: Pickup3D[] = [];
  private particles: Particle3D[] = [];
  private explosions: ExplosionEffect[] = [];

  // Input state
  private keys = new Set<string>();
  private mouseDown = false;
  private touchFiring = false;
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private sensitivityMult = 1.0;
  private graphicsQuality: GraphicsQuality = 'high';
  private pointerLocked = false;
  private lastDragX: number | null = null;
  private lastDragY: number | null = null;
  private hudAccumMs = 0;
  private radarAccumMs = 0;
  private resizeObserver: ResizeObserver | null = null;

  // Bound event listeners
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onResizeBound: () => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    callbacks: Engine3DCallbacks,
    initialRecord: { highScore: number; bestWave: number }
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.highScore = initialRecord.highScore;
    this.bestWave = initialRecord.bestWave;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.weaponStates = this.createInitialWeaponStates();

    // Renderer setup per Three.js skill standards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene, Atmosphere & Studio Environment Reflection
    this.scene = new THREE.Scene();
    const skyColor = 0x1d2d26;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.FogExp2(skyColor, 0.0115);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // Camera (72° FPS FOV)
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.08, 220);
    this.scene.add(this.camera);

    // 3-Point Warm/Cool Outdoor Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x9ec5db, 0x3b3224, 0.75);
    this.scene.add(hemiLight);

    const sunKey = new THREE.DirectionalLight(0xffe6bd, 1.85);
    sunKey.position.set(34, 48, 26);
    if (!this.isSoftwareGl) {
      sunKey.castShadow = true;
      sunKey.shadow.mapSize.set(2048, 2048);
      const d = 52;
      sunKey.shadow.camera.left = -d;
      sunKey.shadow.camera.right = d;
      sunKey.shadow.camera.top = d;
      sunKey.shadow.camera.bottom = -d;
      sunKey.shadow.camera.near = 4;
      sunKey.shadow.camera.far = 130;
      sunKey.shadow.bias = -0.0005;
      sunKey.shadow.normalBias = 0.02;
    }
    this.scene.add(sunKey);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.45);
    rimLight.position.set(-30, 18, -32);
    this.scene.add(rimLight);

    // Outdoor Field Terrain & Trees
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.fieldEnv = createFieldEnvironment(maxAniso);
    this.scene.add(this.fieldEnv.group);

    // Weapon Materials + All 5 Detailed Viewmodels (each with BOTH full arms + hands)
    this.weaponMaterials = createWeaponMaterialPalette(this.isSoftwareGl);
    this.viewModels = {
      rifle: createWeaponViewModel('rifle', this.weaponMaterials),
      shotgun: createWeaponViewModel('shotgun', this.weaponMaterials),
      smg: createWeaponViewModel('smg', this.weaponMaterials),
      sniper: createWeaponViewModel('sniper', this.weaponMaterials),
      launcher: createWeaponViewModel('launcher', this.weaponMaterials),
    };
    for (const id of Object.keys(this.viewModels) as WeaponId[]) {
      const vm = this.viewModels[id];
      vm.root.visible = id === this.activeWeaponId;
      this.camera.add(vm.root);
    }

    // Muzzle flash PointLight + spiky flash mesh
    this.muzzleLight = new THREE.PointLight(0xffb347, 0, 10, 2);
    this.camera.add(this.muzzleLight);
    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.92 })
    );
    this.muzzleFlashMesh.visible = false;
    this.camera.add(this.muzzleFlashMesh);

    // 3rd-person player soldier rig (visible when cameraMode === 'tps')
    this.playerThirdPersonRig = createSoldier3DRig('player');
    this.playerThirdPersonRig.group.visible = false;
    this.scene.add(this.playerThirdPersonRig.group);

    // Shared projectile & particle geometries/materials
    this.sharedBulletGeo = new THREE.SphereGeometry(0.11, 8, 8);
    this.sharedParticleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    this.sharedCasingGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.08, 6);
    this.sharedExplosionGeo = new THREE.SphereGeometry(1, 16, 12);
    this.sharedRingGeo = new THREE.RingGeometry(0.75, 1, 28);
    this.sharedPlayerBulletMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    this.sharedEnemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    this.sharedSniperLaserMat = new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.7 });

    // Pre-compile shaders on hardware GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onKeyDownBound = this.onKeyDown.bind(this);
    this.onKeyUpBound = this.onKeyUp.bind(this);
    this.onMouseMoveBound = this.onMouseMove.bind(this);
    this.onMouseDownBound = this.onMouseDown.bind(this);
    this.onMouseUpBound = this.onMouseUp.bind(this);
    this.onWheelBound = this.onWheel.bind(this);
    this.onPointerLockChangeBound = this.onPointerLockChange.bind(this);
    this.onResizeBound = this.onResize.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => {
      if (this.running && !this.paused) e.preventDefault();
    };
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
    };

    this.attachEvents();
  }

  private get isAimingActive(): boolean {
    if (!this.running || this.paused) return false;
    const st = this.weaponStates[this.activeWeaponId];
    if (st.isReloading || this.player.dashActiveMs > 0) return false;
    return this.isAimingHold || this.isAimingToggle;
  }

  private createInitialWeaponStates(): Record<WeaponId, WeaponRuntimeState> {
    return {
      rifle: { mag: WEAPONS.rifle.magSize, reserve: WEAPONS.rifle.reserveMax, isReloading: false, reloadElapsedMs: 0 },
      shotgun: { mag: WEAPONS.shotgun.magSize, reserve: WEAPONS.shotgun.reserveMax, isReloading: false, reloadElapsedMs: 0 },
      smg: { mag: WEAPONS.smg.magSize, reserve: WEAPONS.smg.reserveMax, isReloading: false, reloadElapsedMs: 0 },
      sniper: { mag: WEAPONS.sniper.magSize, reserve: WEAPONS.sniper.reserveMax, isReloading: false, reloadElapsedMs: 0 },
      launcher: { mag: WEAPONS.launcher.magSize, reserve: WEAPONS.launcher.reserveMax, isReloading: false, reloadElapsedMs: 0 },
    };
  }

  private attachEvents() {
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('contextmenu', this.onContextMenuBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDownBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLostBound);
    dom.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('orientationchange', this.onResizeBound);
  }

  public destroy() {
    this.stopLoop();
    this.releasePointerLock();

    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('orientationchange', this.onResizeBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('contextmenu', this.onContextMenuBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.onMouseDownBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    dom.removeEventListener('webglcontextlost', this.onContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.clearDynamicEntities();
    this.fieldEnv.dispose();
    this.weaponMaterials.dispose();
    this.playerThirdPersonRig.dispose();
    this.envTexture.dispose();

    this.sharedBulletGeo.dispose();
    this.sharedParticleGeo.dispose();
    this.sharedCasingGeo.dispose();
    this.sharedExplosionGeo.dispose();
    this.sharedRingGeo.dispose();
    this.sharedPlayerBulletMat.dispose();
    this.sharedEnemyBulletMat.dispose();
    this.sharedSniperLaserMat.dispose();
    (this.muzzleFlashMesh.material as THREE.Material).dispose();
    this.muzzleFlashMesh.geometry.dispose();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }

  private clearDynamicEntities() {
    for (const obs of this.obstacles) {
      this.scene.remove(obs.visual.group);
      obs.visual.dispose();
    }
    this.obstacles = [];

    for (const e of this.enemies) {
      this.scene.remove(e.rig.group);
      e.rig.dispose();
      if (e.laserLine) {
        this.scene.remove(e.laserLine);
        e.laserLine.geometry.dispose();
      }
    }
    this.enemies = [];

    for (const b of this.bullets) {
      this.scene.remove(b.mesh);
    }
    this.bullets = [];

    for (const p of this.pickups) {
      this.scene.remove(p.visual.group);
      p.visual.dispose();
    }
    this.pickups = [];

    for (const pt of this.particles) {
      this.scene.remove(pt.mesh);
      (pt.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];

    for (const ex of this.explosions) {
      this.scene.remove(ex.mesh);
      this.scene.remove(ex.ring);
      (ex.mesh.material as THREE.Material).dispose();
      (ex.ring.material as THREE.Material).dispose();
    }
    this.explosions = [];
  }

  public requestPointerLock() {
    try {
      const dom = this.renderer.domElement;
      if (document.pointerLockElement !== dom) {
        const res = dom.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch {
      // Ignore pointer lock rejection in restricted sandboxes
    }
  }

  public releasePointerLock() {
    try {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore
    }
  }

  public applySettings(settings: GameSettings) {
    this.sensitivityMult = settings.sensitivity;
    this.graphicsQuality = settings.graphicsQuality;
    if (!this.isSoftwareGl) {
      const targetPR =
        this.graphicsQuality === 'balanced' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(targetPR);
      this.renderer.shadowMap.enabled = this.graphicsQuality === 'high';
    }
  }

  public setTouchMove(strafe: number, forward: number) {
    this.touchMoveX = THREE.MathUtils.clamp(strafe, -1, 1);
    this.touchMoveZ = THREE.MathUtils.clamp(forward, -1, 1);
  }

  public addTouchLookDelta(dx: number, dy: number) {
    if (!this.running || this.paused) return;
    const zoomScale = this.camera.fov / this.getBaseFov();
    const sens = 0.0042 * this.sensitivityMult * zoomScale;
    this.player.yaw -= dx * sens;
    this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - dy * sens, -0.75, 0.75);
  }

  public setTouchFire(firing: boolean) {
    if (!this.running || this.paused) {
      this.touchFiring = false;
      return;
    }
    if (firing && !this.touchFiring) {
      this.semiAutoReleased = true;
    }
    this.touchFiring = firing;
  }

  public setCameraMode(mode: CameraMode) {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    this.syncCameraViewVisibility();
    this.callbacks.onCameraModeChange(this.cameraMode);
  }

  public toggleAim() {
    if (!this.running || this.paused) return;
    this.isAimingToggle = !this.isAimingToggle;
    this.emitHud();
  }

  public toggleCameraMode() {
    this.cameraMode = this.cameraMode === 'fps' ? 'tps' : 'fps';
    this.syncCameraViewVisibility();
    this.callbacks.onCameraModeChange(this.cameraMode);
  }

  private getBaseFov(): number {
    return this.camera.aspect < 0.85 ? 82 : 72;
  }

  private syncCameraViewVisibility() {
    const isFps = this.cameraMode === 'fps';
    this.playerThirdPersonRig.group.visible = !isFps;
    for (const id of Object.keys(this.viewModels) as WeaponId[]) {
      const scopedHide = id === 'sniper' && this.adsProgress > 0.78;
      this.viewModels[id].root.visible = isFps && id === this.activeWeaponId && !scopedHide;
    }
  }

  public applyCostume(costumeId: string) {
    const cfg = getCostumeById(costumeId);
    this.weaponMaterials.sleeveCamo.color.setHex(cfg.colors.sleeve);
    this.weaponMaterials.gloveDark.color.setHex(cfg.colors.glove);
    this.weaponMaterials.gloveKnuckle.color.setHex(cfg.colors.knuckle);
    this.weaponMaterials.watchFace.color.setHex(cfg.colors.visor);
    this.playerThirdPersonRig.applyCostumePalette({
      uniform: cfg.colors.sleeve,
      vest: cfg.colors.vest,
      helmet: cfg.colors.helmet,
      visor: cfg.colors.visor,
      glove: cfg.colors.glove,
    });
  }

  public startNewGame(
    difficulty: Difficulty,
    startingWeapon: WeaponId,
    initialCameraMode: CameraMode = 'fps',
    costumeId = 'standard'
  ) {
    this.difficulty = difficulty;
    this.activeWeaponId = startingWeapon;
    this.cameraMode = initialCameraMode;
    this.applyCostume(costumeId);
    this.weaponStates = this.createInitialWeaponStates();
    this.clearDynamicEntities();

    this.player.x = 0;
    this.player.z = 8;
    this.player.vx = 0;
    this.player.vz = 0;
    this.player.yaw = 0;
    this.player.pitch = -0.02;
    this.player.walkPhase = 0;
    this.player.hp = 100;
    this.player.maxHp = 100;
    this.player.shield = difficulty === 'casual' ? 50 : difficulty === 'normal' ? 35 : 20;
    this.player.dashCooldownMs = 0;
    this.player.dashActiveMs = 0;
    this.player.invulnMs = 800;
    this.player.overdriveMs = 0;

    this.recoilKick = 0;
    this.recoilPitch = 0;
    this.swapDip = 0.22;
    this.pumpAnim = 0;
    this.shakeIntensity = 0;
    this.isAimingHold = false;
    this.isAimingToggle = false;
    this.adsProgress = 0;
    this.onResize();
    this.camera.fov = this.getBaseFov();
    this.camera.updateProjectionMatrix();

    this.score = 0;
    this.wave = 1;
    this.kills = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimerMs = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.waveBreakMs = 0;
    this.pickupSpawnTimerMs = 9000;

    this.keys.clear();
    this.mouseDown = false;
    this.touchFiring = false;
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.paused = false;
    this.running = true;

    this.syncCameraViewVisibility();
    this.callbacks.onCameraModeChange(this.cameraMode);
    this.generateFieldObstacles();
    this.beginWave(1);
    this.emitHud();
    this.emitRadar();
    this.startLoop();
  }

  public setPaused(paused: boolean) {
    if (!this.running) return;
    this.paused = paused;
    this.keys.clear();
    this.mouseDown = false;
    this.touchFiring = false;
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.isAimingHold = false;
    if (paused) {
      this.releasePointerLock();
    } else {
      this.lastTs = performance.now();
    }
  }

  public stopGame() {
    this.running = false;
    this.paused = false;
    this.mouseDown = false;
    this.touchFiring = false;
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.isAimingHold = false;
    this.isAimingToggle = false;
    this.releasePointerLock();
    this.stopLoop();
  }

  public switchWeapon(weaponId: WeaponId) {
    if (!this.running) return;
    if (this.activeWeaponId === weaponId) return;
    this.activeWeaponId = weaponId;
    this.fireTimerMs = Math.min(this.fireTimerMs, 90);
    this.swapDip = 0.22;
    this.adsProgress = Math.min(this.adsProgress, 0.2);
    this.syncCameraViewVisibility();
    tacticalAudio.playReload(false);
    this.emitHud();
  }

  public triggerReload() {
    if (!this.running || this.paused) return;
    const cfg = WEAPONS[this.activeWeaponId];
    const st = this.weaponStates[this.activeWeaponId];
    if (st.isReloading || st.mag >= cfg.magSize || st.reserve <= 0) return;
    st.isReloading = true;
    st.reloadElapsedMs = 0;
    tacticalAudio.playReload(false);
    this.emitHud();
  }

  private generateFieldObstacles() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const layout: Array<{ kind: Obstacle['kind']; x: number; z: number; w: number; h: number }> = [
      // Concrete tactical bunkers near center
      { kind: 'concrete', x: -9.5, z: -7.5, w: 4.2, h: 1.2 },
      { kind: 'concrete', x: 9.5, z: -7.5, w: 4.2, h: 1.2 },
      { kind: 'concrete', x: -9.5, z: 7.5, w: 4.2, h: 1.2 },
      { kind: 'concrete', x: 9.5, z: 7.5, w: 4.2, h: 1.2 },

      // Sandbag barricades along lanes
      { kind: 'sandbag', x: -20, z: -13, w: 4.8, h: 1.35 },
      { kind: 'sandbag', x: 20, z: -13, w: 4.8, h: 1.35 },
      { kind: 'sandbag', x: -20, z: 13, w: 4.8, h: 1.35 },
      { kind: 'sandbag', x: 20, z: 13, w: 4.8, h: 1.35 },
      { kind: 'sandbag', x: -30, z: -2.5, w: 1.4, h: 4.6 },
      { kind: 'sandbag', x: 30, z: 2.5, w: 1.4, h: 4.6 },

      // Outer concrete walls
      { kind: 'concrete', x: -15, z: -21, w: 1.4, h: 4.8 },
      { kind: 'concrete', x: 15, z: -21, w: 1.4, h: 4.8 },
      { kind: 'concrete', x: -15, z: 21, w: 1.4, h: 4.8 },
      { kind: 'concrete', x: 15, z: 21, w: 1.4, h: 4.8 },

      // Destructible wooden crates
      { kind: 'crate', x: -16, z: -3.5, w: 1.85, h: 1.85 },
      { kind: 'crate', x: -14, z: -3.5, w: 1.85, h: 1.85 },
      { kind: 'crate', x: 16, z: 3.5, w: 1.85, h: 1.85 },
      { kind: 'crate', x: 14, z: 3.5, w: 1.85, h: 1.85 },
      { kind: 'crate', x: -5, z: -15, w: 1.9, h: 1.9 },
      { kind: 'crate', x: 5, z: 15, w: 1.9, h: 1.9 },
      { kind: 'crate', x: -25, z: 7, w: 1.85, h: 1.85 },
      { kind: 'crate', x: 25, z: -7, w: 1.85, h: 1.85 },

      // Explosive red fuel barrels
      { kind: 'barrel', x: -11, z: -11.5, w: 1.25, h: 1.25 },
      { kind: 'barrel', x: 11, z: -11.5, w: 1.25, h: 1.25 },
      { kind: 'barrel', x: -11, z: 11.5, w: 1.25, h: 1.25 },
      { kind: 'barrel', x: 11, z: 11.5, w: 1.25, h: 1.25 },
      { kind: 'barrel', x: -23, z: 0, w: 1.25, h: 1.25 },
      { kind: 'barrel', x: 23, z: 0, w: 1.25, h: 1.25 },
    ];

    for (const item of layout) {
      const destructible = item.kind === 'crate' || item.kind === 'barrel';
      const hp = item.kind === 'barrel' ? 40 : item.kind === 'crate' ? 85 : 9999;
      const obs: Obstacle = {
        id: this.nextId++,
        kind: item.kind,
        x: item.x,
        y: item.z,
        w: item.w,
        h: item.h,
        hp,
        maxHp: hp,
        destructible,
        hitFlash: 0,
      };
      const visual = createObstacle3DVisual(obs, maxAniso);
      this.scene.add(visual.group);
      this.obstacles.push({ ...obs, visual });
    }
  }

  private beginWave(waveNum: number) {
    this.wave = waveNum;
    if (this.wave > this.bestWave) {
      this.bestWave = this.wave;
    }

    const profile = getLevelProfile(waveNum, this.difficulty);
    this.currentLevelProfile = profile;
    const queue: EnemyKind[] = [];

    if (profile.isBossLevel) {
      queue.push('boss');
    }
    for (let i = 0; i < profile.enemyCount; i++) {
      queue.push(pickEnemyKindForLevel(profile));
    }

    this.waveQueue = queue;
    this.spawnTimerMs = 450;
    this.waveAnnouncement = profile.isBossLevel
      ? `Level ${waveNum} — BOS KOMANDAN TIBA!`
      : `Level ${waveNum} · ${profile.title}`;
    this.waveAnnouncementMs = 2800;
    tacticalAudio.playWaveStart();

    // Replenish explosive barrels between levels
    const barrelsCount = this.obstacles.filter((o) => o.kind === 'barrel').length;
    if (barrelsCount < 3 && waveNum > 1) {
      const spots = [
        { x: -18, z: 0 },
        { x: 18, z: 0 },
        { x: 0, z: -18 },
        { x: 0, z: 18 },
      ];
      const pick = spots[waveNum % spots.length];
      const obs: Obstacle = {
        id: this.nextId++,
        kind: 'barrel',
        x: pick.x,
        y: pick.z,
        w: 1.25,
        h: 1.25,
        hp: 40,
        maxHp: 40,
        destructible: true,
        hitFlash: 0,
      };
      const visual = createObstacle3DVisual(obs, this.renderer.capabilities.getMaxAnisotropy());
      this.scene.add(visual.group);
      this.obstacles.push({ ...obs, visual });
    }
  }

  private spawnEnemy(kind: EnemyKind) {
    let sx = 0;
    let sz = -ARENA_HALF_D + 2;
    for (let attempt = 0; attempt < 10; attempt++) {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) {
        sx = (Math.random() - 0.5) * (ARENA_HALF_W * 1.85);
        sz = -ARENA_HALF_D + 2;
      } else if (edge === 1) {
        sx = (Math.random() - 0.5) * (ARENA_HALF_W * 1.85);
        sz = ARENA_HALF_D - 2;
      } else if (edge === 2) {
        sx = -ARENA_HALF_W + 2;
        sz = (Math.random() - 0.5) * (ARENA_HALF_D * 1.85);
      } else {
        sx = ARENA_HALF_W - 2;
        sz = (Math.random() - 0.5) * (ARENA_HALF_D * 1.85);
      }
      if (Math.hypot(sx - this.player.x, sz - this.player.z) > 16) break;
    }

    const profile = this.currentLevelProfile;
    const bossTier = Math.max(1, Math.floor(this.wave / 10));

    const specs: Record<
      EnemyKind,
      { radius: number; hp: number; speed: number; score: number; cd: number }
    > = {
      scout: { radius: 0.65, hp: 52, speed: 5.8, score: 100, cd: 1250 },
      rusher: { radius: 0.62, hp: 46, speed: 8.2, score: 120, cd: 950 },
      heavy: { radius: 0.85, hp: 145, speed: 4.1, score: 220, cd: 1550 },
      sniper: { radius: 0.65, hp: 64, speed: 4.8, score: 190, cd: 2250 },
      boss: { radius: 1.35, hp: 1150 * bossTier, speed: 4.4, score: 2500 * bossTier, cd: 1050 },
    };

    const s = specs[kind];
    const finalHp = Math.round(
      s.hp * (kind === 'boss' ? (this.difficulty === 'casual' ? 0.8 : this.difficulty === 'normal' ? 1 : 1.25) : profile.enemyHpMult)
    );

    const rig = createSoldier3DRig(kind);
    rig.group.position.set(sx, 0, sz);
    this.scene.add(rig.group);

    let laserLine: THREE.Line | null = null;
    if (kind === 'sniper') {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)]);
      laserLine = new THREE.Line(geo, this.sharedSniperLaserMat);
      laserLine.visible = false;
      this.scene.add(laserLine);
    }

    this.enemies.push({
      id: this.nextId++,
      kind,
      x: sx,
      z: sz,
      vx: 0,
      vz: 0,
      radius: s.radius,
      yaw: Math.atan2(this.player.x - sx, this.player.z - sz),
      walkPhase: Math.random() * Math.PI * 2,
      hp: finalHp,
      maxHp: finalHp,
      speed: s.speed * (kind === 'boss' ? Math.min(1.3, 0.95 + bossTier * 0.08) : profile.enemySpeedMult),
      fireCooldownMs: (450 + Math.random() * s.cd) * profile.enemyFireRateMult,
      burstLeft: 0,
      burstTimerMs: 0,
      sniperChargeMs: 0,
      hitFlashMs: 0,
      scoreValue: s.score,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimerMs: 1200 + Math.random() * 1400,
      rig,
      laserLine,
    });
  }

  private startLoop() {
    this.stopLoop();
    this.lastTs = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        this.isTimeoutFrame = true;
        this.frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!this.running) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.isTimeoutFrame = true;
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.isTimeoutFrame = true;
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.isTimeoutFrame = true;
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      const now = performance.now();
      const dtMs = Math.min(now - this.lastTs, 50);
      this.lastTs = now;

      if (this.running && !this.paused && !this.contextLost) {
        this.update(dtMs);
      }
      if (!this.contextLost) {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.running) {
        if (this.isSoftwareGl) {
          afterDraw(tick);
        } else {
          this.isTimeoutFrame = false;
          this.frameId = requestAnimationFrame(tick);
        }
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.isTimeoutFrame = false;
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private stopLoop() {
    if (this.frameId !== null) {
      if (this.isTimeoutFrame) {
        clearTimeout(this.frameId);
      } else {
        cancelAnimationFrame(this.frameId);
      }
      this.frameId = null;
    }
  }

  private update(dtMs: number) {
    const dt = dtMs / 1000;

    if (this.waveAnnouncementMs > 0) {
      this.waveAnnouncementMs -= dtMs;
      if (this.waveAnnouncementMs <= 0) this.waveAnnouncement = null;
    }
    if (this.comboTimerMs > 0) {
      this.comboTimerMs -= dtMs;
      if (this.comboTimerMs <= 0) this.combo = 0;
    }
    if (this.player.overdriveMs > 0) this.player.overdriveMs = Math.max(0, this.player.overdriveMs - dtMs);
    if (this.player.invulnMs > 0) this.player.invulnMs = Math.max(0, this.player.invulnMs - dtMs);
    if (this.shakeIntensity > 0) this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.2);

    if (this.muzzleFlashMs > 0) {
      this.muzzleFlashMs -= dtMs;
      if (this.muzzleFlashMs <= 0) {
        this.muzzleLight.intensity = 0;
        this.muzzleFlashMesh.visible = false;
      }
    }

    // Weapon reload timers
    for (const cfg of WEAPON_LIST) {
      const st = this.weaponStates[cfg.id];
      if (st.isReloading) {
        st.reloadElapsedMs += dtMs;
        if (st.reloadElapsedMs >= cfg.reloadTimeMs) {
          const needed = cfg.magSize - st.mag;
          const load = Math.min(needed, st.reserve);
          st.mag += load;
          st.reserve -= load;
          st.isReloading = false;
          st.reloadElapsedMs = 0;
          if (cfg.id === this.activeWeaponId) {
            tacticalAudio.playReload(true);
          }
        }
      }
    }

    // Keyboard turn support (Q/E or ArrowLeft/ArrowRight), scaled by zoom FOV
    const turnSpeed = 2.35 * (this.camera.fov / this.getBaseFov());
    if (this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) this.player.yaw += turnSpeed * dt;
    if (this.keys.has('KeyE') || this.keys.has('ArrowRight')) this.player.yaw -= turnSpeed * dt;

    this.updatePlayerMovement(dtMs, dt);
    this.updateCameraAndViewmodel(dtMs, dt);

    // Firing (Mouse left button OR Mobile touch fire)
    if (this.fireTimerMs > 0) this.fireTimerMs -= dtMs;
    const activeCfg = WEAPONS[this.activeWeaponId];
    if ((this.mouseDown || this.touchFiring) && (activeCfg.autoFire || this.semiAutoReleased)) {
      this.tryShoot();
      this.semiAutoReleased = false;
    }

    // Level Wave Spawner
    if (this.waveQueue.length > 0) {
      this.spawnTimerMs -= dtMs;
      if (this.spawnTimerMs <= 0) {
        const nextKind = this.waveQueue.shift()!;
        this.spawnEnemy(nextKind);
        this.spawnTimerMs = Math.max(280, 950 - this.wave * 48);
      }
    } else if (this.enemies.length === 0) {
      if (this.waveBreakMs <= 0) {
        this.waveBreakMs = 2100;
        this.player.shield = Math.min(this.player.maxShield, this.player.shield + 20);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 12);
        this.refillSomeAmmo(0.35);
      } else {
        this.waveBreakMs -= dtMs;
        if (this.waveBreakMs <= 0) {
          this.beginWave(this.wave + 1);
        }
      }
    }

    // Periodic supply drops
    this.pickupSpawnTimerMs -= dtMs;
    if (this.pickupSpawnTimerMs <= 0) {
      this.pickupSpawnTimerMs = 11000;
      if (this.pickups.length < 5) {
        const kinds: PickupKind[] = ['ammo', 'medkit', 'shield', 'overdrive'];
        this.spawnPickupNearCenter(kinds[Math.floor(Math.random() * kinds.length)]);
      }
    }

    // Obstacle flash decay
    for (const obs of this.obstacles) {
      if (obs.hitFlash > 0) {
        obs.hitFlash = Math.max(0, obs.hitFlash - dtMs);
        if (obs.hitFlash === 0) {
          obs.visual.flashMaterials.forEach((m, idx) => m.color.setHex(obs.visual.baseColors[idx]));
        }
      }
    }

    this.updateEnemies(dtMs, dt);
    this.updateBullets(dtMs, dt);
    this.updatePickups(dtMs, dt);
    this.updateParticles(dtMs, dt);

    this.hudAccumMs += dtMs;
    if (this.hudAccumMs >= 50) {
      this.hudAccumMs = 0;
      this.emitHud();
    }

    this.radarAccumMs += dtMs;
    if (this.radarAccumMs >= 75) {
      this.radarAccumMs = 0;
      this.emitRadar();
    }
  }

  private updatePlayerMovement(dtMs: number, dt: number) {
    if (this.player.dashCooldownMs > 0) {
      this.player.dashCooldownMs = Math.max(0, this.player.dashCooldownMs - dtMs);
    }

    // Forward vector on XZ from yaw (yaw=0 looks along -Z)
    const fwdX = -Math.sin(this.player.yaw);
    const fwdZ = -Math.cos(this.player.yaw);
    const rightX = Math.cos(this.player.yaw);
    const rightZ = -Math.sin(this.player.yaw);

    let forwardInput = this.touchMoveZ;
    let strafeInput = this.touchMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardInput += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardInput -= 1;
    if (this.keys.has('KeyD')) strafeInput += 1;
    if (this.keys.has('KeyA')) strafeInput -= 1;

    let moveX = fwdX * forwardInput + rightX * strafeInput;
    let moveZ = fwdZ * forwardInput + rightZ * strafeInput;
    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const activeCfg = WEAPONS[this.activeWeaponId];
    const overdriveBonus = this.player.overdriveMs > 0 ? 1.15 : 1;
    const adsMoveMult = THREE.MathUtils.lerp(1, 0.78, this.adsProgress);

    if (this.player.dashActiveMs > 0) {
      this.player.dashActiveMs = Math.max(0, this.player.dashActiveMs - dtMs);
      const dashSpeed = 27;
      this.player.vx = this.player.dashDirX * dashSpeed;
      this.player.vz = this.player.dashDirZ * dashSpeed;
    } else {
      const targetSpeed = this.player.baseSpeed * activeCfg.moveSpeedMult * overdriveBonus * adsMoveMult;
      this.player.vx = moveX * targetSpeed;
      this.player.vz = moveZ * targetSpeed;
    }

    this.player.x += this.player.vx * dt;
    this.player.z += this.player.vz * dt;

    const speed = Math.hypot(this.player.vx, this.player.vz);
    if (speed > 0.6) {
      this.player.walkPhase += (speed / 3.8) * dt * Math.PI * 2;
    }

    // Clamp to outdoor field perimeter
    this.player.x = Math.max(-ARENA_HALF_W + 1, Math.min(ARENA_HALF_W - 1, this.player.x));
    this.player.z = Math.max(-ARENA_HALF_D + 1, Math.min(ARENA_HALF_D - 1, this.player.z));

    for (const obs of this.obstacles) {
      this.resolveCircleRectXZ(this.player, obs);
    }

    // Sync 3rd-person player soldier rig
    const rig = this.playerThirdPersonRig;
    rig.group.position.set(this.player.x, 0, this.player.z);
    // Rig faces +Z locally; yaw=0 means facing -Z, so add Math.PI
    rig.group.rotation.y = this.player.yaw + Math.PI;
    const swing = speed > 0.6 ? Math.sin(this.player.walkPhase) * 0.55 : 0;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
  }

  private updateCameraAndViewmodel(_dtMs: number, dt: number) {
    const speed = Math.hypot(this.player.vx, this.player.vz);
    const targetAds = this.isAimingActive ? 1 : 0;
    this.adsProgress = THREE.MathUtils.damp(this.adsProgress, targetAds, 15, dt);

    const aimSteadiness = THREE.MathUtils.lerp(1, 0.22, this.adsProgress);
    const bobY = speed > 0.6 ? Math.sin(this.player.walkPhase * 2) * 0.035 * aimSteadiness : 0;
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;

    // Exponential damping for recoil & swap dip
    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 14, dt);
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 12, dt);
    this.swapDip = THREE.MathUtils.damp(this.swapDip, 0, 10, dt);
    this.pumpAnim = THREE.MathUtils.damp(this.pumpAnim, 0, 10, dt);

    const vm = this.viewModels[this.activeWeaponId];
    const baseFov = this.getBaseFov();
    const targetFov =
      this.cameraMode === 'fps'
        ? THREE.MathUtils.lerp(baseFov, vm.adsFov, this.adsProgress)
        : THREE.MathUtils.lerp(baseFov, this.activeWeaponId === 'sniper' ? 36 : 54, this.adsProgress);
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.cameraMode === 'fps') {
      this.camera.position.set(
        this.player.x + shakeX,
        1.64 + bobY + shakeY,
        this.player.z
      );
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.player.yaw;
      this.camera.rotation.x = this.player.pitch + this.recoilPitch;

      // Animate active 3D weapon + both arms & hands (blending restPos -> adsPos)
      const st = this.weaponStates[this.activeWeaponId];
      const cfg = WEAPONS[this.activeWeaponId];

      const swayX =
        (speed > 0.6 ? Math.cos(this.player.walkPhase) * 0.012 : Math.sin(performance.now() * 0.0015) * 0.002) *
        aimSteadiness;
      const swayY =
        (speed > 0.6 ? Math.abs(Math.sin(this.player.walkPhase)) * -0.014 : Math.cos(performance.now() * 0.002) * 0.002) *
        aimSteadiness;

      let reloadDip = 0;
      let reloadRoll = 0;
      let magOffset = 0;
      if (st.isReloading) {
        const t = st.reloadElapsedMs / cfg.reloadTimeMs;
        const arc = Math.sin(t * Math.PI);
        reloadDip = -0.14 * arc;
        reloadRoll = 0.42 * arc;
        magOffset = -0.22 * Math.sin(Math.min(1, t * 1.4) * Math.PI);
      }

      // Narrow portrait mobile screens slightly tuck weapon inward so both hands stay clearly inside frame
      const portraitShiftX = this.camera.aspect < 0.85 ? -0.045 : 0;
      const portraitShiftZ = this.camera.aspect < 0.85 ? -0.06 : 0;
      const basePosX = THREE.MathUtils.lerp(vm.restPos.x + portraitShiftX, vm.adsPos.x, this.adsProgress);
      const basePosY = THREE.MathUtils.lerp(vm.restPos.y, vm.adsPos.y, this.adsProgress);
      const basePosZ = THREE.MathUtils.lerp(vm.restPos.z + portraitShiftZ, vm.adsPos.z, this.adsProgress);
      const adsKickMult = THREE.MathUtils.lerp(1, 0.65, this.adsProgress);

      vm.weaponPivot.position.set(
        basePosX + swayX,
        basePosY + swayY - this.swapDip + reloadDip,
        basePosZ + this.recoilKick * adsKickMult
      );
      vm.weaponPivot.rotation.set(
        this.recoilKick * 0.85 * adsKickMult - this.swapDip * 0.9,
        0,
        reloadRoll
      );

      // Hide sniper mesh when fully zoomed into the tactical scope overlay
      if (this.activeWeaponId === 'sniper') {
        vm.root.visible = this.adsProgress <= 0.78;
      }

      if (vm.magGroup) {
        vm.magGroup.position.y = magOffset;
      }
      if (vm.pumpGroup) {
        vm.pumpGroup.position.z = this.pumpAnim * 0.11;
      }
      if (!vm.pumpGroup) {
        vm.leftArm.position.y = vm.leftRestPos.y + magOffset * 0.7;
      }

      // Sync muzzle flash mesh & light right in front of active muzzle
      if (this.muzzleFlashMs > 0) {
        vm.muzzlePoint.getWorldPosition(_vecA);
        this.camera.worldToLocal(_vecA);
        this.muzzleFlashMesh.position.copy(_vecA);
        this.muzzleFlashMesh.rotation.z += dt * 24;
        this.muzzleLight.position.copy(_vecA);
      }
    } else {
      // Third-person over-the-shoulder chase camera (zooms closer when aiming)
      const dist = THREE.MathUtils.lerp(4.6, 2.75, this.adsProgress);
      const sideOffset = THREE.MathUtils.lerp(0.85, 0.72, this.adsProgress);
      const camHeight = THREE.MathUtils.lerp(2.65, 2.02, this.adsProgress);

      const fwdX = -Math.sin(this.player.yaw);
      const fwdZ = -Math.cos(this.player.yaw);
      const rightX = Math.cos(this.player.yaw);
      const rightZ = -Math.sin(this.player.yaw);

      const targetCamX = this.player.x - fwdX * dist + rightX * sideOffset + shakeX;
      const targetCamZ = this.player.z - fwdZ * dist + rightZ * sideOffset;
      const targetCamY = camHeight - this.player.pitch * 1.4 + shakeY;

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 16, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 16, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 16, dt);

      _vecA.set(
        this.player.x + fwdX * 14 + rightX * THREE.MathUtils.lerp(0.4, 0.55, this.adsProgress),
        1.5 + Math.sin(this.player.pitch) * 14,
        this.player.z + fwdZ * 14 + rightZ * THREE.MathUtils.lerp(0.4, 0.55, this.adsProgress)
      );
      this.camera.lookAt(_vecA);
    }
  }

  public triggerDash() {
    if (this.player.dashCooldownMs > 0 || this.player.dashActiveMs > 0) return;

    const fwdX = -Math.sin(this.player.yaw);
    const fwdZ = -Math.cos(this.player.yaw);
    const rightX = Math.cos(this.player.yaw);
    const rightZ = -Math.sin(this.player.yaw);

    let f = this.touchMoveZ;
    let r = this.touchMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
    if (this.keys.has('KeyD')) r += 1;
    if (this.keys.has('KeyA')) r -= 1;

    let dx = fwdX * f + rightX * r;
    let dz = fwdZ * f + rightZ * r;
    const len = Math.hypot(dx, dz);
    if (len > 0) {
      dx /= len;
      dz /= len;
    } else {
      dx = fwdX;
      dz = fwdZ;
    }

    this.player.dashDirX = dx;
    this.player.dashDirZ = dz;
    this.player.dashActiveMs = 155;
    this.player.dashCooldownMs = this.player.dashCooldownMaxMs;
    this.player.invulnMs = Math.max(this.player.invulnMs, 240);
    tacticalAudio.playDash();
  }

  private tryShoot() {
    if (this.fireTimerMs > 0) return;
    const cfg = WEAPONS[this.activeWeaponId];
    const st = this.weaponStates[this.activeWeaponId];

    if (st.isReloading) return;
    if (st.mag <= 0) {
      if (st.reserve <= 0) st.reserve = cfg.magSize;
      this.triggerReload();
      return;
    }

    st.mag -= 1;
    const rateMult = this.player.overdriveMs > 0 ? 0.52 : 1;
    this.fireTimerMs = cfg.fireRateMs * rateMult;

    // Exact center-crosshair world aim target
    _raycaster.setFromCamera(_centerNdc, this.camera);
    _vecB.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, 55);

    // Muzzle world origin
    if (this.cameraMode === 'fps') {
      this.viewModels[this.activeWeaponId].muzzlePoint.getWorldPosition(_vecA);
    } else {
      _vecA.set(
        this.player.x - Math.sin(this.player.yaw) * 0.9,
        1.32,
        this.player.z - Math.cos(this.player.yaw) * 0.9
      );
    }

    const baseDir = _vecC.subVectors(_vecB, _vecA).normalize();
    const speedMps = cfg.bulletSpeed / 18; // convert 2D speed scale smoothly into 3D meters/sec
    const rangeM = cfg.rangePx / 18;
    const adsSpreadMult = THREE.MathUtils.lerp(1, 0.25, this.adsProgress);
    const adsRecoilMult = THREE.MathUtils.lerp(1, 0.65, this.adsProgress);

    for (let i = 0; i < cfg.pellets; i++) {
      const spreadX = (Math.random() - 0.5) * cfg.spreadRad * adsSpreadMult;
      const spreadY = (Math.random() - 0.5) * cfg.spreadRad * 0.7 * adsSpreadMult;

      const mesh = new THREE.Mesh(this.sharedBulletGeo, this.sharedPlayerBulletMat);
      mesh.position.copy(_vecA);
      if (cfg.id === 'launcher') mesh.scale.setScalar(1.9);
      else if (cfg.id === 'sniper') mesh.scale.setScalar(1.3);
      this.scene.add(mesh);

      const dirX = baseDir.x + spreadX * Math.cos(this.player.yaw);
      const dirY = baseDir.y + spreadY;
      const dirZ = baseDir.z - spreadX * Math.sin(this.player.yaw);
      const dLen = Math.hypot(dirX, dirY, dirZ) || 1;

      this.bullets.push({
        fromPlayer: true,
        x: _vecA.x,
        y: _vecA.y,
        z: _vecA.z,
        prevX: _vecA.x,
        prevY: _vecA.y,
        prevZ: _vecA.z,
        vx: (dirX / dLen) * speedMps,
        vy: (dirY / dLen) * speedMps,
        vz: (dirZ / dLen) * speedMps,
        radius: cfg.id === 'launcher' ? 0.28 : 0.14,
        damage: cfg.damage,
        knockback: cfg.knockback / 22,
        pierceLeft: cfg.pierce,
        splashRadius: cfg.splashRadius / 22,
        distanceLeft: rangeM,
        hitIds: new Set<number>(),
        mesh,
      });
    }

    this.shotsFired += 1;
    this.recoilKick = Math.min(0.14, cfg.recoilKick * 0.016 * adsRecoilMult);
    this.recoilPitch = Math.min(0.06, cfg.recoilKick * 0.006 * adsRecoilMult);
    if (cfg.id === 'shotgun') this.pumpAnim = 1;
    this.shakeIntensity = Math.max(this.shakeIntensity, cfg.recoilKick * 0.008 * adsRecoilMult);
    this.muzzleFlashMs = 55;
    this.muzzleLight.intensity = 4.5;
    this.muzzleFlashMesh.visible = this.cameraMode === 'fps' && !(this.activeWeaponId === 'sniper' && this.adsProgress > 0.78);
    tacticalAudio.playShoot(cfg.id);

    // Eject 3D brass shell casing
    this.spawnShellCasing(_vecA);

    if (st.mag === 0 && st.reserve > 0) {
      this.triggerReload();
    }
    this.emitHud();
  }

  private spawnShellCasing(origin: THREE.Vector3) {
    const rightX = Math.cos(this.player.yaw);
    const rightZ = -Math.sin(this.player.yaw);
    const mat = new THREE.MeshStandardMaterial({
      color: this.activeWeaponId === 'shotgun' ? 0xdc2626 : 0xd97706,
      metalness: 0.8,
      roughness: 0.25,
    });
    const mesh = new THREE.Mesh(this.sharedCasingGeo, mat);
    mesh.position.set(origin.x + rightX * 0.12, origin.y - 0.05, origin.z + rightZ * 0.12);
    this.scene.add(mesh);

    this.particles.push({
      x: mesh.position.x,
      y: mesh.position.y,
      z: mesh.position.z,
      vx: rightX * (2.2 + Math.random() * 1.4),
      vy: 2.2 + Math.random() * 1.2,
      vz: rightZ * (2.2 + Math.random() * 1.4),
      lifeMs: 900,
      maxLifeMs: 900,
      gravity: 11,
      mesh,
    });
  }

  private updateEnemies(dtMs: number, dt: number) {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hitFlashMs > 0) {
        e.hitFlashMs = Math.max(0, e.hitFlashMs - dtMs);
        if (e.hitFlashMs === 0) {
          e.rig.flashMaterials.forEach((m, idx) => m.color.setHex(e.rig.baseColors[idx]));
        }
      }

      const dx = this.player.x - e.x;
      const dz = this.player.z - e.z;
      const dist = Math.hypot(dx, dz) || 1;
      const dirX = dx / dist;
      const dirZ = dz / dist;
      e.yaw = Math.atan2(dx, dz);

      e.strafeTimerMs -= dtMs;
      if (e.strafeTimerMs <= 0) {
        e.strafeDir = -e.strafeDir;
        e.strafeTimerMs = 1100 + Math.random() * 1400;
      }

      const perpX = -dirZ * e.strafeDir;
      const perpZ = dirX * e.strafeDir;

      let moveX = 0;
      let moveZ = 0;

      if (e.kind === 'rusher') {
        moveX = dirX + perpX * 0.25;
        moveZ = dirZ + perpZ * 0.25;
      } else if (e.kind === 'sniper') {
        if (e.sniperChargeMs > 0) {
          moveX = 0;
          moveZ = 0;
        } else if (dist < 16) {
          moveX = -dirX * 0.8 + perpX * 0.5;
          moveZ = -dirZ * 0.8 + perpZ * 0.5;
        } else if (dist > 25) {
          moveX = dirX + perpX * 0.2;
          moveZ = dirZ + perpZ * 0.2;
        } else {
          moveX = perpX * 0.65;
          moveZ = perpZ * 0.65;
        }
      } else if (e.kind === 'heavy' || e.kind === 'boss') {
        if (dist > 11) {
          moveX = dirX + perpX * 0.2;
          moveZ = dirZ + perpZ * 0.2;
        } else {
          moveX = perpX * 0.5;
          moveZ = perpZ * 0.5;
        }
      } else {
        if (dist > 13) {
          moveX = dirX + perpX * 0.35;
          moveZ = dirZ + perpZ * 0.35;
        } else if (dist < 7) {
          moveX = -dirX * 0.6 + perpX * 0.7;
          moveZ = -dirZ * 0.6 + perpZ * 0.7;
        } else {
          moveX = perpX * 0.75;
          moveZ = perpZ * 0.75;
        }
      }

      const mLen = Math.hypot(moveX, moveZ);
      if (mLen > 0) {
        moveX /= mLen;
        moveZ /= mLen;
      }

      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j) continue;
        const other = this.enemies[j];
        const sdx = e.x - other.x;
        const sdz = e.z - other.z;
        const sDist = Math.hypot(sdx, sdz);
        const minSep = e.radius + other.radius + 0.35;
        if (sDist > 0 && sDist < minSep) {
          const push = (minSep - sDist) / minSep;
          sepX += (sdx / sDist) * push * 5.5;
          sepZ += (sdz / sDist) * push * 5.5;
        }
      }

      e.vx = e.vx * 0.8 + (moveX * e.speed + sepX) * 0.2;
      e.vz = e.vz * 0.8 + (moveZ * e.speed + sepZ) * 0.2;
      e.x += e.vx * dt;
      e.z += e.vz * dt;

      const eSpeed = Math.hypot(e.vx, e.vz);
      if (eSpeed > 0.4) {
        e.walkPhase += (eSpeed / 3.8) * dt * Math.PI * 2;
      }

      e.x = Math.max(-ARENA_HALF_W + e.radius, Math.min(ARENA_HALF_W - e.radius, e.x));
      e.z = Math.max(-ARENA_HALF_D + e.radius, Math.min(ARENA_HALF_D - e.radius, e.z));

      for (const obs of this.obstacles) {
        this.resolveCircleRectXZ(e, obs);
      }

      // Sync 3D soldier rig & leg animation
      e.rig.group.position.set(e.x, 0, e.z);
      e.rig.group.rotation.y = e.yaw;
      const swing = eSpeed > 0.4 ? Math.sin(e.walkPhase) * 0.55 : 0;
      e.rig.leftLeg.rotation.x = swing;
      e.rig.rightLeg.rotation.x = -swing;

      // Update sniper laser line
      if (e.laserLine) {
        if (e.sniperChargeMs > 0) {
          e.laserLine.visible = true;
          const posAttr = e.laserLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          posAttr.setXYZ(0, e.x, 1.35, e.z);
          posAttr.setXYZ(1, this.player.x, 1.25, this.player.z);
          posAttr.needsUpdate = true;
        } else {
          e.laserLine.visible = false;
        }
      }

      // Contact damage
      const pDist = Math.hypot(this.player.x - e.x, this.player.z - e.z);
      if (pDist < this.player.radius + e.radius) {
        const contactDmg = e.kind === 'boss' ? 22 : e.kind === 'rusher' ? 14 : 10;
        this.damagePlayer(contactDmg);
        const pushAngle = Math.atan2(e.x - this.player.x, e.z - this.player.z);
        e.vx += Math.sin(pushAngle) * 8;
        e.vz += Math.cos(pushAngle) * 8;
      }

      this.updateEnemyShooting(e, dtMs, dist);
    }
  }

  private updateEnemyShooting(e: Enemy3DEntity, dtMs: number, distToPlayer: number) {
    const rateMult = this.currentLevelProfile.enemyFireRateMult;
    const bSpeedMult = this.currentLevelProfile.enemyBulletSpeedMult;

    if (e.kind === 'sniper') {
      if (e.sniperChargeMs > 0) {
        e.sniperChargeMs -= dtMs;
        if (e.sniperChargeMs <= 0) {
          this.spawnEnemyBullet(e, e.yaw, 42 * bSpeedMult, 24);
          e.fireCooldownMs = 2300 * rateMult;
        }
        return;
      }
      e.fireCooldownMs -= dtMs;
      if (e.fireCooldownMs <= 0 && distToPlayer < 38 && this.hasLineOfSightXZ(e.x, e.z, this.player.x, this.player.z)) {
        e.sniperChargeMs = Math.max(540, 820 * rateMult);
      }
      return;
    }

    if (e.burstLeft > 0) {
      e.burstTimerMs -= dtMs;
      if (e.burstTimerMs <= 0) {
        e.burstLeft -= 1;
        e.burstTimerMs = 125;
        if (e.kind === 'boss') {
          for (let k = -2; k <= 2; k++) {
            this.spawnEnemyBullet(e, e.yaw + k * 0.14, 24 * bSpeedMult, 15);
          }
        } else {
          this.spawnEnemyBullet(e, e.yaw + (Math.random() - 0.5) * 0.12, 21 * bSpeedMult, 12);
        }
      }
      return;
    }

    e.fireCooldownMs -= dtMs;
    const maxRange = e.kind === 'rusher' ? 15 : e.kind === 'boss' ? 35 : 26;
    if (e.fireCooldownMs <= 0 && distToPlayer < maxRange) {
      if (e.kind === 'heavy') {
        e.burstLeft = 3;
        e.burstTimerMs = 0;
        e.fireCooldownMs = 1650 * rateMult;
      } else if (e.kind === 'boss') {
        e.burstLeft = 4;
        e.burstTimerMs = 0;
        e.fireCooldownMs = 1350 * rateMult;
      } else if (e.kind === 'rusher') {
        this.spawnEnemyBullet(e, e.yaw - 0.09, 20 * bSpeedMult, 9);
        this.spawnEnemyBullet(e, e.yaw + 0.09, 20 * bSpeedMult, 9);
        e.fireCooldownMs = 1050 * rateMult;
      } else {
        this.spawnEnemyBullet(e, e.yaw + (Math.random() - 0.5) * 0.1, 21 * bSpeedMult, 10);
        e.fireCooldownMs = (1250 + Math.random() * 450) * rateMult;
      }
    }
  }

  private spawnEnemyBullet(e: Enemy3DEntity, yaw: number, speedMps: number, baseDamage: number) {
    const gunY = e.kind === 'boss' ? 2.1 : 1.25;
    const mx = e.x + Math.sin(yaw) * (e.radius + 0.45);
    const mz = e.z + Math.cos(yaw) * (e.radius + 0.45);

    const targetY = 1.25;
    const dist = Math.hypot(this.player.x - mx, this.player.z - mz) || 1;
    const vy = ((targetY - gunY) / dist) * speedMps;

    const mesh = new THREE.Mesh(this.sharedBulletGeo, this.sharedEnemyBulletMat);
    mesh.position.set(mx, gunY, mz);
    mesh.scale.setScalar(e.kind === 'boss' ? 1.5 : 1.05);
    this.scene.add(mesh);

    this.bullets.push({
      fromPlayer: false,
      x: mx,
      y: gunY,
      z: mz,
      prevX: mx,
      prevY: gunY,
      prevZ: mz,
      vx: Math.sin(yaw) * speedMps,
      vy,
      vz: Math.cos(yaw) * speedMps,
      radius: 0.18,
      damage: Math.round(baseDamage * this.currentLevelProfile.enemyDamageMult),
      knockback: 2,
      pierceLeft: 1,
      splashRadius: 0,
      distanceLeft: 46,
      hitIds: new Set<number>(),
      mesh,
    });
    tacticalAudio.playEnemyShoot();
  }

  private updateBullets(dtMs: number, dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.prevX = b.x;
      b.prevY = b.y;
      b.prevZ = b.z;
      const sx = b.vx * dt;
      const sy = b.vy * dt;
      const sz = b.vz * dt;
      b.x += sx;
      b.y += sy;
      b.z += sz;
      b.distanceLeft -= Math.hypot(sx, sy, sz);
      b.mesh.position.set(b.x, b.y, b.z);

      let remove = false;

      if (
        b.y <= 0.05 ||
        Math.abs(b.x) > ARENA_HALF_W ||
        Math.abs(b.z) > ARENA_HALF_D ||
        b.distanceLeft <= 0
      ) {
        if (b.splashRadius > 0) {
          this.detonateExplosion(b.x, b.z, b.splashRadius, b.damage, true);
        }
        remove = true;
      }

      // Obstacles
      if (!remove) {
        for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
          const obs = this.obstacles[oi];
          const maxH = obs.kind === 'sandbag' ? 1.15 : obs.kind === 'barrel' ? 1.48 : 1.65;
          if (
            b.y <= maxH &&
            Math.abs(b.x - obs.x) <= obs.w / 2 + b.radius &&
            Math.abs(b.z - obs.y) <= obs.h / 2 + b.radius
          ) {
            this.spawnParticles(b.x, b.y, b.z, obs.kind === 'crate' ? 0xd97706 : 0xcbd5e1, 5);
            if (obs.destructible) {
              obs.hp -= b.damage;
              obs.hitFlash = 80;
              obs.visual.flashMaterials.forEach((m) => m.color.setHex(0xffffff));
              if (obs.hp <= 0) {
                this.destroyObstacle(oi);
              }
            }
            if (b.splashRadius > 0) {
              this.detonateExplosion(b.x, b.z, b.splashRadius, b.damage, true);
            }
            remove = true;
            break;
          }
        }
      }

      // Soldiers hit check (swept XZ segment + vertical capsule height check)
      if (!remove) {
        if (b.fromPlayer) {
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            const e = this.enemies[ei];
            if (!e || b.hitIds.has(e.id)) continue;
            const soldierH = e.kind === 'boss' ? 3.2 : e.kind === 'heavy' ? 2.2 : 1.85;
            if (b.y > soldierH + b.radius) continue;
            const dSq = this.distSqPointToSegmentXZ(e.x, e.z, b.prevX, b.prevZ, b.x, b.z);
            const hitR = e.radius + b.radius;
            if (dSq <= hitR * hitR) {
              b.hitIds.add(e.id);
              this.shotsHit += 1;

              if (b.splashRadius > 0) {
                this.detonateExplosion(b.x, b.z, b.splashRadius, b.damage, true);
                remove = true;
                break;
              } else {
                const kbLen = Math.hypot(b.vx, b.vz) || 1;
                this.damageEnemy(ei, b.damage, (b.vx / kbLen) * b.knockback, (b.vz / kbLen) * b.knockback);
                this.spawnParticles(b.x, b.y, b.z, 0xfbbf24, 6);
                b.pierceLeft -= 1;
                if (b.pierceLeft <= 0) {
                  remove = true;
                  break;
                }
              }
            }
          }
        } else {
          if (b.y <= 1.85) {
            const dSq = this.distSqPointToSegmentXZ(this.player.x, this.player.z, b.prevX, b.prevZ, b.x, b.z);
            const hitR = this.player.radius + b.radius;
            if (dSq <= hitR * hitR) {
              this.damagePlayer(b.damage);
              this.spawnParticles(b.x, b.y, b.z, 0xef4444, 6);
              remove = true;
            }
          }
        }
      }

      if (remove) {
        this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
      }
    }
  }

  private damageEnemy(index: number, damage: number, kbX: number, kbZ: number) {
    const e = this.enemies[index];
    if (!e) return;
    e.hp -= damage;
    e.hitFlashMs = 90;
    e.rig.flashMaterials.forEach((m) => m.color.setHex(0xffffff));
    e.vx += kbX;
    e.vz += kbZ;

    if (e.hp <= 0) {
      this.killEnemy(index);
    } else {
      tacticalAudio.playHit(false);
    }
  }

  private killEnemy(index: number) {
    const e = this.enemies[index];
    if (!e) return;

    this.kills += 1;
    this.combo += 1;
    this.comboTimerMs = 3400;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    const mult = Math.min(5, 1 + Math.floor((this.combo - 1) / 3) * 0.5);
    const pts = Math.round(e.scoreValue * mult);
    this.score += pts;
    if (this.score > this.highScore) this.highScore = this.score;

    tacticalAudio.playHit(true);
    this.spawnParticles(e.x, 1.0, e.z, e.kind === 'boss' ? 0xf59e0b : 0xef4444, e.kind === 'boss' ? 24 : 12);

    const dropChance = e.kind === 'boss' ? 1 : e.kind === 'heavy' ? 0.36 : 0.2;
    if (Math.random() < dropChance) {
      const r = Math.random();
      const kind: PickupKind = r < 0.42 ? 'ammo' : r < 0.72 ? 'medkit' : r < 0.9 ? 'shield' : 'overdrive';
      this.spawnPickupAt(kind, e.x, e.z);
    }

    this.scene.remove(e.rig.group);
    e.rig.dispose();
    if (e.laserLine) {
      this.scene.remove(e.laserLine);
      e.laserLine.geometry.dispose();
    }
    this.enemies.splice(index, 1);
  }

  private destroyObstacle(index: number) {
    const obs = this.obstacles[index];
    if (!obs) return;
    const cx = obs.x;
    const cz = obs.y;
    this.scene.remove(obs.visual.group);
    obs.visual.dispose();
    this.obstacles.splice(index, 1);

    if (obs.kind === 'barrel') {
      this.detonateExplosion(cx, cz, 7.2, 130, true);
    } else if (obs.kind === 'crate') {
      this.spawnParticles(cx, 0.8, cz, 0xd97706, 14);
      if (Math.random() < 0.55) {
        this.spawnPickupAt(Math.random() < 0.65 ? 'ammo' : 'medkit', cx, cz);
      }
    }
  }

  private detonateExplosion(x: number, z: number, radius: number, damage: number, hurtEnemies: boolean) {
    tacticalAudio.playExplosion();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);

    const fireballMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 });
    const fireball = new THREE.Mesh(this.sharedExplosionGeo, fireballMat);
    fireball.position.set(x, 0.7, z);
    this.scene.add(fireball);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(this.sharedRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.08, z);
    this.scene.add(ring);

    this.explosions.push({
      mesh: fireball,
      ring,
      lifeMs: 380,
      maxLifeMs: 380,
      maxRadius: radius,
    });

    this.spawnParticles(x, 0.8, z, 0xf97316, 18);
    this.spawnParticles(x, 0.9, z, 0xfde047, 10);

    if (hurtEnemies) {
      const enemySnapshot = [...this.enemies];
      for (const e of enemySnapshot) {
        const ei = this.enemies.indexOf(e);
        if (ei === -1) continue;
        const d = Math.hypot(e.x - x, e.z - z);
        if (d <= radius + e.radius) {
          const falloff = Math.max(0.35, 1 - d / (radius + e.radius));
          const dmg = Math.round(damage * falloff);
          const ang = Math.atan2(e.x - x, e.z - z);
          this.damageEnemy(ei, dmg, Math.sin(ang) * 12, Math.cos(ang) * 12);
        }
      }
    }

    const obsSnapshot = [...this.obstacles];
    for (const obs of obsSnapshot) {
      if (!obs || !obs.destructible) continue;
      const oi = this.obstacles.indexOf(obs);
      if (oi === -1) continue;
      if (Math.hypot(obs.x - x, obs.y - z) <= radius + 1.0) {
        obs.hp -= damage;
        if (obs.hp <= 0) {
          this.destroyObstacle(oi);
        }
      }
    }
  }

  private damagePlayer(amount: number) {
    if (this.player.invulnMs > 0 || !this.running) return;
    this.player.invulnMs = 260;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
    tacticalAudio.playPlayerHit();

    let remaining = amount;
    if (this.player.shield > 0) {
      const absorbed = Math.min(this.player.shield, remaining);
      this.player.shield -= absorbed;
      remaining -= absorbed;
    }
    this.player.hp = Math.max(0, this.player.hp - remaining);

    if (this.player.hp <= 0) {
      this.running = false;
      this.releasePointerLock();
      this.stopLoop();
      const snap = this.buildHudSnapshot();
      this.callbacks.onHudUpdate(snap);
      this.callbacks.onGameOver(snap);
    } else {
      this.emitHud();
    }
  }

  private spawnPickupNearCenter(kind: PickupKind) {
    const x = (Math.random() - 0.5) * 34;
    const z = (Math.random() - 0.5) * 24;
    this.spawnPickupAt(kind, x, z);
  }

  private spawnPickupAt(kind: PickupKind, x: number, z: number) {
    const visual = createPickup3DVisual(kind);
    visual.group.position.set(x, 0, z);
    this.scene.add(visual.group);
    this.pickups.push({
      id: this.nextId++,
      kind,
      x,
      z,
      radius: 0.9,
      lifeMs: 18000,
      bobPhase: Math.random() * Math.PI * 2,
      visual,
    });
  }

  private updatePickups(dtMs: number, dt: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.lifeMs -= dtMs;
      p.bobPhase += dt * 3.5;
      p.visual.group.rotation.y += dt * 1.8;
      p.visual.group.position.y = Math.sin(p.bobPhase) * 0.12;

      if (p.lifeMs <= 0) {
        this.scene.remove(p.visual.group);
        p.visual.dispose();
        this.pickups.splice(i, 1);
        continue;
      }

      if (Math.hypot(p.x - this.player.x, p.z - this.player.z) <= p.radius + this.player.radius + 0.5) {
        if (p.kind === 'medkit') this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
        else if (p.kind === 'shield') this.player.shield = Math.min(this.player.maxShield, this.player.shield + 30);
        else if (p.kind === 'ammo') this.refillSomeAmmo(0.6);
        else if (p.kind === 'overdrive') this.player.overdriveMs = 6500;

        tacticalAudio.playPickup(p.kind);
        this.scene.remove(p.visual.group);
        p.visual.dispose();
        this.pickups.splice(i, 1);
        this.emitHud();
      }
    }
  }

  private refillSomeAmmo(fraction: number) {
    for (const cfg of WEAPON_LIST) {
      const st = this.weaponStates[cfg.id];
      const add = Math.max(cfg.magSize, Math.round(cfg.reserveMax * fraction));
      st.reserve = Math.min(cfg.reserveMax, st.reserve + add);
    }
  }

  private spawnParticles(x: number, y: number, z: number, color: number, count: number) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);

      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 7;
      const life = 260 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: 1.8 + Math.random() * 4.5,
        vz: Math.sin(ang) * spd,
        lifeMs: life,
        maxLifeMs: life,
        gravity: 13,
        mesh,
      });
    }
  }

  private updateParticles(dtMs: number, dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.lifeMs -= dtMs;
      if (p.lifeMs <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      if (p.y <= 0.06) {
        p.vy = 0;
        p.vx *= 0.8;
        p.vz *= 0.8;
      }
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.x += dt * 8;
      p.mesh.rotation.y += dt * 6;
      const sc = Math.max(0.15, p.lifeMs / p.maxLifeMs);
      p.mesh.scale.setScalar(sc);
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.lifeMs -= dtMs;
      if (ex.lifeMs <= 0) {
        this.scene.remove(ex.mesh);
        this.scene.remove(ex.ring);
        (ex.mesh.material as THREE.Material).dispose();
        (ex.ring.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
        continue;
      }
      const prog = 1 - ex.lifeMs / ex.maxLifeMs;
      ex.mesh.scale.setScalar(0.5 + prog * ex.maxRadius * 0.55);
      (ex.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.8;
      ex.ring.scale.setScalar(0.5 + prog * ex.maxRadius);
      (ex.ring.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.85;
    }
  }

  private resolveCircleRectXZ(entity: { x: number; z: number; radius: number }, rect: Obstacle) {
    const halfW = rect.w / 2;
    const halfH = rect.h / 2;
    const closestX = Math.max(rect.x - halfW, Math.min(entity.x, rect.x + halfW));
    const closestZ = Math.max(rect.y - halfH, Math.min(entity.z, rect.y + halfH));
    const dx = entity.x - closestX;
    const dz = entity.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < entity.radius * entity.radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const overlap = entity.radius - dist;
        entity.x += (dx / dist) * overlap;
        entity.z += (dz / dist) * overlap;
      } else {
        entity.z = rect.y - halfH - entity.radius;
      }
    }
  }

  private distSqPointToSegmentXZ(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq <= 0.000001) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
    const cx = ax + abx * t;
    const cz = az + abz * t;
    return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
  }

  private hasLineOfSightXZ(x1: number, z1: number, x2: number, z2: number): boolean {
    const steps = 12;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      for (const obs of this.obstacles) {
        if (Math.abs(px - obs.x) <= obs.w / 2 && Math.abs(pz - obs.y) <= obs.h / 2) {
          return false;
        }
      }
    }
    return true;
  }

  private buildHudSnapshot(): HudSnapshot {
    const weaponsCopy = {
      rifle: { ...this.weaponStates.rifle },
      shotgun: { ...this.weaponStates.shotgun },
      smg: { ...this.weaponStates.smg },
      sniper: { ...this.weaponStates.sniper },
      launcher: { ...this.weaponStates.launcher },
    };
    const boss = this.enemies.find((e) => e.kind === 'boss');

    return {
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      shield: Math.ceil(this.player.shield),
      maxShield: this.player.maxShield,
      score: this.score,
      highScore: this.highScore,
      bestWave: this.bestWave,
      wave: this.wave,
      levelTitle: this.currentLevelProfile.title,
      levelModifierHint: this.currentLevelProfile.hint,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : null,
      bossMaxHp: boss ? boss.maxHp : null,
      enemiesRemaining: this.enemies.length + this.waveQueue.length,
      kills: this.kills,
      combo: this.combo,
      maxCombo: this.maxCombo,
      comboTimerRatio: Math.max(0, this.comboTimerMs / 3400),
      activeWeaponId: this.activeWeaponId,
      weapons: weaponsCopy,
      dashReadyRatio: 1 - this.player.dashCooldownMs / this.player.dashCooldownMaxMs,
      overdriveSeconds: Math.ceil(this.player.overdriveMs / 1000),
      accuracyPct: this.shotsFired > 0 ? Math.min(100, Math.round((this.shotsHit / this.shotsFired) * 100)) : 0,
      isAiming: this.isAimingActive,
      adsProgress: this.adsProgress,
      waveAnnouncement: this.waveAnnouncement,
    };
  }

  private emitHud() {
    this.callbacks.onHudUpdate(this.buildHudSnapshot());
  }

  private emitRadar() {
    const blips: RadarBlip[] = [];
    for (const obs of this.obstacles) {
      blips.push({ x: obs.x, z: obs.y, kind: 'obstacle' });
    }
    for (const p of this.pickups) {
      blips.push({ x: p.x, z: p.z, kind: 'pickup' });
    }
    for (const e of this.enemies) {
      blips.push({ x: e.x, z: e.z, kind: e.kind === 'boss' ? 'boss' : 'enemy' });
    }
    this.callbacks.onRadarUpdate(this.player.x, this.player.z, this.player.yaw, blips);
  }

  private onKeyDown(e: KeyboardEvent) {
    if (!this.running) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      this.callbacks.onPauseToggle();
      return;
    }
    if (this.paused) return;

    this.keys.add(e.code);

    if (e.code === 'Digit1') this.switchWeapon('rifle');
    else if (e.code === 'Digit2') this.switchWeapon('shotgun');
    else if (e.code === 'Digit3') this.switchWeapon('smg');
    else if (e.code === 'Digit4') this.switchWeapon('sniper');
    else if (e.code === 'Digit5') this.switchWeapon('launcher');
    else if (e.code === 'KeyR') this.triggerReload();
    else if (e.code === 'KeyF') this.toggleAim();
    else if (e.code === 'KeyV') this.toggleCameraMode();
    else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      this.triggerDash();
    }
  }

  private onKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private onMouseMove(e: MouseEvent) {
    if (!this.running || this.paused) return;
    const zoomScale = this.camera.fov / this.getBaseFov();
    const sens = 0.0024 * this.sensitivityMult * zoomScale;
    if (this.pointerLocked) {
      this.player.yaw -= e.movementX * sens;
      this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - e.movementY * sens, -0.75, 0.75);
    } else {
      // Seamless drag/fallback aim if pointer lock isn't active
      if (this.lastDragX !== null && this.lastDragY !== null) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.player.yaw -= dx * sens * 1.15;
        this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - dy * sens * 0.9, -0.75, 0.75);
      }
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  }

  private onMouseDown(e: MouseEvent) {
    if (!this.running || this.paused) return;
    this.requestPointerLock();
    if (e.button === 0) {
      this.mouseDown = true;
      this.semiAutoReleased = true;
    } else if (e.button === 2) {
      e.preventDefault();
      this.isAimingHold = true;
      this.emitHud();
    }
  }

  private onMouseUp(e: MouseEvent) {
    if (e.button === 0) {
      this.mouseDown = false;
      this.semiAutoReleased = true;
    } else if (e.button === 2) {
      this.isAimingHold = false;
      this.emitHud();
    }
  }

  private onWheel(e: WheelEvent) {
    if (!this.running || this.paused) return;
    const order: WeaponId[] = ['rifle', 'shotgun', 'smg', 'sniper', 'launcher'];
    const idx = order.indexOf(this.activeWeaponId);
    const nextIdx = e.deltaY > 0 ? (idx + 1) % order.length : (idx - 1 + order.length) % order.length;
    this.switchWeapon(order[nextIdx]);
  }

  private onPointerLockChange() {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.lastDragX = null;
      this.lastDragY = null;
    }
    this.callbacks.onPointerLockChange(this.pointerLocked);
  }

  private onResize() {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (!this.isSoftwareGl) {
      const targetPR =
        this.graphicsQuality === 'balanced' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(targetPR);
    }
  }
}
