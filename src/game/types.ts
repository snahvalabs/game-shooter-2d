export type GameState = 'TITLE_SCREEN' | 'MAIN_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Difficulty = 'casual' | 'normal' | 'extreme';

export type WeaponId = 'rifle' | 'shotgun' | 'smg' | 'sniper' | 'launcher';

export interface WeaponConfig {
  id: WeaponId;
  slot: number;
  name: string;
  category: string;
  summary: string;
  damage: number;
  fireRateMs: number;
  reloadTimeMs: number;
  magSize: number;
  reserveMax: number;
  bulletSpeed: number;
  spreadRad: number;
  pellets: number;
  pierce: number;
  splashRadius: number;
  knockback: number;
  moveSpeedMult: number;
  rangePx: number;
  autoFire: boolean;
  tracerColor: string;
  muzzleColor: string;
  recoilKick: number;
  stats: {
    power: number; // 1-100
    rate: number; // 1-100
    accuracy: number; // 1-100
    mobility: number; // 1-100
  };
}

export interface WeaponRuntimeState {
  mag: number;
  reserve: number;
  isReloading: boolean;
  reloadElapsedMs: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  score: number;
  highScore: number;
  bestWave: number;
  wave: number;
  levelTitle: string;
  levelModifierHint: string;
  bossHp: number | null;
  bossMaxHp: number | null;
  enemiesRemaining: number;
  kills: number;
  combo: number;
  maxCombo: number;
  comboTimerRatio: number;
  activeWeaponId: WeaponId;
  weapons: Record<WeaponId, WeaponRuntimeState>;
  dashReadyRatio: number;
  overdriveSeconds: number;
  accuracyPct: number;
  isAiming: boolean;
  adsProgress: number;
  waveAnnouncement: string | null;
}

export type ObstacleKind = 'sandbag' | 'crate' | 'concrete' | 'barrel';

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  destructible: boolean;
  hitFlash: number;
}

export type PickupKind = 'medkit' | 'ammo' | 'shield' | 'overdrive';

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  radius: number;
  lifeMs: number;
  bobPhase: number;
}

export type EnemyKind = 'scout' | 'rusher' | 'heavy' | 'sniper' | 'boss';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  walkPhase: number;
  hp: number;
  maxHp: number;
  speed: number;
  fireCooldownMs: number;
  burstLeft: number;
  burstTimerMs: number;
  sniperChargeMs: number;
  hitFlash: number;
  scoreValue: number;
  strafeDir: number;
  strafeTimerMs: number;
}

export interface Bullet {
  id: number;
  fromPlayer: boolean;
  weaponId?: WeaponId;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  knockback: number;
  pierceLeft: number;
  splashRadius: number;
  distanceLeft: number;
  color: string;
  hitIds: Set<number>;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  lifeMs: number;
  maxLifeMs: number;
  drag: number;
}

export interface ShellCasing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  color: string;
  lifeMs: number;
  maxLifeMs: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  lifeMs: number;
  maxLifeMs: number;
  scale: number;
}

export interface HighScoreRecord {
  highScore: number;
  bestWave: number;
}

export type TouchControlsMode = 'auto' | 'on' | 'off';
export type GraphicsQuality = 'high' | 'balanced';

export interface GameSettings {
  muted: boolean;
  sensitivity: number;
  defaultCamera: 'fps' | 'tps';
  touchControls: TouchControlsMode;
  graphicsQuality: GraphicsQuality;
}

export interface CostumeProgress {
  coins: number;
  unlockedIds: string[];
  equippedId: string;
}
