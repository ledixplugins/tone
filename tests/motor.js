// AURA Tone — © 2026 Thiago R. Galvão. Todos os direitos reservados. ID: AURA-TN-TRG-2026
const E = require('../src/engine.js');
const SR = 48000, N = 16384, BIN = SR / N;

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
function gerar(notas, ini, len, amp){
  const out = new Float32Array(len);
  for (const m of notas) {
    const f = 440 * Math.pow(2, (m - 69) / 12);
    for (let k = 1; k <= 8; k++) {
      if (f * k > 6000) break;
      const a = amp / (k * Math.sqrt(notas.length));
      const ph = Math.random() * 6.28;
      for (let i = 0; i < len; i++) out[i] += a * Math.sin(2 * Math.PI * f * k * (ini + i) / SR + ph);
    }
  }
  return out;
}

function acordeMidi(raiz, q, oitBaixo){
  const qq = { '':[0,4,7], m:[0,3,7], '7':[0,4,7,10], m7:[0,3,7,10], maj7:[0,4,7,11], dim:[0,3,6] }[q];
  const base = 48 + raiz; // C3..
  return [36 + raiz + (raiz > 6 ? -12 : 0), ...qq.map(v => base + v)];
}

function simular(tonica, modo, graus, ciclos, opts = {}){
  const m = E.criarMotor({ frameMs: 50 });
  const campo = E.campoHarmonico(tonica, modo);
  const seqSeg = 2.0, total = Math.floor(SR * seqSeg * graus.length * ciclos);
  const tl = [];
  graus.forEach((g, gi) => { const c = campo[g]; tl.push({ notas: opts.sete ? acordeMidi(c.raiz, c.q7) : acordeMidi(c.raiz, c.q) }); });
  // pré-gera sinal por acorde (trecho longo reutilizado)
  const trechos = tl.map(t => gerar(t.notas, 0, SR * 3, 0.3));
  const hist = [];
  const passo = Math.floor(SR * 0.05);
  const bufTotal = new Float32Array(N + 0);
  for (let pos = N; pos < total; pos += passo) {
    // monta janela N que termina em pos
    const idx = Math.floor((pos / SR) / seqSeg) % graus.length;
    const janela = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const t = pos - N + i;
      const ci = Math.floor((t / SR) / seqSeg) % graus.length;
      const local = t % (SR * 3);
      janela[i] = trechos[ci][local] + (Math.random() - 0.5) * 0.002;
    }
    const db = espectro(janela);
    const r = m.processar(db, BIN, janela.subarray(N - 4096), SR);
    hist.push(r);
  }
  return m;
}

function nome(m){ return m.tom ? E.nomeTonica(m.tom.tonica, m.tom.modo) + (m.tom.modo === 'menor' ? 'm' : '') : '?'; }

let ok = 0, falhas = 0;
function casos(){
  const lista = [
    [7, 'maior', [0,4,5,3]],   // G: G D Em C
    [0, 'maior', [0,3,4,0]],   // C: C F G C
    [2, 'maior', [0,4,5,3]],   // D
    [9, 'menor', [0,5,2,6]],   // Am: Am F C G
    [4, 'menor', [0,3,4,0]],   // Em
    [3, 'maior', [0,4,5,3]],   // Eb
    [11,'menor', [0,6,5,6]],   // Bm
    [5, 'maior', [1,4,0,0]],   // F ii V I
  ];
  for (const [t, modo, graus] of lista) {
    const m = simular(t, modo, graus, 3);
    const esperado = E.nomeTonica(t, modo) + (modo === 'menor' ? 'm' : '');
    const got = nome(m);
    const ac = m.historico.map(h => E.nomeNoTom(h.raiz, h.q, m.tom)).join(' ');
    const rel = E.nomeTonica(modo === 'maior' ? E.mod12(t + 9) : E.mod12(t + 3), modo === 'maior' ? 'menor' : 'maior') + (modo === 'maior' ? 'm' : '');
    const passa = got === esperado;
    const quase = !passa && got === rel;
    passa || quase ? ok++ : falhas++;
    console.log((passa ? 'OK   ' : quase ? 'REL  ' : 'FALHA'), esperado.padEnd(4), '->', got.padEnd(4), '| acordes:', ac.slice(0, 70));
  }
  // notas únicas (baixo)
  for (const midi of [28, 33, 40, 45, 55, 69]) {
    const buf = gerar([midi], 0, N, 0.4);
    const db = espectro(buf);
    const r = E.analisarQuadro(db, BIN, buf.subarray(N - 4096), SR, -78);
    const esperado = E.NOMES_SUST[midi % 12];
    const got = r.mono ? E.NOMES_SUST[r.nota] : 'poli';
    const passa = got === esperado;
    passa ? ok++ : falhas++;
    console.log((passa ? 'OK   ' : 'FALHA'), 'nota midi', midi, esperado, '->', got, 'cents', r.cents);
  }
  // silêncio
  const sil = new Float32Array(N).map(() => (Math.random() - .5) * 1e-4);
  const rs = E.analisarQuadro(espectro(sil), BIN, sil.subarray(N - 4096), SR, -78);
  (rs.sinal ? falhas++ : ok++); console.log(rs.sinal ? 'FALHA' : 'OK   ', 'silêncio sem sinal');
}
casos();
console.log('\nOK:', ok, 'Falhas:', falhas);

// leitor de link do YouTube
{
  const casos = { 'https://www.youtube.com/watch?v=dQw4w9WgXcQ':'dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ?si=abc':'dQw4w9WgXcQ', 'youtube.com/shorts/dQw4w9WgXcQ':'dQw4w9WgXcQ',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=30s':'dQw4w9WgXcQ', 'https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=x':'dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ':'dQw4w9WgXcQ', 'https://www.youtube.com/live/dQw4w9WgXcQ?feature=share':'dQw4w9WgXcQ', 'dQw4w9WgXcQ':'dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=curto':null, 'https://exemplo.com/watch?v=dQw4w9WgXcQ':null, '':null, 'texto qualquer':null };
  let f2 = 0; for (const [k, v] of Object.entries(casos)) if (E.idYoutube(k) !== v) { f2++; console.log('FALHA idYoutube', k); }
  console.log(f2 ? 'FALHA' : 'OK   ', 'leitor de link do YouTube (' + Object.keys(casos).length + ' casos)');
}

// afinação de referência e trava do tom
{
  let f3 = 0;
  const sen = (f) => { const b = new Float32Array(N); for (let k = 1; k <= 6; k++) for (let i = 0; i < N; i++) b[i] += 0.3 / k * Math.sin(2 * Math.PI * f * k * i / SR); return b; };
  E.definirLa(442);
  let b = sen(442), r = E.analisarQuadro(espectro(b), BIN, b.subarray(N - 4096), SR, -78);
  if (!(r.mono && E.NOMES_SUST[r.nota] === 'A' && Math.abs(r.cents) <= 3)) { f3++; console.log('FALHA Lá 442: cents', r.cents); }
  E.definirLa(440);
  b = sen(442); r = E.analisarQuadro(espectro(b), BIN, b.subarray(N - 4096), SR, -78);
  if (!(r.mono && r.cents >= 5 && r.cents <= 10)) { f3++; console.log('FALHA Lá 440 com 442 Hz: cents', r.cents); }
  const m = simular(7, 'maior', [0,4,5,3], 2); const antes = nome(m);
  m.travado = true;
  const campo = E.campoHarmonico(2, 'maior'); const tr = [0,4,5,3].map(g => gerar(acordeMidi(campo[g].raiz, campo[g].q), 0, SR * 3, 0.3));
  for (let pos = N; pos < SR * 16; pos += 2400) { const j = new Float32Array(N); for (let i = 0; i < N; i++) { const t2 = pos - N + i; j[i] = tr[Math.floor(t2 / SR / 2) % 4][t2 % (SR * 3)]; } m.processar(espectro(j), BIN, j.subarray(N - 4096), SR); }
  if (nome(m) !== antes) { f3++; console.log('FALHA trava: mudou de', antes, 'para', nome(m)); }
  console.log(f3 ? 'FALHA' : 'OK   ', 'afinação de referência (442 Hz) e trava do tom (' + antes + ' continuou travado)');
}
