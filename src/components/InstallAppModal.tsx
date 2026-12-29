import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Laptop,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
  canInstallNative: boolean;
  isInstalled: boolean;
  onTriggerNativeInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

interface NetworkInfo {
  port: number;
  localUrl: string;
  networkUrls: string[];
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  open,
  onClose,
  canInstallNative,
  isInstalled,
  onTriggerNativeInstall,
}) => {
  const [netInfo, setNetInfo] = useState<NetworkInfo | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [installMsg, setInstallMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setInstallMsg(null);
    fetch('/api/network-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setNetInfo(data as NetworkInfo);
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const copyText = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 2200);
    } catch {
      // fallback ignore
    }
  };

  const handleNativeClick = async () => {
    const outcome = await onTriggerNativeInstall();
    if (outcome === 'accepted') {
      setInstallMsg('StudioWave AI instalado com sucesso como aplicativo!');
    } else if (outcome === 'unavailable') {
      setInstallMsg(
        'Clique no ícone de "Instalar aplicativo" na barra de endereço do Edge/Chrome (canto superior direito) ou use StudioWave-App.bat na pasta do projeto.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-white/15 bg-[#14141E] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon-192.png"
              alt="StudioWave AI"
              className="h-10 w-10 rounded-2xl border border-amber-500/30 shadow-md"
            />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Instalar StudioWave AI como App
              </h2>
              <p className="text-xs text-zinc-400">
                Use como aplicativo nativo no Windows, Android e iPhone
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Desktop Install Card */}
          <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/[0.09] to-[#0D0D12] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Laptop className="h-4 w-4 text-amber-400" />
              Instalar no Computador (Windows / Edge / Chrome)
            </div>

            {isInstalled ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                Você já está rodando o StudioWave AI em modo App instalado!
              </div>
            ) : (
              <>
                <p className="text-xs leading-relaxed text-zinc-300">
                  Instale com ícone próprio na Área de Trabalho e Menu Iniciar — abre em janela
                  dedicada de estúdio sem barra de navegador.
                </p>
                <button
                  type="button"
                  onClick={handleNativeClick}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-4 py-3 text-sm font-bold text-[#0D0D12] shadow-lg shadow-amber-500/20 hover:brightness-110 transition-all"
                >
                  <Download className="h-4 w-4" />
                  {canInstallNative
                    ? 'Instalar StudioWave AI Agora (1 Clique)'
                    : 'Como Instalar no Edge / Chrome'}
                </button>
                {installMsg && (
                  <p className="rounded-xl border border-white/10 bg-black/30 p-3 text-[11px] leading-relaxed text-amber-200">
                    {installMsg}
                  </p>
                )}
                <p className="text-[11px] text-zinc-400">
                  Dica rápida: você também pode dar duplo clique em{' '}
                  <code className="rounded bg-white/10 px-1.5 py-0.5 text-amber-300">
                    StudioWave-App.bat
                  </code>{' '}
                  na pasta do projeto para abrir sempre em janela nativa de aplicativo!
                </p>
              </>
            )}
          </div>

          {/* Mobile Wi-Fi Access & Install */}
          <div className="rounded-2xl border border-violet-500/25 bg-[#0D0D12] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Smartphone className="h-4 w-4 text-violet-400" />
              Abrir e Instalar no Celular (Mesmo Wi-Fi)
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              Com o celular conectado na mesma rede Wi-Fi do computador, abra o endereço abaixo no
              navegador do celular:
            </p>

            {netInfo && netInfo.networkUrls.length > 0 ? (
              <div className="space-y-2">
                {netInfo.networkUrls.map((url) => (
                  <div
                    key={url}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#16161F] px-3.5 py-2.5"
                  >
                    <span className="flex items-center gap-2 font-mono-code text-xs font-semibold text-amber-300 truncate">
                      <Wifi className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      {url}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(url)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/[0.07] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/[0.14]"
                    >
                      {copiedUrl === url ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-white/10 bg-[#16161F] px-3.5 py-2.5 font-mono-code text-xs text-zinc-300">
                http://SEU-IP-LOCAL:3001
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-[11px] text-zinc-300">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-1">
                <div className="font-bold text-white">Android (Chrome / Edge)</div>
                <p className="text-zinc-400 leading-relaxed">
                  Abra o link acima → toque no menu <strong>⋮</strong> →{' '}
                  <strong>Adicionar à tela inicial / Instalar app</strong>.
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-1">
                <div className="font-bold text-white">iPhone / iPad (Safari)</div>
                <p className="text-zinc-400 leading-relaxed">
                  Abra o link acima → toque em <strong>Compartilhar (↑)</strong> →{' '}
                  <strong>Adicionar à Tela de Início</strong>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
