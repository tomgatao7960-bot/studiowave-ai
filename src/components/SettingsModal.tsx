import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Settings,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { musicEngineService } from '../services/musicEngineService';
import { AudioFormat, EngineProvider, LyriaModel, PublicSettings } from '../types/music';

interface SettingsModalProps {
  open: boolean;
  settings: PublicSettings | null;
  onClose: () => void;
  onSaved: (updated: PublicSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onClose,
  onSaved,
}) => {
  const [provider, setProvider] = useState<EngineProvider>('colab-gpu');
  const [geminiKey, setGeminiKey] = useState('');
  const [hfToken, setHfToken] = useState('');
  const [colabUrl, setColabUrl] = useState('');
  const [lyriaModel, setLyriaModel] = useState<LyriaModel>('lyria-4');
  const [preferredAudioFormat, setPreferredAudioFormat] = useState<AudioFormat>('mp3');
  const [autoCoverArt, setAutoCoverArt] = useState(true);
  const [autoAiSyncLyrics, setAutoAiSyncLyrics] = useState(false);

  const [elevenLabsKey, setElevenLabsKey] = useState('');
  const [sunoUrl, setSunoUrl] = useState('');
  const [sunoKey, setSunoKey] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customKey, setCustomKey] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingColab, setTestingColab] = useState(false);
  const [colabTestResult, setColabTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setTestResult(null);
    setColabTestResult(null);
    setSaveError(null);

    const applySettings = (s: PublicSettings) => {
      setProvider(s.provider);
      setLyriaModel(s.lyriaModel);
      setPreferredAudioFormat(s.preferredAudioFormat);
      setAutoCoverArt(s.autoCoverArt);
      setAutoAiSyncLyrics(s.autoAiSyncLyrics);
      setSunoUrl(s.sunoApiUrl || '');
      setCustomUrl(s.customEndpointUrl || '');
      setColabUrl(s.colabUrl || '');
      setGeminiKey('');
      setHfToken('');
      setElevenLabsKey('');
      setSunoKey('');
      setCustomKey('');
      if (s.provider === 'colab-gpu' && s.colabUrl) {
        musicEngineService
          .testColabUrl(s.colabUrl)
          .then((res) => setColabTestResult(res))
          .catch(() => {});
      }
    };

    if (settings) applySettings(settings);
    // Always fetch latest settings from server so background updates (like auto-linked L4 URL) appear immediately
    musicEngineService
      .getSettings()
      .then((fresh) => {
        applySettings(fresh);
        onSaved(fresh);
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const missingKeyReason =
    provider === 'colab-gpu' && !colabUrl.trim()
      ? 'Abra o Notebook do Colab, aperte Ctrl+F9 e cole o link https://....trycloudflare.com abaixo.'
      : provider === 'gemini' && !geminiKey.trim() && !settings?.hasGeminiKey
      ? 'Cole sua chave GEMINI_API_KEY abaixo para ativar o Lyria 4.'
      : provider === 'elevenlabs' && !elevenLabsKey.trim() && !settings?.hasElevenLabsKey
      ? 'Cole sua ElevenLabs API Key abaixo para ativar este motor.'
      : provider === 'suno-compatible' &&
        (!sunoUrl.trim() || (!sunoKey.trim() && !settings?.hasSunoKey))
      ? 'Informe a URL e a chave da API Suno-compatível abaixo.'
      : provider === 'custom' && !customUrl.trim()
      ? 'Informe a URL do endpoint customizado abaixo.'
      : null;

  const handleTestColab = async () => {
    setTestingColab(true);
    setColabTestResult(null);
    try {
      const res = await musicEngineService.testColabUrl(colabUrl.trim());
      setColabTestResult(res);
    } catch (err) {
      setColabTestResult({ ok: false, message: (err as Error).message });
    } finally {
      setTestingColab(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await musicEngineService.testGeminiKey(geminiKey.trim() || undefined);
      setTestResult(res);
    } catch (err) {
      setTestResult({ ok: false, message: (err as Error).message });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (missingKeyReason) {
      setSaveError(missingKeyReason);
      return;
    }
    setSaveError(null);
    setSaving(true);
    try {
      const updated = await musicEngineService.updateSettings({
        provider,
        lyriaModel,
        preferredAudioFormat,
        autoCoverArt,
        autoAiSyncLyrics,
        geminiApiKey: geminiKey.trim() || undefined,
        hfToken: hfToken.trim() || undefined,
        colabUrl: colabUrl.trim(),
        elevenLabsApiKey: elevenLabsKey.trim() || undefined,
        sunoApiUrl: sunoUrl.trim(),
        sunoApiKey: sunoKey.trim() || undefined,
        customEndpointUrl: customUrl.trim(),
        customEndpointKey: customKey.trim() || undefined,
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-white/15 bg-[#14141E] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Configurações do Motor de Áudio
              </h2>
              <p className="text-xs text-zinc-400">
                100% sem Colab — conecte sua chave oficial ou teste no Modo Demo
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
          {/* Provider Selection */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Motor de Geração Ativo
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                {
                  id: 'colab-gpu' as const,
                  name: '🚀 Google Colab GPU L4 / T4 (ACE-Step 1.5)',
                  desc: 'RECOMENDADO • Até 5:00 em 48 kHz na GPU L4 (22GB) ou T4 sem cota diária',
                },
                {
                  id: 'heartmula-v2' as const,
                  name: 'HeartMuLa Servidor 2 (Grátis • WAV)',
                  desc: 'Sem Colab • Canto real rápido (limite gratuito ~90s do Hugging Face)',
                },
                {
                  id: 'heartmula' as const,
                  name: 'HeartMuLa Oficial (Grátis • MP3)',
                  desc: 'Sem Colab • Servidor público (limite de 2 músicas anônimas/dia)',
                },
                {
                  id: 'gemini' as const,
                  name: 'Google Gemini (Lyria 4 — Paid Tier)',
                  desc: '48 kHz até 5 min + editar trechos (requer faturamento ativo no AI Studio)',
                },
                {
                  id: 'elevenlabs' as const,
                  name: 'ElevenLabs Music API',
                  desc: 'Motor comercial alternativo (requer chave ElevenLabs)',
                },
                {
                  id: 'suno-compatible' as const,
                  name: 'API Suno-Compatível / Custom',
                  desc: 'Conecta gateways Suno ou servidores locais ACE-Step / YuE',
                },
                {
                  id: 'demo' as const,
                  name: 'Modo Demonstração Offline',
                  desc: 'Prévias instrumentais locais instantâneas (sem internet)',
                },
              ].map((opt) => {
                const selected =
                  provider === opt.id || (opt.id === 'suno-compatible' && provider === 'custom');
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setProvider(opt.id)}
                    className={`rounded-2xl border p-3.5 text-left transition-all ${
                      selected
                        ? 'border-amber-500/60 bg-amber-500/10'
                        : 'border-white/[0.08] bg-[#0D0D12] hover:border-white/20'
                    }`}
                  >
                    <div className="text-sm font-bold text-white">{opt.name}</div>
                    <div className="mt-1 text-[11px] text-zinc-400 leading-relaxed">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Google Colab GPU L4 / T4 (ACE-Step v1.5 XL Turbo) Panel */}
          {provider === 'colab-gpu' && (
            <div className="rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/[0.08] to-[#0D0D12] p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Google Colab GPU L4 / T4 (ACE-Step v1.5 XL Turbo)
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    1. Abra o notebook (L4 ou T4) → 2. Aperte <strong>Ctrl+F9</strong> → 3. Cole o link abaixo!
                  </p>
                </div>
                <a
                  href="https://colab.research.google.com/github/tomgatao7960-bot/studiowave-ai/blob/main/StudioWave_Motor_Colab_T4.ipynb"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-[#0D0D12] hover:brightness-110 shadow-md shadow-emerald-500/20"
                >
                  Abrir Notebook no Colab
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={colabUrl}
                  onChange={(e) => setColabUrl(e.target.value)}
                  placeholder="Cole aqui o link gerado pelo Colab (ex: https://xxxx.trycloudflare.com)"
                  className="flex-1 rounded-xl border border-white/15 bg-[#16161F] px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={testingColab || !colabUrl.trim()}
                  onClick={handleTestColab}
                  className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-45"
                >
                  {testingColab ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Testar'}
                </button>
              </div>

              {colabTestResult && (
                <div
                  className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${
                    colabTestResult.ok
                      ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/35'
                      : 'bg-rose-500/15 text-rose-200 border border-rose-500/35'
                  }`}
                >
                  {colabTestResult.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                  )}
                  <span>{colabTestResult.message}</span>
                </div>
              )}
            </div>
          )}

          {/* Free Hugging Face Token (Optional — boosts HeartMuLa ZeroGPU daily quota) */}
          {(provider === 'heartmula' || provider === 'heartmula-v2') && (
            <div className="rounded-2xl border border-emerald-500/25 bg-[#0D0D12] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-white">
                  Token Grátis do Hugging Face (Opcional — aumenta muito sua cota no HeartMuLa)
                </label>
                <a
                  href="https://huggingface.co/settings/tokens"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                >
                  Criar token grátis (sem cartão)
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <input
                type="password"
                value={hfToken}
                onChange={(e) => setHfToken(e.target.value)}
                placeholder={
                  settings?.hasHfToken
                    ? 'Token Hugging Face salvo (cole outro para substituir)'
                    : 'hf_... (opcional, sem cartão de crédito)'
                }
                className="w-full rounded-xl border border-white/10 bg-[#16161F] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500/50 focus:outline-none"
              />
            </div>
          )}

          {/* Google Gemini Configuration */}
          <div className="rounded-2xl border border-amber-500/25 bg-[#0D0D12] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">Google Gemini API (Lyria 4 + Helium + Nano Banana)</h3>
              </div>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300"
              >
                Gerar chave no AI Studio
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 flex items-center justify-between">
                <span>Chave GEMINI_API_KEY</span>
                {settings?.hasGeminiKey && (
                  <span className="font-mono-code text-[11px] text-emerald-400">
                    Salva: {settings.geminiKeyMasked}
                  </span>
                )}
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="password"
                    value={geminiKey}
                    onChange={(e) => setGeminiKey(e.target.value)}
                    placeholder={
                      settings?.hasGeminiKey
                        ? 'Deixe em branco para manter a chave salva ou cole uma nova...'
                        : 'Cole sua chave AIzaSy... aqui'
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#16161F] py-2.5 pl-9 pr-3 text-xs text-white placeholder-zinc-500 focus:border-amber-500/50 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={testing}
                  onClick={handleTest}
                  className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white hover:bg-white/[0.1] disabled:opacity-50"
                >
                  {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Testar'}
                </button>
              </div>
              {testResult && (
                <div
                  className={`mt-2 flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${
                    testResult.ok
                      ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-200 border border-rose-500/30'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>

            {/* Lyria Model & Format */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-zinc-400">Modelo Musical Lyria</label>
                <select
                  value={lyriaModel}
                  onChange={(e) => setLyriaModel(e.target.value as LyriaModel)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#16161F] px-3 py-2 text-xs text-white focus:border-amber-500/50 focus:outline-none"
                >
                  <option value="lyria-4">Lyria 4 (48kHz, até 5 min + Estender/Editar)</option>
                  <option value="lyria-3.5">Lyria 3.5 (44.1kHz, até 3 min)</option>
                  <option value="lyria-3-clip-preview">Lyria 3 Clip (30s rápido para rascunhos)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-400">Formato Padrão de Gravação</label>
                <select
                  value={preferredAudioFormat}
                  onChange={(e) => setPreferredAudioFormat(e.target.value as AudioFormat)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#16161F] px-3 py-2 text-xs text-white focus:border-amber-500/50 focus:outline-none"
                >
                  <option value="mp3">MP3 48kHz (Recomendado — mais rápido)</option>
                  <option value="wav">WAV Uncompressed 48kHz (Qualidade Máxima)</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3.5 py-2.5 text-[11px] leading-relaxed text-emerald-100/90">
              <strong>Melhor combinação gratuita:</strong> Mantenha sua chave Gemini gratuita salva (ela escreve letras,
              histórias cantadas e sagas via <code>gemini-helium</code>) com o motor <strong>HeartMuLa AI</strong>{' '}
              selecionado acima para gerar <strong>áudio cantado real com instrumentos de graça</strong>! Se ativar o
              faturamento em{' '}
              <a
                href="https://aistudio.google.com/billing"
                target="_blank"
                rel="noreferrer"
                className="underline font-semibold text-amber-300 hover:text-amber-200"
              >
                aistudio.google.com/billing
              </a>
              , você também pode escolher o <strong>Lyria 4</strong>.
            </div>

            {/* Toggles */}
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <label className="flex flex-1 cursor-pointer items-center justify-between rounded-xl border border-white/[0.07] bg-[#16161F] px-3.5 py-2.5 text-xs text-zinc-200">
                <span>Gerar capa automática (Nano Banana)</span>
                <input
                  type="checkbox"
                  checked={autoCoverArt}
                  onChange={(e) => setAutoCoverArt(e.target.checked)}
                  className="accent-amber-500 h-4 w-4"
                />
              </label>
              <label className="flex flex-1 cursor-pointer items-center justify-between rounded-xl border border-white/[0.07] bg-[#16161F] px-3.5 py-2.5 text-xs text-zinc-200">
                <span>Sincronizar karaokê IA automático</span>
                <input
                  type="checkbox"
                  checked={autoAiSyncLyrics}
                  onChange={(e) => setAutoAiSyncLyrics(e.target.checked)}
                  className="accent-amber-500 h-4 w-4"
                />
              </label>
            </div>
          </div>

          {/* Optional Alternative Providers */}
          {provider === 'elevenlabs' && (
            <div className="rounded-2xl border border-white/10 bg-[#0D0D12] p-4 space-y-2">
              <label className="text-xs font-semibold text-white">ElevenLabs API Key</label>
              <input
                type="password"
                value={elevenLabsKey}
                onChange={(e) => setElevenLabsKey(e.target.value)}
                placeholder={settings?.hasElevenLabsKey ? 'Chave salva (cole para substituir)' : 'sk_...'}
                className="w-full rounded-xl border border-white/10 bg-[#16161F] px-3 py-2 text-xs text-white"
              />
            </div>
          )}

          {(provider === 'suno-compatible' || provider === 'custom') && (
            <div className="rounded-2xl border border-white/10 bg-[#0D0D12] p-4 space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setProvider('suno-compatible')}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                    provider === 'suno-compatible' ? 'bg-amber-500 text-black' : 'bg-white/5 text-zinc-300'
                  }`}
                >
                  API Suno-Compatível
                </button>
                <button
                  type="button"
                  onClick={() => setProvider('custom')}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                    provider === 'custom' ? 'bg-amber-500 text-black' : 'bg-white/5 text-zinc-300'
                  }`}
                >
                  Endpoint Custom (ACE-Step/YuE)
                </button>
              </div>
              {provider === 'suno-compatible' ? (
                <>
                  <input
                    type="text"
                    value={sunoUrl}
                    onChange={(e) => setSunoUrl(e.target.value)}
                    placeholder="URL do endpoint (ex: https://api.seuprovedor.com/v1/music/generate)"
                    className="w-full rounded-xl border border-white/10 bg-[#16161F] px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="password"
                    value={sunoKey}
                    onChange={(e) => setSunoKey(e.target.value)}
                    placeholder="Bearer Token / API Key"
                    className="w-full rounded-xl border border-white/10 bg-[#16161F] px-3 py-2 text-xs text-white"
                  />
                </>
              ) : (
                <>
                  <input
                    type="text"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="URL do servidor REST (ex: http://localhost:8000/generate)"
                    className="w-full rounded-xl border border-white/10 bg-[#16161F] px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="password"
                    value={customKey}
                    onChange={(e) => setCustomKey(e.target.value)}
                    placeholder="API Key opcional"
                    className="w-full rounded-xl border border-white/10 bg-[#16161F] px-3 py-2 text-xs text-white"
                  />
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.08] px-6 py-4">
          <div className="text-xs text-rose-300 font-medium">
            {saveError || ''}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-5 py-2 text-xs font-bold text-[#0D0D12] hover:brightness-110 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Salvar Configurações
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
