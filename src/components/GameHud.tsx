import { Pause, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot, WeaponId } from '../game/types';
import { WEAPON_LIST } from '../game/weapons';
import { WeaponIcon } from './WeaponIcon';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onReload: () => void;
}

export function GameHud({
  hud,
  muted,
  onToggleMute,
  onPause,
  onSelectWeapon,
  onReload,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const shieldPct = Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100));
  const hpStatus = hud.hp <= 30 ? 'KRITIS' : hud.hp <= 60 ? 'WASPADA' : 'AMAN';
  const hpBarColor = hud.hp <= 30 ? 'bg-red-500' : hud.hp <= 60 ? 'bg-amber-400' : 'bg-emerald-500';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-5">
      {/* Top Row: Vital Meters & Wave/Score */}
      <div className="flex items-start justify-between gap-4">
        {/* Top Left: HP, Shield, Dash */}
        <div className="w-64 rounded-lg border border-white/12 bg-[#111916]/85 p-3 backdrop-blur-sm">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">Kesehatan</span>
            <span className="font-mono-nums text-slate-100">
              {hud.hp}/{hud.maxHp} · {hpStatus}
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-slate-800">
            <div
              className={`h-full transition-all duration-150 ${hpBarColor}`}
              style={{ width: `${hpPct}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs">
            <span className="text-slate-300">Perisai</span>
            <span className="font-mono-nums text-sky-300">
              {hud.shield}/{hud.maxShield}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-slate-800">
            <div
              className="h-full bg-sky-400 transition-all duration-150"
              style={{ width: `${shieldPct}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-xs">
            <span className="text-slate-300">
              Dash:{' '}
              <strong className={hud.dashReadyRatio >= 0.99 ? 'text-amber-400' : 'text-slate-400'}>
                {hud.dashReadyRatio >= 0.99 ? 'SIAP' : `${Math.round(hud.dashReadyRatio * 100)}%`}
              </strong>
            </span>
            {hud.overdriveSeconds > 0 && (
              <span className="font-mono-nums font-bold text-rose-400">
                2X CEPAT · {hud.overdriveSeconds}d
              </span>
            )}
          </div>
        </div>

        {/* Center Wave / Boss Status */}
        <div className="hidden sm:flex flex-col items-center gap-2">
          {hud.bossHp !== null && hud.bossMaxHp !== null && (
            <div className="w-80 rounded-lg border border-orange-500/50 bg-[#111916]/92 px-4 py-2 backdrop-blur-sm">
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
            <div className="rounded-lg border border-amber-400/40 bg-[#111916]/90 px-5 py-2.5 text-center backdrop-blur-sm">
              <div className="font-display text-2xl font-extrabold tracking-wide text-amber-400">
                {hud.waveAnnouncement}
              </div>
              <div className="mt-0.5 text-xs text-slate-300">
                {hud.levelModifierHint}
              </div>
            </div>
          )}
        </div>

        {/* Top Right: Level, Score, Controls */}
        <div className="flex items-start gap-2.5">
          <div className="rounded-lg border border-white/12 bg-[#111916]/85 px-4 py-2.5 text-right backdrop-blur-sm">
            <div className="flex items-center justify-end gap-2 text-xs text-slate-300 font-mono-nums">
              <span>Level {hud.wave} · {hud.levelTitle}</span>
              <span aria-hidden="true">·</span>
              <span>Musuh {hud.enemiesRemaining}</span>
            </div>
            <div className="mt-0.5 font-display text-2xl font-extrabold leading-none text-white font-mono-nums">
              {hud.score.toLocaleString('id-ID')}
            </div>
            <div className="mt-1 flex items-center justify-end gap-2 text-xs font-mono-nums">
              {hud.combo > 1 ? (
                <span className="font-bold text-amber-400">Combo x{hud.combo}</span>
              ) : (
                <span className="text-slate-400">Rekor {hud.highScore.toLocaleString('id-ID')}</span>
              )}
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#111916]/90 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              title="Jeda (Esc / P)"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Jeda</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#111916]/90 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              title="Suara"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-slate-400" /> : <Volume2 className="h-3.5 w-3.5 text-amber-400" />}
              <span>{muted ? 'Bisu' : 'Suara'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Center: Interactive 5-Weapon Dock */}
      <div className="flex flex-col items-center gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#111916]/88 p-2 backdrop-blur-sm">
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
                className={`relative flex min-w-[112px] flex-col rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-amber-500/15 text-white'
                    : 'border-white/10 bg-slate-900/60 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={`font-mono-nums font-bold ${active ? 'text-amber-400' : 'text-slate-400'}`}>
                    {w.slot}
                  </span>
                  <WeaponIcon
                    weaponId={w.id}
                    className={`h-4 w-12 ${active ? 'text-amber-300' : 'text-slate-400'}`}
                  />
                </div>
                <div className="mt-1 text-xs font-semibold whitespace-nowrap truncate">{w.name}</div>
                <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono-nums">
                  {st.isReloading ? (
                    <span className="text-amber-300">Isi ulang {reloadPct}%</span>
                  ) : (
                    <span className={st.mag === 0 ? 'text-red-400' : 'text-slate-200'}>
                      {st.mag} / {st.reserve}
                    </span>
                  )}
                </div>
                {st.isReloading && (
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-amber-400" style={{ width: `${reloadPct}%` }} />
                  </div>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={onReload}
            className="ml-1 rounded-lg border border-white/15 bg-slate-800/80 px-3 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            title="Isi Ulang (R)"
          >
            Reload (R)
          </button>
        </div>
      </div>
    </div>
  );
}
