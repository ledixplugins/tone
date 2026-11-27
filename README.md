# AURA Tone

Descubra o tom da música enquanto ela toca. Usa o microfone, mostra o tom, o campo harmônico, as progressões
e a nota/acorde em tempo real. Família AURA · Ledix Plugins.

- Link do YouTube: o app carrega o player oficial e escuta o áudio da própria aba (getDisplayMedia, Chrome/Edge no computador). Não baixa nem grava o vídeo.
- `index.html`: o app inteiro (gerado por `python3 build.py`; não edite à mão).
- `src/engine.js`: motor de análise (picos do espectro, altura, acordes, tom).
- `src/template.html`: interface (identidade do Aura Pad).
- `tests/motor.js`: testes com sinais sintéticos (`node tests/motor.js`).

AURA Tone © 2026 Thiago R. Galvão (Ledix Plugins). Todos os direitos reservados. ID da obra: AURA-TN-TRG-2026. Veja LICENSE.
