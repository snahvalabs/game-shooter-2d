import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CostumeShopModal } from './components/CostumeShopModal';
import { GameHud } from './components/GameHud';
import { GameOverModal } from './components/GameOverModal';
import { MainMenu } from './components/MainMenu';
import { MobileTouchControls } from './components/MobileTouchControls';
import { PauseModal } from './components/PauseModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { tacticalAudio } from './game/audio';
import { CostumeConfig } from './game/costumes';
import {
  calculateMatchCoins,
  loadCostumeProgress,
  loadHighScores,
  loadSettings,
  saveCostumeProgress,
  saveHighScores,
  saveSettings,
} from './game/storage';
import { CameraMode, FieldShooter3DEngine, RadarBlip } from './game/three/FieldShooter3DEngine';
import {
  CostumeProgress,
  Difficulty,
  GameSettings,
  GameState,
  HighScoreRecord,
  HudSnapshot,
  WeaponId,
} from './game/types';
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
    isAiming: false,
    adsProgress: 0,
    waveAnnouncement: null,
  };
}

function detectTouchCapability(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth < 768
  );
}

export default function App() {
  const [records, setRecords] = useState<HighScoreRecord>(() => loadHighScores());
  const [settings, setSettings] = useState<GameSettings>(() => {
    const loaded = loadSettings();
    tacticalAudio.setMuted(loaded.muted);
    return loaded;
  });
  const [costumeProgress, setCostumeProgress] = useState<CostumeProgress>(() => loadCostumeProgress());
  const [showSettings, setShowSettings] = useState(false);
  const [showCostumeShop, setShowCostumeShop] = useState(false);

  const [gameState, setGameState] = useState<GameState>('TITLE_SCREEN');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('rifle');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [pointerLocked, setPointerLocked] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>(() => loadSettings().defaultCamera);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchCapability());

  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud(loadHighScores(), 'rifle'));
  const [radar, setRadar] = useState<{ x: number; z: number; yaw: number; blips: RadarBlip[] }>({
    x: 0,
    z: 6,
    yaw: 0,
    blips: [],
  });
  const [gameOverSummary, setGameOverSummary] = useState<HudSnapshot | null>(null);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FieldShooter3DEngine | null>(null);
  const previousBestRef = useRef<number>(records.highScore);
  const equippedCostumeRef = useRef<string>(costumeProgress.equippedId);
  equippedCostumeRef.current = costumeProgress.equippedId;

  useEffect(() => {
    const updateTouchCap = () => setIsTouchDevice(detectTouchCapability());
    window.addEventListener('resize', updateTouchCap);
    window.addEventListener('orientationchange', updateTouchCap);
    return () => {
      window.removeEventListener('resize', updateTouchCap);
      window.removeEventListener('orientationchange', updateTouchCap);
    };
  }, []);

  const touchActive = useMemo(() => {
    if (settings.touchControls === 'on') return true;
    if (settings.touchControls === 'off') return false;
    return isTouchDevice;
  }, [settings.touchControls, isTouchDevice]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    tacticalAudio.setMuted(next.muted);
    engineRef.current?.applySettings(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveSettings(next);
      tacticalAudio.setMuted(next.muted);
      return next;
    });
  }, []);

  const handleBuyOrEquipCostume = useCallback((costume: CostumeConfig) => {
    setCostumeProgress((prev) => {
      const alreadyUnlocked = prev.unlockedIds.includes(costume.id);
      if (alreadyUnlocked) {
        const next: CostumeProgress = { ...prev, equippedId: costume.id };
        saveCostumeProgress(next);
        engineRef.current?.applyCostume(costume.id);
        tacticalAudio.playPickup('shield');
        return next;
      }
      if (prev.coins < costume.price) return prev;
      const next: CostumeProgress = {
        coins: prev.coins - costume.price,
        unlockedIds: [...prev.unlockedIds, costume.id],
        equippedId: costume.id,
      };
      saveCostumeProgress(next);
      engineRef.current?.applyCostume(costume.id);
      tacticalAudio.playPickup('overdrive');
      return next;
    });
  }, []);

  const isInArena = gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'GAME_OVER';

  // Initialize and clean up the 3D WebGL engine inside dedicated mountRef
  useEffect(() => {
    if (!isInArena) {
      if (engineRef.current) {
        engineRef.current.destroy();
        engineRef.current = null;
      }
      return;
    }

    if (!mountRef.current || engineRef.current) return;

    const latestRecords = loadHighScores();
    previousBestRef.current = latestRecords.highScore;

    const engine = new FieldShooter3DEngine(
      mountRef.current,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onGameOver: (finalSnap) => {
          saveHighScores(finalSnap);
          const updatedRecords = loadHighScores();
          setRecords(updatedRecords);

          const coinsGain = calculateMatchCoins(finalSnap);
          setEarnedCoins(coinsGain);
          setCostumeProgress((prev) => {
            const next = { ...prev, coins: prev.coins + coinsGain };
            saveCostumeProgress(next);
            return next;
          });

          setIsNewRecord(finalSnap.score > 0 && finalSnap.score > previousBestRef.current);
          setGameOverSummary(finalSnap);
          setGameState('GAME_OVER');
        },
        onPauseToggle: () => {
          setShowSettings(false);
          setShowCostumeShop(false);
          setGameState((curr) => {
            if (curr === 'PLAYING') return 'PAUSED';
            if (curr === 'PAUSED') return 'PLAYING';
            return curr;
          });
        },
        onPointerLockChange: (locked) => setPointerLocked(locked),
        onCameraModeChange: (mode) => setCameraMode(mode),
        onRadarUpdate: (x, z, yaw, blips) => setRadar({ x, z, yaw, blips }),
      },
      latestRecords
    );

    engine.applySettings(settings);
    engineRef.current = engine;
    engine.startNewGame(difficulty, selectedWeapon, settings.defaultCamera, equippedCostumeRef.current);

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInArena]);

  useEffect(() => {
    if (!engineRef.current) return;
    if (gameState === 'PAUSED' || showSettings || showCostumeShop) {
      engineRef.current.setPaused(true);
    } else if (gameState === 'PLAYING') {
      engineRef.current.setPaused(false);
    }
  }, [gameState, showSettings, showCostumeShop]);

  const handleStartGame = useCallback(() => {
    const latest = loadHighScores();
    previousBestRef.current = latest.highScore;
    setRecords(latest);
    setShowSettings(false);
    setShowCostumeShop(false);
    setGameOverSummary(null);
    setEarnedCoins(0);
    setIsNewRecord(false);
    setPointerLocked(false);
    setCameraMode(settings.defaultCamera);
    setHud(createInitialHud(latest, selectedWeapon));
    setGameState('PLAYING');
  }, [selectedWeapon, settings.defaultCamera]);

  const handlePlayAgain = useCallback(() => {
    const latest = loadHighScores();
    previousBestRef.current = latest.highScore;
    setRecords(latest);
    setShowSettings(false);
    setShowCostumeShop(false);
    setGameOverSummary(null);
    setEarnedCoins(0);
    setIsNewRecord(false);
    setGameState('PLAYING');
    engineRef.current?.applySettings(settings);
    engineRef.current?.startNewGame(
      difficulty,
      selectedWeapon,
      settings.defaultCamera,
      costumeProgress.equippedId
    );
  }, [difficulty, selectedWeapon, settings, costumeProgress.equippedId]);

  const handleSelectWeaponInGame = useCallback((id: WeaponId) => {
    setSelectedWeapon(id);
    engineRef.current?.switchWeapon(id);
  }, []);

  const handleMainMenu = useCallback(() => {
    engineRef.current?.stopGame();
    setShowSettings(false);
    setShowCostumeShop(false);
    setGameOverSummary(null);
    setRecords(loadHighScores());
    setGameState('MAIN_MENU');
  }, []);

  if (gameState === 'TITLE_SCREEN') {
    return (
      <TitleScreen
        records={records}
        onEnterMenu={() => setGameState('MAIN_MENU')}
      />
    );
  }

  if (gameState === 'MAIN_MENU') {
    return (
      <>
        <MainMenu
          selectedWeapon={selectedWeapon}
          onSelectWeapon={setSelectedWeapon}
          difficulty={difficulty}
          onSelectDifficulty={setDifficulty}
          records={records}
          costumeProgress={costumeProgress}
          muted={settings.muted}
          onToggleMute={handleToggleMute}
          onPlay={handleStartGame}
          onOpenSettings={() => setShowSettings(true)}
          onOpenCostumeShop={() => setShowCostumeShop(true)}
          onBackToTitle={() => setGameState('TITLE_SCREEN')}
        />
        {showSettings && (
          <SettingsModal
            settings={settings}
            onChange={handleSettingsChange}
            onClose={() => setShowSettings(false)}
          />
        )}
        {showCostumeShop && (
          <CostumeShopModal
            progress={costumeProgress}
            onBuyOrEquip={handleBuyOrEquipCostume}
            onClose={() => setShowCostumeShop(false)}
          />
        )}
      </>
    );
  }

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0D1510]">
      {/* Dedicated WebGL mount container isolated from React HUD overlays */}
      <div
        ref={mountRef}
        className={`h-full w-full touch-none ${gameState === 'PLAYING' ? 'cursor-crosshair' : 'cursor-default'}`}
      />

      <GameHud
        hud={hud}
        muted={settings.muted}
        pointerLocked={pointerLocked}
        cameraMode={cameraMode}
        touchActive={touchActive}
        radar={radar}
        onToggleMute={handleToggleMute}
        onToggleCameraMode={() => engineRef.current?.toggleCameraMode()}
        onToggleAim={() => engineRef.current?.toggleAim()}
        onPause={() => setGameState((s) => (s === 'PLAYING' ? 'PAUSED' : 'PLAYING'))}
        onSelectWeapon={handleSelectWeaponInGame}
        onReload={() => engineRef.current?.triggerReload()}
      />

      {gameState === 'PLAYING' && touchActive && !showSettings && !showCostumeShop && (
        <MobileTouchControls
          isAiming={hud.isAiming}
          dashReady={hud.dashReadyRatio >= 0.99}
          onMove={(sx, fz) => engineRef.current?.setTouchMove(sx, fz)}
          onLookDelta={(dx, dy) => engineRef.current?.addTouchLookDelta(dx, dy)}
          onFireChange={(firing) => engineRef.current?.setTouchFire(firing)}
          onToggleAim={() => engineRef.current?.toggleAim()}
          onReload={() => engineRef.current?.triggerReload()}
          onDash={() => engineRef.current?.triggerDash()}
        />
      )}

      {gameState === 'PAUSED' && !showSettings && !showCostumeShop && (
        <PauseModal
          activeWeaponId={hud.activeWeaponId}
          onSelectWeapon={handleSelectWeaponInGame}
          onResume={() => setGameState('PLAYING')}
          onOpenSettings={() => setShowSettings(true)}
          onOpenCostumeShop={() => setShowCostumeShop(true)}
          onRestart={handlePlayAgain}
          onMainMenu={handleMainMenu}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showCostumeShop && (
        <CostumeShopModal
          progress={costumeProgress}
          onBuyOrEquip={handleBuyOrEquipCostume}
          onClose={() => setShowCostumeShop(false)}
        />
      )}

      {gameState === 'GAME_OVER' && gameOverSummary && (
        <GameOverModal
          summary={gameOverSummary}
          earnedCoins={earnedCoins}
          isNewRecord={isNewRecord}
          onPlayAgain={handlePlayAgain}
          onMainMenu={handleMainMenu}
        />
      )}
    </div>
  );
}
