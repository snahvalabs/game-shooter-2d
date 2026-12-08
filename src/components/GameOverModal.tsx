import { RotateCcw, Home } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameOverModalProps {
  summary: HudSnapshot;
  isNewRecord: boolean;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({
  summary,
  isNewRecord,
  onPlayAgain,
  onMainMenu,
}: GameOverModalProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/78 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#141E1A] p-6 shadow-2xl">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-3xl font-extrabold text-white">Pertempuran Selesai</h2>
          {isNewRecord && (
            <span className="text-xs font-bold text-amber-400 whitespace-nowrap">Rekor Baru!</span>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-300">
          Ringkasan hasil pertempuran Anda di Medan Tembak.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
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
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Main Lagi</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>Pilih Senjata</span>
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
