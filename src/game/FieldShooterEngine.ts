import { tacticalAudio } from './audio';
import { getLevelProfile, LevelProfile, pickEnemyKindForLevel } from './levels';
import {
  Bullet,
  Difficulty,
  Enemy,
  EnemyKind,
  FloatingText,
  HudSnapshot,
  Obstacle,
  Particle,
  Pickup,
  PickupKind,
  ShellCasing,
  WeaponId,
  WeaponRuntimeState,
} from './types';
import { WEAPON_LIST, WEAPONS } from './weapons';

const WORLD_W = 2200;
const WORLD_H = 1500;
const WALL_PAD = 42;

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
  onPauseToggle: () => void;
}

interface DashGhost {
  x: number;
  y: number;
  angle: number;
  alpha: number;
}

interface ExplosionRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export class FieldShooterEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private groundCanvas: HTMLCanvasElement;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastFrameTs = 0;
  private running = false;
  private paused = false;

  private difficulty: Difficulty = 'normal';
  private highScore = 0;
  private bestWave = 1;

  // Player state
  private player = {
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    vx: 0,
    vy: 0,
    radius: 17,
    angle: 0,
    walkPhase: 0,
    hp: 100,
    maxHp: 100,
    shield: 35,
    maxShield: 75,
    baseSpeed: 295,
    dashCooldownMs: 0,
    dashCooldownMaxMs: 1850,
    dashActiveMs: 0,
    dashDirX: 0,
    dashDirY: 0,
    invulnMs: 0,
    hitFlash: 0,
    muzzleFlashMs: 0,
    recoilOffset: 0,
    overdriveMs: 0,
  };

  // Weapons
  private activeWeaponId: WeaponId = 'rifle';
  private weaponStates: Record<WeaponId, WeaponRuntimeState>;
  private fireTimerMs = 0;
  private semiAutoReleased = true;

  // Progression & Stats
  private score = 0;
  private wave = 1;
  private currentLevelProfile: LevelProfile = getLevelProfile(1, 'normal');
  private kills = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboTimerMs = 0;
  private shotsFired = 0;
  private shotsHit = 0;

  // Wave spawner
  private waveQueue: EnemyKind[] = [];
  private spawnTimerMs = 0;
  private waveBreakMs = 0;
  private waveAnnouncement: string | null = null;
  private waveAnnouncementMs = 0;

  // World entities
  private nextId = 1;
  private obstacles: Obstacle[] = [];
  private enemies: Enemy[] = [];
  private bullets: Bullet[] = [];
  private pickups: Pickup[] = [];
  private particles: Particle[] = [];
  private casings: ShellCasing[] = [];
  private floatingTexts: FloatingText[] = [];
  private dashGhosts: DashGhost[] = [];
  private explosionRings: ExplosionRing[] = [];

  // Camera & Juice
  private camX = WORLD_W / 2;
  private camY = WORLD_H / 2;
  private shakeIntensity = 0;
  private pickupSpawnTimerMs = 9000;

  // Input state
  private keys = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseDown = false;
  private hudEmitAccumMs = 0;

  // Bound listeners
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleMouseMoveBound: (e: MouseEvent) => void;
  private handleMouseDownBound: (e: MouseEvent) => void;
  private handleMouseUpBound: (e: MouseEvent) => void;
  private handleWheelBound: (e: WheelEvent) => void;
  private handleResizeBound: () => void;
  private handleContextMenuBound: (e: MouseEvent) => void;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: EngineCallbacks,
    initialRecord: { highScore: number; bestWave: number }
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.highScore = initialRecord.highScore;
    this.bestWave = initialRecord.bestWave;

    this.weaponStates = this.createInitialWeaponStates();
    this.groundCanvas = this.buildGroundCanvas();

    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleMouseMoveBound = this.onMouseMove.bind(this);
    this.handleMouseDownBound = this.onMouseDown.bind(this);
    this.handleMouseUpBound = this.onMouseUp.bind(this);
    this.handleWheelBound = this.onWheel.bind(this);
    this.handleResizeBound = this.resizeCanvas.bind(this);
    this.handleContextMenuBound = (e: MouseEvent) => e.preventDefault();

    this.attachEvents();
    this.resizeCanvas();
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
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('resize', this.handleResizeBound);
    this.canvas.addEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.addEventListener('mousedown', this.handleMouseDownBound);
    window.addEventListener('mouseup', this.handleMouseUpBound);
    this.canvas.addEventListener('wheel', this.handleWheelBound, { passive: true });
    this.canvas.addEventListener('contextmenu', this.handleContextMenuBound);
  }

  public destroy() {
    this.stopLoop();
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('resize', this.handleResizeBound);
    this.canvas.removeEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.removeEventListener('mousedown', this.handleMouseDownBound);
    window.removeEventListener('mouseup', this.handleMouseUpBound);
    this.canvas.removeEventListener('wheel', this.handleWheelBound);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenuBound);
  }

  private resizeCanvas() {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (this.mouseScreenX === 0 && this.mouseScreenY === 0) {
      this.mouseScreenX = width * 0.65;
      this.mouseScreenY = height * 0.5;
    }
  }

  private buildGroundCanvas(): HTMLCanvasElement {
    const off = document.createElement('canvas');
    off.width = WORLD_W;
    off.height = WORLD_H;
    const g = off.getContext('2d')!;

    // Base rich grass field
    g.fillStyle = '#1B3120';
    g.fillRect(0, 0, WORLD_W, WORLD_H);

    // Mowed turf stripes
    g.fillStyle = '#1F3725';
    const stripeW = 88;
    for (let x = 0; x < WORLD_W; x += stripeW * 2) {
      g.fillRect(x, 0, stripeW, WORLD_H);
    }

    // Tactical dirt cross-roads across the open field
    g.save();
    g.fillStyle = '#3B3226';
    g.beginPath();
    g.roundRect(140, WORLD_H / 2 - 58, WORLD_W - 280, 116, 48);
    g.fill();

    g.beginPath();
    g.roundRect(WORLD_W / 2 - 62, 120, 124, WORLD_H - 240, 48);
    g.fill();

    // Inner worn trail track
    g.fillStyle = '#473B2C';
    g.beginPath();
    g.roundRect(170, WORLD_H / 2 - 34, WORLD_W - 340, 68, 30);
    g.fill();
    g.beginPath();
    g.roundRect(WORLD_W / 2 - 36, 150, 72, WORLD_H - 300, 30);
    g.fill();
    g.restore();

    // Central tactical arena ring markings
    g.strokeStyle = 'rgba(245, 158, 11, 0.14)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(WORLD_W / 2, WORLD_H / 2, 165, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    g.lineWidth = 2;
    g.setLineDash([12, 12]);
    g.beginPath();
    g.arc(WORLD_W / 2, WORLD_H / 2, 340, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    // Subtle sector grid lines
    g.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    g.lineWidth = 1;
    for (let x = 0; x <= WORLD_W; x += 110) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, WORLD_H);
      g.stroke();
    }
    for (let y = 0; y <= WORLD_H; y += 110) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(WORLD_W, y);
      g.stroke();
    }

    // Scattered natural grass tufts & pebbles (deterministic pseudo-random)
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 420; i++) {
      const gx = 40 + rand() * (WORLD_W - 80);
      const gy = 40 + rand() * (WORLD_H - 80);
      const isDirt =
        Math.abs(gx - WORLD_W / 2) < 60 || Math.abs(gy - WORLD_H / 2) < 55;
      if (isDirt) {
        g.fillStyle = rand() > 0.5 ? 'rgba(86, 73, 56, 0.65)' : 'rgba(34, 28, 21, 0.45)';
        g.beginPath();
        g.arc(gx, gy, 2 + rand() * 3.5, 0, Math.PI * 2);
        g.fill();
      } else {
        g.strokeStyle = rand() > 0.5 ? 'rgba(54, 96, 62, 0.65)' : 'rgba(20, 38, 24, 0.7)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(gx, gy);
        g.lineTo(gx - 3, gy - 6);
        g.moveTo(gx, gy);
        g.lineTo(gx + 3, gy - 5);
        g.stroke();
      }
    }

    // Outer perimeter border zone
    g.fillStyle = '#111D15';
    g.fillRect(0, 0, WORLD_W, WALL_PAD);
    g.fillRect(0, WORLD_H - WALL_PAD, WORLD_W, WALL_PAD);
    g.fillRect(0, 0, WALL_PAD, WORLD_H);
    g.fillRect(WORLD_W - WALL_PAD, 0, WALL_PAD, WORLD_H);

    // Hazard boundary line
    g.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    g.lineWidth = 3;
    g.strokeRect(WALL_PAD, WALL_PAD, WORLD_W - WALL_PAD * 2, WORLD_H - WALL_PAD * 2);

    return off;
  }

  public startNewGame(difficulty: Difficulty, startingWeapon: WeaponId) {
    this.difficulty = difficulty;
    this.activeWeaponId = startingWeapon;
    this.weaponStates = this.createInitialWeaponStates();

    this.player.x = WORLD_W / 2;
    this.player.y = WORLD_H / 2;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.hp = 100;
    this.player.maxHp = 100;
    this.player.shield = difficulty === 'casual' ? 50 : difficulty === 'normal' ? 35 : 20;
    this.player.dashCooldownMs = 0;
    this.player.dashActiveMs = 0;
    this.player.invulnMs = 800;
    this.player.hitFlash = 0;
    this.player.muzzleFlashMs = 0;
    this.player.recoilOffset = 0;
    this.player.overdriveMs = 0;

    this.score = 0;
    this.wave = 1;
    this.kills = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimerMs = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;

    this.enemies = [];
    this.bullets = [];
    this.pickups = [];
    this.particles = [];
    this.casings = [];
    this.floatingTexts = [];
    this.dashGhosts = [];
    this.explosionRings = [];
    this.keys.clear();
    this.mouseDown = false;
    this.paused = false;
    this.running = true;

    this.camX = this.player.x;
    this.camY = this.player.y;

    this.generateFieldObstacles();
    this.beginWave(1);
    this.emitHud();
    this.startLoop();
  }

  public setPaused(paused: boolean) {
    if (!this.running) return;
    this.paused = paused;
    this.keys.clear();
    this.mouseDown = false;
    if (!paused) {
      this.lastFrameTs = performance.now();
    }
  }

  public stopGame() {
    this.running = false;
    this.paused = false;
    this.stopLoop();
  }

  public switchWeapon(weaponId: WeaponId) {
    if (!this.running || this.paused) return;
    if (this.activeWeaponId === weaponId) return;
    this.activeWeaponId = weaponId;
    this.fireTimerMs = Math.min(this.fireTimerMs, 90);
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
    this.obstacles = [];
    const layout: Array<{ kind: Obstacle['kind']; x: number; y: number; w: number; h: number }> = [
      // Four tactical bunker quadrants around center
      { kind: 'concrete', x: WORLD_W / 2 - 260, y: WORLD_H / 2 - 190, w: 96, h: 32 },
      { kind: 'concrete', x: WORLD_W / 2 + 164, y: WORLD_H / 2 - 190, w: 96, h: 32 },
      { kind: 'concrete', x: WORLD_W / 2 - 260, y: WORLD_H / 2 + 158, w: 96, h: 32 },
      { kind: 'concrete', x: WORLD_W / 2 + 164, y: WORLD_H / 2 + 158, w: 96, h: 32 },

      // Sandbag positions along dirt lanes
      { kind: 'sandbag', x: 520, y: 420, w: 120, h: 36 },
      { kind: 'sandbag', x: 1560, y: 420, w: 120, h: 36 },
      { kind: 'sandbag', x: 520, y: 1044, w: 120, h: 36 },
      { kind: 'sandbag', x: 1560, y: 1044, w: 120, h: 36 },
      { kind: 'sandbag', x: 320, y: WORLD_H / 2 - 130, w: 38, h: 110 },
      { kind: 'sandbag', x: WORLD_W - 358, y: WORLD_H / 2 + 20, w: 38, h: 110 },

      // Outer concrete walls
      { kind: 'concrete', x: 760, y: 240, w: 40, h: 120 },
      { kind: 'concrete', x: 1400, y: 240, w: 40, h: 120 },
      { kind: 'concrete', x: 760, y: 1140, w: 40, h: 120 },
      { kind: 'concrete', x: 1400, y: 1140, w: 40, h: 120 },

      // Destructible wooden crates
      { kind: 'crate', x: 640, y: 590, w: 48, h: 48 },
      { kind: 'crate', x: 696, y: 590, w: 48, h: 48 },
      { kind: 'crate', x: 1460, y: 860, w: 48, h: 48 },
      { kind: 'crate', x: 1516, y: 860, w: 48, h: 48 },
      { kind: 'crate', x: 930, y: 380, w: 50, h: 50 },
      { kind: 'crate', x: 1220, y: 1070, w: 50, h: 50 },
      { kind: 'crate', x: 420, y: 850, w: 48, h: 48 },
      { kind: 'crate', x: 1730, y: 590, w: 48, h: 48 },

      // Explosive barrels positioned near choke points
      { kind: 'barrel', x: 840, y: 540, w: 34, h: 34 },
      { kind: 'barrel', x: 1330, y: 540, w: 34, h: 34 },
      { kind: 'barrel', x: 840, y: 925, w: 34, h: 34 },
      { kind: 'barrel', x: 1330, y: 925, w: 34, h: 34 },
      { kind: 'barrel', x: 470, y: WORLD_H / 2 - 17, w: 34, h: 34 },
      { kind: 'barrel', x: WORLD_W - 504, y: WORLD_H / 2 - 17, w: 34, h: 34 },
    ];

    for (const item of layout) {
      const destructible = item.kind === 'crate' || item.kind === 'barrel';
      const hp = item.kind === 'barrel' ? 40 : item.kind === 'crate' ? 85 : 9999;
      this.obstacles.push({
        id: this.nextId++,
        kind: item.kind,
        x: item.x,
        y: item.y,
        w: item.w,
        h: item.h,
        hp,
        maxHp: hp,
        destructible,
        hitFlash: 0,
      });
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

    // Replenish a few explosive barrels if depleted
    const barrelsCount = this.obstacles.filter((o) => o.kind === 'barrel').length;
    if (barrelsCount < 3 && waveNum > 1) {
      const spots = [
        { x: 600, y: 740 },
        { x: 1580, y: 740 },
        { x: 1090, y: 310 },
        { x: 1090, y: 1160 },
      ];
      const pick = spots[waveNum % spots.length];
      this.obstacles.push({
        id: this.nextId++,
        kind: 'barrel',
        x: pick.x,
        y: pick.y,
        w: 34,
        h: 34,
        hp: 40,
        maxHp: 40,
        destructible: true,
        hitFlash: 0,
      });
    }
  }

  private spawnEnemy(kind: EnemyKind) {
    // Pick perimeter spawn away from player
    let sx = WALL_PAD + 30;
    let sy = WALL_PAD + 30;
    for (let attempt = 0; attempt < 10; attempt++) {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) {
        sx = WALL_PAD + 40 + Math.random() * (WORLD_W - WALL_PAD * 2 - 80);
        sy = WALL_PAD + 36;
      } else if (edge === 1) {
        sx = WALL_PAD + 40 + Math.random() * (WORLD_W - WALL_PAD * 2 - 80);
        sy = WORLD_H - WALL_PAD - 36;
      } else if (edge === 2) {
        sx = WALL_PAD + 36;
        sy = WALL_PAD + 40 + Math.random() * (WORLD_H - WALL_PAD * 2 - 80);
      } else {
        sx = WORLD_W - WALL_PAD - 36;
        sy = WALL_PAD + 40 + Math.random() * (WORLD_H - WALL_PAD * 2 - 80);
      }
      if (Math.hypot(sx - this.player.x, sy - this.player.y) > 420) break;
    }

    const profile = this.currentLevelProfile;
    const bossTier = Math.max(1, Math.floor(this.wave / 10));

    const specs: Record<
      EnemyKind,
      { radius: number; hp: number; speed: number; score: number; cd: number }
    > = {
      scout: { radius: 17, hp: 52, speed: 155, score: 100, cd: 1250 },
      rusher: { radius: 16, hp: 46, speed: 222, score: 120, cd: 950 },
      heavy: { radius: 22, hp: 145, speed: 108, score: 220, cd: 1550 },
      sniper: { radius: 17, hp: 64, speed: 128, score: 190, cd: 2250 },
      boss: { radius: 34, hp: 1150 * bossTier, speed: 116, score: 2500 * bossTier, cd: 1050 },
    };

    const s = specs[kind];
    const finalHp = Math.round(s.hp * (kind === 'boss' ? (this.difficulty === 'casual' ? 0.8 : this.difficulty === 'normal' ? 1 : 1.25) : profile.enemyHpMult));

    this.enemies.push({
      id: this.nextId++,
      kind,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      radius: s.radius,
      angle: Math.atan2(this.player.y - sy, this.player.x - sx),
      walkPhase: Math.random() * Math.PI * 2,
      hp: finalHp,
      maxHp: finalHp,
      speed: s.speed * (kind === 'boss' ? Math.min(1.3, 0.95 + bossTier * 0.08) : profile.enemySpeedMult),
      fireCooldownMs: (450 + Math.random() * s.cd) * profile.enemyFireRateMult,
      burstLeft: 0,
      burstTimerMs: 0,
      sniperChargeMs: 0,
      hitFlash: 0,
      scoreValue: s.score,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimerMs: 1200 + Math.random() * 1400,
    });
  }

  private startLoop() {
    this.stopLoop();
    this.lastFrameTs = performance.now();
    const tick = (now: number) => {
      const rawDt = now - this.lastFrameTs;
      this.lastFrameTs = now;
      const dtMs = Math.min(rawDt, 50);

      if (this.running && !this.paused) {
        this.update(dtMs);
      }
      this.render();

      if (this.running) {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private update(dtMs: number) {
    const dt = dtMs / 1000;

    // Timers
    if (this.waveAnnouncementMs > 0) {
      this.waveAnnouncementMs -= dtMs;
      if (this.waveAnnouncementMs <= 0) {
        this.waveAnnouncement = null;
      }
    }
    if (this.comboTimerMs > 0) {
      this.comboTimerMs -= dtMs;
      if (this.comboTimerMs <= 0) {
        this.combo = 0;
      }
    }
    if (this.player.overdriveMs > 0) {
      this.player.overdriveMs = Math.max(0, this.player.overdriveMs - dtMs);
    }
    if (this.player.invulnMs > 0) {
      this.player.invulnMs = Math.max(0, this.player.invulnMs - dtMs);
    }
    if (this.player.hitFlash > 0) {
      this.player.hitFlash = Math.max(0, this.player.hitFlash - dtMs);
    }
    if (this.player.muzzleFlashMs > 0) {
      this.player.muzzleFlashMs = Math.max(0, this.player.muzzleFlashMs - dtMs);
    }
    if (this.player.recoilOffset > 0) {
      this.player.recoilOffset = Math.max(0, this.player.recoilOffset - dt * 36);
    }
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 38);
    }

    // Update reloads on active weapon (and background weapons pause or continue? continuing makes swapping feel great!)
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

    // Player movement & Dash
    this.updatePlayerMovement(dtMs, dt);

    // Aiming angle based on mouse + camera
    const viewW = this.canvas.clientWidth;
    const viewH = this.canvas.clientHeight;
    const worldMouseX = this.camX - viewW / 2 + this.mouseScreenX;
    const worldMouseY = this.camY - viewH / 2 + this.mouseScreenY;
    this.player.angle = Math.atan2(worldMouseY - this.player.y, worldMouseX - this.player.x);

    // Firing
    if (this.fireTimerMs > 0) {
      this.fireTimerMs -= dtMs;
    }
    const activeCfg = WEAPONS[this.activeWeaponId];
    if (this.mouseDown && (activeCfg.autoFire || this.semiAutoReleased)) {
      this.tryShoot();
      this.semiAutoReleased = false;
    }

    // Wave spawning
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
        // Wave clear reward: restore some shield & ammo
        this.player.shield = Math.min(this.player.maxShield, this.player.shield + 20);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 12);
        this.refillSomeAmmo(0.35);
        this.spawnFloatingText(this.player.x, this.player.y - 34, `Level ${this.wave} Selesai! +Amunisi`, '#10B981', 1.15);
      } else {
        this.waveBreakMs -= dtMs;
        if (this.waveBreakMs <= 0) {
          this.beginWave(this.wave + 1);
        }
      }
    }

    // Periodic field supply drop
    this.pickupSpawnTimerMs -= dtMs;
    if (this.pickupSpawnTimerMs <= 0) {
      this.pickupSpawnTimerMs = 11000;
      if (this.pickups.length < 5) {
        const kinds: PickupKind[] = ['ammo', 'medkit', 'shield', 'overdrive'];
        const pickKind = kinds[Math.floor(Math.random() * kinds.length)];
        this.spawnPickupNearCenter(pickKind);
      }
    }

    // Entities
    this.updateEnemies(dtMs, dt);
    this.updateBullets(dtMs, dt);
    this.updatePickups(dtMs);
    this.updateParticles(dtMs, dt);

    // Smooth camera tracking with slight mouse look-ahead
    const lookAheadX = (worldMouseX - this.player.x) * 0.14;
    const lookAheadY = (worldMouseY - this.player.y) * 0.14;
    const targetCamX = Math.max(
      viewW / 2 - 80,
      Math.min(WORLD_W - viewW / 2 + 80, this.player.x + lookAheadX)
    );
    const targetCamY = Math.max(
      viewH / 2 - 80,
      Math.min(WORLD_H - viewH / 2 + 80, this.player.y + lookAheadY)
    );
    const camLerp = 1 - Math.pow(0.001, dt);
    this.camX += (targetCamX - this.camX) * camLerp;
    this.camY += (targetCamY - this.camY) * camLerp;

    // Emit HUD snapshot ~20fps
    this.hudEmitAccumMs += dtMs;
    if (this.hudEmitAccumMs >= 50) {
      this.hudEmitAccumMs = 0;
      this.emitHud();
    }
  }

  private updatePlayerMovement(dtMs: number, dt: number) {
    if (this.player.dashCooldownMs > 0) {
      this.player.dashCooldownMs = Math.max(0, this.player.dashCooldownMs - dtMs);
    }

    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;

    const len = Math.hypot(moveX, moveY);
    if (len > 0) {
      moveX /= len;
      moveY /= len;
    }

    const activeCfg = WEAPONS[this.activeWeaponId];
    const overdriveBonus = this.player.overdriveMs > 0 ? 1.15 : 1;

    if (this.player.dashActiveMs > 0) {
      this.player.dashActiveMs = Math.max(0, this.player.dashActiveMs - dtMs);
      const dashSpeed = 760;
      this.player.vx = this.player.dashDirX * dashSpeed;
      this.player.vy = this.player.dashDirY * dashSpeed;
      if (Math.random() < 0.65) {
        this.dashGhosts.push({
          x: this.player.x,
          y: this.player.y,
          angle: this.player.angle,
          alpha: 0.45,
        });
      }
    } else {
      const targetSpeed = this.player.baseSpeed * activeCfg.moveSpeedMult * overdriveBonus;
      this.player.vx = moveX * targetSpeed;
      this.player.vy = moveY * targetSpeed;
    }

    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;
    const pSpeed = Math.hypot(this.player.vx, this.player.vy);
    if (pSpeed > 15) {
      this.player.walkPhase += (pSpeed / 120) * dt * Math.PI * 2;
    }

    // Clamp to arena walls
    this.player.x = Math.max(
      WALL_PAD + this.player.radius,
      Math.min(WORLD_W - WALL_PAD - this.player.radius, this.player.x)
    );
    this.player.y = Math.max(
      WALL_PAD + this.player.radius,
      Math.min(WORLD_H - WALL_PAD - this.player.radius, this.player.y)
    );

    // Resolve circle vs AABB obstacles
    for (const obs of this.obstacles) {
      this.resolveCircleRect(this.player, obs);
    }
  }

  private triggerDash() {
    if (this.player.dashCooldownMs > 0 || this.player.dashActiveMs > 0) return;
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;

    const len = Math.hypot(dx, dy);
    if (len > 0) {
      dx /= len;
      dy /= len;
    } else {
      dx = Math.cos(this.player.angle);
      dy = Math.sin(this.player.angle);
    }

    this.player.dashDirX = dx;
    this.player.dashDirY = dy;
    this.player.dashActiveMs = 155;
    this.player.dashCooldownMs = this.player.dashCooldownMaxMs;
    this.player.invulnMs = Math.max(this.player.invulnMs, 210);
    tacticalAudio.playDash();
  }

  private tryShoot() {
    if (this.fireTimerMs > 0) return;
    const cfg = WEAPONS[this.activeWeaponId];
    const st = this.weaponStates[this.activeWeaponId];

    if (st.isReloading) return;
    if (st.mag <= 0) {
      if (st.reserve > 0) {
        this.triggerReload();
      } else {
        // Auto-grant small emergency reserve so player is never completely stuck if out of all ammo
        st.reserve = cfg.magSize;
        this.triggerReload();
      }
      return;
    }

    st.mag -= 1;
    const rateMult = this.player.overdriveMs > 0 ? 0.52 : 1;
    this.fireTimerMs = cfg.fireRateMs * rateMult;

    const muzzleDist = 26;
    const mx = this.player.x + Math.cos(this.player.angle) * muzzleDist;
    const my = this.player.y + Math.sin(this.player.angle) * muzzleDist;

    for (let i = 0; i < cfg.pellets; i++) {
      const spreadOffset = (Math.random() - 0.5) * cfg.spreadRad;
      const shotAngle = this.player.angle + spreadOffset;
      this.bullets.push({
        id: this.nextId++,
        fromPlayer: true,
        weaponId: cfg.id,
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(shotAngle) * cfg.bulletSpeed,
        vy: Math.sin(shotAngle) * cfg.bulletSpeed,
        radius: cfg.id === 'launcher' ? 6 : cfg.id === 'sniper' ? 4.5 : 3.5,
        damage: cfg.damage,
        knockback: cfg.knockback,
        pierceLeft: cfg.pierce,
        splashRadius: cfg.splashRadius,
        distanceLeft: cfg.rangePx,
        color: cfg.tracerColor,
        hitIds: new Set<number>(),
      });
    }

    this.shotsFired += 1;
    this.player.muzzleFlashMs = 55;
    this.player.recoilOffset = Math.min(10, cfg.recoilKick);
    this.shakeIntensity = Math.max(this.shakeIntensity, cfg.recoilKick * 0.45);
    tacticalAudio.playShoot(cfg.id);

    // Eject brass shell casing
    const ejectAngle = this.player.angle + Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    const ejectSpeed = 95 + Math.random() * 75;
    this.casings.push({
      x: this.player.x + Math.cos(this.player.angle) * 10,
      y: this.player.y + Math.sin(this.player.angle) * 10,
      vx: Math.cos(ejectAngle) * ejectSpeed,
      vy: Math.sin(ejectAngle) * ejectSpeed,
      angle: Math.random() * Math.PI * 2,
      vAngle: (Math.random() - 0.5) * 18,
      color: cfg.id === 'shotgun' ? '#DC2626' : '#EAB308',
      lifeMs: 1400,
      maxLifeMs: 1400,
    });

    // Auto reload on empty mag
    if (st.mag === 0 && st.reserve > 0) {
      this.triggerReload();
    }
    this.emitHud();
  }

  private updateEnemies(dtMs: number, dt: number) {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dtMs);

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;
      e.angle = Math.atan2(dy, dx);

      e.strafeTimerMs -= dtMs;
      if (e.strafeTimerMs <= 0) {
        e.strafeDir = -e.strafeDir;
        e.strafeTimerMs = 1100 + Math.random() * 1400;
      }

      const perpX = -dirY * e.strafeDir;
      const perpY = dirX * e.strafeDir;

      let moveX = 0;
      let moveY = 0;

      if (e.kind === 'rusher') {
        moveX = dirX + perpX * 0.25;
        moveY = dirY + perpY * 0.25;
      } else if (e.kind === 'sniper') {
        if (e.sniperChargeMs > 0) {
          // Hold position while aiming laser
          moveX = 0;
          moveY = 0;
        } else if (dist < 360) {
          moveX = -dirX * 0.8 + perpX * 0.5;
          moveY = -dirY * 0.8 + perpY * 0.5;
        } else if (dist > 560) {
          moveX = dirX + perpX * 0.2;
          moveY = dirY + perpY * 0.2;
        } else {
          moveX = perpX * 0.65;
          moveY = perpY * 0.65;
        }
      } else if (e.kind === 'heavy' || e.kind === 'boss') {
        if (dist > 260) {
          moveX = dirX + perpX * 0.2;
          moveY = dirY + perpY * 0.2;
        } else {
          moveX = perpX * 0.5;
          moveY = perpY * 0.5;
        }
      } else {
        // scout
        if (dist > 310) {
          moveX = dirX + perpX * 0.35;
          moveY = dirY + perpY * 0.35;
        } else if (dist < 170) {
          moveX = -dirX * 0.6 + perpX * 0.7;
          moveY = -dirY * 0.6 + perpY * 0.7;
        } else {
          moveX = perpX * 0.75;
          moveY = perpY * 0.75;
        }
      }

      const mLen = Math.hypot(moveX, moveY);
      if (mLen > 0) {
        moveX /= mLen;
        moveY /= mLen;
      }

      // Soft separation from other enemies
      let sepX = 0;
      let sepY = 0;
      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j) continue;
        const other = this.enemies[j];
        const sdx = e.x - other.x;
        const sdy = e.y - other.y;
        const sDist = Math.hypot(sdx, sdy);
        const minSep = e.radius + other.radius + 6;
        if (sDist > 0 && sDist < minSep) {
          const push = (minSep - sDist) / minSep;
          sepX += (sdx / sDist) * push * 140;
          sepY += (sdy / sDist) * push * 140;
        }
      }

      e.vx = e.vx * 0.8 + (moveX * e.speed + sepX) * 0.2;
      e.vy = e.vy * 0.8 + (moveY * e.speed + sepY) * 0.2;

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const eSpeed = Math.hypot(e.vx, e.vy);
      if (eSpeed > 12) {
        e.walkPhase += (eSpeed / 130) * dt * Math.PI * 2;
      }

      e.x = Math.max(WALL_PAD + e.radius, Math.min(WORLD_W - WALL_PAD - e.radius, e.x));
      e.y = Math.max(WALL_PAD + e.radius, Math.min(WORLD_H - WALL_PAD - e.radius, e.y));

      for (const obs of this.obstacles) {
        this.resolveCircleRect(e, obs);
      }

      // Contact damage with player
      const pDist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if (pDist < this.player.radius + e.radius) {
        const contactDmg = e.kind === 'boss' ? 22 : e.kind === 'rusher' ? 14 : 10;
        this.damagePlayer(contactDmg);
        const pushAngle = Math.atan2(e.y - this.player.y, e.x - this.player.x);
        e.vx += Math.cos(pushAngle) * 220;
        e.vy += Math.sin(pushAngle) * 220;
      }

      // Enemy firing logic
      this.updateEnemyShooting(e, dtMs, dist);
    }
  }

  private updateEnemyShooting(e: Enemy, dtMs: number, distToPlayer: number) {
    const rateMult = this.currentLevelProfile.enemyFireRateMult;
    const bSpeedMult = this.currentLevelProfile.enemyBulletSpeedMult;

    if (e.kind === 'sniper') {
      if (e.sniperChargeMs > 0) {
        e.sniperChargeMs -= dtMs;
        if (e.sniperChargeMs <= 0) {
          this.spawnEnemyBullet(e, e.angle, 920 * bSpeedMult, 24, 5, '#EF4444');
          e.fireCooldownMs = 2300 * rateMult;
        }
        return;
      }
      e.fireCooldownMs -= dtMs;
      if (e.fireCooldownMs <= 0 && distToPlayer < 840 && this.hasLineOfSight(e.x, e.y, this.player.x, this.player.y)) {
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
            this.spawnEnemyBullet(e, e.angle + k * 0.15, 490 * bSpeedMult, 15, 5.5, '#F97316');
          }
        } else {
          this.spawnEnemyBullet(e, e.angle + (Math.random() - 0.5) * 0.12, 430 * bSpeedMult, 12, 4.5, '#FB923C');
        }
      }
      return;
    }

    e.fireCooldownMs -= dtMs;
    const maxRange = e.kind === 'rusher' ? 320 : e.kind === 'boss' ? 740 : 560;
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
        this.spawnEnemyBullet(e, e.angle - 0.1, 410 * bSpeedMult, 9, 4, '#FB923C');
        this.spawnEnemyBullet(e, e.angle + 0.1, 410 * bSpeedMult, 9, 4, '#FB923C');
        e.fireCooldownMs = 1050 * rateMult;
      } else {
        this.spawnEnemyBullet(e, e.angle + (Math.random() - 0.5) * 0.1, 430 * bSpeedMult, 10, 4, '#FB923C');
        e.fireCooldownMs = (1250 + Math.random() * 450) * rateMult;
      }
    }
  }

  private spawnEnemyBullet(
    e: Enemy,
    angle: number,
    speed: number,
    damage: number,
    radius: number,
    color: string
  ) {
    const mx = e.x + Math.cos(angle) * (e.radius + 8);
    const my = e.y + Math.sin(angle) * (e.radius + 8);
    this.bullets.push({
      id: this.nextId++,
      fromPlayer: false,
      x: mx,
      y: my,
      prevX: mx,
      prevY: my,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius,
      damage: Math.round(damage * this.currentLevelProfile.enemyDamageMult),
      knockback: 40,
      pierceLeft: 1,
      splashRadius: 0,
      distanceLeft: 940,
      color,
      hitIds: new Set<number>(),
    });
    tacticalAudio.playEnemyShoot();
  }

  private updateBullets(dtMs: number, dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.prevX = b.x;
      b.prevY = b.y;
      const stepX = b.vx * dt;
      const stepY = b.vy * dt;
      b.x += stepX;
      b.y += stepY;
      b.distanceLeft -= Math.hypot(stepX, stepY);

      let removeBullet = false;

      // Arena boundary check
      if (
        b.x < WALL_PAD ||
        b.x > WORLD_W - WALL_PAD ||
        b.y < WALL_PAD ||
        b.y > WORLD_H - WALL_PAD ||
        b.distanceLeft <= 0
      ) {
        if (b.splashRadius > 0) {
          this.detonateExplosion(b.x, b.y, b.splashRadius, b.damage, true);
        }
        removeBullet = true;
      }

      // Obstacle check
      if (!removeBullet) {
        for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
          const obs = this.obstacles[oi];
          if (
            b.x + b.radius > obs.x &&
            b.x - b.radius < obs.x + obs.w &&
            b.y + b.radius > obs.y &&
            b.y - b.radius < obs.y + obs.h
          ) {
            this.spawnImpactParticles(b.x, b.y, obs.kind === 'crate' ? '#D97706' : '#CBD5E1', 5);
            if (obs.destructible) {
              obs.hp -= b.damage;
              obs.hitFlash = 80;
              if (obs.hp <= 0) {
                this.destroyObstacle(oi);
              }
            }
            if (b.splashRadius > 0) {
              this.detonateExplosion(b.x, b.y, b.splashRadius, b.damage, true);
            }
            removeBullet = true;
            break;
          }
        }
      }

      // Entity hit check
      if (!removeBullet) {
        if (b.fromPlayer) {
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            const e = this.enemies[ei];
            if (b.hitIds.has(e.id)) continue;
            const d = Math.hypot(b.x - e.x, b.y - e.y);
            if (d <= b.radius + e.radius) {
              b.hitIds.add(e.id);
              this.shotsHit += 1;

              if (b.splashRadius > 0) {
                this.detonateExplosion(b.x, b.y, b.splashRadius, b.damage, true);
                removeBullet = true;
                break;
              } else {
                const kbAngle = Math.atan2(b.vy, b.vx);
                this.damageEnemy(ei, b.damage, Math.cos(kbAngle) * b.knockback, Math.sin(kbAngle) * b.knockback);
                this.spawnImpactParticles(b.x, b.y, b.color, 6);
                b.pierceLeft -= 1;
                if (b.pierceLeft <= 0) {
                  removeBullet = true;
                  break;
                }
              }
            }
          }
        } else {
          // Enemy bullet vs Player
          const d = Math.hypot(b.x - this.player.x, b.y - this.player.y);
          if (d <= b.radius + this.player.radius) {
            this.damagePlayer(b.damage);
            this.spawnImpactParticles(b.x, b.y, '#EF4444', 6);
            removeBullet = true;
          }
        }
      }

      if (removeBullet) {
        this.bullets.splice(i, 1);
      }
    }
  }

  private damageEnemy(index: number, damage: number, kbX: number, kbY: number) {
    const e = this.enemies[index];
    if (!e) return;
    e.hp -= damage;
    e.hitFlash = 90;
    e.vx += kbX;
    e.vy += kbY;

    this.spawnFloatingText(e.x + (Math.random() - 0.5) * 12, e.y - e.radius - 6, `${damage}`, '#FDE68A', 0.9);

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
    this.spawnImpactParticles(e.x, e.y, e.kind === 'boss' ? '#F59E0B' : '#EF4444', e.kind === 'boss' ? 24 : 12);
    this.spawnFloatingText(e.x, e.y - 20, `+${pts}`, '#FBBF24', this.combo >= 4 ? 1.2 : 1.0);

    // Pickup drop chance
    const dropChance = e.kind === 'boss' ? 1 : e.kind === 'heavy' ? 0.36 : 0.19;
    if (Math.random() < dropChance) {
      const r = Math.random();
      const kind: PickupKind =
        r < 0.42 ? 'ammo' : r < 0.72 ? 'medkit' : r < 0.9 ? 'shield' : 'overdrive';
      this.pickups.push({
        id: this.nextId++,
        kind,
        x: e.x,
        y: e.y,
        radius: 14,
        lifeMs: 16000,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    this.enemies.splice(index, 1);
  }

  private destroyObstacle(index: number) {
    const obs = this.obstacles[index];
    if (!obs) return;
    const cx = obs.x + obs.w / 2;
    const cy = obs.y + obs.h / 2;
    this.obstacles.splice(index, 1);

    if (obs.kind === 'barrel') {
      this.detonateExplosion(cx, cy, 155, 130, true);
    } else if (obs.kind === 'crate') {
      this.spawnImpactParticles(cx, cy, '#D97706', 14);
      if (Math.random() < 0.55) {
        const kind: PickupKind = Math.random() < 0.65 ? 'ammo' : 'medkit';
        this.pickups.push({
          id: this.nextId++,
          kind,
          x: cx,
          y: cy,
          radius: 14,
          lifeMs: 18000,
          bobPhase: 0,
        });
      }
    }
  }

  private detonateExplosion(x: number, y: number, radius: number, damage: number, hurtEnemies: boolean) {
    tacticalAudio.playExplosion();
    this.shakeIntensity = Math.max(this.shakeIntensity, 13);
    this.explosionRings.push({
      x,
      y,
      radius: 12,
      maxRadius: radius,
      alpha: 0.95,
      color: '#FB923C',
    });
    this.spawnImpactParticles(x, y, '#F97316', 22);
    this.spawnImpactParticles(x, y, '#FDE047', 12);

    if (hurtEnemies) {
      const enemySnapshot = [...this.enemies];
      for (const e of enemySnapshot) {
        const ei = this.enemies.indexOf(e);
        if (ei === -1) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= radius + e.radius) {
          const falloff = Math.max(0.35, 1 - d / (radius + e.radius));
          const dmg = Math.round(damage * falloff);
          const angle = Math.atan2(e.y - y, e.x - x);
          this.damageEnemy(ei, dmg, Math.cos(angle) * 320, Math.sin(angle) * 320);
        }
      }
    }

    // Chain-detonate nearby destructibles safely via snapshot
    const obstacleSnapshot = [...this.obstacles];
    for (const obs of obstacleSnapshot) {
      if (!obs || !obs.destructible) continue;
      const oi = this.obstacles.indexOf(obs);
      if (oi === -1) continue;
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      if (Math.hypot(cx - x, cy - y) <= radius + 20) {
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
    this.player.hitFlash = 140;
    this.shakeIntensity = Math.max(this.shakeIntensity, 7);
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
      this.stopLoop();
      const finalSnap = this.buildHudSnapshot();
      this.callbacks.onHudUpdate(finalSnap);
      this.callbacks.onGameOver(finalSnap);
    } else {
      this.emitHud();
    }
  }

  private updatePickups(dtMs: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.lifeMs -= dtMs;
      p.bobPhase += dtMs * 0.005;
      if (p.lifeMs <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      const d = Math.hypot(p.x - this.player.x, p.y - this.player.y);
      if (d <= p.radius + this.player.radius + 10) {
        this.applyPickup(p.kind);
        tacticalAudio.playPickup(p.kind);
        this.pickups.splice(i, 1);
      }
    }
  }

  private applyPickup(kind: PickupKind) {
    if (kind === 'medkit') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
      this.spawnFloatingText(this.player.x, this.player.y - 28, '+30 HP', '#10B981', 1.1);
    } else if (kind === 'shield') {
      this.player.shield = Math.min(this.player.maxShield, this.player.shield + 30);
      this.spawnFloatingText(this.player.x, this.player.y - 28, '+30 Perisai', '#38BDF8', 1.1);
    } else if (kind === 'ammo') {
      this.refillSomeAmmo(0.6);
      this.spawnFloatingText(this.player.x, this.player.y - 28, 'Amunisi Terisi', '#FBBF24', 1.1);
    } else if (kind === 'overdrive') {
      this.player.overdriveMs = 6500;
      this.spawnFloatingText(this.player.x, this.player.y - 28, 'Tembakan 2x Cepat!', '#F43F5E', 1.2);
    }
    this.emitHud();
  }

  private refillSomeAmmo(fraction: number) {
    for (const cfg of WEAPON_LIST) {
      const st = this.weaponStates[cfg.id];
      const add = Math.max(cfg.magSize, Math.round(cfg.reserveMax * fraction));
      st.reserve = Math.min(cfg.reserveMax, st.reserve + add);
    }
  }

  private spawnPickupNearCenter(kind: PickupKind) {
    const x = WORLD_W / 2 + (Math.random() - 0.5) * 900;
    const y = WORLD_H / 2 + (Math.random() - 0.5) * 600;
    this.pickups.push({
      id: this.nextId++,
      kind,
      x,
      y,
      radius: 14,
      lifeMs: 18000,
      bobPhase: 0,
    });
  }

  private updateParticles(dtMs: number, dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.lifeMs -= dtMs;
      if (p.lifeMs <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.alpha = p.lifeMs / p.maxLifeMs;
    }

    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.lifeMs -= dtMs;
      if (c.lifeMs <= 0) {
        this.casings.splice(i, 1);
        continue;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= 0.9;
      c.vy *= 0.9;
      c.angle += c.vAngle * dt;
      c.vAngle *= 0.9;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.lifeMs -= dtMs;
      if (f.lifeMs <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      f.y += f.vy * dt;
    }

    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      const g = this.dashGhosts[i];
      g.alpha -= dt * 2.8;
      if (g.alpha <= 0) this.dashGhosts.splice(i, 1);
    }

    for (let i = this.explosionRings.length - 1; i >= 0; i--) {
      const r = this.explosionRings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 16);
      r.alpha -= dt * 3.4;
      if (r.alpha <= 0) this.explosionRings.splice(i, 1);
    }
  }

  private spawnImpactParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 240;
      const life = 220 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.2 + Math.random() * 3.5,
        color,
        alpha: 1,
        lifeMs: life,
        maxLifeMs: life,
        drag: 0.92,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1) {
    this.floatingTexts.push({
      x,
      y,
      vy: -36,
      text,
      color,
      lifeMs: 760,
      maxLifeMs: 760,
      scale,
    });
  }

  private resolveCircleRect(entity: { x: number; y: number; radius: number }, rect: Obstacle) {
    const closestX = Math.max(rect.x, Math.min(entity.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(entity.y, rect.y + rect.h));
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < entity.radius * entity.radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const overlap = entity.radius - dist;
        entity.x += (dx / dist) * overlap;
        entity.y += (dy / dist) * overlap;
      } else {
        entity.y = rect.y - entity.radius;
      }
    }
  }

  private hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    const steps = 12;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      for (const obs of this.obstacles) {
        if (px >= obs.x && px <= obs.x + obs.w && py >= obs.y && py <= obs.y + obs.h) {
          return false;
        }
      }
    }
    return true;
  }

  private render() {
    const ctx = this.ctx;
    const viewW = this.canvas.clientWidth;
    const viewH = this.canvas.clientHeight;

    ctx.fillStyle = '#0D1510';
    ctx.fillRect(0, 0, viewW, viewH);

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;
    const offsetX = Math.round(viewW / 2 - this.camX + shakeX);
    const offsetY = Math.round(viewH / 2 - this.camY + shakeY);

    ctx.save();
    ctx.translate(offsetX, offsetY);

    // Pre-rendered tactical field ground
    ctx.drawImage(this.groundCanvas, 0, 0);

    // Shell casings on the grass
    for (const c of this.casings) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.globalAlpha = Math.min(1, c.lifeMs / 400);
      ctx.fillStyle = c.color;
      ctx.fillRect(-3, -1.3, 6, 2.6);
      ctx.restore();
    }

    // Pickups
    for (const p of this.pickups) {
      const bobY = Math.sin(p.bobPhase) * 3;
      ctx.save();
      ctx.translate(p.x, p.y + bobY);

      const palette: Record<PickupKind, { bg: string; label: string; border: string }> = {
        medkit: { bg: '#065F46', border: '#34D399', label: '+' },
        ammo: { bg: '#78350F', border: '#FBBF24', label: 'A' },
        shield: { bg: '#0C4A6E', border: '#38BDF8', label: 'S' },
        overdrive: { bg: '#881337', border: '#FB7185', label: '2X' },
      };
      const pal = palette[p.kind];

      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 12 - bobY, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.bg;
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-13, -13, 26, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pal.label, 0, 1);
      ctx.restore();
    }

    // Obstacles
    for (const obs of this.obstacles) {
      this.drawObstacle(ctx, obs);
    }

    // Dash afterimages (soldier silhouette)
    for (const g of this.dashGhosts) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      ctx.globalAlpha = g.alpha * 0.65;
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(-8, -13, 15, 26, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(2, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sniper laser lines
    for (const e of this.enemies) {
      if (e.kind === 'sniper' && e.sniperChargeMs > 0) {
        ctx.save();
        ctx.strokeStyle = e.sniperChargeMs < 250 ? 'rgba(239, 68, 68, 0.9)' : 'rgba(239, 68, 68, 0.45)';
        ctx.lineWidth = e.sniperChargeMs < 250 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.angle) * 900, e.y + Math.sin(e.angle) * 900);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Enemies
    for (const e of this.enemies) {
      this.drawEnemy(ctx, e);
    }

    // Player
    this.drawPlayer(ctx);

    // Bullets & tracers
    for (const b of this.bullets) {
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.radius * 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.prevX - b.vx * 0.014, b.prevY - b.vy * 0.014);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Explosion rings
    for (const r of this.explosionRings) {
      ctx.save();
      ctx.globalAlpha = r.alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.16)';
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating damage / score numbers
    for (const f of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.lifeMs / 300);
      ctx.fillStyle = f.color;
      ctx.font = `700 ${Math.round(13 * f.scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    ctx.restore();

    // Screen-space Minimap (bottom right)
    this.drawMinimap(ctx, viewW, viewH);

    // Custom Tactical Crosshair
    if (!this.paused && this.running) {
      this.drawCrosshair(ctx);
    }
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle) {
    ctx.save();
    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fillRect(obs.x + 4, obs.y + 6, obs.w, obs.h);

    if (obs.kind === 'concrete') {
      ctx.fillStyle = '#64748B';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(obs.x + 3, obs.y + 3, obs.w - 6, 6);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    } else if (obs.kind === 'sandbag') {
      ctx.fillStyle = '#927B58';
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 10);
      ctx.fill();
      ctx.strokeStyle = '#5C4B33';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sandbag segment lines
      ctx.strokeStyle = 'rgba(60, 46, 28, 0.55)';
      if (obs.w > obs.h) {
        for (let sx = obs.x + 24; sx < obs.x + obs.w - 8; sx += 24) {
          ctx.beginPath();
          ctx.moveTo(sx, obs.y + 3);
          ctx.lineTo(sx, obs.y + obs.h - 3);
          ctx.stroke();
        }
      } else {
        for (let sy = obs.y + 24; sy < obs.y + obs.h - 8; sy += 24) {
          ctx.beginPath();
          ctx.moveTo(obs.x + 3, sy);
          ctx.lineTo(obs.x + obs.w - 3, sy);
          ctx.stroke();
        }
      }
    } else if (obs.kind === 'crate') {
      ctx.fillStyle = obs.hitFlash > 0 ? '#FDE68A' : '#9A6324';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeStyle = '#5C3A13';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      ctx.beginPath();
      ctx.moveTo(obs.x + 4, obs.y + 4);
      ctx.lineTo(obs.x + obs.w - 4, obs.y + obs.h - 4);
      ctx.moveTo(obs.x + obs.w - 4, obs.y + 4);
      ctx.lineTo(obs.x + 4, obs.y + obs.h - 4);
      ctx.stroke();
    } else if (obs.kind === 'barrel') {
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      ctx.fillStyle = obs.hitFlash > 0 ? '#FCA5A5' : '#DC2626';
      ctx.beginPath();
      ctx.arc(cx, cy, obs.w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Hazard yellow band
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx - 8, cy - 3, 16, 6);
    }

    ctx.restore();
  }

  private drawSoldierCharacter(
    ctx: CanvasRenderingContext2D,
    opts: {
      scale: number;
      walkPhase: number;
      isMoving: boolean;
      hitFlash: boolean;
      uniformColor: string;
      vestColor: string;
      helmetColor: string;
      visorColor: string;
      backpackColor: string;
      skinColor: string;
      isBoss?: boolean;
      isSniper?: boolean;
      isHeavy?: boolean;
      weaponDraw: () => void;
    }
  ) {
    const s = opts.scale;
    const stride = opts.isMoving ? Math.sin(opts.walkPhase) * 5 * s : 0;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(3 * s, 4 * s, 15 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated Combat Boots (left & right)
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.roundRect((-5 + stride) * s, -10.5 * s, 9 * s, 5.5 * s, 2 * s);
    ctx.roundRect((-5 - stride) * s, 5 * s, 9 * s, 5.5 * s, 2 * s);
    ctx.fill();

    // Backpack / Tactical Radio Pack
    ctx.fillStyle = opts.hitFlash ? '#FFFFFF' : opts.backpackColor;
    ctx.strokeStyle = '#0B120F';
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.roundRect(-14 * s, -9.5 * s, 7.5 * s, 19 * s, 2.5 * s);
    ctx.fill();
    ctx.stroke();

    // Radio antenna on player or boss
    if (opts.isBoss) {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-12 * s, -7 * s);
      ctx.lineTo(-20 * s, -11 * s);
      ctx.stroke();
    }

    // Sniper camo cloak / hood drape over shoulders
    if (opts.isSniper) {
      ctx.fillStyle = opts.hitFlash ? '#FFFFFF' : '#2E4A1C';
      ctx.beginPath();
      ctx.moveTo(-14 * s, -12 * s);
      ctx.quadraticCurveTo(4 * s, -14 * s, 6 * s, 0);
      ctx.quadraticCurveTo(4 * s, 14 * s, -14 * s, 12 * s);
      ctx.closePath();
      ctx.fill();
    }

    // Shoulders & Tactical Torso
    const shoulderHalfH = (opts.isHeavy || opts.isBoss ? 15.5 : 13) * s;
    ctx.fillStyle = opts.hitFlash ? '#FFFFFF' : opts.uniformColor;
    ctx.strokeStyle = '#0B120F';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.roundRect(-7.5 * s, -shoulderHalfH, 13 * s, shoulderHalfH * 2, 5 * s);
    ctx.fill();
    ctx.stroke();

    // Tactical Vest / Chest Rig
    ctx.fillStyle = opts.hitFlash ? '#FECACA' : opts.vestColor;
    ctx.beginPath();
    ctx.roundRect(-5.5 * s, -(shoulderHalfH - 2.5 * s), 10 * s, (shoulderHalfH - 2.5 * s) * 2, 3 * s);
    ctx.fill();

    // Heavy / Boss armored shoulder pauldrons
    if (opts.isHeavy || opts.isBoss) {
      ctx.fillStyle = opts.hitFlash ? '#FFFFFF' : opts.helmetColor;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-5 * s, -shoulderHalfH - 1.5 * s, 10 * s, 6 * s, 2.5 * s);
      ctx.roundRect(-5 * s, shoulderHalfH - 4.5 * s, 10 * s, 6 * s, 2.5 * s);
      ctx.fill();
      ctx.stroke();
    }

    // Left & Right Arms reaching forward to grip weapon
    ctx.strokeStyle = opts.hitFlash ? '#FFFFFF' : opts.uniformColor;
    ctx.lineWidth = 4.5 * s;
    ctx.lineCap = 'round';
    // Left arm (supporting foregrip)
    ctx.beginPath();
    ctx.moveTo(0, -10.5 * s);
    ctx.lineTo(13 * s, -2.5 * s);
    ctx.stroke();
    // Right arm (trigger hand)
    ctx.beginPath();
    ctx.moveTo(0, 10.5 * s);
    ctx.lineTo(9 * s, 2.5 * s);
    ctx.stroke();

    // Gloved hands
    ctx.fillStyle = opts.skinColor;
    ctx.beginPath();
    ctx.arc(13 * s, -2.5 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.arc(9 * s, 2.5 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();

    // Equipped weapon drawn in hands
    opts.weaponDraw();

    // Soldier Head & Helmet
    ctx.fillStyle = opts.hitFlash ? '#FFFFFF' : opts.helmetColor;
    ctx.strokeStyle = '#090F0C';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.arc(1 * s, 0, 8.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Helmet tactical goggles / visor facing forward
    ctx.fillStyle = opts.visorColor;
    ctx.beginPath();
    ctx.roundRect(4.5 * s, -5 * s, 4.5 * s, 10 * s, 2 * s);
    ctx.fill();

    // Helmet strap / ridge highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.arc(0.5 * s, 0, 5.5 * s, -Math.PI * 0.65, Math.PI * 0.65);
    ctx.stroke();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    const p = this.player;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Shield subtle tactical aura
    if (p.shield > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.rotate(p.angle);

    const kick = -p.recoilOffset;
    const cfg = WEAPONS[this.activeWeaponId];
    const isMoving = Math.hypot(p.vx, p.vy) > 15;

    this.drawSoldierCharacter(ctx, {
      scale: 1,
      walkPhase: p.walkPhase,
      isMoving,
      hitFlash: p.hitFlash > 0,
      uniformColor: '#3B4D36',
      vestColor: '#1E293B',
      helmetColor: '#D97706',
      visorColor: '#38BDF8',
      backpackColor: '#293528',
      skinColor: '#1F2937',
      weaponDraw: () => {
        if (this.activeWeaponId === 'sniper') {
          ctx.fillStyle = '#334155';
          ctx.fillRect(6 + kick, -2.2, 30, 4.4);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(10 + kick, -3.2, 11, 6.4);
        } else if (this.activeWeaponId === 'launcher') {
          ctx.fillStyle = '#475569';
          ctx.fillRect(0 + kick, -4.2, 26, 8.4);
          ctx.fillStyle = '#F43F5E';
          ctx.fillRect(21 + kick, -4.2, 5, 8.4);
        } else if (this.activeWeaponId === 'shotgun') {
          ctx.fillStyle = '#78350F';
          ctx.fillRect(4 + kick, -2.8, 20, 5.6);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(12 + kick, -2, 14, 4);
        } else if (this.activeWeaponId === 'smg') {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(7 + kick, -2.3, 16, 4.6);
        } else {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(6 + kick, -2.5, 22, 5);
          ctx.fillStyle = '#475569';
          ctx.fillRect(20 + kick, -1.6, 10, 3.2);
        }

        if (p.muzzleFlashMs > 0) {
          ctx.fillStyle = cfg.muzzleColor;
          ctx.beginPath();
          ctx.moveTo(29 + kick, -5);
          ctx.lineTo(43 + kick, 0);
          ctx.lineTo(29 + kick, 5);
          ctx.closePath();
          ctx.fill();
        }
      },
    });

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy) {
    ctx.save();
    ctx.translate(e.x, e.y);

    ctx.save();
    ctx.rotate(e.angle);

    const palettes: Record<
      EnemyKind,
      { uniform: string; vest: string; helmet: string; visor: string; pack: string; scale: number }
    > = {
      scout: {
        uniform: '#3F6212',
        vest: '#365314',
        helmet: '#65A30D',
        visor: '#FDE047',
        pack: '#2D4210',
        scale: 0.96,
      },
      rusher: {
        uniform: '#7F1D1D',
        vest: '#450A0A',
        helmet: '#DC2626',
        visor: '#FCA5A5',
        pack: '#5C1313',
        scale: 0.95,
      },
      heavy: {
        uniform: '#1E293B',
        vest: '#0F172A',
        helmet: '#475569',
        visor: '#FB923C',
        pack: '#334155',
        scale: 1.24,
      },
      sniper: {
        uniform: '#365314',
        vest: '#1A2E05',
        helmet: '#4D7C0F',
        visor: '#EF4444',
        pack: '#25380C',
        scale: 0.98,
      },
      boss: {
        uniform: '#581C1C',
        vest: '#290B0B',
        helmet: '#B91C1C',
        visor: '#FBBF24',
        pack: '#451A03',
        scale: 1.85,
      },
    };
    const pal = palettes[e.kind];
    const isMoving = Math.hypot(e.vx, e.vy) > 12;

    this.drawSoldierCharacter(ctx, {
      scale: pal.scale,
      walkPhase: e.walkPhase,
      isMoving,
      hitFlash: e.hitFlash > 0,
      uniformColor: pal.uniform,
      vestColor: pal.vest,
      helmetColor: pal.helmet,
      visorColor: pal.visor,
      backpackColor: pal.pack,
      skinColor: '#111827',
      isBoss: e.kind === 'boss',
      isHeavy: e.kind === 'heavy',
      isSniper: e.kind === 'sniper',
      weaponDraw: () => {
        if (e.kind === 'boss') {
          // Twin heavy autocannon
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(8, -9, 34, 6);
          ctx.fillRect(8, 3, 34, 6);
          ctx.fillStyle = '#F97316';
          ctx.fillRect(36, -8, 6, 4);
          ctx.fillRect(36, 4, 6, 4);
        } else if (e.kind === 'sniper') {
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(6, -2, 28, 4);
          ctx.fillStyle = '#475569';
          ctx.fillRect(10, -3, 9, 6);
        } else if (e.kind === 'heavy') {
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(7, -3.5, 25, 7);
        } else {
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(6, -2.2, 19, 4.4);
        }
      },
    });

    ctx.restore();

    // Boss nameplate or wounded enemy health bar
    if (e.hp < e.maxHp || e.kind === 'boss') {
      const bw = e.kind === 'boss' ? 76 : 34;
      const bh = e.kind === 'boss' ? 7 : 4;
      const bx = -bw / 2;
      const by = -e.radius - 13;
      if (e.kind === 'boss') {
        ctx.fillStyle = '#FDBA74';
        ctx.font = '700 10px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('BOS KOMANDAN', 0, by - 4);
      }
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = e.kind === 'boss' ? '#F97316' : '#EF4444';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }

    ctx.restore();
  }

  private drawMinimap(ctx: CanvasRenderingContext2D, viewW: number, viewH: number) {
    if (viewW < 640) return;
    const mapW = 160;
    const mapH = 109;
    const mx = viewW - mapW - 18;
    const my = viewH - mapH - 18;
    const sx = mapW / WORLD_W;
    const sy = mapH / WORLD_H;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 20, 0.78)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(mx, my, mapW, mapH, 8);
    ctx.fill();
    ctx.stroke();

    // Obstacles
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    for (const obs of this.obstacles) {
      ctx.fillRect(mx + obs.x * sx, my + obs.y * sy, Math.max(2, obs.w * sx), Math.max(2, obs.h * sy));
    }

    // Pickups
    for (const p of this.pickups) {
      ctx.fillStyle = p.kind === 'medkit' ? '#34D399' : '#FBBF24';
      ctx.fillRect(mx + p.x * sx - 1.5, my + p.y * sy - 1.5, 3, 3);
    }

    // Enemies
    for (const e of this.enemies) {
      ctx.fillStyle = e.kind === 'boss' ? '#F97316' : '#EF4444';
      const r = e.kind === 'boss' ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(mx + e.x * sx, my + e.y * sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(mx + this.player.x * sx, my + this.player.y * sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawCrosshair(ctx: CanvasRenderingContext2D) {
    const x = this.mouseScreenX;
    const y = this.mouseScreenY;
    const st = this.weaponStates[this.activeWeaponId];
    const cfg = WEAPONS[this.activeWeaponId];

    ctx.save();
    ctx.translate(x, y);

    if (st.isReloading) {
      const prog = Math.min(1, st.reloadElapsedMs / cfg.reloadTimeMs);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
    } else {
      const gap = 5 + this.player.recoilOffset * 1.1;
      const len = 7;
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-gap - len, 0);
      ctx.lineTo(-gap, 0);
      ctx.moveTo(gap, 0);
      ctx.lineTo(gap + len, 0);
      ctx.moveTo(0, -gap - len);
      ctx.lineTo(0, -gap);
      ctx.moveTo(0, gap);
      ctx.lineTo(0, gap + len);
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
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
      waveAnnouncement: this.waveAnnouncement,
    };
  }

  private emitHud() {
    this.callbacks.onHudUpdate(this.buildHudSnapshot());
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
    else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      this.triggerDash();
    }
  }

  private onKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private onMouseMove(e: MouseEvent) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
  }

  private onMouseDown(e: MouseEvent) {
    if (e.button !== 0 || !this.running || this.paused) return;
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    this.mouseDown = true;
    this.semiAutoReleased = true;
  }

  private onMouseUp(e: MouseEvent) {
    if (e.button === 0) {
      this.mouseDown = false;
      this.semiAutoReleased = true;
    }
  }

  private onWheel(e: WheelEvent) {
    if (!this.running || this.paused) return;
    const order: WeaponId[] = ['rifle', 'shotgun', 'smg', 'sniper', 'launcher'];
    const idx = order.indexOf(this.activeWeaponId);
    const nextIdx = e.deltaY > 0 ? (idx + 1) % order.length : (idx - 1 + order.length) % order.length;
    this.switchWeapon(order[nextIdx]);
  }
}
