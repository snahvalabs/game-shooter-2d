import { CostumeProgress, Difficulty, GameSettings, HighScoreRecord, HudSnapshot, WeaponId } from './types';

const STORAGE_KEY = 'medan_tembak_records_v1';
const SETTINGS_KEY = 'medan_tembak_settings_v1';
const COSTUME_KEY = 'medan_tembak_costumes_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  sensitivity: 1.0,
  defaultCamera: 'fps',
  touchControls: 'auto',
  graphicsQuality: 'high',
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      sensitivity:
        typeof parsed.sensitivity === 'number' && parsed.sensitivity >= 0.4 && parsed.sensitivity <= 2.2
          ? parsed.sensitivity
          : DEFAULT_SETTINGS.sensitivity,
      defaultCamera:
        parsed.defaultCamera === 'fps' || parsed.defaultCamera === 'tps'
          ? parsed.defaultCamera
          : DEFAULT_SETTINGS.defaultCamera,
      touchControls:
        parsed.touchControls === 'auto' || parsed.touchControls === 'on' || parsed.touchControls === 'off'
          ? parsed.touchControls
          : DEFAULT_SETTINGS.touchControls,
      graphicsQuality:
        parsed.graphicsQuality === 'high' || parsed.graphicsQuality === 'balanced'
          ? parsed.graphicsQuality
          : DEFAULT_SETTINGS.graphicsQuality,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export const DEFAULT_COSTUME_PROGRESS: CostumeProgress = {
  coins: 200,
  unlockedIds: ['standard'],
  equippedId: 'standard',
};

export function loadCostumeProgress(): CostumeProgress {
  try {
    const raw = localStorage.getItem(COSTUME_KEY);
    if (!raw) return { ...DEFAULT_COSTUME_PROGRESS, unlockedIds: ['standard'] };
    const parsed = JSON.parse(raw) as Partial<CostumeProgress>;
    const unlocked = Array.isArray(parsed.unlockedIds)
      ? Array.from(new Set(['standard', ...parsed.unlockedIds.filter((x): x is string => typeof x === 'string')]))
      : ['standard'];
    const equippedId =
      typeof parsed.equippedId === 'string' && unlocked.includes(parsed.equippedId)
        ? parsed.equippedId
        : 'standard';
    return {
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : 200,
      unlockedIds: unlocked,
      equippedId,
    };
  } catch {
    return { ...DEFAULT_COSTUME_PROGRESS, unlockedIds: ['standard'] };
  }
}

export function saveCostumeProgress(progress: CostumeProgress) {
  try {
    localStorage.setItem(COSTUME_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}

export function calculateMatchCoins(snapshot: HudSnapshot): number {
  if (snapshot.kills === 0 && snapshot.score === 0) return 25;
  return Math.max(30, Math.round(snapshot.score / 25) + snapshot.kills * 6 + snapshot.wave * 15);
}

export function loadHighScores(): HighScoreRecord {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { highScore: 0, bestWave: 1 };
    const parsed = JSON.parse(raw) as Partial<HighScoreRecord>;
    return {
      highScore: typeof parsed.highScore === 'number' ? parsed.highScore : 0,
      bestWave: typeof parsed.bestWave === 'number' ? parsed.bestWave : 1,
    };
  } catch {
    return { highScore: 0, bestWave: 1 };
  }
}

export function saveHighScores(snapshot: HudSnapshot) {
  try {
    const current = loadHighScores();
    const updated: HighScoreRecord = {
      highScore: Math.max(current.highScore, snapshot.highScore),
      bestWave: Math.max(current.bestWave, snapshot.bestWave),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export const DIFFICULTY_OPTIONS: Array<{
  id: Difficulty;
  label: string;
  hint: string;
}> = [
  { id: 'casual', label: 'Santai', hint: 'Musuh lebih ringan · Perisai awal 50' },
  { id: 'normal', label: 'Normal', hint: 'Pertempuran seimbang · Standar taktis' },
  { id: 'extreme', label: 'Ekstrem', hint: 'Gelombang cepat · Musuh lebih agresif' },
];

export function formatWeaponStatLabel(weaponId: WeaponId): string {
  switch (weaponId) {
    case 'rifle':
      return 'Otomatis';
    case 'shotgun':
      return '7 Pelet';
    case 'smg':
      return 'Cepat';
    case 'sniper':
      return 'Tembus 3x';
    case 'launcher':
      return 'Ledakan Area';
  }
}
