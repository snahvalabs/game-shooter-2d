import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal } from './components/GameOverModal';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { tacticalAudio } from './game/audio';
import { FieldShooterEngine } from './game/FieldShooterEngine';
import { loadHighScores, saveHighScores } from './game/storage';
import { Difficulty, GameState, HighScoreRecord, HudSnapshot, WeaponId } from './game/types';
import { WEAPONS } from './game/weapons';

function createInitialHud(records: HighScoreRecord, activeWeaponId: WeaponId): HudSnapshot {
  return {
    hp: 100,
    maxHp: 100,
    shield: 35,
    maxShield: 75,
    score: 0,
    highScore: records.highScore,
    bestWave: records.bestWave,
    wave: 1,
    levelTitle: 'Rekrut Lapangan',
    levelModifierHint: 'Prajurit pengintai ringan · Tembakan lambat',
    bossHp: null,
    bossMaxHp: null,
    enemiesRemaining: 0,
    kills: 0,
    combo: 0,
    maxCombo: 0,
    comboTimerRatio: 0,
    activeWeaponId,
    weapons: {
      rifle: { mag: WEAPONS.rifle.magSize, reserve: WEAPONS.rifle.reserveMax, isReloading: false, reloadElapsedMs: 0 },
      shotgun: { mag: WEAPONS.shotgun.magSize, reserve: WEAPONS.shotgun.reserveMax, isReloading: false, reloadElapsedMs: 0 },
      smg: { mag: WEAPONS.smg.magSize, reserve: WEAPONS.smg.reserveMax, isReloading: false, reloadElapsedMs: 0 },
      sniper: { mag: WEAPONS.sniper.magSize, reserve: WEAPONS.sniper.reserveMax, isReloading: false, reloadElapsedMs: 0 },
      launcher: { mag: WEAPONS.launcher.magSize, reserve: WEAPONS.launcher.reserveMax, isReloading: false, reloadElapsedMs: 0 },
    },
    dashReadyRatio: 1,
    overdriveSeconds: 0,
    accuracyPct: 0,
    waveAnnouncement: null,
  };
}

export default function App() {
  const [records, setRecords] = useState<HighScoreRecord>(() => loadHighScores());
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('rifle');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [muted, setMuted] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud(loadHighScores(), 'rifle'));
  const [gameOverSummary, setGameOverSummary] = useState<HudSnapshot | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FieldShooterEngine | null>(null);
  const previousBestRef = useRef<number>(records.highScore);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      tacticalAudio.setMuted(next);
      return next;
    });
  }, []);

  // Initialize and clean up the 2D canvas engine when entering/leaving arena view
  useEffect(() => {
    if (gameState === 'TITLE_MENU') {
      if (engineRef.current) {
        engineRef.current.destroy();
        engineRef.current = null;
      }
      return;
    }

    if (!canvasRef.current || engineRef.current) return;

    const latestRecords = loadHighScores();
    previousBestRef.current = latestRecords.highScore;

    const engine = new FieldShooterEngine(
      canvasRef.current,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onGameOver: (finalSnap) => {
          saveHighScores(finalSnap);
          const updatedRecords = loadHighScores();
          setRecords(updatedRecords);
          setIsNewRecord(finalSnap.score > 0 && finalSnap.score > previousBestRef.current);
          setGameOverSummary(finalSnap);
          setGameState('GAME_OVER');
        },
        onPauseToggle: () => {
          setGameState((curr) => {
            if (curr === 'PLAYING') return 'PAUSED';
            if (curr === 'PAUSED') return 'PLAYING';
            return curr;
          });
        },
      },
      latestRecords
    );

    engineRef.current = engine;
    engine.startNewGame(difficulty, selectedWeapon);

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Only create/destroy on TITLE_MENU transitions; restart uses startNewGame directly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState === 'TITLE_MENU']);

  // Keep engine pause state synced with React state
  useEffect(() => {
    if (!engineRef.current) return;
    if (gameState === 'PAUSED') {
      engineRef.current.setPaused(true);
    } else if (gameState === 'PLAYING') {
      engineRef.current.setPaused(false);
    }
  }, [gameState]);

  const handleStartGame = useCallback(() => {
    const latest = loadHighScores();
    previousBestRef.current = latest.highScore;
    setRecords(latest);
    setGameOverSummary(null);
    setIsNewRecord(false);
    setHud(createInitialHud(latest, selectedWeapon));
    setGameState('PLAYING');
  }, [selectedWeapon]);

  const handlePlayAgain = useCallback(() => {
    const latest = loadHighScores();
    previousBestRef.current = latest.highScore;
    setRecords(latest);
    setGameOverSummary(null);
    setIsNewRecord(false);
    setGameState('PLAYING');
    engineRef.current?.startNewGame(difficulty, selectedWeapon);
  }, [difficulty, selectedWeapon]);

  const handleSelectWeaponInGame = useCallback((id: WeaponId) => {
    setSelectedWeapon(id);
    if (!engineRef.current) return;
    // Allow switching even while paused by temporarily unpausing switch or updating state
    if (gameState === 'PAUSED') {
      engineRef.current.setPaused(false);
      engineRef.current.switchWeapon(id);
      engineRef.current.setPaused(true);
    } else {
      engineRef.current.switchWeapon(id);
    }
  }, [gameState]);

  const handleMainMenu = useCallback(() => {
    engineRef.current?.stopGame();
    setGameOverSummary(null);
    setRecords(loadHighScores());
    setGameState('TITLE_MENU');
  }, []);

  if (gameState === 'TITLE_MENU') {
    return (
      <TitleScreen
        selectedWeapon={selectedWeapon}
        onSelectWeapon={setSelectedWeapon}
        difficulty={difficulty}
        onSelectDifficulty={setDifficulty}
        records={records}
        muted={muted}
        onToggleMute={handleToggleMute}
        onStartGame={handleStartGame}
      />
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0D1510]">
      <canvas
        ref={canvasRef}
        className={`block h-full w-full ${gameState === 'PLAYING' ? 'cursor-none' : 'cursor-default'}`}
      />

      <GameHud
        hud={hud}
        muted={muted}
        onToggleMute={handleToggleMute}
        onPause={() => setGameState((s) => (s === 'PLAYING' ? 'PAUSED' : 'PLAYING'))}
        onSelectWeapon={handleSelectWeaponInGame}
        onReload={() => engineRef.current?.triggerReload()}
      />

      {gameState === 'PAUSED' && (
        <PauseModal
          activeWeaponId={hud.activeWeaponId}
          onSelectWeapon={handleSelectWeaponInGame}
          onResume={() => setGameState('PLAYING')}
          onRestart={handlePlayAgain}
          onMainMenu={handleMainMenu}
        />
      )}

      {gameState === 'GAME_OVER' && gameOverSummary && (
        <GameOverModal
          summary={gameOverSummary}
          isNewRecord={isNewRecord}
          onPlayAgain={handlePlayAgain}
          onMainMenu={handleMainMenu}
        />
      )}
    </div>
  );
}
