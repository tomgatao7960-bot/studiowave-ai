# 🎵 StudioWave AI — Estúdio Musical & Histórias Cantadas

Aplicação web full-stack no padrão visual e funcional do **Suno AI**, 100% autossuficiente e **sem precisar configurar Google Colab**.

## ✨ O que já está pronto

- **Modo Automático (1 Clique):** botão **"✨ Criar Música Sozinha"** (cria tema, gêneros, instrumentos, voz natural, letra estruturada e áudio) + **"🎲 Surpreenda-me"** para gerar ideias editáveis.
- **Modo Personalizado Completo:**
  - Direção criativa livre ("O que você quer que eu faça?")
  - Editor de letra com metatags clicáveis (`[Intro]`, `[Verso]`, `[Pré-Refrão]`, `[Refrão]`, `[Solo]`, `[Ponte]`, `[Outro]`), botão **"Gerar Letra com IA"** e chave **"Apenas Instrumental"**
  - **Prompt Negativo ("O que EVITAR")** com chips rápidos anti-voz robótica
  - **Todos os Gêneros combináveis** (Brasileiros, Internacionais, Eletrônica & Cinema)
  - **Banco de Vozes Naturais** (Formação, Timbre/Textura, sliders de Emoção e Naturalidade Vocal, 6 idiomas)
  - **Banco Multi-Instrumentos** (25 instrumentos em Cordas, Teclas, Percussão e Sopros)
- **📖 Aba Dedicada "História Cantada":**
  - **Faixa Única (até 5 min):** transforma qualquer história, conto, memória ou homenagem em música narrativa completa.
  - **Modo Saga (2 a 4 Capítulos):** divide a história em capítulos sequenciais mantendo o mesmo DNA Musical (mesma voz, estilo e instrumentos) e reproduz em sequência no player!
- **Feed/Biblioteca + Player Global Fixo:**
  - Persistência automática em disco (`storage/`)
  - Waveform interativa clicável, controle de volume e **Letra Sincronizada (Karaokê)** com opção de sincronia exata palavra-por-palavra via `gemini-transcribe-1`
  - **Estender Música** e **Editar Trecho** nativos via `lyria-4` (multi-turn)
  - **Download MP3 e WAV** reais

## 🚀 Como iniciar

1. **Atalho 1 clique (Windows):** dê duplo clique em **`iniciar-studiowave.bat`**.
2. **Ou via terminal:**
   ```bash
   npm.cmd run dev
   ```
   Abra **http://localhost:5173** no navegador (ou **http://localhost:3001** em modo produção com `npm.cmd start`).

## 🔑 Como ativar Voz Humana Realista (Google Gemini Lyria 4 — Zero Colab)

O app abre pronto para uso no **Modo Demonstração** (com prévias estéreo locais). Para gerar **músicas completas de até 5 minutos em 48 kHz com vozes humanas realistas em português**:

1. Acesse [Google AI Studio — API Keys](https://aistudio.google.com/apikey) e crie uma chave `GEMINI_API_KEY` (com faturamento/Paid Tier ativo para uso dos modelos `lyria-4` / `lyria-3.5`).
2. Dentro do **StudioWave AI**, clique em **"Ativar Voz Real (Lyria 4)"** no canto inferior esquerdo.
3. Cole sua chave, clique em **Testar** e depois em **Salvar Configurações**.

Uma única chave ativa automaticamente:
- **`lyria-4` / `lyria-3.5`**: composição musical, voz humana realista, extensão e edição multi-turn
- **`gemini-helium`**: criação de letras, 1-clique e roteirização de Histórias Cantadas / Sagas
- **`Nano Banana`**: capas de álbum exclusivas em alta definição
- **`gemini-transcribe-1`**: sincronização cirúrgica de karaokê sob demanda

*(Opcional: nas Configurações você também pode conectar **ElevenLabs Music API**, **API Suno-compatível** ou qualquer **Endpoint REST customizado** como ACE-Step / YuE / DiffRhythm.)*
