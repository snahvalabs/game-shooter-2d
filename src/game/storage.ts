import { Difficulty, HighScoreRecord, HudSnapshot, WeaponId } from './types';

const STORAGE_KEY = 'medan_tembak_records_v1';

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
