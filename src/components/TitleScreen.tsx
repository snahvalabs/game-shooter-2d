import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { HighScoreRecord } from '../game/types';

interface TitleScreenProps {
  records: HighScoreRecord;
  onEnterMenu: () => void;
}

export function TitleScreen({ records, onEnterMenu }: TitleScreenProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onEnterMenu();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onEnterMenu]);

  return (
    <div className="relative flex h-dvh w-full flex-col justify-between overflow-hidden bg-[#0F1714] px-5 py-6 text-slate-100 sm:px-10 sm:py-8">
      {/* Backdrop Image with measured dark scrim and fallback */}
      <div className="fixed inset-0 pointer-events-none">
        {!imgError && (
          <img
            src="/src/assets/images/tactical_field_arena_1796728239790.jpg"
            alt="Arena lapangan pertempuran taktis Medan Tembak"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover opacity-50"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0C1410]/80 via-[#0F1714]/65 to-[#0A110E]/95" />
      </div>

      {/* Top Row: Quiet unboxed record metadata */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 text-xs text-slate-300 font-mono-nums">
        <span>Arena Lapangan 3D</span>
        <div className="flex items-center gap-2.5">
          <span>Rekor {records.highScore.toLocaleString('id-ID')}</span>
          <span aria-hidden="true">·</span>
          <span>Level {records.bestWave}</span>
        </div>
      </header>

      {/* Center Hero Title */}
      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center text-center">
        <div className="text-xs font-medium tracking-wide text-amber-400 sm:text-sm">
          Aksi Tembak Cepat · 5 Senjata Taktis · Bos Setiap 10 Level
        </div>

        <h1 className="mt-3 font-display text-6xl font-extrabold leading-none tracking-tight text-white sm:text-7xl md:text-8xl text-balance">
          MEDAN TEMBAK
        </h1>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
          Bertempur di lapangan terbuka 3D dengan bidikan presisi, dua kamera FPS/TPS, serta kontrol penuh untuk PC maupun perangkat mobile.
        </p>

        <button
          type="button"
          onClick={onEnterMenu}
          className="mt-8 inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-8 py-3.5 font-display text-xl font-bold tracking-wide text-slate-950 transition-colors hover:bg-amber-400 active:bg-amber-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 cursor-pointer sm:px-10 sm:text-2xl"
        >
          <span>Masuk Menu Utama</span>
          <ChevronRight className="h-5 w-5" />
        </button>

        <p className="mt-3 hidden text-xs text-slate-400 sm:block">
          Tekan Enter atau klik tombol di atas untuk melanjutkan
        </p>
      </main>

      {/* Bottom quiet footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-center text-xs text-slate-400">
        <span>Tersedia mode layar sentuh otomatis untuk ponsel & tablet</span>
      </footer>
    </div>
  );
}
