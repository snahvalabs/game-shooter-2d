import { Difficulty, EnemyKind } from './types';

export interface LevelProfile {
  level: number;
  title: string;
  hint: string;
  isBossLevel: boolean;
  enemyHpMult: number;
  enemySpeedMult: number;
  enemyFireRateMult: number; // < 1 means faster enemy shooting
  enemyBulletSpeedMult: number;
  enemyDamageMult: number;
  enemyCount: number;
  weights: {
    scout: number;
    rusher: number;
    heavy: number;
    sniper: number;
  };
}

export function getLevelProfile(level: number, difficulty: Difficulty): LevelProfile {
  const diffCount = difficulty === 'casual' ? 0.8 : difficulty === 'normal' ? 1 : 1.25;
  const diffHp = difficulty === 'casual' ? 0.8 : difficulty === 'normal' ? 1 : 1.25;
  const diffSpeed = difficulty === 'casual' ? 0.92 : difficulty === 'normal' ? 1 : 1.1;
  const diffDmg = difficulty === 'casual' ? 0.78 : difficulty === 'normal' ? 1 : 1.25;

  const isBossLevel = level % 10 === 0;

  let title = 'Pertempuran Elit';
  let hint = 'Pasukan campuran agresif';
  let weights = { scout: 0.25, rusher: 0.32, heavy: 0.23, sniper: 0.2 };

  if (isBossLevel) {
    title = 'Bos Komandan';
    hint = 'Bos Komandan Lapis Baja tiba dengan pengawal penuh!';
    weights = { scout: 0.2, rusher: 0.35, heavy: 0.25, sniper: 0.2 };
  } else if (level === 1) {
    title = 'Rekrut Lapangan';
    hint = 'Prajurit pengintai ringan · Tembakan lambat';
    weights = { scout: 0.8, rusher: 0.2, heavy: 0, sniper: 0 };
  } else if (level === 2) {
    title = 'Patroli Cepat';
    hint = 'Penyerbu jarak dekat mulai mengepung';
    weights = { scout: 0.55, rusher: 0.45, heavy: 0, sniper: 0 };
  } else if (level === 3) {
    title = 'Skuadron Lapis Baja';
    hint = 'Tentara Lapis Baja bertembakan burst muncul';
    weights = { scout: 0.4, rusher: 0.35, heavy: 0.25, sniper: 0 };
  } else if (level === 4) {
    title = 'Pengintai Jitu';
    hint = 'Penembak Jitu berlaser mulai membidik dari jauh';
    weights = { scout: 0.35, rusher: 0.3, heavy: 0.2, sniper: 0.15 };
  } else if (level === 5) {
    title = 'Serbuan Kilat';
    hint = 'Gelombang penyerbu cepat & tembakan lebih rapat';
    weights = { scout: 0.2, rusher: 0.5, heavy: 0.18, sniper: 0.12 };
  } else if (level === 6) {
    title = 'Pertahanan Berat';
    hint = 'Dominasi tentara lapis baja & dukungan sniper';
    weights = { scout: 0.2, rusher: 0.25, heavy: 0.38, sniper: 0.17 };
  } else if (level === 7) {
    title = 'Bidik Mematikan';
    hint = 'Banyak penembak jitu · Manfaatkan dinding pelindung';
    weights = { scout: 0.2, rusher: 0.28, heavy: 0.22, sniper: 0.3 };
  } else if (level === 8) {
    title = 'Zona Bahaya';
    hint = 'Kecepatan musuh & proyektil meningkat tajam';
    weights = { scout: 0.18, rusher: 0.34, heavy: 0.26, sniper: 0.22 };
  } else if (level === 9) {
    title = 'Garda Depan';
    hint = 'Ujian terakhir sebelum Bos Level 10!';
    weights = { scout: 0.14, rusher: 0.34, heavy: 0.28, sniper: 0.24 };
  } else {
    const tier = Math.floor(level / 10);
    title = `Operasi Tier ${tier + 1}`;
    hint = `Musuh elit +${Math.round((level - 1) * 12)}% ketahanan & kecepatan`;
    weights = { scout: 0.15, rusher: 0.33, heavy: 0.28, sniper: 0.24 };
  }

  // Distinct scaling curve per level
  const enemyHpMult = (0.85 + (level - 1) * 0.12) * diffHp;
  const enemySpeedMult = Math.min(1.55, 0.9 + (level - 1) * 0.045) * diffSpeed;
  const enemyFireRateMult = Math.max(0.55, 1.12 - (level - 1) * 0.045);
  const enemyBulletSpeedMult = Math.min(1.45, 0.92 + (level - 1) * 0.035);
  const enemyDamageMult = (0.9 + (level - 1) * 0.05) * diffDmg;
  const enemyCount = Math.max(
    5,
    Math.round((isBossLevel ? 5 + level * 1.4 : 6 + level * 2.6) * diffCount)
  );

  return {
    level,
    title,
    hint,
    isBossLevel,
    enemyHpMult,
    enemySpeedMult,
    enemyFireRateMult,
    enemyBulletSpeedMult,
    enemyDamageMult,
    enemyCount,
    weights,
  };
}

export function pickEnemyKindForLevel(profile: LevelProfile): EnemyKind {
  const { scout, rusher, heavy } = profile.weights;
  const r = Math.random();
  if (r < scout) return 'scout';
  if (r < scout + rusher) return 'rusher';
  if (r < scout + rusher + heavy) return 'heavy';
  return 'sniper';
}
