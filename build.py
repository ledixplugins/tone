"""Gera index.html a partir de src/template.html + src/engine.js (o motor entra dentro do HTML)."""
t = open('src/template.html', encoding='utf-8').read()
e = open('src/engine.js', encoding='utf-8').read()
e = e[:e.index('if (typeof module')]
open('index.html', 'w', encoding='utf-8').write(t.replace('/*ENGINE*/', e))
