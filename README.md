# AURA Tone

Descubra o tom da música enquanto ela toca. Usa o microfone, mostra o tom, o campo harmônico, as progressões
e a nota/acorde em tempo real. Família AURA · Ledix Plugins.

- Link do YouTube: o app carrega o player oficial e escuta o áudio da própria aba (getDisplayMedia, Chrome/Edge no computador). Não baixa nem grava o vídeo.
- Abre sem internet e instala na tela inicial (`manifest.json` + `sw.js`, gerado pelo build).
- Ajustes (estilo Apple): entrada de áudio, afinação (Lá 415–466 Hz), notação, idioma (PT/EN) e modo leve. Botões de travar o tom e tela cheia.

Arquivos:

- `src/engine.js`: motor de análise (picos do espectro, altura, acordes, tom).
- `src/template.html`: interface. O trecho entre `LEDIX:INICIO` e `LEDIX:FIM` é a camada visual da família, só com o que o Tone usa.
- `src/sw.js`: abre o app sem internet.
- `build.py`: gera `index.html` e `sw.js` (não edite esses dois à mão).
  **O link público, tone.ledixplugins.com.br, vem do repositório do site**: depois de cada mudança, rode `python3 build.py PASTA_DO_SITE` e envie a pasta `auratone/app` de lá.
- `manifest.json`, `icon.svg`, `icon-180.png`, `icon-512.png`: instalação na tela inicial e ícones.
- `tests/motor.js`: testes com sinais sintéticos (`node tests/motor.js`; termina com erro se algo falhar).
- `.nojekyll`: o GitHub Pages publica a branch `main` como está, a cada envio.

AURA Tone © 2026 Thiago Rodrigo Galvão, em nome da Ledix Plugins. Todos os direitos reservados. ID da obra: AURA-TN-TRG-2026. Veja LICENSE.
