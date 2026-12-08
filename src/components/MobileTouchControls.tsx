import { useRef, useState } from 'react';
import { Crosshair, RotateCw, Zap } from 'lucide-react';

interface MobileTouchControlsProps {
  isAiming: boolean;
  dashReady: boolean;
  onMove: (strafe: number, forward: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onFireChange: (firing: boolean) => void;
  onToggleAim: () => void;
  onReload: () => void;
  onDash: () => void;
}

export function MobileTouchControls({
  isAiming,
  dashReady,
  onMove,
  onLookDelta,
  onFireChange,
  onToggleAim,
  onReload,
  onDash,
}: MobileTouchControlsProps) {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number } | null>(null);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-15 touch-none select-none">
      {/* Right Half Look / Aim Touch Surface */}
      <div
        className="pointer-events-auto absolute top-16 right-0 bottom-0 left-[38%] touch-none"
        onPointerDown={(e) => {
          if (lookPointerId.current !== null) return;
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId || !lastLookPos.current) return;
          const dx = e.clientX - lastLookPos.current.x;
          const dy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          onLookDelta(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
            lastLookPos.current = null;
          }
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
            lastLookPos.current = null;
          }
        }}
      />

      {/* Left Thumb Virtual Joystick */}
      <div
        ref={joyRef}
        className="pointer-events-auto absolute bottom-20 left-4 flex h-28 w-28 items-center justify-center rounded-full border border-white/20 bg-[#0d1612]/65 touch-none sm:bottom-24 sm:left-6 sm:h-32 sm:w-32"
        onPointerDown={(e) => {
          e.stopPropagation();
          joyPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoystick();
        }}
        onPointerCancel={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoystick();
        }}
      >
        <div
          className="h-12 w-12 rounded-full border border-amber-300/60 bg-amber-500/75"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Thumb Action Cluster */}
      <div className="pointer-events-auto absolute right-4 bottom-20 flex flex-col items-end gap-2.5 sm:right-6 sm:bottom-24">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onDash();
            }}
            className={`flex h-12 w-12 items-center justify-center rounded-full border text-xs font-bold touch-none ${
              dashReady
                ? 'border-sky-400/60 bg-[#0d1612]/80 text-sky-300 active:bg-sky-500/30'
                : 'border-white/10 bg-[#0d1612]/55 text-slate-500'
            }`}
            aria-label="Dash"
          >
            <Zap className="h-5 w-5" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onReload();
            }}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-[#0d1612]/80 text-slate-200 active:bg-slate-700 touch-none"
            aria-label="Reload"
          >
            <RotateCw className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleAim();
            }}
            className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border text-[10px] font-bold touch-none ${
              isAiming
                ? 'border-amber-400 bg-amber-500/85 text-slate-950'
                : 'border-white/25 bg-[#0d1612]/85 text-slate-100'
            }`}
            aria-label="Membidik"
          >
            <Crosshair className="h-5 w-5" />
            <span>Bidik</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              onFireChange(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onFireChange(false);
            }}
            onPointerCancel={() => onFireChange(false)}
            className="flex h-[68px] w-[68px] items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500/90 font-display text-sm font-extrabold tracking-wide text-slate-950 active:scale-95 touch-none"
          >
            TEMBAK
          </button>
        </div>
      </div>
    </div>
  );
}
