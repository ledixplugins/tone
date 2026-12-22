# AURA Tone — © 2026 Thiago R. Galvão. Todos os direitos reservados. ID: AURA-TN-TRG-2026
"""Gera index.html (template + motor) e sw.js (cópia para abrir sem internet; o nome do cache muda a cada versão)."""
import hashlib
t = open('src/template.html', encoding='utf-8').read()
e = open('src/engine.js', encoding='utf-8').read()
e = e[:e.index('if (typeof module')]
html = t.replace('/*ENGINE*/', e)
open('index.html', 'w', encoding='utf-8').write(html)
h = hashlib.sha1((html + open('manifest.json', encoding='utf-8').read()).encode('utf-8')).hexdigest()[:10]
sw = open('src/sw.js', encoding='utf-8').read().replace('__VERSAO__', h)
open('sw.js', 'w', encoding='utf-8').write(sw)
