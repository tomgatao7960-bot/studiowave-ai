import React, { useEffect, useRef, useState } from 'react';
import { Check, ShieldCheck, Timer } from 'lucide-react';

interface DurationTimerButtonProps {
  /** Selected max duration in seconds (always clamped to 30..300) */
  maxDurationSec: number;
  onChange: (seconds: number) => void;
  /** Enforces stopping playback cleanly if audio ever exceeds chosen limit */
  enforcePlayerCap: boolean;
  onToggleEnforceCap: (val: boolean) => void;
}

const PRESETS = [
  { sec: 120, label: '2:00', desc: 'Padrão' },
  { sec: 180, label: '3:00', desc: 'Completa' },
  { sec: 300, label: '5:00', desc: 'T4/Lyria' },
  { sec: 480, label: '8:00', desc: 'Longa L4' },
  { sec: 600, label: '10:00', desc: 'Máx L4' },
];

export function formatTimerSeconds(sec: number): string {
  const clamped = Math.max(30, Math.min(600, Math.round(sec)));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const DurationTimerButton: React.FC<DurationTimerButtonProps> = ({
  maxDurationSec,
  onChange,
  enforcePlayerCap,
  onToggleEnforceCap,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const safeSec = Math.max(30, Math.min(600, maxDurationSec));

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Temporizador de duração máxima da música (até 10:00 na GPU L4)"
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
          open
            ? 'border-amber-400 bg-amber-500/20 text-amber-200 shadow-sm shadow-amber-500/20'
            : 'border-amber-500/35 bg-[#16161F] text-amber-200 hover:border-amber-400/60 hover:bg-amber-500/15'
        }`}
      >
        <Timer className="h-3.5 w-3.5 text-amber-400 shrink-0" />
        <span>Máx. {formatTimerSeconds(safeSec)}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-72 rounded-2xl border border-white/15 bg-[#161622]/98 p-4 shadow-2xl shadow-black/70 backdrop-blur-xl space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Timer className="h-3.5 w-3.5 text-amber-400" />
                Temporizador da Música
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                Até <strong className="text-amber-300">10:00 na L4</strong> (5:00 na T4/Lyria).
              </p>
            </div>
            <span className="rounded-lg bg-amber-500/20 border border-amber-500/35 px-2 py-0.5 font-mono-code text-xs font-bold text-amber-200">
              {formatTimerSeconds(safeSec)}
            </span>
          </div>

          {/* Quick Presets */}
          <div className="grid grid-cols-5 gap-1">
            {PRESETS.map((p) => {
              const active = safeSec === p.sec;
              return (
                <button
                  key={p.sec}
                  type="button"
                  onClick={() => onChange(p.sec)}
                  className={`flex flex-col items-center rounded-xl border py-1.5 transition-all ${
                    active
                      ? 'border-amber-400 bg-gradient-to-b from-amber-500 to-orange-500 text-[#0D0D12] font-bold shadow-sm'
                      : 'border-white/[0.08] bg-[#0D0D12] text-zinc-300 hover:border-amber-500/40 hover:text-white'
                  }`}
                >
                  <span className="font-mono-code text-[11px]">{p.label}</span>
                  <span
                    className={`text-[9px] ${active ? 'text-[#0D0D12]/80 font-semibold' : 'text-zinc-500'}`}
                  >
                    {p.desc}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Fine Slider (0:30 to 10:00 L4 Cap) */}
          <div className="space-y-1.5 rounded-xl bg-[#0D0D12] p-3 border border-white/[0.06]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">Ajuste fino</span>
              <span className="font-mono-code font-semibold text-amber-300">
                {formatTimerSeconds(safeSec)} / 10:00
              </span>
            </div>
            <input
              type="range"
              min={30}
              max={600}
              step={15}
              value={safeSec}
              onChange={(e) => onChange(Math.min(600, Number(e.target.value)))}
              className="studio-slider w-full"
            />
            <div className="flex justify-between text-[10px] text-zinc-500">
              <span>0:30</span>
              <span>5:00</span>
              <span className="text-amber-400 font-semibold">10:00 (L4)</span>
            </div>
          </div>

          {/* Hard Cap Switch */}
          <button
            type="button"
            onClick={() => onToggleEnforceCap(!enforcePlayerCap)}
            className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left hover:bg-white/[0.06] transition-colors"
          >
            <div className="flex items-center gap-2">
              <ShieldCheck
                className={`h-4 w-4 shrink-0 ${
                  enforcePlayerCap ? 'text-emerald-400' : 'text-zinc-500'
                }`}
              />
              <div>
                <div className="text-[11px] font-semibold text-white">Trava rígida no player</div>
                <div className="text-[10px] text-zinc-400">
                  Pausa automaticamente ao atingir {formatTimerSeconds(safeSec)}
                </div>
              </div>
            </div>
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                enforcePlayerCap
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                  : 'border-white/15 bg-black/30 text-transparent'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
