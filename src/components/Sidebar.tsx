import React from 'react';
import {
  AudioWaveform,
  BookOpen,
  Compass,
  Heart,
  Library,
  Settings,
  Sliders,
  Smartphone,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import { NavSection, PublicSettings } from '../types/music';

interface SidebarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  onOpenSettings: () => void;
  onOpenInstallApp: () => void;
  isAppInstalled: boolean;
  settings: PublicSettings | null;
  tracksCount: number;
  favoritesCount: number;
  storiesCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  onOpenSettings,
  onOpenInstallApp,
  isAppInstalled,
  settings,
  tracksCount,
  favoritesCount,
  storiesCount,
}) => {
  const isRealEngine = settings && settings.effectiveProvider !== 'demo';

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    accent?: 'amber' | 'violet' | 'emerald';
  }> = [
    { id: 'create', label: 'Criar', icon: <Wand2 className="h-4 w-4" />, accent: 'amber' },
    {
      id: 'story',
      label: 'Histórias Cantadas',
      icon: <BookOpen className="h-4 w-4" />,
      badge: storiesCount || undefined,
      accent: 'violet',
    },
    {
      id: 'harmonize',
      label: 'Harmonizar & Consertar',
      icon: <Sliders className="h-4 w-4" />,
      accent: 'emerald',
    },
    {
      id: 'library',
      label: 'Biblioteca',
      icon: <Library className="h-4 w-4" />,
      badge: tracksCount || undefined,
    },
    { id: 'explore', label: 'Explorar Estilos', icon: <Compass className="h-4 w-4" /> },
    {
      id: 'favorites',
      label: 'Meus Favoritos',
      icon: <Heart className="h-4 w-4" />,
      badge: favoritesCount || undefined,
    },
  ];

  return (
    <aside className="hidden md:flex w-56 xl:w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#101017] select-none">
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 shadow-lg shadow-amber-500/25">
          <AudioWaveform className="h-5 w-5 text-[#0D0D12] stroke-[2.4]" />
          <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-violet-500 ring-2 ring-[#101017]">
            <Sparkles className="h-2 w-2 text-white" />
          </span>
        </div>
        <div>
          <h1 className="font-display text-lg font-bold tracking-tight text-white leading-tight">
            StudioWave <span className="text-amber-400">AI</span>
          </h1>
          <p className="text-[11px] font-medium text-zinc-400">Estúdio Musical & Histórias</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-2 overflow-y-auto">
        <p className="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Estúdio
        </p>
        {navItems.map((item) => {
          const isActive = activeNav === item.id;
          const activeClass =
            item.accent === 'violet'
              ? 'bg-violet-500/15 text-violet-200 border border-violet-500/30 shadow-sm shadow-violet-500/10'
              : item.accent === 'emerald'
              ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/35 shadow-sm shadow-emerald-500/10'
              : 'bg-gradient-to-r from-amber-500/20 to-rose-500/10 text-amber-200 border border-amber-500/30 shadow-sm shadow-amber-500/10';
          return (
            <button
              key={item.id}
              onClick={() => onSelectNav(item.id)}
              className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? activeClass
                  : 'border border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
              }`}
            >
              <span className="flex items-center gap-3">
                <span
                  className={
                    isActive
                      ? item.accent === 'violet'
                        ? 'text-violet-400'
                        : item.accent === 'emerald'
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                      : 'text-zinc-500 group-hover:text-zinc-300'
                  }
                >
                  {item.icon}
                </span>
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isActive
                      ? 'bg-black/30 text-white'
                      : 'bg-white/[0.06] text-zinc-400 group-hover:text-zinc-200'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Install App + Engine Status Card */}
      <div className="p-3.5 space-y-2.5 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={onOpenInstallApp}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/20 transition-all"
        >
          <Smartphone className="h-3.5 w-3.5 text-violet-300" />
          {isAppInstalled ? 'Abrir no Celular (Wi-Fi)' : 'Instalar App (PC / Celular)'}
        </button>

        <div
          className={`rounded-xl border p-3.5 transition-all ${
            isRealEngine
              ? 'border-emerald-500/25 bg-emerald-500/[0.06]'
              : 'border-amber-500/25 bg-gradient-to-br from-amber-500/[0.09] to-rose-500/[0.04]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-white">
              <span
                className={`h-2 w-2 rounded-full ${
                  isRealEngine
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                    : 'bg-amber-400 animate-pulse'
                }`}
              />
              {isRealEngine
                ? settings?.effectiveProvider === 'colab-gpu'
                  ? 'Colab GPU • ACE-Step 1.5'
                  : settings?.effectiveProvider === 'heartmula'
                  ? 'HeartMuLa Oficial (MP3)'
                  : settings?.effectiveProvider === 'heartmula-v2'
                  ? 'HeartMuLa Servidor 2 (WAV)'
                  : settings?.effectiveProvider === 'gemini'
                  ? `Lyria (${settings.lyriaModel})`
                  : settings?.effectiveProvider.toUpperCase()
                : 'Modo Demonstração'}
            </span>
            <Zap className={`h-3.5 w-3.5 ${isRealEngine ? 'text-emerald-400' : 'text-amber-400'}`} />
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
            {isRealEngine
              ? settings?.effectiveProvider === 'colab-gpu'
                ? 'GPU L4/T4 do Colab ativa: até 10:00 na L4 (5:00 na T4) em 48 kHz!'
                : settings?.effectiveProvider === 'heartmula' || settings?.effectiveProvider === 'heartmula-v2'
                ? 'Voz humana cantando + instrumentos reais ativos gratuitamente.'
                : 'Voz humana realista 48 kHz + capas automáticas ativos.'
              : 'Prévias instrumentais locais ativas. Selecione Colab GPU, HeartMuLa ou Lyria 4.'}
          </p>
          <button
            onClick={onOpenSettings}
            className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
              isRealEngine
                ? 'bg-white/[0.07] text-zinc-200 hover:bg-white/[0.12]'
                : 'bg-gradient-to-r from-amber-500 to-rose-500 text-[#0D0D12] hover:brightness-110 shadow-md shadow-amber-500/20'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            {isRealEngine ? 'Configurar Motor' : 'Ativar Voz Real (Lyria 4)'}
          </button>
        </div>
      </div>
    </aside>
  );
};
