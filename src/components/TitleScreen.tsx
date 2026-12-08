import { useState } from 'react';
import { Volume2, VolumeX, Play } from 'lucide-react';
import { Difficulty, HighScoreRecord, WeaponId } from '../game/types';
import { WEAPON_LIST, WEAPONS } from '../game/weapons';
import { DIFFICULTY_OPTIONS, formatWeaponStatLabel } from '../game/storage';
import { WeaponIcon } from './WeaponIcon';

interface TitleScreenProps {
  selectedWeapon: WeaponId;
  onSelectWeapon: (id: WeaponId) => void;
  difficulty: Difficulty;
  onSelectDifficulty: (diff: Difficulty) => void;
  records: HighScoreRecord;
  muted: boolean;
  onToggleMute: () => void;
  onStartGame: () => void;
}

export function TitleScreen({
  selectedWeapon,
  onSelectWeapon,
  difficulty,
  onSelectDifficulty,
  records,
  muted,
  onToggleMute,
  onStartGame,
}: TitleScreenProps) {
  const [imgError, setImgError] = useState(false);
  const activeCfg = WEAPONS[selectedWeapon];

  return (
    <div className="relative h-full w-full overflow-y-auto bg-[#0F1714] text-slate-100">
      {/* Backdrop Image with measured dark scrim and fallback */}
      <div className="fixed inset-0 pointer-events-none">
        {!imgError && (
          <img
            src="/src/assets/images/tactical_field_arena_1796728239790.jpg"
            alt="Arena lapangan pertempuran taktis Medan Tembak"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover opacity-40"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0D1511]/85 via-[#0F1714]/80 to-[#0B120F]/95" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-full max-w-6xl flex-col justify-between px-6 py-6 lg:px-10 lg:py-8">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-8 border-b border-white/10 pb-4">
          <div className="font-display text-2xl font-extrabold tracking-wide text-slate-50 whitespace-nowrap shrink-0">
            MEDAN TEMBAK
          </div>

          <div className="hidden md:flex items-center gap-3 text-xs text-slate-300 font-mono-nums">
            <span>Skor Tertinggi: {records.highScore.toLocaleString('id-ID')}</span>
            <span aria-hidden="true">·</span>
            <span>Level Terbaik: {records.bestWave}</span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
            <span>{muted ? 'Suara Bisu' : 'Suara Aktif'}</span>
          </button>
        </header>

        {/* Main Hero & Weapon Selection */}
        <main className="my-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Left Column: Mission Briefing & Start */}
          <section className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#141E1A]/90 p-6 lg:col-span-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-amber-400">
                <span>Arena Lapangan Terbuka</span>
                <span aria-hidden="true">·</span>
                <span>Bos Setiap 10 Level</span>
              </div>

              <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl text-balance">
                Pertempuran Cepat di Lapangan Taktis
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Pimpin pasukan tentara di lapangan terbuka, hadapi tingkat kesulitan berbeda di setiap level, hadang Bos Komandan tiap kelipatan 10 level, dan ganti 5 senjata taktis kapan saja.
              </p>

              {/* Selected Weapon Spotlight */}
              <div className="mt-6 rounded-lg border border-white/10 bg-[#0E1613] p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-400">
                      Senjata Awal · Slot {activeCfg.slot}
                    </div>
                    <div className="mt-0.5 font-display text-2xl font-bold text-amber-400">
                      {activeCfg.name}
                    </div>
                  </div>
                  <WeaponIcon weaponId={activeCfg.id} className="h-7 w-20 text-slate-100 shrink-0" />
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {activeCfg.summary}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <StatMeter label="Daya Rusak" value={activeCfg.stats.power} />
                  <StatMeter label="Laju Tembak" value={activeCfg.stats.rate} />
                  <StatMeter label="Akurasi" value={activeCfg.stats.accuracy} />
                  <StatMeter label="Mobilitas" value={activeCfg.stats.mobility} />
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {/* Difficulty Selector */}
              <div>
                <div className="mb-2 text-xs font-medium text-slate-300">Tingkat Kesulitan</div>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#0B120F] p-1 border border-white/10">
                  {DIFFICULTY_OPTIONS.map((opt) => {
                    const active = difficulty === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSelectDifficulty(opt.id)}
                        className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

              <button
                type="button"
                onClick={onStartGame}
                className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-amber-500 px-6 py-3.5 font-display text-xl font-bold tracking-wide text-slate-950 transition-colors hover:bg-amber-400 active:bg-amber-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Mulai Pertempuran</span>
              </button>
            </div>
          </section>

          {/* Right Column: 5 Selectable Weapons Armory */}
          <section className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#141E1A]/90 p-6 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                  Pilih Senjata Pertempuran
                </h2>
                <span className="text-xs text-slate-400">
                  Semua 5 senjata bisa diganti langsung saat bermain (tombol 1–5)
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
                      className={`group flex flex-col justify-between rounded-lg border p-4 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        isSelected
                          ? 'border-amber-400 bg-amber-500/10'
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

                      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs text-slate-300 font-mono-nums">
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

            {/* Tactical Controls Bar */}
            <div className="mt-5 rounded-lg border border-white/10 bg-[#0E1613] px-4 py-3">
              <div className="text-xs font-semibold text-slate-300">Kontrol Lapangan</div>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                <span>
                  <strong className="font-mono-nums text-amber-400">WASD</strong> Gerak
                </span>
                <span>
                  <strong className="font-mono-nums text-amber-400">Mouse + Klik</strong> Bidik & Tembak
                </span>
                <span>
                  <strong className="font-mono-nums text-amber-400">1–5 / Scroll</strong> Ganti Senjata
                </span>
                <span>
                  <strong className="font-mono-nums text-amber-400">Spasi / Shift</strong> Dash Hindar
                </span>
                <span>
                  <strong className="font-mono-nums text-amber-400">R</strong> Isi Ulang
                </span>
                <span>
                  <strong className="font-mono-nums text-amber-400">Esc / P</strong> Jeda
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
