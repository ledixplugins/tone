// AURA Tone — © 2026 Thiago Rodrigo Galvão (Ledix Plugins). Todos os direitos reservados. ID: AURA-TN-TRG-2026
const E = require('../src/engine.js');
const SR = 48000, N = 16384, BIN = SR / N;
let falhas = 0;
const confere = (certo, texto) => { if (!certo) falhas++; console.log(certo ? 'OK   ' : 'FALHA', texto); };

// sorteio com semente: o teste dá sempre o mesmo resultado
let semente = 2026;
const sorteio = () => { semente = (semente * 1664525 + 1013904223) >>> 0; return semente / 4294967296; };

function fft(re, im){
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
const win = new Float32Array(N);
for (let i = 0; i < N; i++) { const x = i / N; win[i] = 0.42 - 0.5 * Math.cos(2 * Math.PI * x) + 0.08 * Math.cos(4 * Math.PI * x); }
function espectro(buf){
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = buf[i] * win[i];
  fft(re, im);
  const db = new Float32Array(N / 2);
  for (let i = 0; i < N / 2; i++) db[i] = 20 * Math.log10(Math.hypot(re[i], im[i]) / N + 1e-12);
  return db;
}

// sintetizador: notas (midi) com harmônicos decrescentes
function gerar(notas, len, amp){
  const out = new Float32Array(len);
  for (const m of notas) {
    const f = 440 * Math.pow(2, (m - 69) / 12);
    for (let k = 1; k <= 8; k++) {
      if (f * k > 6000) break;
      const a = amp / (k * Math.sqrt(notas.length));
      const ph = sorteio() * 6.28;
      for (let i = 0; i < len; i++) out[i] += a * Math.sin(2 * Math.PI * f * k * i / SR + ph);
    }
  }
  return out;
}

function acordeMidi(raiz, q){
  const qq = { '':[0,4,7], m:[0,3,7], dim:[0,3,6] }[q];
  const base = 48 + raiz; // C3..
  return [36 + raiz + (raiz > 6 ? -12 : 0), ...qq.map(v => base + v)];
}

// toca a sequência de graus do tom (2 s por acorde) num motor
function tocar(m, tonica, modo, graus, segundos){
  const campo = E.campoHarmonico(tonica, modo);
  const trechos = graus.map(g => gerar(acordeMidi(campo[g].raiz, campo[g].q), SR * 3, 0.3));
  for (let pos = N; pos < SR * segundos; pos += SR * 0.05) {
    const janela = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const t = pos - N + i;
      janela[i] = trechos[Math.floor(t / SR / 2) % graus.length][t % (SR * 3)] + (sorteio() - 0.5) * 0.002;
    }
    m.processar(espectro(janela), BIN, janela.subarray(N - 4096), SR);
  }
  return m;
}
const novo = () => E.criarMotor({ frameMs: 50 });

function nome(m){ return m.tom ? E.nomeTonica(m.tom.tonica, m.tom.modo) + (m.tom.modo === 'menor' ? 'm' : '') : '?'; }

// tons (o relativo, com as mesmas notas, é aceito e aparece como REL)
for (const [t, modo, graus] of [
  [7, 'maior', [0,4,5,3]], [0, 'maior', [0,3,4,0]], [2, 'maior', [0,4,5,3]], [9, 'menor', [0,5,2,6]],
  [4, 'menor', [0,3,4,0]], [3, 'maior', [0,4,5,3]], [11, 'menor', [0,6,5,6]], [5, 'maior', [1,4,0,0]],
]) {
  const achou = nome(tocar(novo(), t, modo, graus, 24)), certo = nome({ tom:{ tonica:t, modo } });
  const rel = nome({ tom: modo === 'maior' ? { tonica:E.mod12(t + 9), modo:'menor' } : { tonica:E.mod12(t + 3), modo:'maior' } });
  confere(achou === certo || achou === rel, 'tom ' + certo + ' -> ' + achou + (achou === rel ? ' (REL)' : ''));
}

// notas únicas (baixo)
for (const midi of [28, 33, 40, 45, 55, 69]) {
  const buf = gerar([midi], N, 0.4), r = E.analisarQuadro(espectro(buf), BIN, buf.subarray(N - 4096), SR, -78);
  confere(r.mono && r.nota === midi % 12, 'nota ' + E.NOMES_SUST[midi % 12] + ' (midi ' + midi + '), ' + r.cents + ' cents');
}

// silêncio
{
  const sil = new Float32Array(N).map(() => (sorteio() - .5) * 1e-4);
  confere(!E.analisarQuadro(espectro(sil), BIN, sil.subarray(N - 4096), SR, -78).sinal, 'silêncio sem sinal');
}

// progressões e graus
{
  const G = { tonica:7, modo:'maior' };
  confere(E.grauDe(4, 'm', G) === 5 && E.grauDe(1, '', G) === -1, 'graus do campo (Em é vi de G; C# fica fora)');
  confere(E.progressaoTocada([0,4,5,3], E.PROGRESSOES.maior[0]) && !E.progressaoTocada([0,1,2], E.PROGRESSOES.maior[0]), 'progressão tocada é reconhecida');
  confere(E.nomeNoTom(6, '', G) === 'F#' && E.nomeNoTom(10, '', { tonica:5, modo:'maior' }) === 'Bb', 'grafia das notas pelo tom');
}

// leitor de link do YouTube
{
  const id = 'dQw4w9WgXcQ', casos = { ['https://www.youtube.com/watch?v=' + id]:id, ['https://youtu.be/' + id + '?si=abc']:id, ['youtube.com/shorts/' + id]:id,
    ['https://m.youtube.com/watch?v=' + id + '&t=30s']:id, ['https://music.youtube.com/watch?v=' + id + '&list=x']:id, ['https://www.youtube.com/embed/' + id]:id,
    ['https://www.youtube.com/live/' + id + '?feature=share']:id, [id]:id,
    'https://www.youtube.com/watch?v=curto':null, ['https://exemplo.com/watch?v=' + id]:null, '':null, 'texto qualquer':null };
  confere(Object.entries(casos).every(([k, v]) => E.idYoutube(k) === v), 'leitor de link do YouTube (' + Object.keys(casos).length + ' casos)');
}

// afinação de referência
{
  const b = new Float32Array(N).map((_, i) => { let v = 0; for (let k = 1; k <= 6; k++) v += 0.3 / k * Math.sin(2 * Math.PI * 442 * k * i / SR); return v; });
  const cents = la => { E.definirLa(la); return E.analisarQuadro(espectro(b), BIN, b.subarray(N - 4096), SR, -78).cents; };
  confere(Math.abs(cents(442)) <= 3, 'Lá de 442 Hz afinado na referência 442');
  confere(cents(440) >= 5 && cents(440) <= 10, 'Lá de 442 Hz sobra na referência 440');
}

// trava do tom
{
  const m = tocar(novo(), 7, 'maior', [0,4,5,3], 16), antes = nome(m);
  m.travado = true; tocar(m, 2, 'maior', [0,4,5,3], 16);
  confere(nome(m) === antes, 'tom travado (' + antes + ') não muda');
  m.zerar(); confere(!m.travado && !m.tom, 'zerar destrava');
}

console.log(falhas ? '\nFalhas: ' + falhas : '\nTudo certo.');
process.exitCode = falhas ? 1 : 0;
