import React, { useState } from 'react';
import {
  ArrowRight,
  Globe,
  Loader2,
  Music,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { AUTO_MOOD_CHIPS } from '../data/presets';
import { VOICE_LANGUAGES } from '../data/voices';
import { AutoSongConcept } from '../types/music';
import { musicEngineService } from '../services/musicEngineService';

interface AutoModeViewProps {
  onCreateAuto: (options: { language: string; moodHint: string; concept?: AutoSongConcept }) => Promise<void>;
  onSendToCustom: (concept: AutoSongConcept) => void;
  isBusy: boolean;
}

export const AutoModeView: React.FC<AutoModeViewProps> = ({
  onCreateAuto,
  onSendToCustom,
  isBusy,
}) => {
  const [language, setLanguage] = useState('Português (Brasil)');
  const [moodHint, setMoodHint] = useState('');
  const [surpriseLoading, setSurpriseLoading] = useState(false);
  const [surpriseError, setSurpriseError] = useState<string | null>(null);
  const [previewConcept, setPreviewConcept] = useState<AutoSongConcept | null>(null);

  const handleSurpriseMe = async () => {
    setSurpriseLoading(true);
    setSurpriseError(null);
    try {
      const concept = await musicEngineService.surpriseMe(language, moodHint || undefined);
      setPreviewConcept(concept);
    } catch (err) {
      setSurpriseError((err as Error).message || 'Não foi possível gerar uma ideia agora. Tente novamente.');
    } finally {
      setSurpriseLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Hero One-Click Studio Card */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-br from-[#1C1726] via-[#16161F] to-[#1A1412] p-6 shadow-2xl shadow-amber-950/20">
        <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-rose-500/10 blur-3xl" />

        <div className="relative space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            Produção Musical Autônoma em 1 Clique
          </div>

          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Deixe o estúdio compor uma música completa para você
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Sem precisar digitar nada: o StudioWave escolhe tema criativo, fusão de gêneros,
              instrumentos reais, voz humana natural, escreve a letra com estrutura profissional e
              já inicia a produção completa na hora.
            </p>
          </div>

          {/* Quick Preferences */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-3">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                <Globe className="h-3.5 w-3.5 text-amber-400" />
                Idioma Preferido
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0D0D12] px-3 py-2 text-xs font-medium text-white focus:border-amber-500/50 focus:outline-none"
              >
                {VOICE_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.flag} {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-3">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                <Music className="h-3.5 w-3.5 text-rose-400" />
                Clima Opcional
              </label>
              <select
                value={moodHint}
                onChange={(e) => setMoodHint(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0D0D12] px-3 py-2 text-xs font-medium text-white focus:border-amber-500/50 focus:outline-none"
              >
                {AUTO_MOOD_CHIPS.map((m) => (
                  <option key={m.label} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {surpriseError && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {surpriseError}
            </div>
          )}

          {/* Main Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onCreateAuto({ language, moodHint })}
              className="group relative flex-1 flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-6 py-4 text-base font-bold text-[#0D0D12] shadow-xl shadow-amber-500/25 transition-all hover:brightness-110 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
            >
              {isBusy && <Loader2 className="h-5 w-5 animate-spin" />}
              <span>✨ Criar Música Sozinha</span>
            </button>

            <button
              type="button"
              disabled={surpriseLoading}
              onClick={handleSurpriseMe}
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.05] px-5 py-4 text-sm font-semibold text-zinc-100 transition-all hover:border-amber-400/50 hover:bg-white/[0.09] disabled:opacity-60"
            >
              {surpriseLoading && <Loader2 className="h-4 w-4 animate-spin text-amber-400" />}
              <span>🎲 Surpreenda-me</span>
            </button>
          </div>
        </div>
      </div>

      {/* Pipeline Feature Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            step: '01',
            title: 'Direção Criativa',
            desc: 'Tema original, gêneros combinados, voz natural e arranjo de estúdio.',
          },
          {
            step: '02',
            title: 'Letra Profissional',
            desc: 'Estrutura completa com [Intro], [Versos], [Refrão], [Solo] e [Final].',
          },
          {
            step: '03',
            title: 'Master + Capa + Karaokê',
            desc: 'Áudio completo em 48 kHz, capa automática e letra sincronizada no player.',
          },
        ].map((card) => (
          <div
            key={card.step}
            className="rounded-2xl border border-white/[0.07] bg-[#16161F] p-4 space-y-1.5"
          >
            <span className="font-mono-code text-[11px] font-bold text-amber-400">ETAPA {card.step}</span>
            <h3 className="text-sm font-semibold text-white">{card.title}</h3>
            <p className="text-xs leading-relaxed text-zinc-400">{card.desc}</p>
          </div>
        ))}
      </div>

      {/* Surprise-Me Preview Box */}
      {previewConcept && (
        <div className="rounded-2xl border border-violet-500/30 bg-gradient-to-b from-violet-500/[0.08] to-[#16161F] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                <Wand2 className="h-3.5 w-3.5" />
                Ideia Gerada (Surpreenda-me)
              </span>
              <h3 className="mt-1 font-display text-xl font-bold text-white">{previewConcept.title}</h3>
              <p className="mt-1 text-xs text-zinc-300 leading-relaxed">{previewConcept.description}</p>
            </div>
            <button
              type="button"
              onClick={handleSurpriseMe}
              disabled={surpriseLoading}
              className="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.1]"
            >
              Outra Ideia
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {previewConcept.genres.map((g) => (
              <span
                key={g}
                className="rounded-lg bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-[11px] font-semibold text-amber-200"
              >
                {g}
              </span>
            ))}
            <span className="rounded-lg bg-rose-500/15 border border-rose-500/30 px-2.5 py-1 text-[11px] font-semibold text-rose-200">
              {previewConcept.voice.formation} • {previewConcept.voice.timbre}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {previewConcept.instruments.map((inst) => (
              <span
                key={inst}
                className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] text-zinc-300"
              >
                {inst}
              </span>
            ))}
          </div>

          <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-[#0D0D12] p-3.5 font-sans text-xs leading-relaxed text-zinc-300">
            {previewConcept.lyrics}
          </pre>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onCreateAuto({ language, moodHint, concept: previewConcept })}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-4 py-2.5 text-sm font-bold text-[#0D0D12] hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              Gerar Essa Música Agora
            </button>
            <button
              type="button"
              onClick={() => onSendToCustom(previewConcept)}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/[0.1]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
              Ajustar no Personalizado
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
