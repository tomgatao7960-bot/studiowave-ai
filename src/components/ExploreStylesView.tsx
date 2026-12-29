import React from 'react';
import { ArrowUpRight, Compass, Sparkles } from 'lucide-react';
import { EXPLORE_RECIPES, StyleFusionRecipe } from '../data/genres';

interface ExploreStylesViewProps {
  onApplyRecipe: (recipe: StyleFusionRecipe) => void;
  onGenerateRecipeNow: (recipe: StyleFusionRecipe) => void;
}

export const ExploreStylesView: React.FC<ExploreStylesViewProps> = ({
  onApplyRecipe,
  onGenerateRecipeNow,
}) => {
  return (
    <div className="space-y-5 pb-6">
      <div className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#1A1624] to-[#16161F] p-5">
        <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
          <Compass className="h-4 w-4" />
          Curadoria de Estúdio
        </div>
        <h2 className="mt-1 font-display text-2xl font-bold text-white">
          Explorar Estilos & Fusões Prontas
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Clique em qualquer receita para carregar gêneros, instrumentos e voz humana natural no
          Modo Personalizado — ou gere uma música direto em 1 clique.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {EXPLORE_RECIPES.map((recipe) => (
          <div
            key={recipe.id}
            className={`group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br ${recipe.accent} bg-[#16161F] p-4 flex flex-col justify-between gap-4 transition-all hover:border-amber-500/35`}
          >
            <div className="space-y-2.5">
              <h3 className="font-display text-base font-bold text-white group-hover:text-amber-200 transition-colors">
                {recipe.name}
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">{recipe.subtitle}</p>

              <div className="flex flex-wrap gap-1.5">
                {recipe.genres.map((g) => (
                  <span
                    key={g}
                    className="rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
                  >
                    {g}
                  </span>
                ))}
                <span className="rounded-md bg-white/[0.07] px-2 py-0.5 text-[11px] text-zinc-300">
                  {recipe.voiceFormation} • {recipe.voiceTimbre}
                </span>
              </div>

              <div className="flex flex-wrap gap-1">
                {recipe.instruments.map((inst) => (
                  <span
                    key={inst}
                    className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] text-zinc-400"
                  >
                    {inst}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onApplyRecipe(recipe)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.1]"
              >
                Usar no Editor
                <ArrowUpRight className="h-3.5 w-3.5 text-amber-400" />
              </button>
              <button
                type="button"
                onClick={() => onGenerateRecipeNow(recipe)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-3.5 py-2 text-xs font-bold text-[#0D0D12] hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Gerar Agora
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
