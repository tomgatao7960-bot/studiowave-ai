import React, { useEffect, useState } from 'react';
import { Loader2, PlusCircle, Sparkles, Wand2, X } from 'lucide-react';
import { Track } from '../types/music';

interface ExtendEditModalProps {
  track: Track | null;
  initialAction: 'extend' | 'edit';
  onClose: () => void;
  onSubmit: (
    trackId: string,
    payload: { action: 'extend' | 'edit'; instruction: string; extraLyrics?: string }
  ) => Promise<void>;
}

export const ExtendEditModal: React.FC<ExtendEditModalProps> = ({
  track,
  initialAction,
  onClose,
  onSubmit,
}) => {
  const [action, setAction] = useState<'extend' | 'edit'>(initialAction);
  const [instruction, setInstruction] = useState('');
  const [extraLyrics, setExtraLyrics] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setAction(initialAction);
    setInstruction('');
    setExtraLyrics('');
  }, [track, initialAction]);

  if (!track) return null;

  const handleGo = async () => {
    setSubmitting(true);
    try {
      await onSubmit(track.id, {
        action,
        instruction:
          instruction.trim() ||
          (action === 'extend'
            ? 'Continue a música com uma ponte arrepiante, último refrão mais intenso e final acústico.'
            : 'Deixe o refrão mais emocionante e destaque o solo instrumental.'),
        extraLyrics: action === 'extend' ? extraLyrics.trim() : undefined,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-[#14141E] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              {action === 'extend' ? 'Estender Música' : 'Editar Trecho (Lyria 4 Multi-Turn)'}
            </h2>
            <p className="text-xs text-zinc-400 truncate max-w-[340px]">{track.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0D0D12] p-1 border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setAction('extend')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                action === 'extend'
                  ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-[#0D0D12]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Estender Música
            </button>
            <button
              type="button"
              onClick={() => setAction('edit')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                action === 'edit'
                  ? 'bg-violet-500 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              Editar Trecho
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-200">
              {action === 'extend'
                ? 'Como a música deve continuar?'
                : 'O que você quer alterar mantendo o restante idêntico?'}
            </label>
            <textarea
              rows={3}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder={
                action === 'extend'
                  ? 'Ex: Adicione mais 1 minuto com solo emocionante de saxofone, último refrão com coral e encerramento no piano.'
                  : 'Ex: Entre 0:45 e 1:05 substitua o teclado por um solo de guitarra limpa, mantendo a voz e o restante iguais.'
              }
              className="w-full rounded-xl border border-white/10 bg-[#0D0D12] p-3 text-xs text-white placeholder-zinc-500 focus:border-amber-500/50 focus:outline-none"
            />
          </div>

          {action === 'extend' && !track.instrumentalOnly && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Novos versos para a continuação (opcional)
              </label>
              <textarea
                rows={4}
                value={extraLyrics}
                onChange={(e) => setExtraLyrics(e.target.value)}
                placeholder="[Ponte]\nEscreva novos versos para cantar na extensão ou deixe vazio para a IA continuar..."
                className="w-full rounded-xl border border-white/10 bg-[#0D0D12] p-3 text-xs text-white placeholder-zinc-500 focus:border-amber-500/50 focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-white/[0.08] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleGo}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-5 py-2 text-xs font-bold text-[#0D0D12] hover:brightness-110 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {action === 'extend' ? 'Gerar Versão Estendida' : 'Aplicar Edição'}
          </button>
        </div>
      </div>
    </div>
  );
};
