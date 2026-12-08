import { RotateCcw, X } from 'lucide-react';
import { DEFAULT_SETTINGS } from '../game/storage';
import { GameSettings, GraphicsQuality, TouchControlsMode } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const update = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-xl border border-white/15 bg-[#141E1A] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white">Pengaturan</h2>
            <p className="text-xs text-slate-400">Sesuaikan kontrol PC, mobile, kamera, dan grafis</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Tutup Pengaturan"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Audio */}
          <div className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-[#0E1613] px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-white">Efek Suara Pertempuran</div>
              <div className="text-xs text-slate-400">Suara tembakan, ledakan, dan reload</div>
            </div>
            <button
              type="button"
              onClick={() => update('muted', !settings.muted)}
              className={`min-h-[44px] min-w-[96px] rounded-lg px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !settings.muted
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-white/15 bg-slate-800 text-slate-300'
              }`}
            >
              {settings.muted ? 'Bisu' : 'Aktif'}
            </button>
          </div>

          {/* Sensitivity */}
          <div className="rounded-lg border border-white/10 bg-[#0E1613] px-4 py-3.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-white">Sensitivitas Bidikan</span>
              <span className="font-mono-nums font-bold text-amber-400">
                {settings.sensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.sensitivity}
              onChange={(e) => update('sensitivity', parseFloat(e.target.value))}
              className="mt-3 h-2 w-full cursor-pointer accent-amber-500"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400 font-mono-nums">
              <span>Lambat (0.4x)</span>
              <span>Standar (1.0x)</span>
              <span>Cepat (2.0x)</span>
            </div>
          </div>

          {/* Default Camera */}
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-300">Sudut Pandang Kamera</div>
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-white/10 bg-[#0B120F] p-1">
              {(
                [
                  { id: 'fps', label: 'Orang Pertama (FPS)' },
                  { id: 'tps', label: 'Orang Ketiga (TPS)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update('defaultCamera', opt.id)}
                  className={`min-h-[44px] rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.defaultCamera === opt.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Touch Controls Mode */}
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-300">Kontrol Layar Sentuh (Mobile)</div>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-white/10 bg-[#0B120F] p-1">
              {(
                [
                  { id: 'auto', label: 'Otomatis' },
                  { id: 'on', label: 'Selalu Aktif' },
                  { id: 'off', label: 'Nonaktif' },
                ] as Array<{ id: TouchControlsMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update('touchControls', opt.id)}
                  className={`min-h-[44px] rounded-md px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.touchControls === opt.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Graphics Quality */}
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-300">Kualitas Grafis 3D</div>
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-white/10 bg-[#0B120F] p-1">
              {(
                [
                  { id: 'high', label: 'Tinggi (Bayangan Penuh)' },
                  { id: 'balanced', label: 'Seimbang (Hemat Baterai)' },
                ] as Array<{ id: GraphicsQuality; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update('graphicsQuality', opt.id)}
                  className={`min-h-[44px] rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.graphicsQuality === opt.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_SETTINGS })}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 max-w-[180px] rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
