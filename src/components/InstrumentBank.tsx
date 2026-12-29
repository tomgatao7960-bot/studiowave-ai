import React, { useState } from 'react';
import { Check, Piano } from 'lucide-react';
import { INSTRUMENT_CATEGORIES } from '../data/instruments';

interface InstrumentBankProps {
  selected: string[];
  onChange: (instruments: string[]) => void;
}

export const InstrumentBank: React.FC<InstrumentBankProps> = ({ selected, onChange }) => {
  const [activeCat, setActiveCat] = useState<string>('all');

  const toggle = (inst: string) => {
    if (selected.includes(inst)) {
      onChange(selected.filter((i) => i !== inst));
    } else {
      onChange([...selected, inst]);
    }
  };

  const visibleCategories =
    activeCat === 'all'
      ? INSTRUMENT_CATEGORIES
      : INSTRUMENT_CATEGORIES.filter((c) => c.id === activeCat);

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Piano className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-white">Banco de Instrumentos (Multi-Instrumentos)</h3>
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
            {selected.length} no arranjo
          </span>
        </div>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-xs text-zinc-400 hover:text-rose-400 transition-colors"
          >
            Limpar
          </button>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setActiveCat('all')}
          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
            activeCat === 'all'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
              : 'bg-white/[0.04] text-zinc-400 hover:text-white border border-transparent'
          }`}
        >
          Todos (25)
        </button>
        {INSTRUMENT_CATEGORIES.map((cat) => {
          const countInCat = cat.instruments.filter((i) => selected.includes(i)).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCat(cat.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                activeCat === cat.id
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                  : 'bg-white/[0.04] text-zinc-400 hover:text-white border border-transparent'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
              {countInCat > 0 && (
                <span className="rounded-full bg-amber-500 text-[#0D0D12] px-1.5 text-[10px] font-bold">
                  {countInCat}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Instruments Grid */}
      <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
        {visibleCategories.map((cat) => (
          <div key={cat.id} className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
              <span>{cat.icon}</span>
              {cat.label}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {cat.instruments.map((inst) => {
                const isSelected = selected.includes(inst);
                return (
                  <button
                    key={inst}
                    type="button"
                    onClick={() => toggle(inst)}
                    className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                      isSelected
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-100 font-semibold'
                        : 'border-white/[0.07] bg-[#0D0D12]/80 text-zinc-300 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <span className="truncate">{inst}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
