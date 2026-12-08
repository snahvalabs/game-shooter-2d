import { Coins, Home, RotateCcw } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameOverModalProps {
  summary: HudSnapshot;
  earnedCoins: number;
  isNewRecord: boolean;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({
  summary,
  earnedCoins,
  isNewRecord,
  onPlayAgain,
  onMainMenu,
}: GameOverModalProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl border border-white/15 bg-[#141E1A] p-5 shadow-2xl sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-3xl font-extrabold text-white">Pertempuran Selesai</h2>
          {isNewRecord && (
            <span className="text-xs font-bold text-amber-400 whitespace-nowrap">Rekor Baru!</span>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-300">
          Ringkasan hasil pertempuran Anda di Medan Tembak.
        </p>

        <div className="mt-4 flex items-center justify-between rounded-lg border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-sm">
          <span className="inline-flex items-center gap-2 font-semibold text-amber-200">
            <Coins className="h-4 w-4 text-amber-400" />
            Hadiah Toko Kostum
          </span>
          <span className="font-display text-xl font-bold text-amber-400 font-mono-nums">
            +{earnedCoins.toLocaleString('id-ID')} Koin
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <MetricBox label="Skor Akhir" value={summary.score.toLocaleString('id-ID')} highlight />
          <MetricBox label="Level Tercapai" value={`${summary.wave}`} />
          <MetricBox label="Musuh Dikalahkan" value={`${summary.kills}`} />
          <MetricBox label="Combo Tertinggi" value={`x${summary.maxCombo}`} />
          <MetricBox label="Akurasi Tembakan" value={`${summary.accuracyPct}%`} />
          <MetricBox label="Skor Terbaik" value={summary.highScore.toLocaleString('id-ID')} />
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Main Lagi</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>Menu Utama</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function MetricBox({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-[#0E1613] px-3.5 py-2.5">
      <div className="text-xs text-slate-400">{label}</div>
      <div
        className={`mt-0.5 font-display text-2xl font-bold font-mono-nums ${
          highlight ? 'text-amber-400' : 'text-white'
        }`}
      >
        {value}
      </div>
    </div>
  );
}
