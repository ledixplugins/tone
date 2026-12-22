/* AURA Tone — motor de análise (sem dependências). Funciona no navegador e no Node.
   © 2026 Thiago R. Galvão. Todos os direitos reservados. ID: AURA-TN-TRG-2026 */
var NOMES_SUST = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
var NOMES_BEM = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
var LETRAS = ['C','D','E','F','G','A','B'];
var LETRA_PC = [0,2,4,5,7,9,11];
var SOLFEJO = {C:'Dó',D:'Ré',E:'Mi',F:'Fá',G:'Sol',A:'Lá',B:'Si'};

/* Extrai o ID de 11 caracteres de um link do YouTube (watch, youtu.be, shorts, embed, live, music). */
function idYoutube(texto){
  var s = String(texto || '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  var u;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch (e) { return null; }
  var h = u.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, ''), id = null, p;
  if (h === 'youtu.be') id = u.pathname.split('/')[1];
  else if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else { p = u.pathname.match(/^\/(shorts|embed|live|v)\/([^\/?#]+)/); if (p) id = p[2]; }
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/* Afinação de referência (Lá 4). Padrão 440 Hz: com 440 o resultado é idêntico ao de antes. */
var REF_A = 440;
function definirLa(hz){ hz = +hz; REF_A = (hz >= 415 && hz <= 466) ? hz : 440; return REF_A; }

function mod12(n){ return ((n % 12) + 12) % 12; }

/* ---------- Escalas e grafia correta ---------- */
var TONICAS_MAIOR = ['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
var TONICAS_MENOR = ['C','C#','D','Eb','E','F','F#','G','G#','A','Bb','B'];
var ESC_MAIOR = [0,2,4,5,7,9,11];
var ESC_MENOR = [0,2,3,5,7,8,10];

function pcDeNome(n){
  var pc = LETRA_PC[LETRAS.indexOf(n[0])];
  for (var i = 1; i < n.length; i++) pc += (n[i] === '#') ? 1 : -1;
  return mod12(pc);
}
function nomeNota(letraIdx, pc){
  var base = LETRA_PC[letraIdx % 7];
  var d = mod12(pc - base); if (d > 6) d -= 12;
  var s = LETRAS[letraIdx % 7];
  if (d > 0) s += '#'.repeat(d); else if (d < 0) s += 'b'.repeat(-d);
  return s;
}
/* Notas da escala com a grafia certa (ex.: Sol maior -> G A B C D E F#) */
function escala(tonicaNome, modo){
  var iv = modo === 'maior' ? ESC_MAIOR : ESC_MENOR;
  var t = pcDeNome(tonicaNome), li = LETRAS.indexOf(tonicaNome[0]);
  var r = [];
  for (var i = 0; i < 7; i++) r.push(nomeNota(li + i, mod12(t + iv[i])));
  return r;
}

/* ---------- Acordes ---------- */
var QUALIDADES = [
  { q:'',     iv:[0,4,7],     peso:[1,.8,.9],         prior:1.00 },
  { q:'m',    iv:[0,3,7],     peso:[1,.8,.9],         prior:1.00 },
  { q:'7',    iv:[0,4,7,10],  peso:[1,.8,.9,.7],      prior:.95 },
  { q:'m7',   iv:[0,3,7,10],  peso:[1,.8,.9,.7],      prior:.95 },
  { q:'maj7', iv:[0,4,7,11],  peso:[1,.8,.9,.7],      prior:.93 },
  { q:'dim',  iv:[0,3,6],     peso:[1,.8,.9],         prior:.95 },
  { q:'m7b5', iv:[0,3,6,10],  peso:[1,.8,.9,.7],      prior:.92 },
  { q:'5',    iv:[0,7],       peso:[1,.9],            prior:.93 }
];
QUALIDADES.forEach(function(c){
  c.tpl = new Array(12).fill(0);
  c.iv.forEach(function(v, i){ c.tpl[v] = c.peso[i]; });
  var n = Math.sqrt(c.tpl.reduce(function(a, b){ return a + b * b; }, 0));
  c.tpl = c.tpl.map(function(v){ return v / n; });
});
function qDe(q){ for (var i = 0; i < QUALIDADES.length; i++) if (QUALIDADES[i].q === q) return QUALIDADES[i]; return null; }

function melhorAcorde(chroma, graveClasse){
  var max = Math.max.apply(null, chroma);
  if (max <= 0) return null;
  var forte = chroma.filter(function(v){ return v / max > 0.35; }).length;
  if (forte < 2) return null;
  var norm = Math.sqrt(chroma.reduce(function(a, b){ return a + b * b; }, 0));
  var lista = [];
  for (var r = 0; r < 12; r++) {
    for (var k = 0; k < QUALIDADES.length; k++) {
      var c = QUALIDADES[k], dot = 0;
      for (var i = 0; i < 12; i++) dot += chroma[mod12(r + i)] * c.tpl[i];
      var s = (dot / norm) * c.prior;
      if (graveClasse === r) s += 0.04;
      lista.push({ raiz:r, q:c.q, score:s });
    }
  }
  lista.sort(function(a, b){ return b.score - a.score; });
  return { raiz:lista[0].raiz, q:lista[0].q, score:lista[0].score, margem:lista[0].score - lista[1].score };
}

/* ---------- Picos do espectro (dB) ---------- */
function acharPicos(db, binHz, fmin, fmax, faixaDb){
  var i0 = Math.max(2, Math.floor(fmin / binHz));
  var i1 = Math.min(db.length - 2, Math.ceil(fmax / binHz));
  var maxDb = -Infinity, i;
  for (i = i0; i <= i1; i++) if (db[i] > maxDb) maxDb = db[i];
  var piso = maxDb - (faixaDb || 40);
  var picos = [];
  for (i = i0; i <= i1; i++) {
    var a = db[i - 1], b = db[i], c = db[i + 1];
    if (b > a && b >= c && b > piso) {
      var d = a - 2 * b + c;
      var off = d !== 0 ? 0.5 * (a - c) / d : 0;
      var pk = b - 0.25 * (a - c) * off;
      picos.push({ f:(i + off) * binHz, amp:Math.pow(10, pk / 20) });
    }
  }
  return { picos:picos, maxDb:maxDb };
}

/* ---------- Altura (YIN) ---------- */
function yin(x, sr, fmin, fmax){
  /* desempenho: calcula a diferença só até achar a nota (resultado idêntico ao cálculo completo) */
  var N = x.length;
  var tauMax = Math.min(Math.floor(sr / fmin), Math.floor(N / 2) - 1);
  var tauMin = Math.max(2, Math.floor(sr / fmax));
  var W = N - tauMax - 1;
  if (W < 256) return { f:0, claridade:0 };
  var d = new Float32Array(tauMax + 2), cm = new Float32Array(tauMax + 2);
  var run = 0, t, j, s, df, tau = -1;
  cm[0] = 1;
  for (t = 1; t <= tauMax; t++) {
    s = 0;
    for (j = 0; j < W; j++) { df = x[j] - x[j + t]; s += df * df; }
    d[t] = s; run += d[t]; cm[t] = run > 0 ? d[t] * t / run : 1;
    if (t > tauMin && t - 1 < tauMax && cm[t - 1] < 0.15 && !(cm[t] < cm[t - 1])) { tau = t - 1; break; }
  }
  if (tau < 0) {
    var mn = 1e9; for (t = tauMin; t < tauMax; t++) if (cm[t] < mn) { mn = cm[t]; tau = t; }
    if (mn > 0.4) return { f:0, claridade:0 };
  }
  /* primeiro ponto abaixo do limiar seguido da descida: igual à versão completa */
  var a = cm[tau - 1], b = cm[tau], c = cm[tau + 1];
  var den = a - 2 * b + c, off = den !== 0 ? 0.5 * (a - c) / den : 0;
  return { f:sr / (tau + off), claridade:Math.max(0, 1 - cm[tau]) };
}

/* ---------- Análise de um quadro ---------- */
function analisarQuadro(db, binHz, tempo, sr, gateDb){
  var res = { sinal:false, nivelDb:-Infinity, chroma:new Array(12).fill(0), mono:false, nota:null, cents:0, f0:0, graveClasse:-1 };
  var pk = acharPicos(db, binHz, 65, 2200, 40);
  res.nivelDb = pk.maxDb;
  if (!(pk.maxDb > gateDb) || pk.picos.length === 0) return res;
  res.sinal = true;
  var maxAmp = 0;
  pk.picos.forEach(function(p){ if (p.amp > maxAmp) maxAmp = p.amp; });

  var y = yin(tempo, sr, 40, 1200);
  var f0 = y.f;
  /* Monofônico: a série harmônica de f0 explica os picos e há energia em h1 ou h2 */
  if (f0 > 0 && y.claridade > 0.8) {
    var tot = 0, expl = 0, pres = [0,0,0,0,0,0,0,0,0];
    pk.picos.forEach(function(p){
      var a = p.amp / maxAmp, w = a * a;
      tot += w;
      var k = Math.round(p.f / f0);
      if (k >= 1 && k <= 12 && Math.abs(p.f / (k * f0) - 1) < 0.015) {
        expl += w;
        if (k <= 8 && a > 0.08) pres[k] = 1;
      }
    });
    /* nota real: harmônicos consecutivos a partir do 1º ou 2º */
    var kmin = pres[1] ? 1 : (pres[2] ? 2 : 0), run = 0;
    if (kmin) for (var kk = kmin; kk <= 8 && pres[kk]; kk++) run++;
    if (tot > 0 && expl / tot > 0.85 && run >= 3) res.mono = true;
  }
  if (res.mono) {
    var m = 69 + 12 * Math.log2(f0 / REF_A), n = Math.round(m);
    res.nota = mod12(n); res.cents = Math.round((m - n) * 100); res.f0 = f0;
    res.chroma[res.nota] = 1;
    res.graveClasse = res.nota;
    return res;
  }
  var gMin = Infinity, gCls = -1;
  pk.picos.forEach(function(p){
    var a = p.amp / maxAmp;
    var m = 69 + 12 * Math.log2(p.f / REF_A), n = Math.round(m), dev = Math.abs(m - n);
    var perto = Math.max(0, 1 - Math.pow(dev / 0.5, 2));
    res.chroma[mod12(n)] += Math.sqrt(a) * perto;
    if (a > 0.4 && p.f < gMin) { gMin = p.f; gCls = mod12(n); }
  });
  res.graveClasse = gCls;
  return res;
}

/* ---------- Tom ---------- */
var KS_MAIOR = [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
var KS_MENOR = [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
function pearson(a, b){
  var n = a.length, ma = 0, mb = 0, i;
  for (i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  var num = 0, da = 0, db2 = 0;
  for (i = 0; i < n; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) * (a[i] - ma); db2 += (b[i] - mb) * (b[i] - mb); }
  return (da > 0 && db2 > 0) ? num / Math.sqrt(da * db2) : 0;
}

/* Graus do campo harmônico (qualidade do triádico e da tétrade) */
var CAMPO = {
  maior: {
    graus: [0,2,4,5,7,9,11],
    tri:   ['','m','m','','','m','dim'],
    sete:  ['maj7','m7','m7','maj7','7','m7','m7b5'],
    romano:['I','ii','iii','IV','V','vi','vii°']
  },
  menor: {
    graus: [0,2,3,5,7,8,10],
    tri:   ['m','dim','','m','m','','' ],
    sete:  ['m7','m7b5','maj7','m7','m7','maj7','7'],
    romano:['i','ii°','III','iv','v','VI','VII']
  }
};

/* Quanto um acorde se encaixa no tom: 1 = diatônico; 0 = fora */
function encaixe(raizRel, q, modo){
  var c = CAMPO[modo], tonica = (raizRel === 0);
  var base = (q === '7' || q === 'maj7' || q === 'm7' || q === 'm7b5') ? 'sete' : 'tri';
  var qualTri = q === 'maj7' || q === '7' ? '' : (q === 'm7' ? 'm' : (q === 'm7b5' ? 'dim' : q));
  for (var g = 0; g < 7; g++) {
    if (c.graus[g] !== raizRel) continue;
    if (q === '5') return { v:0.9, tonica:tonica };
    if (qualTri === c.tri[g]) {
      if (base === 'sete' && q !== c.sete[g]) return { v:0.8, tonica:tonica };
      return { v:1, tonica:tonica };
    }
    return { v:0.25, tonica:tonica };
  }
  /* menor harmônico: V maior e V7 */
  if (modo === 'menor' && raizRel === 7 && (q === '' || q === '7')) return { v:0.85, tonica:false };
  return { v:0, tonica:false };
}

function calcularTom(chromaLongo, historico){
  var soma = chromaLongo.reduce(function(a, b){ return a + b; }, 0);
  var durTotal = 0;
  historico.forEach(function(h){ durTotal += h.dur; });
  var wAcorde = Math.min(1, durTotal / 6000) * 0.5;
  var cands = [];
  for (var t = 0; t < 12; t++) {
    ['maior','menor'].forEach(function(modo){
      var perfil = modo === 'maior' ? KS_MAIOR : KS_MENOR;
      var rot = []; for (var i = 0; i < 12; i++) rot.push(chromaLongo[mod12(t + i)]);
      var corr = soma > 0 ? pearson(rot, perfil) : 0;
      var fit = 0, den = 0, tonDur = 0;
      historico.forEach(function(h){
        var e = encaixe(mod12(h.raiz - t), h.q, modo);
        var w = h.dur * (e.tonica ? 1.3 : 1);
        fit += e.v * w; den += w;
        if (e.tonica && e.v >= 0.8) tonDur += h.dur;
      });
      fit = den > 0 ? fit / den : 0;
      var partTonica = durTotal > 0 ? tonDur / durTotal : 0;
      cands.push({ tonica:t, modo:modo, corr:corr, fit:fit,
        score:corr * (1 - wAcorde) + fit * wAcorde + 0.25 * wAcorde * partTonica });
    });
  }
  cands.sort(function(a, b){ return b.score - a.score; });
  var exps = cands.map(function(c){ return Math.exp(10 * (c.score - cands[0].score)); });
  var z = exps.reduce(function(a, b){ return a + b; }, 0);
  cands.forEach(function(c, i){ c.prob = exps[i] / z; });
  return cands;
}

function nomeTonica(t, modo){ return (modo === 'maior' ? TONICAS_MAIOR : TONICAS_MENOR)[t]; }

/* Nome de um acorde dentro de um tom (grafia pelo tom) */
function nomeNoTom(raiz, q, tom){
  var tabela = NOMES_SUST;
  if (tom) {
    var esc = escala(nomeTonica(tom.tonica, tom.modo), tom.modo);
    var usaB = esc.some(function(n){ return n.indexOf('b') > 0; });
    tabela = usaB ? NOMES_BEM : NOMES_SUST;
    for (var i = 0; i < 7; i++) if (pcDeNome(esc[i]) === raiz) return esc[i] + q;
  }
  return tabela[raiz] + q;
}

/* Campo harmônico de um tom */
function campoHarmonico(tonica, modo){
  var esc = escala(nomeTonica(tonica, modo), modo), c = CAMPO[modo];
  return esc.map(function(n, i){
    return { grau:i, romano:c.romano[i], raiz:pcDeNome(n), nota:n, q:c.tri[i], acorde:n + c.tri[i], q7:c.sete[i], acorde7:n + c.sete[i] };
  });
}

/* Progressões comuns, em graus (índices 0..6 do campo) */
var PROGRESSOES = {
  maior: [
    { nome:'I – V – vi – IV', graus:[0,4,5,3] },
    { nome:'vi – IV – I – V', graus:[5,3,0,4] },
    { nome:'I – IV – V', graus:[0,3,4] },
    { nome:'I – vi – IV – V', graus:[0,5,3,4] },
    { nome:'ii – V – I', graus:[1,4,0] },
    { nome:'I – IV – vi – V', graus:[0,3,5,4] },
    { nome:'I – iii – IV – V', graus:[0,2,3,4] }
  ],
  menor: [
    { nome:'i – VI – III – VII', graus:[0,5,2,6] },
    { nome:'i – VII – VI – VII', graus:[0,6,5,6] },
    { nome:'i – iv – v', graus:[0,3,4] },
    { nome:'i – iv – VII – III', graus:[0,3,6,2] },
    { nome:'i – VI – VII', graus:[0,5,6] },
    { nome:'ii° – v – i', graus:[1,4,0] }
  ]
};

/* Converte o histórico tocado em graus do campo (-1 = fora do campo) */
function grauDe(raiz, q, tom){
  var rel = mod12(raiz - tom.tonica), c = CAMPO[tom.modo];
  for (var g = 0; g < 7; g++) {
    if (c.graus[g] === rel) {
      var e = encaixe(rel, q, tom.modo);
      return e.v >= 0.8 ? g : -1;
    }
  }
  return -1;
}

/* A progressão aparece nos últimos acordes tocados? (qualquer rotação cíclica, 2+ acordes seguidos) */
function progressaoTocada(grausTocados, prog){
  var n = prog.graus.length, seq = [];
  grausTocados.forEach(function(g){ if (!seq.length || seq[seq.length - 1] !== g) seq.push(g); });
  if (seq.length < 3) return false;
  for (var ini = 0; ini < n; ini++) {
    var rot = prog.graus.slice(ini).concat(prog.graus.slice(0, ini));
    for (var s = 0; s + 3 <= seq.length; s++) {
      var ok = 0;
      for (var k = 0; s + k < seq.length && k < n; k++) {
        if (seq[s + k] === rot[k]) ok++; else break;
      }
      if (ok >= Math.min(3, n)) return true;
    }
  }
  return false;
}

/* ---------- Motor completo ---------- */
function criarMotor(opcoes){
  opcoes = opcoes || {};
  var M = {
    gateDb: opcoes.gateDb !== undefined ? opcoes.gateDb : -78,
    chromaSuave: new Array(12).fill(0),
    chromaLongo: new Array(12).fill(0),
    historico: [],
    tempoSinalMs: 0,
    candidato: null, candCont: 0,
    acorde: null,
    tom: null, cands: null, travado: false,
    ultimo: null
  };
  var FRAME_MS = opcoes.frameMs || 50;
  var DECAI = Math.pow(0.5, FRAME_MS / 30000);

  M.zerar = function(){
    M.chromaSuave.fill(0); M.chromaLongo.fill(0); M.historico = [];
    M.tempoSinalMs = 0; M.candidato = null; M.candCont = 0; M.acorde = null; M.tom = null; M.cands = null;
  };

  M.processar = function(db, binHz, tempo, sr){
    var r = analisarQuadro(db, binHz, tempo, sr, M.gateDb);
    M.ultimo = r;
    var i;
    if (!r.sinal) {
      for (i = 0; i < 12; i++) M.chromaSuave[i] *= 0.8;
      M.candidato = null; M.candCont = 0;
      if (M.acorde) { M.acorde = null; }
      return r;
    }
    M.tempoSinalMs += FRAME_MS;
    var soma = r.chroma.reduce(function(a, b){ return a + b; }, 0) || 1;
    var cn = r.chroma.map(function(v){ return v / soma; });
    for (i = 0; i < 12; i++) {
      M.chromaSuave[i] = M.chromaSuave[i] * 0.6 + cn[i] * 0.4;
      M.chromaLongo[i] = M.chromaLongo[i] * DECAI + cn[i];
    }
    /* acorde */
    var ac = null;
    if (!r.mono) {
      ac = melhorAcorde(M.chromaSuave, r.graveClasse);
      if (ac && ac.score < 0.74) ac = null;
    }
    var chave = ac ? ac.raiz + '|' + ac.q : (r.mono ? 'nota' + r.nota : null);
    if (chave && chave === M.candidato) M.candCont++; else { M.candidato = chave; M.candCont = 1; }
    if (ac && M.candCont >= 4) {
      if (!M.acorde || M.acorde.raiz !== ac.raiz || M.acorde.q !== ac.q) {
        M.acorde = { raiz:ac.raiz, q:ac.q, score:ac.score };
        M.historico.push({ raiz:ac.raiz, q:ac.q, dur:0 });
        if (M.historico.length > 80) M.historico.shift();
      }
    } else if (!ac) {
      M.acorde = null;
    }
    if (M.acorde && M.historico.length) M.historico[M.historico.length - 1].dur += FRAME_MS;
    /* tom (só depois de ouvir um tempo mínimo) */
    if (M.tempoSinalMs >= 3000 && (M.tempoSinalMs % 500) < FRAME_MS) {
      var cands = calcularTom(M.chromaLongo, M.historico);
      M.cands = cands;
      var topo = cands[0];
      /* tom travado pelo músico: continua calculando a confiança, mas não troca o tom */
      if (M.travado && M.tom) {}
      else if (!M.tom) M.tom = { tonica:topo.tonica, modo:topo.modo };
      else if (topo.tonica !== M.tom.tonica || topo.modo !== M.tom.modo) {
        var atual = cands.filter(function(c){ return c.tonica === M.tom.tonica && c.modo === M.tom.modo; })[0];
        if (topo.score - atual.score > 0.04) M.tom = { tonica:topo.tonica, modo:topo.modo };
      }
    }
    return r;
  };
  return M;
}

if (typeof module !== 'undefined') {
  module.exports = { criarMotor:criarMotor, calcularTom:calcularTom, campoHarmonico:campoHarmonico, PROGRESSOES:PROGRESSOES,
    grauDe:grauDe, progressaoTocada:progressaoTocada, nomeNoTom:nomeNoTom, nomeTonica:nomeTonica, escala:escala,
    analisarQuadro:analisarQuadro, idYoutube:idYoutube, definirLa:definirLa, melhorAcorde:melhorAcorde, NOMES_SUST:NOMES_SUST, mod12:mod12, TONICAS_MAIOR:TONICAS_MAIOR, TONICAS_MENOR:TONICAS_MENOR };
}
