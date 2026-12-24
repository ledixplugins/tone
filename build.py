# AURA Tone — © 2026 Thiago Rodrigo Galvão (Ledix Plugins). Todos os direitos reservados. ID: AURA-TN-TRG-2026
"""Gera index.html (template + motor) e sw.js (cópia para abrir sem internet; o nome do cache muda a cada versão).

python3 build.py              gera os arquivos deste repositório
python3 build.py PASTA_SITE   gera também a cópia pública (tone.ledixplugins.com.br) em PASTA_SITE/auratone/app
"""
import hashlib, os, sys

VERSAO = '1.0.0'  # número mostrado no app


def carimba(html, manifesto, sw):
    return sw.replace('__VERSAO__', hashlib.sha1((html + manifesto).encode('utf-8')).hexdigest()[:10])


def troca(texto, pares):
    for antes, depois in pares:
        assert antes in texto, 'não achei no app: ' + antes
        texto = texto.replace(antes, depois)
    return texto


t = open('src/template.html', encoding='utf-8').read()
e = open('src/engine.js', encoding='utf-8').read()
e = e[:e.index('if (typeof module')]
html = t.replace('/*ENGINE*/', e).replace('{{VERSAO}}', VERSAO)
open('index.html', 'w', encoding='utf-8').write(html)
manifesto = open('manifest.json', encoding='utf-8').read()
sw = open('src/sw.js', encoding='utf-8').read()
open('sw.js', 'w', encoding='utf-8').write(carimba(html, manifesto, sw))

if len(sys.argv) > 1:
    # o que a cópia do site tem de próprio: ícones de /assets, estatísticas, endereço oficial e link no logo
    icones = [('icon-180.png', '/assets/auratone-apple-touch.png'), ('icon-512.png', '/assets/auratone-icon-512.png'), ('icon.svg', '/assets/auratone-icon.svg')]
    html = troca(html, [
        ('<title>AURA Tone — descubra o tom da música</title>', '<title>AURA Tone · descubra o tom da música, grátis</title>\n'
         '<link rel="canonical" href="https://tone.ledixplugins.com.br/">\n<script defer src="/assets/stats.js?v=3"></script>'),
        ('https://tone.ledixplugins.com.br/icon-512.png', 'https://ledixplugins.com.br/assets/auratone-icon-512.png'),
        ('href="icon-180.png"', 'href="/assets/auratone-apple-touch.png"'),
        ('href="icon.svg"', 'href="/assets/auratone-icon.svg"'),
        ('<div class="brand" aria-label="Aura Tone">', '<a class="brand" href="https://ledixplugins.com.br/auratone/" aria-label="AURA Tone, página de apresentação" style="color:inherit;text-decoration:none">'),
        ('<span class="sub">TONE</span>\n  </div>', '<span class="sub">TONE</span>\n  </a>'),
    ])
    manifesto, sw = troca(manifesto, icones), troca(sw, icones)
    destino = os.path.join(sys.argv[1], 'auratone', 'app')
    for nome, texto in (('index.html', html), ('manifest.json', manifesto), ('sw.js', carimba(html, manifesto, sw))):
        open(os.path.join(destino, nome), 'w', encoding='utf-8').write(texto)
    print('cópia do site em', destino)
