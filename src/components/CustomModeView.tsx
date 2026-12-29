import React, { useRef, useState } from 'react';
import {
  Ban,
  ChevronDown,
  ChevronUp,
  Code2,
  FileMusic,
  Loader2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { LYRIC_METATAGS, NEGATIVE_PROMPT_CHIPS } from '../data/presets';
import { buildTechnicalPromptPreview, musicEngineService } from '../services/musicEngineService';
import { VoiceConfig } from '../types/music';
import { GenreSelector } from './GenreSelector';
import { InstrumentBank } from './InstrumentBank';
import { VoiceBank } from './VoiceBank';

export interface CustomFormState {
  title: string;
  prompt: string;
  lyrics: string;
  genres: string[];
  instruments: string[];
  voice: VoiceConfig;
  instrumentalOnly: boolean;
  negativePrompt: string;
}

interface CustomModeViewProps {
  form: CustomFormState;
  onChange: (next: CustomFormState) => void;
  onGenerate: () => Promise<void>;
  isBusy: boolean;
}

export const CustomModeView: React.FC<CustomModeViewProps> = ({
  form,
  onChange,
  onGenerate,
  isBusy,
}) => {
  const lyricsRef = useRef<HTMLTextAreaElement | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsError, setLyricsError] = useState<string | null>(null);
  const [showPromptPreview, setShowPromptPreview] = useState(false);

  const update = (patch: Partial<CustomFormState>) => onChange({ ...form, ...patch });

  const insertMetatag = (tag: string) => {
    const el = lyricsRef.current;
    if (!el) {
      update({ lyrics: `${form.lyrics}${form.lyrics ? '\n\n' : ''}${tag}\n` });
      return;
    }
    const start = el.selectionStart ?? form.lyrics.length;
    const end = el.selectionEnd ?? form.lyrics.length;
    const prefix = start > 0 && form.lyrics[start - 1] !== '\n' ? '\n\n' : '';
    const insertion = `${prefix}${tag}\n`;
    const nextLyrics = form.lyrics.slice(0, start) + insertion + form.lyrics.slice(end);
    update({ lyrics: nextLyrics });
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + insertion.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const addNegativeChip = (chip: string) => {
    if (form.negativePrompt.toLowerCase().includes(chip.toLowerCase())) return;
    const sep = form.negativePrompt.trim() ? ', ' : '';
    update({ negativePrompt: `${form.negativePrompt.trim()}${sep}${chip}` });
  };

  const handleGenerateLyrics = async () => {
    setLyricsLoading(true);
    setLyricsError(null);
    try {
      const res = await musicEngineService.generateLyrics({
        prompt: form.prompt || form.title || 'Uma música original inesquecível',
        genres: form.genres,
        instruments: form.instruments,
        voice: form.voice,
      });
      update({
        title: form.title.trim() ? form.title : res.title,
        lyrics: res.lyrics,
        instrumentalOnly: false,
      });
    } catch (err) {
      setLyricsError((err as Error).message || 'Não foi possível gerar a letra agora. Tente novamente.');
    } finally {
      setLyricsLoading(false);
    }
  };

  const technicalPreview = buildTechnicalPromptPreview({
    title: form.title,
    description: form.prompt,
    genres: form.genres,
    instruments: form.instruments,
    voice: form.voice,
    instrumentalOnly: form.instrumentalOnly,
    negativePrompt: form.negativePrompt,
  });

  return (
    <div className="space-y-4 pb-6">
      {/* Main Prompt Instruction Box */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-semibold text-white">
            O que você quer que eu faça?
          </label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => update({ title: e.target.value })}
            placeholder="Título da música (opcional)"
            className="w-full sm:w-64 rounded-xl border border-white/[0.08] bg-[#0D0D12] px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-amber-500/50 focus:outline-none"
          />
        </div>
        <textarea
          rows={3}
          value={form.prompt}
          onChange={(e) => update({ prompt: e.target.value })}
          placeholder='Ex: "Uma balada romântica de sertanejo universitário com violão de aço, sanfona suave e voz masculina emocionada, falando sobre saudade"'
          className="w-full resize-none rounded-xl border border-white/[0.08] bg-[#0D0D12] p-3.5 text-sm leading-relaxed text-white placeholder-zinc-500 focus:border-amber-500/50 focus:outline-none"
        />
      </div>

      {/* Lyrics Editor + Metatags + Instrumental Toggle */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileMusic className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">Editor de Letra com Metatags</h3>
          </div>

          <div className="flex items-center gap-3">
            {/* Instrumental Switch */}
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-300">
              <span>Apenas Instrumental</span>
              <button
                type="button"
                role="switch"
                aria-checked={form.instrumentalOnly}
                onClick={() => update({ instrumentalOnly: !form.instrumentalOnly })}
                className={`relative h-5 w-9 rounded-full transition-colors ${
                  form.instrumentalOnly ? 'bg-amber-500' : 'bg-white/15'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                    form.instrumentalOnly ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </label>

            {/* Generate Lyrics with AI */}
            <button
              type="button"
              disabled={lyricsLoading || form.instrumentalOnly}
              onClick={handleGenerateLyrics}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 transition-all hover:bg-violet-500/25 disabled:opacity-40"
            >
              {lyricsLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5 text-violet-400" />
              )}
              Gerar Letra com IA
            </button>
          </div>
        </div>

        {lyricsError && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {lyricsError}
          </div>
        )}

        {/* Clickable Metatag Toolbar */}
        {!form.instrumentalOnly && (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-zinc-500 mr-1">Inserir tag:</span>
              {LYRIC_METATAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => insertMetatag(tag)}
                  className="rounded-lg border border-white/[0.08] bg-[#0D0D12] px-2 py-1 font-mono-code text-[11px] font-medium text-amber-300 hover:border-amber-500/40 hover:bg-amber-500/10 transition-all"
                >
                  {tag}
                </button>
              ))}
            </div>

            <textarea
              ref={lyricsRef}
              rows={7}
              value={form.lyrics}
              onChange={(e) => update({ lyrics: e.target.value })}
              placeholder={`[Intro]\n(Violão dedilhado suave)\n\n[Verso 1]\nEscreva sua letra aqui ou clique em "Gerar Letra com IA"...\n\n[Refrão]\n...`}
              className="w-full rounded-xl border border-white/[0.08] bg-[#0D0D12] p-3.5 font-sans text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-amber-500/50 focus:outline-none"
            />
          </>
        )}

        {form.instrumentalOnly && (
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-xs text-amber-200">
            Modo <strong>Apenas Instrumental</strong> ativo: os vocais foram desativados e todo o
            foco será na riqueza dos instrumentos escolhidos.
          </div>
        )}
      </div>

      {/* Genres */}
      <GenreSelector selected={form.genres} onChange={(genres) => update({ genres })} />

      {/* Natural Human Voice Bank */}
      <VoiceBank
        value={form.voice}
        onChange={(voice) => update({ voice })}
        disabled={form.instrumentalOnly}
      />

      {/* Multi-Instrument Bank */}
      <InstrumentBank
        selected={form.instruments}
        onChange={(instruments) => update({ instruments })}
      />

      {/* Negative Prompt ("O que EVITAR") */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <Ban className="h-4 w-4 text-rose-400" />
          <label className="text-sm font-semibold text-white">
            O que EVITAR (Prompt Negativo)
          </label>
        </div>
        <input
          type="text"
          value={form.negativePrompt}
          onChange={(e) => update({ negativePrompt: e.target.value })}
          placeholder="Ex: sem autotune excessivo, sem voz metálica, sem bateria eletrônica"
          className="w-full rounded-xl border border-white/[0.08] bg-[#0D0D12] px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-rose-400/50 focus:outline-none"
        />
        <div className="flex flex-wrap gap-1.5">
          {NEGATIVE_PROMPT_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => addNegativeChip(chip)}
              className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-1 text-[11px] text-zinc-400 hover:border-rose-400/40 hover:text-rose-200 transition-colors"
            >
              + {chip}
            </button>
          ))}
        </div>
      </div>

      {/* Collapsible Technical Prompt Inspector */}
      <div className="rounded-2xl border border-white/[0.06] bg-[#12121A] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowPromptPreview(!showPromptPreview)}
          className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-zinc-400 hover:text-zinc-200"
        >
          <span className="flex items-center gap-2">
            <Code2 className="h-3.5 w-3.5 text-amber-400" />
            Ver Prompt Técnico Otimizado para o Motor de Áudio
          </span>
          {showPromptPreview ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {showPromptPreview && (
          <pre className="border-t border-white/[0.06] bg-black/30 p-3.5 font-mono-code text-[11px] leading-relaxed text-zinc-300 whitespace-pre-wrap">
            {technicalPreview}
          </pre>
        )}
      </div>

      {/* Generate CTA */}
      <button
        type="button"
        disabled={isBusy}
        onClick={onGenerate}
        className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-6 py-4 text-base font-bold text-[#0D0D12] shadow-xl shadow-amber-500/20 transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
      >
        {isBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
        <span>Criar Música no Estúdio</span>
      </button>
    </div>
  );
};
