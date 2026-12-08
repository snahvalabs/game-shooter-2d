import { Play, RotateCcw, Home } from 'lucide-react';
import { WeaponId } from '../game/types';
import { WEAPON_LIST } from '../game/weapons';
import { WeaponIcon } from './WeaponIcon';

interface PauseModalProps {
  activeWeaponId: WeaponId;
  onSelectWeapon: (id: WeaponId) => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  activeWeaponId,
  onSelectWeapon,
  onResume,
  onRestart,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#141E1A] p-6 shadow-2xl">
        <h2 className="font-display text-3xl font-extrabold text-white">Permainan Dijeda</h2>
        <p className="mt-1 text-sm text-slate-300">
          Pilih senjata aktif atau lanjutkan pertempuran di lapangan.
        </p>

        <div className="mt-5">
          <div className="mb-2 text-xs font-semibold text-slate-300">Ganti Senjata Cepat</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {WEAPON_LIST.map((w) => {
              const active = w.id === activeWeaponId;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelectWeapon(w.id)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-500/15 text-white'
                      : 'border-white/10 bg-[#0E1613] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div>
                    <span className="mr-1.5 font-mono-nums font-bold text-amber-400">[{w.slot}]</span>
                    <span className="font-semibold">{w.name}</span>
                  </div>
                  <WeaponIcon weaponId={w.id} className="h-4 w-12 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onResume}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Lanjutkan</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Ulangi</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-transparent px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
