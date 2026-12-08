import { Check, Coins, Lock, ShoppingBag, X } from 'lucide-react';
import { COSTUMES, CostumeConfig } from '../game/costumes';
import { CostumeProgress } from '../game/types';

interface CostumeShopModalProps {
  progress: CostumeProgress;
  onBuyOrEquip: (costume: CostumeConfig) => void;
  onClose: () => void;
}

export function CostumeShopModal({ progress, onBuyOrEquip, onClose }: CostumeShopModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-5">
      <div className="flex max-h-[92dvh] w-full max-w-5xl flex-col rounded-xl border border-white/15 bg-[#141E1A] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-400 shrink-0">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                Toko Kostum
              </h2>
              <p className="text-xs text-slate-400 font-mono-nums">
                {progress.unlockedIds.length} / {COSTUMES.length} Kostum Terbuka · Ubah seragam & lengan 3D
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-[#0E1613] px-3.5 py-2 text-sm font-mono-nums">
              <Coins className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="font-bold text-amber-300">
                {progress.coins.toLocaleString('id-ID')}
              </span>
              <span className="text-xs text-slate-400">Koin</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              aria-label="Tutup Toko Kostum"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 10 Costumes Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {COSTUMES.map((costume) => {
              const unlocked = progress.unlockedIds.includes(costume.id);
              const equipped = progress.equippedId === costume.id;
              const canAfford = progress.coins >= costume.price;

              return (
                <div
                  key={costume.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                    equipped
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-white/10 bg-[#0E1613]/90 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    {/* Tactical Soldier SVG Preview */}
                    <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#141E1A] p-1.5">
                      <SoldierCostumePreview colors={costume.colors} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums">
                        {equipped ? (
                          <span className="font-bold text-amber-400">Dipakai</span>
                        ) : unlocked ? (
                          <span className="font-semibold text-emerald-400">Dimiliki</span>
                        ) : (
                          <span className="font-bold text-amber-300">
                            {costume.price.toLocaleString('id-ID')} Koin
                          </span>
                        )}
                      </div>

                      <h3 className="mt-0.5 font-display text-xl font-bold text-white truncate">
                        {costume.name}
                      </h3>
                      <p className="mt-1 text-xs leading-snug text-slate-400">
                        {costume.tagline}
                      </p>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="mt-3.5 border-t border-white/10 pt-3">
                    {equipped ? (
                      <button
                        type="button"
                        disabled
                        className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-4 py-2 text-xs font-bold text-amber-300 whitespace-nowrap"
                      >
                        <Check className="h-4 w-4" />
                        <span>Sedang Dipakai</span>
                      </button>
                    ) : unlocked ? (
                      <button
                        type="button"
                        onClick={() => onBuyOrEquip(costume)}
                        className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                      >
                        <span>Pakai Kostum</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyOrEquip(costume)}
                        className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                          canAfford
                            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                            : 'border border-white/10 bg-slate-900/70 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {canAfford ? (
                          <Coins className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {canAfford
                            ? `Beli · ${costume.price.toLocaleString('id-ID')} Koin`
                            : `Butuh ${costume.price.toLocaleString('id-ID')} Koin`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function SoldierCostumePreview({ colors }: { colors: CostumeConfig['colors'] }) {
  return (
    <svg viewBox="0 0 64 80" className="h-full w-full" aria-hidden="true">
      {/* Legs */}
      <rect x="20" y="50" width="9" height="22" rx="2" fill={colors.sleeveCss} />
      <rect x="35" y="50" width="9" height="22" rx="2" fill={colors.sleeveCss} />
      {/* Boots */}
      <rect x="19" y="69" width="11" height="7" rx="2" fill={colors.gloveCss} />
      <rect x="34" y="69" width="11" height="7" rx="2" fill={colors.gloveCss} />
      {/* Arms & Gloves */}
      <rect x="8" y="25" width="9" height="22" rx="3" fill={colors.sleeveCss} />
      <rect x="47" y="25" width="9" height="22" rx="3" fill={colors.sleeveCss} />
      <rect x="8" y="44" width="9" height="6" rx="2" fill={colors.gloveCss} />
      <rect x="47" y="44" width="9" height="6" rx="2" fill={colors.gloveCss} />
      {/* Torso / Tactical Vest */}
      <rect x="18" y="24" width="28" height="28" rx="4" fill={colors.vestCss} />
      <line x1="18" y1="47" x2="46" y2="47" stroke={colors.gloveCss} strokeWidth="3" />
      {/* Head / Helmet & Visor */}
      <circle cx="32" cy="14" r="10" fill={colors.helmetCss} />
      <rect x="24" y="12" width="16" height="5" rx="2" fill={colors.visorCss} />
    </svg>
  );
}
