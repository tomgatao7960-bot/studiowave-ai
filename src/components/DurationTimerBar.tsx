import React from 'react';
import { Scissors, ShieldCheck, Timer } from 'lucide-react';
import { formatMinSec, guardLyricsForDuration, HARD_MAX_SECONDS } from '../utils/durationGuard';

interface DurationTimerBarProps {
  maxDurationSec: number;
  onChangeDuration: (seconds: number) => void;
  enforcePlayerCap: boolean;
  onToggleEnforceCap: (val: boolean) => void;
  /** Optional current lyrics/story text to show live overflow warning & 1-click trim */
  activeLyricsText?: string;
  maxCharCeiling?: number;
  onApplyTrimNow?: (trimmedLyrics: string) => void;
}

const PRESETS = [
  { sec: 60, label: '1:00' },
  { sec: 120, label: '2:00' },
  { sec: 180, label: '3:00' },
  { sec: 300, label: '5:00' },
  { sec: 480, label: '8:00' },
  { sec: 600, label: '10:00 L4' },
];

export const DurationTimerBar: React.FC<DurationTimerBarProps> = ({
  maxDurationSec,
  onChangeDuration,
  enforcePlayerCap,
  onToggleEnforceCap,
  activeLyricsText = '',
  maxCharCeiling = 4600,
  onApplyTrimNow,
}) => {
  const safeSec = Math.max(30, Math.min(HARD_MAX_SECONDS, maxDurationSec));
  const analysis = activeLyricsText.trim()
    ? guardLyricsForDuration(activeLyricsText, safeSec, maxCharCeiling)
    : null;

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-r from-[#1A1624] via-[#16161F] to-[#1A1412] p-3.5 shadow-lg shadow-amber-950/15 space-y-3">
      {/* Row 1: Title + Quick Preset Buttons + Big Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
            <Timer className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white">Temporizador da Música</span>
              <span className="rounded-md bg-amber-500/20 border border-amber-400/35 px-2 py-0.5 font-mono-code text-[11px] font-bold text-amber-200">
                Máx. {formatMinSec(safeSec)}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Até <strong>10:00 na L4</strong> (auto-trava em 5:00 na T4/Lyria) — barra excesso de letra sem bloquear
            </p>
          </div>
        </div>

        {/* Always-Visible Preset Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => {
            const active = safeSec === p.sec;
            return (
              <button
                key={p.sec}
                type="button"
                onClick={() => onChangeDuration(p.sec)}
                className={`rounded-xl px-2.5 py-1.5 font-mono-code text-[11px] font-bold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-[#0D0D12] shadow-md shadow-amber-500/25'
                    : 'border border-white/10 bg-[#0D0D12] text-zinc-300 hover:border-amber-500/45 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Fine Slider + Hard Cap Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-0.5">
        <div className="flex flex-1 items-center gap-2.5">
          <span className="font-mono-code text-[10px] text-zinc-500 shrink-0">0:30</span>
          <input
            type="range"
            min={30}
            max={HARD_MAX_SECONDS}
            step={15}
            value={safeSec}
            onChange={(e) => onChangeDuration(Math.min(HARD_MAX_SECONDS, Number(e.target.value)))}
            className="studio-slider w-full"
          />
          <span className="font-mono-code text-[10px] font-bold text-amber-400 shrink-0">
            10:00
          </span>
        </div>

        <button
          type="button"
          onClick={() => onToggleEnforceCap(!enforcePlayerCap)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition-all shrink-0 ${
            enforcePlayerCap
              ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-200'
              : 'border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          {enforcePlayerCap ? `Corte + Trava ${formatMinSec(safeSec)} ATIVOS` : 'Ativar trava no player'}
        </button>
      </div>

      {/* Row 3: Live Lyrics Overflow Guard Status */}
      {analysis && analysis.totalWords > 0 && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] ${
            analysis.wasTrimmed
              ? 'border-amber-400/45 bg-amber-500/15 text-amber-100'
              : 'border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <Scissors
              className={`h-3.5 w-3.5 shrink-0 ${
                analysis.wasTrimmed ? 'text-amber-300' : 'text-emerald-400'
              }`}
            />
            {analysis.wasTrimmed ? (
              <span>
                <strong>Letra ultrapassa {formatMinSec(safeSec)}</strong> (~
                {formatMinSec(analysis.estimatedSeconds)} estimados): o temporizador vai{' '}
                <strong>barrar automaticamente {analysis.droppedLines} linha(s) excedente(s)</strong>{' '}
                para o motor não bloquear!
              </span>
            ) : (
              <span>
                Letra dentro do limite: <strong>~{formatMinSec(analysis.estimatedSeconds)}</strong>{' '}
                ({analysis.totalWords}/{analysis.maxWords} palavras para {formatMinSec(safeSec)}).
              </span>
            )}
          </div>

          {analysis.wasTrimmed && onApplyTrimNow && (
            <button
              type="button"
              onClick={() => onApplyTrimNow(analysis.trimmedLyrics)}
              className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-[#0D0D12] hover:brightness-110 shrink-0"
            >
              Cortar Excesso Agora
            </button>
          )}
        </div>
      )}
    </div>
  );
};
