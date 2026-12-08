import { useState } from 'react';
import { ArrowLeft, Coins, Play, Settings, Shirt, Volume2, VolumeX } from 'lucide-react';
import { getCostumeById } from '../game/costumes';
import { DIFFICULTY_OPTIONS, formatWeaponStatLabel } from '../game/storage';
import { CostumeProgress, Difficulty, HighScoreRecord, WeaponId } from '../game/types';
import { WEAPON_LIST, WEAPONS } from '../game/weapons';
import { WeaponIcon } from './WeaponIcon';

interface MainMenuProps {
  selectedWeapon: WeaponId;
  onSelectWeapon: (id: WeaponId) => void;
  difficulty: Difficulty;
  onSelectDifficulty: (diff: Difficulty) => void;
  records: HighScoreRecord;
  costumeProgress: CostumeProgress;
  muted: boolean;
  onToggleMute: () => void;
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenCostumeShop: () => void;
  onBackToTitle: () => void;
}

export function MainMenu({
  selectedWeapon,
  onSelectWeapon,
  difficulty,
  onSelectDifficulty,
  records,
  costumeProgress,
  muted,
  onToggleMute,
  onPlay,
  onOpenSettings,
  onOpenCostumeShop,
  onBackToTitle,
}: MainMenuProps) {
  const [imgError, setImgError] = useState(false);
  const activeCfg = WEAPONS[selectedWeapon];
  const equippedCostume = getCostumeById(costumeProgress.equippedId);

  return (
    <div className="relative h-dvh w-full overflow-y-auto bg-[#0F1714] text-slate-100">
      {/* Backdrop Image with measured dark scrim */}
      <div className="fixed inset-0 pointer-events-none">
        {!imgError && (
          <img
            src="/src/assets/images/tactical_field_arena_1796728239790.jpg"
            alt="Latar menu utama Medan Tembak"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0D1511]/90 via-[#0F1714]/85 to-[#0B120F]/95" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-full max-w-6xl flex-col justify-between px-4 py-4 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
        {/* Top Bar (3-zone contract) */}
        <header className="flex items-center justify-between gap-4 border-b border-white/10 pb-3.5 sm:gap-8 sm:pb-4">
          <button
            type="button"
            onClick={onBackToTitle}
            className="inline-flex min-h-[44px] items-center gap-2 font-display text-xl font-extrabold tracking-wide text-slate-50 hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:text-2xl"
            title="Kembali ke Title Screen"
          >
            <ArrowLeft className="h-4 w-4 text-slate-400" />
            <span>MEDAN TEMBAK</span>
          </button>

          <div className="hidden md:flex items-center gap-3 text-xs text-slate-300 font-mono-nums">
            <span>Skor Tertinggi: {records.highScore.toLocaleString('id-ID')}</span>
            <span aria-hidden="true">·</span>
            <span>Level Terbaik: {records.bestWave}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              {costumeProgress.coins.toLocaleString('id-ID')} Koin
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-slate-900/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
            <span>{muted ? 'Suara Bisu' : 'Suara Aktif'}</span>
          </button>
        </header>

        {/* Main Content Grid */}
        <main className="my-4 grid grid-cols-1 gap-5 sm:my-6 sm:gap-7 lg:grid-cols-12 lg:items-stretch">
          {/* Left Column: Primary Menu Actions (Play, Toko Kostum & Setting) + Difficulty */}
          <section className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#141E1A]/92 p-4 sm:p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-amber-400 font-medium">
                <span>Menu Utama</span>
                <span className="md:hidden inline-flex items-center gap-1 font-mono-nums text-amber-300">
                  <Coins className="h-3.5 w-3.5 text-amber-400" />
                  {costumeProgress.coins.toLocaleString('id-ID')} Koin
                </span>
              </div>

              <h2 className="mt-2 font-display text-3xl font-extrabold leading-tight text-white sm:text-4xl text-balance">
                Siap Terjun ke Medan Lapangan
              </h2>

              {/* Primary Play, Toko Kostum & Setting Buttons */}
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onPlay}
                  className="col-span-2 flex min-h-[52px] items-center justify-center gap-2.5 rounded-lg bg-amber-500 px-6 py-3 font-display text-xl font-bold tracking-wide text-slate-950 transition-colors hover:bg-amber-400 active:bg-amber-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>Play</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCostumeShop}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 font-display text-base font-bold tracking-wide text-amber-300 transition-colors hover:bg-amber-500/20 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 cursor-pointer sm:text-lg"
                >
                  <Shirt className="h-4 w-4 text-amber-400" />
                  <span>Toko Kostum</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-white/20 bg-slate-800/90 px-4 py-2.5 font-display text-base font-bold tracking-wide text-slate-100 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 cursor-pointer sm:text-lg"
                >
                  <Settings className="h-4 w-4 text-amber-400" />
                  <span>Setting</span>
                </button>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                <span>
                  Kostum aktif: <strong className="text-slate-200">{equippedCostume.name}</strong>
                </span>
                <span className="font-mono-nums">{costumeProgress.unlockedIds.length}/10 terbuka</span>
              </div>

              {/* Selected Weapon Summary */}
              <div className="mt-5 rounded-lg border border-white/10 bg-[#0E1613] p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-400">
                      Senjata Awal · Slot {activeCfg.slot}
                    </div>
                    <div className="mt-0.5 font-display text-2xl font-bold text-amber-400 truncate">
                      {activeCfg.name}
                    </div>
                  </div>
                  <WeaponIcon weaponId={activeCfg.id} className="h-7 w-20 text-slate-100 shrink-0" />
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {activeCfg.summary}
                </p>

                <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <StatMeter label="Daya Rusak" value={activeCfg.stats.power} />
                  <StatMeter label="Laju Tembak" value={activeCfg.stats.rate} />
                  <StatMeter label="Akurasi" value={activeCfg.stats.accuracy} />
                  <StatMeter label="Mobilitas" value={activeCfg.stats.mobility} />
                </div>
              </div>
            </div>

            {/* Difficulty Selector */}
            <div className="mt-5">
              <div className="mb-2 text-xs font-medium text-slate-300">Tingkat Kesulitan</div>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-white/10 bg-[#0B120F] p-1">
                {DIFFICULTY_OPTIONS.map((opt) => {
                  const active = difficulty === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectDifficulty(opt.id)}
                      className={`min-h-[44px] rounded-md px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:px-3 ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                {DIFFICULTY_OPTIONS.find((d) => d.id === difficulty)?.hint}
              </p>
            </div>
          </section>

          {/* Right Column: 5 Selectable Weapons Armory + Responsive Controls */}
          <section className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#141E1A]/92 p-4 sm:p-6 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                  Pilih Senjata Pertempuran
                </h2>
                <span className="text-xs text-slate-400">
                  Bisa diganti kapan saja saat bermain
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {WEAPON_LIST.map((w) => {
                  const isSelected = w.id === selectedWeapon;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSelectWeapon(w.id)}
                      className={`group flex min-h-[84px] flex-col justify-between rounded-lg border p-3.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 sm:p-4 ${
                        isSelected
                          ? 'border-amber-400 bg-amber-500/12'
                          : 'border-white/10 bg-[#0E1613]/85 hover:border-white/25 hover:bg-[#17231E]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <span className="font-mono-nums font-semibold text-amber-400">[{w.slot}]</span>
                            <span className="truncate">{w.category}</span>
                          </div>
                          <div className="mt-1 font-display text-xl font-bold text-white truncate">
                            {w.name}
                          </div>
                        </div>
                        <WeaponIcon
                          weaponId={w.id}
                          className={`h-6 w-16 shrink-0 transition-colors ${
                            isSelected ? 'text-amber-300' : 'text-slate-300 group-hover:text-white'
                          }`}
                        />
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-xs text-slate-300 font-mono-nums">
                        <span>{formatWeaponStatLabel(w.id)}</span>
                        <span>
                          Mag {w.magSize} / {w.reserveMax}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Responsive Control Guide (PC & Mobile) */}
            <div className="mt-5 rounded-lg border border-white/10 bg-[#0E1613] px-4 py-3">
              <div className="text-xs font-semibold text-slate-300">Kontrol PC & Mobile</div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
                <span>
                  <strong className="font-mono-nums text-amber-400">WASD / Joystick</strong> Gerak
                </span>
                <span>
                  <strong className="font-mono-nums text-amber-400">Klik Kiri / Tembak</strong> Tembak
                </span>
                <span>
                  <strong className="font-mono-nums text-amber-400">Klik Kanan / F / Bidik</strong> Membidik
                </span>
                <span>
                  <strong className="font-mono-nums text-amber-400">V</strong> FPS/TPS
                </span>
                <span>
                  <strong className="font-mono-nums text-amber-400">Spasi</strong> Dash
                </span>
                <span>
                  <strong className="font-mono-nums text-amber-400">R</strong> Reload
                </span>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

function StatMeter({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-slate-300">
        <span>{label}</span>
        <span className="font-mono-nums text-slate-200">{value}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-amber-400 transition-transform duration-200"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
