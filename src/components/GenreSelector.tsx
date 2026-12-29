import React, { useMemo, useState } from 'react';
import { Music2, Search, X } from 'lucide-react';
import { GENRE_CATEGORIES } from '../data/genres';

interface GenreSelectorProps {
  selected: string[];
  onChange: (genres: string[]) => void;
  compact?: boolean;
}

export const GenreSelector: React.FC<GenreSelectorProps> = ({ selected, onChange, compact }) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const toggleGenre = (genre: string) => {
    if (selected.includes(genre)) {
      onChange(selected.filter((g) => g !== genre));
    } else {
      onChange([...selected, genre]);
    }
  };

  const filteredCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GENRE_CATEGORIES.filter((c) => activeCategory === 'all' || c.id === activeCategory)
      .map((cat) => ({
        ...cat,
        genres: cat.genres.filter((g) => !q || g.toLowerCase().includes(q)),
      }))
      .filter((cat) => cat.genres.length > 0);
  }, [query, activeCategory]);

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Music2 className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-white">Gêneros Musicais (Combináveis)</h3>
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
            {selected.length} selecionado{selected.length === 1 ? '' : 's'}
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

      {/* Selected Fusion Preview */}
      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-black/25 p-2 border border-white/[0.05]">
          {selected.map((g, idx) => (
            <React.Fragment key={g}>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500/20 to-rose-500/15 border border-amber-500/35 px-2.5 py-1 text-xs font-semibold text-amber-200">
                {g}
                <button
                  type="button"
                  onClick={() => toggleGenre(g)}
                  className="rounded-full hover:bg-black/30 p-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
              {idx < selected.length - 1 && <span className="text-xs font-bold text-zinc-500">+</span>}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Search + Category Tabs */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar gênero (ex: Sertanejo, MPB, Lo-Fi, Rock...)"
            className="w-full rounded-xl border border-white/[0.08] bg-[#0D0D12] py-2 pl-9 pr-3 text-xs text-white placeholder-zinc-500 focus:border-amber-500/50 focus:outline-none"
          />
        </div>
        <div className="flex gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
              activeCategory === 'all'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            Todos
          </button>
          {GENRE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                activeCategory === cat.id
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Categorized Genre Pills */}
      <div className={`space-y-3 overflow-y-auto pr-1 ${compact ? 'max-h-56' : 'max-h-80'}`}>
        {filteredCategories.map((cat) => (
          <div key={cat.id} className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{cat.label}</p>
            <div className="flex flex-wrap gap-1.5">
              {cat.genres.map((genre) => {
                const isSelected = selected.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => toggleGenre(genre)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                      isSelected
                        ? 'bg-amber-500 text-[#0D0D12] font-semibold shadow-sm shadow-amber-500/25'
                        : 'border border-white/[0.07] bg-[#0D0D12]/80 text-zinc-300 hover:border-amber-500/40 hover:text-white'
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {filteredCategories.length === 0 && (
          <p className="py-4 text-center text-xs text-zinc-500">
            Nenhum gênero encontrado para "{query}".
          </p>
        )}
      </div>
    </div>
  );
};
