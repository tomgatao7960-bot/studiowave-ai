import React from 'react';
import { Globe, HeartPulse, Mic2, ShieldCheck } from 'lucide-react';
import { VOICE_FORMATIONS, VOICE_LANGUAGES, VOICE_TIMBRES } from '../data/voices';
import { VoiceConfig } from '../types/music';

interface VoiceBankProps {
  value: VoiceConfig;
  onChange: (next: VoiceConfig) => void;
  disabled?: boolean;
}

export const VoiceBank: React.FC<VoiceBankProps> = ({ value, onChange, disabled }) => {
  const update = (patch: Partial<VoiceConfig>) => onChange({ ...value, ...patch });

  return (
    <div
      className={`rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-4 transition-opacity ${
        disabled ? 'opacity-45 pointer-events-none' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Mic2 className="h-4 w-4 text-rose-400" />
          <h3 className="text-sm font-semibold text-white">Banco de Vozes Naturais</h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
          <ShieldCheck className="h-3 w-3" />
          Zero Voz Robotizada
        </span>
      </div>

      {/* Formação Vocal */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Gênero e Formação Vocal
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {VOICE_FORMATIONS.map((f) => {
            const active = value.formation === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => update({ formation: f.id })}
                className={`rounded-xl border px-3 py-2 text-left transition-all ${
                  active
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-100 shadow-sm shadow-amber-500/10'
                    : 'border-white/[0.07] bg-[#0D0D12]/80 text-zinc-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <div className="text-xs font-semibold leading-tight">{f.label}</div>
                <div className="mt-0.5 text-[10px] text-zinc-500 line-clamp-1">{f.hint}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Timbre e Textura */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Timbre e Textura Vocal
        </label>
        <div className="flex flex-wrap gap-1.5">
          {VOICE_TIMBRES.map((t) => {
            const active = value.timbre === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => update({ timbre: t.id })}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-[#0D0D12] font-semibold'
                    : 'border border-white/[0.07] bg-[#0D0D12]/80 text-zinc-300 hover:border-rose-400/40 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sliders: Emoção & Naturalidade Vocal */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-[#0D0D12]/70 p-3.5 border border-white/[0.05]">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-zinc-200">
              <HeartPulse className="h-3.5 w-3.5 text-rose-400" />
              Emoção
            </span>
            <span className="font-mono-code text-[11px] font-semibold text-amber-300">
              {value.emotion}% •{' '}
              {value.emotion >= 80 ? 'Intensa' : value.emotion >= 50 ? 'Expressiva' : 'Calma'}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={value.emotion}
            onChange={(e) => update({ emotion: Number(e.target.value) })}
            className="studio-slider w-full"
          />
          <div className="flex justify-between text-[10px] text-zinc-500">
            <span>Calma</span>
            <span>Intensa</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-200">Naturalidade Vocal</span>
            <span className="font-mono-code text-[11px] font-semibold text-emerald-300">
              {value.naturalness}% Humana
            </span>
          </div>
          <input
            type="range"
            min={40}
            max={100}
            value={value.naturalness}
            onChange={(e) => update({ naturalness: Number(e.target.value) })}
            className="studio-slider w-full"
          />
          <div className="flex justify-between text-[10px] text-zinc-500">
            <span>Polida</span>
            <span>Respiração & Vibrato Orgânico</span>
          </div>
        </div>
      </div>

      {/* Idioma do Vocal */}
      <div className="space-y-1.5">
        <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          <Globe className="h-3.5 w-3.5 text-amber-400" />
          Idioma do Vocal
        </label>
        <div className="flex flex-wrap gap-1.5">
          {VOICE_LANGUAGES.map((lang) => {
            const active = value.language === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => update({ language: lang.id })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'border border-amber-500/50 bg-amber-500/20 text-amber-200 font-semibold'
                    : 'border border-white/[0.07] bg-[#0D0D12]/80 text-zinc-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <span>{lang.flag}</span>
                <span>{lang.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
