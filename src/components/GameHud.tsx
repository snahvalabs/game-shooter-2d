import { Crosshair, Eye, Pause, Volume2, VolumeX } from 'lucide-react';
import { CameraMode, RadarBlip } from '../game/three/FieldShooter3DEngine';
import { ARENA_HALF_D, ARENA_HALF_W } from '../game/three/fieldEnvironment';
import { HudSnapshot, WeaponId } from '../game/types';
import { WEAPON_LIST, WEAPONS } from '../game/weapons';
import { WeaponIcon } from './WeaponIcon';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  pointerLocked: boolean;
  cameraMode: CameraMode;
  touchActive: boolean;
  radar: { x: number; z: number; yaw: number; blips: RadarBlip[] };
  onToggleMute: () => void;
  onToggleCameraMode: () => void;
  onToggleAim: () => void;
  onPause: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onReload: () => void;
}

export function GameHud({
  hud,
  muted,
  pointerLocked,
  cameraMode,
  touchActive,
  radar,
  onToggleMute,
  onToggleCameraMode,
  onToggleAim,
  onPause,
  onSelectWeapon,
  onReload,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const shieldPct = Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100));
  const hpStatus = hud.hp <= 30 ? 'KRITIS' : hud.hp <= 60 ? 'WASPADA' : 'AMAN';
  const hpBarColor = hud.hp <= 30 ? 'bg-red-500' : hud.hp <= 60 ? 'bg-amber-400' : 'bg-emerald-500';

  const activeCfg = WEAPONS[hud.activeWeaponId];
  const activeState = hud.weapons[hud.activeWeaponId];
  const reloadRatio = activeState.isReloading
    ? Math.min(1, activeState.reloadElapsedMs / activeCfg.reloadTimeMs)
    : 0;

  const isSniperScoped =
    hud.activeWeaponId === 'sniper' && cameraMode === 'fps' && hud.adsProgress > 0.78 && !activeState.isReloading;

  const reticleGap = 7 - hud.adsProgress * 3.6;
  const reticleLen = 7 - hud.adsProgress * 2.0;
  const prongOpacity = cameraMode === 'fps' ? Math.max(0.24, 0.72 - hud.adsProgress * 0.48) : 0.75;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-5">
      {/* Sniper Mil-Dot Scope Overlay with Transparent Center Aim Point */}
      {isSniperScoped && (
        <div
          className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at center, transparent 0%, transparent 29%, rgba(5,10,8,0.86) 31%, rgba(3,7,6,0.94) 100%)',
          }}
        >
          <svg
            viewBox="0 0 400 400"
            className="h-[72vmin] w-[72vmin] max-h-[620px] max-w-[620px]"
            aria-hidden="true"
          >
            <circle cx="200" cy="200" r="176" fill="none" stroke="#0b1310" strokeWidth="12" />
            <circle cx="200" cy="200" r="169" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />

            {/* Semi-transparent fine crosshairs leaving center open */}
            <line x1="34" y1="200" x2="192" y2="200" stroke="rgba(248,250,252,0.45)" strokeWidth="1.2" />
            <line x1="208" y1="200" x2="366" y2="200" stroke="rgba(248,250,252,0.45)" strokeWidth="1.2" />
            <line x1="200" y1="34" x2="200" y2="192" stroke="rgba(248,250,252,0.45)" strokeWidth="1.2" />
            <line x1="200" y1="208" x2="200" y2="366" stroke="rgba(248,250,252,0.45)" strokeWidth="1.2" />

            {/* Outer stadia bars */}
            <line x1="34" y1="200" x2="92" y2="200" stroke="rgba(9,13,12,0.8)" strokeWidth="4" />
            <line x1="308" y1="200" x2="366" y2="200" stroke="rgba(9,13,12,0.8)" strokeWidth="4" />
            <line x1="200" y1="308" x2="200" y2="366" stroke="rgba(9,13,12,0.8)" strokeWidth="4" />

            {/* Mil-Dot rangefinder ticks */}
            {[-4, -3, -2, -1, 1, 2, 3, 4].map((step) => (
              <g key={step}>
                <circle cx={200 + step * 22} cy="200" r="1.5" fill="rgba(248,250,252,0.5)" />
                <circle cx="200" cy={200 + step * 22} r="1.5" fill="rgba(248,250,252,0.5)" />
              </g>
            ))}

            {/* Hollow transparent aiming ring + faint translucent pinpoint so enemy remains clear */}
            <circle cx="200" cy="200" r="5.5" fill="none" stroke="rgba(245,158,11,0.62)" strokeWidth="1.3" />
            <circle cx="200" cy="200" r="1.2" fill="rgba(245,158,11,0.34)" />
          </svg>
        </div>
      )}

      {/* Transparent Center Aim Reticle */}
      {!isSniperScoped && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          {activeState.isReloading ? (
            <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
              <circle cx="18" cy="18" r="13" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2.2" />
              <circle
                cx="18"
                cy="18"
                r="13"
                fill="none"
                stroke="rgba(245,158,11,0.8)"
                strokeWidth="2.2"
                strokeDasharray={2 * Math.PI * 13}
                strokeDashoffset={2 * Math.PI * 13 * (1 - reloadRatio)}
                transform="rotate(-90 18 18)"
              />
            </svg>
          ) : (
            <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
              <g stroke="#F8FAFC" strokeWidth="1.6" strokeLinecap="round" opacity={prongOpacity}>
                <line x1={16 - reticleGap - reticleLen} y1="16" x2={16 - reticleGap} y2="16" />
                <line x1={16 + reticleGap} y1="16" x2={16 + reticleGap + reticleLen} y2="16" />
                <line x1="16" y1={16 - reticleGap - reticleLen} x2="16" y2={16 - reticleGap} />
                <line x1="16" y1={16 + reticleGap} x2="16" y2={16 + reticleGap + reticleLen} />
              </g>
              {/* Hollow transparent aiming ring + semi-transparent center dot */}
              <circle
                cx="16"
                cy="16"
                r={hud.adsProgress > 0.5 ? 3.2 : 2.6}
                fill="none"
                stroke="rgba(245, 158, 11, 0.58)"
                strokeWidth="1.3"
              />
              <circle cx="16" cy="16" r="0.9" fill="rgba(255, 255, 255, 0.35)" />
            </svg>
          )}
        </div>
      )}

      {/* Top Row: Responsive Vital Meters, Boss/Level Banner & Score */}
      <div className="relative z-10 flex items-start justify-between gap-2 sm:gap-4">
        {/* Top Left: HP, Shield, Dash */}
        <div className="w-40 rounded-lg border border-white/15 bg-[#111916]/88 p-2 sm:w-64 sm:p-3">
          <div className="flex items-center justify-between text-[11px] sm:text-xs">
            <span className="font-semibold text-slate-200">HP</span>
            <span className="font-mono-nums text-slate-100">
              {hud.hp}/{hud.maxHp} <span className="hidden sm:inline">· {hpStatus}</span>
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-slate-800 sm:mt-1.5 sm:h-2">
            <div className={`h-full transition-all duration-150 ${hpBarColor}`} style={{ width: `${hpPct}%` }} />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[11px] sm:mt-2.5 sm:text-xs">
            <span className="text-slate-300">Perisai</span>
            <span className="font-mono-nums text-sky-300">
              {hud.shield}/{hud.maxShield}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-slate-800">
            <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${shieldPct}%` }} />
          </div>

          <div className="mt-1.5 flex items-center justify-between border-t border-white/10 pt-1.5 text-[10px] sm:mt-2.5 sm:pt-2 sm:text-xs">
            <span className="text-slate-300">
              Dash:{' '}
              <strong className={hud.dashReadyRatio >= 0.99 ? 'text-amber-400' : 'text-slate-400'}>
                {hud.dashReadyRatio >= 0.99 ? 'SIAP' : `${Math.round(hud.dashReadyRatio * 100)}%`}
              </strong>
            </span>
            {hud.overdriveSeconds > 0 && (
              <span className="font-mono-nums font-bold text-rose-400">
                2X · {hud.overdriveSeconds}d
              </span>
            )}
          </div>
        </div>

        {/* Center Desktop Boss / Wave Status */}
        <div className="hidden md:flex flex-col items-center gap-2">
          {hud.bossHp !== null && hud.bossMaxHp !== null && (
            <div className="w-80 rounded-lg border border-orange-500/50 bg-[#111916]/92 px-4 py-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display text-sm font-bold tracking-wide text-orange-400">
                  BOS KOMANDAN · LEVEL {hud.wave}
                </span>
                <span className="font-mono-nums text-slate-200">
                  {hud.bossHp} / {hud.bossMaxHp}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-slate-800">
                <div
                  className="h-full bg-orange-500 transition-all duration-100"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {hud.waveAnnouncement && (
            <div className="rounded-lg border border-amber-400/40 bg-[#111916]/92 px-5 py-2.5 text-center">
              <div className="font-display text-2xl font-extrabold tracking-wide text-amber-400">
                {hud.waveAnnouncement}
              </div>
              <div className="mt-0.5 text-xs text-slate-300">{hud.levelModifierHint}</div>
            </div>
          )}
        </div>

        {/* Top Right: Level, Score, Controls */}
        <div className="flex items-start gap-1.5 sm:gap-2.5">
          <div className="rounded-lg border border-white/15 bg-[#111916]/88 px-2.5 py-1.5 text-right sm:px-4 sm:py-2.5">
            <div className="flex items-center justify-end gap-1.5 text-[10px] text-slate-300 font-mono-nums sm:gap-2 sm:text-xs">
              <span>Lv {hud.wave}</span>
              <span className="hidden sm:inline">· {hud.levelTitle}</span>
              <span aria-hidden="true">·</span>
              <span>Musuh {hud.enemiesRemaining}</span>
            </div>
            <div className="mt-0.5 font-display text-lg font-extrabold leading-none text-white font-mono-nums sm:text-2xl">
              {hud.score.toLocaleString('id-ID')}
            </div>
            <div className="mt-0.5 flex items-center justify-end gap-2 text-[10px] font-mono-nums sm:mt-1 sm:text-xs">
              {hud.combo > 1 ? (
                <span className="font-bold text-amber-400">Combo x{hud.combo}</span>
              ) : (
                <span className="text-slate-400">Rekor {hud.highScore.toLocaleString('id-ID')}</span>
              )}
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={onPause}
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#111916]/92 px-2.5 py-1 text-xs font-semibold text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer sm:min-h-0 sm:px-3 sm:py-1.5"
              title="Jeda (Esc / P)"
            >
              <Pause className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Jeda</span>
            </button>
            {!touchActive && (
              <button
                type="button"
                onClick={onToggleAim}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  hud.isAiming
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-white/15 bg-[#111916]/92 text-slate-200 hover:bg-slate-800'
                }`}
                title="Membidik ADS (Klik Kanan / F)"
              >
                <Crosshair className="h-3.5 w-3.5 text-amber-400" />
                <span>{hud.isAiming ? 'Bidik: ON' : 'Bidik (F)'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleCameraMode}
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#111916]/92 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer sm:min-h-0 sm:px-3 sm:py-1.5"
              title="Ganti Kamera (V)"
            >
              <Eye className="h-3.5 w-3.5 text-amber-400" />
              <span>{cameraMode === 'fps' ? 'FPS' : 'TPS'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#111916]/92 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              title="Suara"
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-amber-400" />
              )}
              <span>{muted ? 'Bisu' : 'Suara'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Boss HP / Wave Announcement Strip */}
      <div className="relative z-10 mt-1 flex flex-col items-center gap-1.5 md:hidden">
        {hud.bossHp !== null && hud.bossMaxHp !== null && (
          <div className="w-64 rounded-lg border border-orange-500/50 bg-[#111916]/90 px-3 py-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-display font-bold text-orange-400">BOS KOMANDAN</span>
              <span className="font-mono-nums text-slate-200">
                {hud.bossHp} / {hud.bossMaxHp}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-slate-800">
              <div
                className="h-full bg-orange-500"
                style={{ width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%` }}
              />
            </div>
          </div>
        )}
        {hud.waveAnnouncement && (
          <div className="rounded-lg border border-amber-400/40 bg-[#111916]/92 px-4 py-1.5 text-center">
            <div className="font-display text-lg font-extrabold text-amber-400">{hud.waveAnnouncement}</div>
          </div>
        )}
      </div>

      <div className="flex-1" />

      {/* Bottom Row: Responsive Weapon Dock & Tactical Radar */}
      <div className="relative z-20 flex items-end justify-center">
        <div className="flex flex-col items-center gap-2">
          {!pointerLocked && !touchActive && (
            <div className="hidden sm:block rounded-md border border-white/10 bg-[#111916]/88 px-3 py-1 text-[11px] text-slate-300">
              Klik arena untuk kunci bidikan · Klik Kanan / F membidik · Q/E menoleh · V kamera
            </div>
          )}

          {/* Weapon Switcher Bar (compact on mobile, full cards on desktop) */}
          <div className="pointer-events-auto flex max-w-[96vw] items-center justify-center gap-1 overflow-x-auto rounded-xl border border-white/15 bg-[#111916]/92 p-1.5 sm:gap-2 sm:p-2">
            {WEAPON_LIST.map((w) => {
              const st = hud.weapons[w.id];
              const active = hud.activeWeaponId === w.id;
              const reloadPct = st.isReloading
                ? Math.min(100, Math.round((st.reloadElapsedMs / w.reloadTimeMs) * 100))
                : 0;

              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelectWeapon(w.id)}
                  className={`relative flex min-h-[44px] min-w-[58px] flex-col rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer sm:min-w-[110px] sm:px-3 sm:py-2 ${
                    active
                      ? 'border-amber-400 bg-amber-500/15 text-white'
                      : 'border-white/10 bg-slate-900/70 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 text-[10px] sm:gap-2 sm:text-[11px]">
                    <span className={`font-mono-nums font-bold ${active ? 'text-amber-400' : 'text-slate-400'}`}>
                      {w.slot}
                    </span>
                    <WeaponIcon
                      weaponId={w.id}
                      className={`h-3 w-8 sm:h-4 sm:w-12 ${active ? 'text-amber-300' : 'text-slate-400'}`}
                    />
                  </div>
                  <div className="mt-0.5 hidden text-xs font-semibold whitespace-nowrap truncate sm:block">
                    {w.name}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[10px] font-mono-nums sm:text-[11px]">
                    {st.isReloading ? (
                      <span className="text-amber-300">{reloadPct}%</span>
                    ) : (
                      <span className={st.mag === 0 ? 'text-red-400' : 'text-slate-200'}>
                        {st.mag}
                        <span className="hidden sm:inline"> / {st.reserve}</span>
                      </span>
                    )}
                  </div>
                  {st.isReloading && (
                    <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full bg-amber-400" style={{ width: `${reloadPct}%` }} />
                    </div>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={onReload}
              className="hidden sm:inline-flex ml-1 rounded-lg border border-white/15 bg-slate-800 px-3 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              title="Isi Ulang (R)"
            >
              Reload (R)
            </button>
          </div>
        </div>

        {/* Bottom-Right Tactical Radar (desktop / wide tablet) */}
        <div className="hidden lg:block absolute right-0 bottom-0 rounded-lg border border-white/15 bg-[#111916]/90 p-1.5">
          <TacticalRadar playerX={radar.x} playerZ={radar.z} yaw={radar.yaw} blips={radar.blips} />
        </div>
      </div>
    </div>
  );
}

function TacticalRadar({
  playerX,
  playerZ,
  yaw,
  blips,
}: {
  playerX: number;
  playerZ: number;
  yaw: number;
  blips: RadarBlip[];
}) {
  const w = 138;
  const h = 102;
  const toRx = (wx: number) => ((wx + ARENA_HALF_W) / (ARENA_HALF_W * 2)) * w;
  const toRz = (wz: number) => ((wz + ARENA_HALF_D) / (ARENA_HALF_D * 2)) * h;
  const px = toRx(playerX);
  const pz = toRz(playerZ);
  const deg = (-yaw * 180) / Math.PI;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="block rounded bg-[#0c1410]" aria-hidden="true">
      <rect x="0.5" y="0.5" width={w - 1} height={h - 1} fill="none" stroke="rgba(255,255,255,0.08)" />
      {blips.map((b, idx) => {
        const bx = toRx(b.x);
        const bz = toRz(b.z);
        if (b.kind === 'obstacle') {
          return <rect key={idx} x={bx - 1.5} y={bz - 1.5} width="3" height="3" fill="rgba(148,163,184,0.45)" />;
        }
        if (b.kind === 'pickup') {
          return <circle key={idx} cx={bx} cy={bz} r="2" fill="#34D399" />;
        }
        if (b.kind === 'boss') {
          return <circle key={idx} cx={bx} cy={bz} r="3.8" fill="#F97316" stroke="#FDE047" strokeWidth="1" />;
        }
        return <circle key={idx} cx={bx} cy={bz} r="2.1" fill="#EF4444" />;
      })}
      <g transform={`translate(${px}, ${pz}) rotate(${deg})`}>
        <polygon points="0,-5 3.5,4 -3.5,4" fill="#F59E0B" />
      </g>
    </svg>
  );
}
