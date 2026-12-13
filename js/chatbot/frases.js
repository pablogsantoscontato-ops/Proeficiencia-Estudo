/* ==========================================================
   Entende frases livres de estudo, em português, sem IA externa.
   "estudei duas horas de inglês", "das 14h às 16h de inglês ontem",
   "1h30 de matemática e 45 min de física", "das 23h à 1h de química".
   Módulo puro: não lê nem grava nada. Quem chama passa as matérias e o relógio.
   ========================================================== */
import * as D from '../datas.js';

/* ---------- Normalização ---------- */
const UNIDADES = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9 };
const NUMEROS = {
  ...UNIDADES, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16,
  dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50,
};
const DEZENAS = 'vinte|trinta|quarenta|cinquenta';
const PALAVRAS_NUM = Object.keys(NUMEROS).sort((a, b) => b.length - a.length).join('|');

export const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Texto → forma simples: minúsculas, sem acento, números por extenso viram algarismos. */
export function normalizar(texto) {
  let t = semAcento(texto)
    .replace(/(\d(?::\d{2})?\s*(?:h|hs|horas?)?)\s*[-–—]\s*(\d)/g, '$1 ate $2') // 14h-16h
    .replace(/(\d),(\d)/g, '$1.$2') // 1,5h
    .replace(/[,;]/g, ' , ')
    .replace(/[^a-z0-9:/.,\s]/g, ' ')
    .replace(/\.(?!\d)|(?<!\d)\./g, ' ')
    .replace(/:(?!\d)|(?<!\d):/g, ' ')
    .replace(/\s+/g, ' ').trim();
  // palavras grudadas: "as20" → "as 20", "17as20" → "17 as 20", "17-20h"
  t = t.replace(/(\d)(as|ate|a)(\d)/g, '$1 $2 $3').replace(/\b(as|das|ate|da|de|desde|e|a)(\d)/g, '$1 $2');
  t = ' ' + t + ' ';
  t = t.replace(/ meio dia e meia /g, ' 12:30 ').replace(/ meio ?dia /g, ' 12h ').replace(/ meia ?noite e meia /g, ' 0:30 ').replace(/ meia ?noite /g, ' 0h ');
  t = t.replace(new RegExp(` (${DEZENAS}) e (${Object.keys(UNIDADES).join('|')}) `, 'g'), (_, a, b) => ` ${NUMEROS[a] + UNIDADES[b]} `);
  t = t.replace(new RegExp(` (${PALAVRAS_NUM})(?= )`, 'g'), (_, w) => ' ' + NUMEROS[w]);
  t = t.replace(/ (\d+) e meia (?=(?:da|de) )/g, ' $1:30 '); // "duas e meia da tarde"
  t = t.replace(/(^| )hora e meia /g, '$1 1 hora e meia ');
  return t.replace(/\s+/g, ' ').trim();
}

/* ---------- Pedaços de tempo ---------- */
const PERIODO = '(?:\\s+(?:da|de|a)\\s+(manha|tarde|noite|madrugada))?';
const HORA = '(\\d{1,2})(?:(?::|h)(\\d{2}))?(\\s*(?:h|hs|hrs|hr|horas?)\\b)?';
const ABRE = '(?:desde as|desde a|desde|a partir das|a partir da|comecei as|comecei a|comecei|entre as|entre|das|da|de)';
const LIGA = '(?:ate as|ate a|ate o|ate|as|a|ao|e as|e|pras|pra|para as|e terminei as|e terminei|terminei as|terminei|e parei as|e parei|parei as|parei)';
const RE_INTERVALO = new RegExp(`\\b${ABRE}\\s+${HORA}${PERIODO}\\s+${LIGA}\\s+${HORA}${PERIODO}`);
const RE_INTERVALO_SOLTO = new RegExp(`(?:^|\\s)${HORA}${PERIODO}\\s+(?:ate|as)\\s+${HORA}${PERIODO}`);
const RE_INICIO = new RegExp(`\\b(?:comecei as|comecei a|comecei|a partir das|a partir da|desde as|desde|as|a)\\s+${HORA}${PERIODO}(?!\\s*(?:min|minutos?)\\b)`);
const RE_FIM = new RegExp(`\\b(?:terminei as|terminei|parei as|parei|ate as|ate a|ate)\\s+${HORA}${PERIODO}(?!\\s*(?:min|minutos?)\\b)`);

const RE_DUR_H = /(?:^|\s)(\d{1,2}(?:\.\d{1,2})?)\s*(?:h|hr|hrs|hs|hora|horas)(?:\s*(?:e\s+)?(meia|\d{1,2})(?:\s*(?:m|min|mins|minutos?))?(?=\s|$))?(?=\s|$|\d)/;
const RE_DUR_HM = /(?:^|\s)(\d{1,2})h(\d{2})(?=\s|$)/;
const RE_DUR_M = /(?:^|\s)(\d{1,4})\s*(?:m|min|mins|minuto|minutos)(?=\s|$)/;

function lerHoraToken(hh, mm, sufixo, periodo) {
  const h = +hh, m = mm ? +mm : 0;
  if (h > 24 || m > 59 || (h === 24 && m)) return null;
  // "08h", "14:00", "14h" → 24 horas. "8", "8h" sem período → pode ser manhã ou noite.
  const explicito = h === 0 || h >= 13 || /^0\d/.test(hh) || !!periodo;
  return { h: h === 24 ? 0 : h, m, periodo: periodo || null, ambigua: !explicito && h >= 1 && h <= 12, temH: !!sufixo || !!mm };
}

/** Converte com período: "8 da noite" = 20h; "2 da tarde" = 14h; "1 da manhã" = 1h. */
function comPeriodo(h, periodo) {
  if (!periodo) return h;
  if (periodo === 'tarde') return h < 12 ? h + 12 : h;
  if (periodo === 'noite') return h === 12 ? 0 : h >= 5 && h < 12 ? h + 12 : h;
  if (periodo === 'manha' || periodo === 'madrugada') return h === 12 ? 0 : h;
  return h;
}

/** Possíveis horários (em minutos do dia) para um token, com a dica de período global. */
function opcoesHora(tok, dica) {
  if (tok.periodo) return [comPeriodo(tok.h, tok.periodo) * 60 + tok.m];
  if (!tok.ambigua) return [tok.h * 60 + tok.m];
  if (dica) return [comPeriodo(tok.h, dica) * 60 + tok.m];
  const a = (tok.h % 12) * 60 + tok.m; // 12 → 0:00
  const b = a + 720; // 12 → 12:00
  return tok.h === 12 ? [b, a] : [a, b];
}

/** Primeira ocorrência que não seja hora do relógio ("às 22h", "desde as 15h" não são duração). */
const ANTES_DE_HORA = /(?:^|\s)(?:as|a|das|da|desde|ate|comecei|terminei|parei|partir das|partir da|entre)\s*$/;
function primeiro(re, t) {
  const g = new RegExp(re.source, 'g');
  let m;
  while ((m = g.exec(t))) {
    const ini = m.index + (m[0].match(/^\s*/)[0].length);
    if (!ANTES_DE_HORA.test(t.slice(0, ini))) return m;
    if (g.lastIndex === m.index) g.lastIndex++;
  }
  return null;
}

function lerDuracao(t) {
  if (/(^|\s)meia hora(\s|$)/.test(t) && !/\d\s*(h|hora)/.test(t)) {
    const i = t.search(/meia hora/);
    return { min: 30, ini: i, fim: i + 9 };
  }
  let m = primeiro(RE_DUR_HM, t);
  if (m) return { min: +m[1] * 60 + +m[2], ini: m.index, fim: m.index + m[0].length };
  m = primeiro(RE_DUR_H, t);
  if (m) {
    const extra = m[2] === 'meia' ? 30 : m[2] ? +m[2] : 0;
    return { min: Math.round(parseFloat(m[1]) * 60 + extra), ini: m.index, fim: m.index + m[0].length };
  }
  m = primeiro(RE_DUR_M, t);
  if (m) return { min: +m[1], ini: m.index, fim: m.index + m[0].length };
  return null;
}

function lerIntervalo(t, parcial = false) {
  const m = RE_INTERVALO.exec(t) || RE_INTERVALO_SOLTO.exec(t);
  if (!m) return null;
  const a = lerHoraToken(m[1], m[2], m[3], m[4]);
  const b = lerHoraToken(m[5], m[6], m[7], m[8]);
  if (!a || !b) return null;
  // "das 2 às 4" sem nenhum "h", ":" ou período pode ser só número solto ("de 2 a 4 exercícios")
  // (respondendo "que horas?", ou números que só podem ser hora, como "15 a 18", vale)
  if (!parcial && !a.temH && !b.temH && !a.periodo && !b.periodo && !/\b(das|desde|entre|a partir)\b/.test(m[0]) && a.h < 13 && b.h < 13) return null;
  // período dito só no fim vale para o começo também ("das 2 às 4 da tarde")
  if (b.periodo && !a.periodo && a.ambigua) {
    const fim = comPeriodo(b.h, b.periodo);
    const ini = comPeriodo(a.h, b.periodo);
    a.periodo = ini <= fim ? b.periodo : null;
    if (!a.periodo && a.h < fim) a.ambigua = false;
  }
  return { a, b, ini: m.index, fim: m.index + m[0].length };
}

function lerHoraSolta(re, t) {
  const m = re.exec(t);
  if (!m) return null;
  const tok = lerHoraToken(m[1], m[2], m[3], m[4]);
  if (!tok) return null;
  if (!tok.temH && !tok.periodo && !/\b(as|comecei|terminei|parei|desde|partir)\b/.test(m[0])) return null;
  return { tok, ini: m.index, fim: m.index + m[0].length };
}

const DIAS_SEM = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };

/** Dia citado. Retorna {data, explicita, rotulo, ini, fim} ou erro. */
export function lerDia(t, hoje) {
  let m;
  if ((m = /\b(anteontem|antes de ontem)\b/.exec(t))) return { data: D.somarDias(hoje, -2), explicita: true, ini: m.index, fim: m.index + m[0].length };
  if ((m = /\bontem\b/.exec(t))) return { data: D.somarDias(hoje, -1), explicita: true, ini: m.index, fim: m.index + m[0].length };
  const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  if ((m = new RegExp(`\\b(?:dia\\s+)?(\\d{1,2})\\s+de\\s+(${MESES.join('|')})(?:\\s+de\\s+(\\d{4}))?\\b`).exec(t))) {
    const x = D.lerData(hoje); const mes = MESES.indexOf(m[2]) + 1;
    let a = m[3] ? +m[3] : x.a;
    let iso = D.paraISO(a, mes, +m[1]);
    if (!D.dataValida(iso)) return { erro: 'Essa data não existe. Digite no formato DD/MM/AAAA, ex.: 05/12/2026.' };
    if (!m[3] && iso > hoje) iso = D.paraISO(a - 1, mes, +m[1]);
    return { data: iso, explicita: true, ini: m.index, fim: m.index + m[0].length };
  }
  if ((m = /\bhoje\b/.exec(t))) return { data: hoje, explicita: true, ini: m.index, fim: m.index + m[0].length };
  if ((m = /\b(?:dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(t))) {
    const x = D.lerData(hoje);
    let a = m[3] ? +m[3] : x.a; if (a < 100) a += 2000;
    let iso = D.paraISO(a, +m[2], +m[1]);
    if (!D.dataValida(iso)) return { erro: 'Essa data não existe. Digite no formato DD/MM/AAAA, ex.: 05/12/2026.' };
    if (!m[3] && iso > hoje) iso = D.paraISO(a - 1, +m[2], +m[1]); // "20/12" em janeiro = ano passado
    return { data: iso, explicita: true, ini: m.index, fim: m.index + m[0].length };
  }
  if ((m = /\bdia\s+(\d{1,2})\b(?!\s*(?:h|:|horas?|min))/.exec(t))) {
    const x = D.lerData(hoje); const d = +m[1];
    let a = x.a, mes = x.m;
    if (d > x.d) { mes -= 1; if (!mes) { mes = 12; a -= 1; } }
    const iso = D.paraISO(a, mes, d);
    if (!D.dataValida(iso)) return { erro: `O dia ${d} não existe nesse mês. Digite no formato DD/MM/AAAA.` };
    return { data: iso, explicita: true, ini: m.index, fim: m.index + m[0].length };
  }
  if ((m = /\b(?:na |no |nessa |nesse |essa |esse |ultima |ultimo )?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?: ?feira)?( passada| passado)?\b(?! vez)/.exec(t))) {
    const alvo = DIAS_SEM[m[1]]; const hojeDs = D.diaSemana(hoje);
    let volta = (hojeDs - alvo + 7) % 7;
    if (m[2] && volta === 0) volta = 7;
    return { data: D.somarDias(hoje, -volta), explicita: true, ini: m.index, fim: m.index + m[0].length };
  }
  // data vaga: pergunta em vez de chutar
  if ((m = /\b(semana passada|mes passado|outro dia|dia desses|esses dias|uns dias atras|fim de semana|final de semana|feriado|ano passado)\b/.exec(t))) return { data: hoje, explicita: false, duvida: m[1], ini: m.index, fim: m.index + m[0].length };
  return { data: hoje, explicita: false };
}

/* ---------- Matéria ---------- */
function distancia(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

const NAO_MATERIA = new Set(['estudo', 'estudos', 'estudar', 'estudando', 'hoje', 'ontem', 'tempo', 'foco', 'manha', 'tarde', 'noite', 'madrugada',
  'pouco', 'muito', 'bastante', 'novo', 'casa', 'aula', 'leitura', 'seguida', 'seguido', 'sessao', 'manhã', 'eu', 'la', 'aqui', 'boa', 'bem', 'mal',
  'semana', 'mes', 'ano', 'dia', 'agora', 'cedo', 'tudo', 'nada', 'novo', 'volta', 'vez', 'horas', 'minutos', 'hora', 'demais', 'pra', 'caramba',
  'legal', 'direito', 'sozinho', 'sozinha', 'junto', 'juntos', 'online', 'ainda', 'tambem', 'denovo', 'mesmo', 'isso', 'aquilo', 'algo', 'alguma', 'coisa',
  'coisas', 'materia', 'materias', 'conteudo', 'prova', 'provas', 'certo', 'errado', 'rapido', 'rapidinho', 'menos', 'mais', 'sim', 'nao', 'ok']);

/** Procura matéria cadastrada (nome mais longo ganha). Retorna nome ou null. */
function materiasConhecidas(t, nomes) {
  const lista = nomes.map((nome) => ({ nome, k: semAcento(nome).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim() }))
    .filter((x) => x.k).sort((a, b) => b.k.length - a.k.length);
  const pad = ' ' + t + ' ';
  const achadas = [];
  let resto = pad;
  lista.forEach((m) => {
    const re = m.k.length >= 5 ? new RegExp(` ${m.k.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]{0,2} `) : null;
    if (resto.includes(' ' + m.k + ' ')) { achadas.push(m.nome); resto = resto.replace(' ' + m.k + ' ', ' | '); }
    else if (re && re.test(resto)) { achadas.push(m.nome); resto = resto.replace(re, ' | '); }
  });
  return achadas;
}

/** Palavras que sobraram depois de tirar tempo, dia e verbos: a matéria dita. */
function materiaDita(resto) {
  const r = ' ' + resto + ' ';
  const pegar = (s) => {
    const p = s.split(' ').filter(Boolean);
    while (p.length && /^(a|o|as|os|um|uma|de|da|do|em|na|no|por|durante|pra|para|e|mais|so|tipo|sobre|com)$/.test(p[p.length - 1])) p.pop();
    while (p.length && /^(a|o|as|os|um|uma|de|da|do|materia|disciplina|aula|aulas|curso|conteudo|um pouco)$/.test(p[0])) p.shift();
    const txt = p.slice(0, 4).join(' ');
    if (!txt || txt.length < 2 || /\d/.test(txt) || p.every((w) => NAO_MATERIA.has(w)) || VERBOS.test(p[0])) return null;
    return txt;
  };
  let m = /\s(?:de|em|materia|disciplina)\s+([a-z][a-z ]{1,40}?)(?=\s(?:\||,|sobre|com|e|pra|para|por|durante|no|na|pela|pelo)\s|\s*\|?\s*$)/.exec(r);
  if (m) { const x = pegar(m[1]); if (x) return x; }
  m = /\s(?:estudei|estudando|estudamos|revisei|pratiquei|treinei|li|fiz)\s+([a-z][a-z ]{1,40}?)(?=\s(?:\||,|sobre|com|por|durante|e|no|na)\s|\s*\|?\s*$)/.exec(r);
  if (m) { const x = pegar(m[1]); if (x) return x; }
  m = /^\s*\|?\s*([a-z][a-z ]{1,30}?)\s*(?:\||$)/.exec(resto); // "inglês: 2h" → "ingles |"
  if (m) { const x = pegar(m[1]); if (x && !/\b(estudei|fiz|registr|anot|salv|lanc|adicion)/.test(x)) return x; }
  // "estudei ontem medicina 18 as 20" → "estudei | medicina |": a matéria fica num pedaço entre os cortes
  for (const pedaco of resto.split('|')) {
    const sem = pedaco.trim().replace(/^(?:eu\s+)?(?:estudei|estudando|estudamos|revisei|pratiquei|treinei|li|fiz)\b\s*/, '');
    if (!/^[a-z][a-z ]{1,30}$/.test(sem)) continue;
    const x = pegar(sem);
    if (x && !/\b(estudei|fiz|registr|anot|salv|lanc|adicion)/.test(x)) return x;
  }
  return null;
}

/* Apelidos e jeitos comuns de chamar as matérias. */
const APELIDOS = [
  ['Matemática', /\b(mat|mate|matematica|matematicas|matem|calculo)\b/],
  ['Português', /\b(port|portugues|portuga|lingua portuguesa|gramatica)\b/],
  ['Inglês', /\b(ing|ingles|english)\b/],
  ['Espanhol', /\b(esp|espanhol|spanish)\b/],
  ['História', /\b(hist|historia)\b/],
  ['Geografia', /\b(geo|geografia)\b/],
  ['Biologia', /\b(bio|biologia)\b/],
  ['Física', /\b(fis|fisica)\b/],
  ['Química', /\b(quim|quimica)\b/],
  ['Redação', /\b(red|redacao)\b/],
  ['Filosofia', /\b(filo|filosofia)\b/],
  ['Sociologia', /\b(socio|sociologia)\b/],
  ['Literatura', /\b(lit|literatura)\b/],
  ['Programação', /\b(prog|programacao|programar|codigo)\b/],
  ['Tecnologia', /\b(tec|tech|tecnologia|ti)\b/],
];
function porApelido(t, nomes) {
  for (const [canon, re] of APELIDOS) {
    if (!re.test(t)) continue;
    const k = semAcento(canon);
    const cad = nomes.find((n) => semAcento(n) === k) || nomes.find((n) => semAcento(n).startsWith(k));
    return cad ? { materia: cad } : { materia: null, nova: canon, apelido: true };
  }
  return null;
}

/** Acha matéria: cadastrada, apelido, quase igual (erro de digitação) ou nova. */
export function resolverMateria(t, resto, nomes) {
  const conhecidas = materiasConhecidas(t, nomes);
  if (conhecidas.length === 1) return { materia: conhecidas[0] };
  if (conhecidas.length > 1) return { materia: null, varias: conhecidas.slice(0, 4) };
  const dita = materiaDita(resto);
  if (!dita || !dita.includes(' ')) {
    const ap = porApelido(' ' + (dita || resto.replace(/\|/g, ' ')) + ' ', nomes);
    if (ap) return ap;
  }
  if (!dita) return { materia: null };
  const k = dita.replace(/\s+/g, ' ');
  const parecida = nomes.map((nome) => ({ nome, d: distancia(semAcento(nome), k) })).filter((x) => x.d <= (k.length >= 8 ? 2 : k.length >= 4 ? 1 : 0)).sort((a, b) => a.d - b.d)[0];
  if (parecida) return { materia: parecida.nome, escrita: dita };
  return { materia: null, nova: dita };
}

/* ---------- Horários → sessões ---------- */
const MAX_MIN = 16 * 60;

/**
 * Monta as opções de horário. Cada opção: {inicioAbs, fimAbs} em minutos absolutos.
 * Data explícita = dia em que COMEÇOU. Sem data = a ocorrência mais recente que já terminou.
 */
function opcoesIntervalo(iniOps, fimOps, dia, agoraAbs) {
  const ops = [];
  iniOps.forEach((i) => fimOps.forEach((f) => {
    const dur = ((f - i) % 1440 + 1440) % 1440;
    if (dur <= 0 || dur > MAX_MIN) return;
    let inicioAbs;
    if (dia.explicita) inicioAbs = D.serialISO(dia.data) * 1440 + i;
    else {
      let fimAbs = D.serialISO(dia.data) * 1440 + f;
      if (fimAbs > agoraAbs + 5) fimAbs -= 1440;
      inicioAbs = fimAbs - dur;
    }
    ops.push({ inicioAbs, fimAbs: inicioAbs + dur, dur, ini: i });
  }));
  return ops;
}

function pontuar(op, dia, hojeSerial) {
  let p = 0;
  if (op.dur > 12 * 60) p += 4;
  if (Math.floor(op.inicioAbs / 1440) !== Math.floor((op.fimAbs - 1) / 1440)) p += 2; // cruza a meia-noite
  const hIni = (op.ini / 60) | 0;
  if (hIni < 6) p += 1.5; // madrugada é menos comum
  if (!dia.explicita && Math.floor(op.inicioAbs / 1440) < hojeSerial) p += 1; // jogou para ontem
  return p;
}

/** Quebra um intervalo em sessões por dia (estatísticas contam o dia certo). */
export function dividirPorDia(inicioAbs, fimAbs) {
  const partes = [];
  let a = inicioAbs;
  while (a < fimAbs) {
    const fimDia = (Math.floor(a / 1440) + 1) * 1440;
    const b = Math.min(fimAbs, fimDia);
    const x = D.deMinutosAbs(a);
    partes.push({ data: x.data, inicio: x.hora, minutos: b - a });
    a = b;
  }
  return partes;
}

/* ---------- Entrada principal ---------- */
const VERBOS = /\b(comecei|terminei|estudei|estudamos|estudando|estudado|fiz|pratiquei|revisei|li|treinei|fiquei|passei|dediquei|foram|tive|registrar|registra|registre|registrei|anotar|anota|anote|lancar|lanca|lance|adicionar|adiciona|adicione|salvar|salva|salve|coloca|coloque|colocar|bota|bote|botar|marca|marque|marcar)\b/;
const ANALISE = /\b(bem|mal|suficiente|quanto|quantas|quantos|qual|quais|como|semana|mes|ano|total|media|sequencia|meta|metas)\b/;

/**
 * Interpreta uma frase de estudo.
 * opcoes: { materias: string[], agora: {data:'AAAA-MM-DD', hora:'HH:MM'}, parcial: bool }
 * Retorna null quando não é um registro. Senão:
 * { itens:[{materia, nova, escrita, minutos, inicio, opcoes:[{inicioAbs,fimAbs}]}], dia, faltaTempo, faltaMateria, erro, obs }
 */
export function interpretarEstudo(texto, { materias = [], agora = D.agora(), parcial = false } = {}) {
  const original = String(texto || '').trim();
  if (!original || original.length > 400) return null;
  if (/\?\s*$/.test(original) && !parcial) return null;
  const t = normalizar(original);
  if (/^(como|quanto|quantas|quantos|qual|quais|onde|por que|porque|pq|o que|oque|sera)\b/.test(t)) return null;
  // planos, metas e timer não são registro: "vou estudar 2h amanhã", "meta de inglês 40 min", "iniciar foco de inglês 25 min"
  if (/\b(meta|metas|timer|pomodoro|cronometro|iniciar|inicia|inicie|comecar|comeca|comece|ligar|liga|amanha|vou|quero|preciso|pretendo|planejo|devo|tenho que)\b/.test(t) && !parcial) return null;
  const temVerbo = VERBOS.test(t);
  const hoje = agora.data;
  const agoraAbs = D.minutosAbs(agora.data, agora.hora);
  const hojeSerial = D.serialISO(hoje);

  const dia = lerDia(t, hoje);
  if (dia.erro) return temVerbo || parcial ? { erro: dia.erro } : null;

  // Vários estudos na mesma frase: "2h de inglês e 1h de matemática"
  const partes = t.split(/\s(?:e|,|mais|\+)\s+(?=(?:(?:mais|depois|tambem|outra|outro|outras|outros)\s+)*(?:\d|meia|das?\s+\d|de\s+\d))/).map((s) => s.trim()).filter(Boolean);
  if (partes.length > 1) {
    const itens = partes.map((p) => {
      const dp = lerDia(p, hoje);
      const diaP = dp.explicita ? dp : dia;
      const it = analisarParte(p, { materias, dia: diaP, agoraAbs, hojeSerial, parcial: true });
      return it && { ...it, dia: diaP };
    });
    const erroItem = itens.find((x) => x && x.erro);
    if (erroItem && (temVerbo || parcial)) return { erro: erroItem.erro };
    if (itens.every((x) => x && (x.minutos || x.opcoes) && x.materia !== undefined && (x.materia || x.nova))) {
      if (!temVerbo && !parcial && !/^\s*(\d|das?\s+\d|meia)/.test(t)) return null;
      return finalizar({ itens, dia, original, t });
    }
  }
  const item = analisarParte(t, { materias, dia, agoraAbs, hojeSerial, parcial });
  if (!item) return null;
  if (item.erro) return temVerbo || parcial || /^\s*(\d|das?\s+\d)/.test(t) ? { erro: item.erro } : null;
  const temTempo = !!(item.minutos || item.opcoes);
  const comecaComTempo = /^\s*(\d|das?\s+\d|meia)/.test(t);
  if (!parcial) {
    // sem verbo: só "2h de inglês" ou "inglês: 2h" (matéria cadastrada, frase curta)
    const palavras = t.split(' ').length;
    if (!temVerbo && !comecaComTempo && !(temTempo && !item.escrita && ((item.materia && palavras <= 14) || (item.nova && (item.apelido || palavras <= 8))))) return null;
    if (!temTempo) {
      // "estudei inglês ontem": pergunta o tempo. "estudei bem essa semana": não é registro.
      if (ANALISE.test(t) || !(item.materia || item.nova) || !/\b(estudei|estudamos|revisei|pratiquei|treinei|registrar|registra|registre|anotar|anota|anote|lancar|adicionar|adiciona|salvar|salva)\b/.test(t)) return null;
      if (item.nova && !item.materia && !/\b(de|em|materia)\s/.test(t) && (item.nova.includes(' ') || item.nova.length < 4)) return null;
    }
  } else if (!temTempo && !item.materia && !item.nova && !dia.explicita) return null;
  return finalizar({ itens: [item], dia: item.dia && item.dia.ajustado ? item.dia : dia, original, t });
}

/** Recupera a grafia com acentos do texto original ("quimica" → "química"). */
function comAcentos(alvo, original) {
  if (!alvo) return alvo;
  const orig = String(original).split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  const ps = alvo.split(' ');
  for (let i = 0; i + ps.length <= orig.length; i++) {
    if (ps.every((w, j) => semAcento(orig[i + j]) === w)) return orig.slice(i, i + ps.length).join(' ').toLowerCase();
  }
  return alvo;
}

function finalizar({ itens, dia, original, t }) {
  itens.forEach((it) => { if (it.nova) it.nova = comAcentos(it.nova, original); if (it.escrita) it.escrita = comAcentos(it.escrita, original); });
  const obsM = /(?:\bsobre\b|:)\s+(.{3,})$/.exec(original);
  let obs = '';
  if (obsM && itens.length === 1 && itens[0].materia) {
    const o = obsM[1].trim();
    if (semAcento(o) !== semAcento(itens[0].materia) && !/^\d/.test(o)) obs = o.slice(0, 300);
  }
  return {
    itens, dia, obs,
    faltaData: !!dia.duvida && !dia.explicita,
    faltaTempo: itens.some((x) => !x.minutos && !x.opcoes),
    faltaMateria: itens.some((x) => !x.materia && !x.nova),
    texto: t,
  };
}

function analisarParte(t, { materias, dia, agoraAbs, hojeSerial, parcial }) {
  let resto = t;
  const tirar = (ini, fim) => { resto = resto.slice(0, ini) + ' | ' + resto.slice(fim); };
  // dia sai primeiro (posições valem para o texto inteiro, então procuramos de novo aqui)
  const dParte = lerDia(resto, D.isoDeSerial(hojeSerial));
  if ((dParte.explicita || dParte.duvida) && dParte.ini !== undefined) tirar(dParte.ini, dParte.fim);
  const dicaM = /\b(?:de|a|da|pela|na)\s+(manha|tarde|noite|madrugada)\b/.exec(resto);
  const item = { minutos: null, inicio: null, opcoes: null };

  // "até agora" / "desde as 15h" / "comecei às 15h" (sem fim nem duração) = até o horário atual
  const ag = D.deMinutosAbs(agoraAbs);
  const ehHoje = !dia.explicita || dia.data === ag.data;
  if (ehHoje) {
    resto = resto.replace(/\b(?:ate|as|a) agora( pouco)?\b/g, (x, pouco) => (pouco ? x : `ate ${ag.hora}`));
    const soInicio = !lerIntervalo(resto, parcial) && !lerDuracao(resto) && lerHoraSolta(RE_INICIO, resto);
    if (soInicio && (parcial || /\b(desde|comecei|a partir)\b/.test(resto))) resto = resto.slice(0, soInicio.fim) + ` ate ${ag.hora}` + resto.slice(soInicio.fim);
  }
  const inter = lerIntervalo(resto, parcial);
  if (inter) {
    tirar(inter.ini, inter.fim);
    const dicaG = dicaM && !inter.a.periodo && !inter.b.periodo ? dicaM[1] : null;
    let ops = opcoesIntervalo(opcoesHora(inter.a, dicaG), opcoesHora(inter.b, dicaG), dia, agoraAbs);
    if (!ops.length) return { ...item, erro: inter.a.h * 60 + inter.a.m === inter.b.h * 60 + inter.b.m ? 'O começo e o fim estão no mesmo horário.' : 'Uma sessão pode ter no máximo 16 horas.' };
    const futuras = ops.filter((o) => o.fimAbs > agoraAbs + 5);
    ops = ops.filter((o) => o.fimAbs <= agoraAbs + 5);
    const porNota = (a) => a.sort((x, y) => pontuar(x, dia, hojeSerial) - pontuar(y, dia, hojeSerial) || x.ini - y.ini);
    // começou e ainda não terminou ("ontem das 23 às 04" dito à 01:30): é o que a pessoa disse, mas avisamos
    let emCurso = porNota(futuras.filter((o) => o.inicioAbs < agoraAbs))[0];
    // "hoje das 17 às 23" dito à meia-noite e pouco: para quem ainda não dormiu, "hoje" é ontem
    if (!ops.length && futuras.length && dia.explicita && dia.data >= D.somarDias(ag.data, -1) && D.lerHora(ag.hora) < 6 * 60) {
      const diaOntem = { data: D.somarDias(dia.data, -1), explicita: true, ajustado: true, dito: dia.data };
      const opsOntem = opcoesIntervalo(opcoesHora(inter.a, dicaG), opcoesHora(inter.b, dicaG), diaOntem, agoraAbs);
      const passadas = porNota(opsOntem.filter((o) => o.fimAbs <= agoraAbs + 5));
      if (emCurso) {
        // a outra leitura (noite anterior) vira um botão
        item.opcoes = [emCurso, ...passadas.slice(0, 1)];
      } else if (passadas.length) {
        ops = passadas;
        item.dia = diaOntem;
      } else {
        emCurso = porNota(opsOntem.filter((o) => o.inicioAbs < agoraAbs))[0];
        if (emCurso) item.opcoes = [emCurso];
      }
    } else if (!ops.length && emCurso) item.opcoes = [emCurso];
    if (item.opcoes) {
      item.emCurso = { fimAbs: agoraAbs };
      const dur = lerDuracao(resto);
      if (dur) { tirar(dur.ini, dur.fim); if (dur.min > 0 && dur.min < emCurso.dur) item.minutosDentro = dur.min; }
    }
    if (!ops.length && !item.opcoes) return { ...item, erro: futuras.length ? 'Esse horário ainda não chegou. Registre só o que já estudou.' : 'Não entendi o horário.' };
    if (!item.opcoes) {
      porNota(ops);
      const melhor = ops[0];
      item.opcoes = ops.filter((o) => o === melhor || (pontuar(o, dia, hojeSerial) - pontuar(melhor, dia, hojeSerial) < 3 && o.dur <= 12 * 60)).slice(0, 2);
      const dur = lerDuracao(resto);
      if (dur) { tirar(dur.ini, dur.fim); if (dur.min > 0 && dur.min < melhor.dur) item.minutosDentro = dur.min; }
    }
  } else {
    const dur = lerDuracao(resto);
    if (dur) {
      tirar(dur.ini, dur.fim);
      item.minutos = dur.min;
      const fim = lerHoraSolta(RE_FIM, resto);
      const ini = !fim && lerHoraSolta(RE_INICIO, resto);
      const ref = ini || fim;
      if (ref) {
        tirar(ref.ini, ref.fim);
        const dicaG = dicaM && !ref.tok.periodo ? dicaM[1] : null;
        const hs = opcoesHora(ref.tok, dicaG);
        const iniOps = ini ? hs : hs.map((f) => ((f - dur.min) % 1440 + 1440) % 1440);
        const fimOps = iniOps.map((i) => (i + dur.min) % 1440);
        let ops = [];
        iniOps.forEach((i, k) => ops.push(...opcoesIntervalo([i], [fimOps[k]], dia, agoraAbs)));
        ops = ops.filter((o) => o.fimAbs <= agoraAbs + 5);
        if (!ops.length && dia.explicita && dia.data >= D.somarDias(ag.data, -1) && D.lerHora(ag.hora) < 6 * 60) {
          const diaOntem = { data: D.somarDias(dia.data, -1), explicita: true, ajustado: true, dito: dia.data };
          iniOps.forEach((i, k) => ops.push(...opcoesIntervalo([i], [fimOps[k]], diaOntem, agoraAbs)));
          ops = ops.filter((o) => o.fimAbs <= agoraAbs + 5);
          if (ops.length) item.dia = diaOntem;
        }
        if (ops.length) {
          ops.sort((x, y) => pontuar(x, dia, hojeSerial) - pontuar(y, dia, hojeSerial) || x.ini - y.ini);
          item.opcoes = ops.slice(0, 2);
          item.minutos = null;
        } else return { ...item, erro: 'Esse horário ainda não chegou. Registre só o que já estudou.' };
      }
    }
  }
  if (item.minutos !== null && (item.minutos < 1 || item.minutos > MAX_MIN)) item.erro = 'Uma sessão precisa ter entre 1 minuto e 16 horas.';
  resto = resto.replace(/\b(eu|hoje|ja|so|tipo|mais ou menos|uns|umas|cerca de|quase|aproximadamente|direto|seguidas?|seguidos?)\b/g, ' ')
    .replace(/\b(?:de|a|da|pela|na)\s+(manha|tarde|noite|madrugada)\b/g, ' | ')
    .replace(/\s+/g, ' ').trim();
  Object.assign(item, resolverMateria(t.replace(/\b(?:de|a|da|pela|na)\s+(manha|tarde|noite|madrugada)\b/g, ' '), resto, materias));
  return item;
}

/**
 * Junta uma correção ("foram 3h", "era matemática", "ontem", "foi à noite") ao que já foi entendido.
 * Retorna o novo resultado, {erro}, ou null se a mensagem não é uma correção.
 */
export function corrigir(anterior, texto, opcoes) {
  if (!anterior || !anterior.itens || /\?\s*$/.test(String(texto))) return null;
  let limpo = semAcento(texto).trim();
  for (let k = 0; k < 4; k++) limpo = limpo.replace(/^(nao|na verdade|era|e|foi|foram|eram|corrigindo|quis dizer|mas|ops|desculpa|isso|so que)\b[\s,.!]*/, '');
  if (!limpo) return null;
  const tn = normalizar(limpo);
  if (ANALISE.test(tn)) return null;
  const novo = interpretarEstudo(limpo, { ...opcoes, parcial: true });
  if (!novo) {
    // "foi à noite" / "de manhã": escolhe entre as opções de horário já mostradas
    const per = /\b(manha|tarde|noite|madrugada)\b/.exec(tn);
    const base = anterior.itens[0];
    if (per && anterior.itens.length === 1 && base.opcoes && base.opcoes.length > 1) {
      const faixa = { madrugada: [0, 6], manha: [6, 12], tarde: [12, 18], noite: [18, 24] }[per[1]];
      const op = base.opcoes.find((o) => { const h = (((o.inicioAbs % 1440) + 1440) % 1440) / 60; return h >= faixa[0] && h < faixa[1]; });
      if (op) return { ...anterior, itens: [{ ...base, opcoes: [op] }] };
    }
    return null;
  }
  if (novo.erro) return novo;
  if (novo.itens.length > 1) return novo.faltaTempo || novo.faltaMateria ? null : novo;
  const n = novo.itens[0];
  const temTempo = !!(n.minutos || n.opcoes);
  const temMateria = !!(n.materia || n.nova || n.varias);
  if (!temTempo && !temMateria && !novo.dia.explicita) return null;
  if (!temTempo && !novo.dia.explicita && n.nova && tn.split(' ').length > 3) return null; // frase longa sem tempo: não é correção
  // nome desconhecido solto ("blablabla") só vale se a Lumi pediu a matéria ou se veio com "era ..."
  const comPrefixo = limpo !== semAcento(texto).trim();
  if (!temTempo && !novo.dia.explicita && n.nova && !n.apelido && !opcoes.pediu && !comPrefixo) return null;
  if (anterior.itens.length > 1 && (temTempo || temMateria)) return null; // vários itens: refaça a frase
  const base = anterior.itens[0];
  const dia = novo.dia.explicita ? novo.dia : anterior.dia;
  let item = { ...base };
  if (novo.dia.explicita) delete item.dia;
  if (temTempo) {
    let nn = n;
    // só o horário mudou: mantém o dia já entendido ("ontem" continua ontem)
    if (n.opcoes && !novo.dia.explicita && anterior.dia.explicita) {
      const r = interpretarEstudo(`${limpo} ${D.fmtData(anterior.dia.data)}`, { ...opcoes, parcial: true });
      if (r && r.erro) return r;
      if (r && r.itens.length === 1 && r.itens[0].opcoes) nn = r.itens[0];
    }
    Object.assign(item, { minutos: nn.minutos, opcoes: nn.opcoes, minutosDentro: nn.minutosDentro, erro: nn.erro });
  }
  if (temMateria) Object.assign(item, { materia: n.materia, nova: n.nova, escrita: n.escrita, varias: n.varias || null });
  const textoBase = anterior.texto.replace(/\b(hoje|ontem|anteontem|antes de ontem|dia \d{1,2}|\d{1,2}\/\d{1,2}(\/\d{2,4})?|domingo|segunda|terca|quarta|quinta|sexta|sabado)\b/g, ' ');
  // mudou só o dia: recalcula os horários no dia novo
  if (novo.dia.explicita && !temTempo && base.opcoes) {
    const r = interpretarEstudo(textoBase + ' ' + limpo, { ...opcoes, parcial: true });
    if (r && r.erro) return r;
    if (r && r.itens.length === 1 && r.itens[0].opcoes) item = { ...item, opcoes: r.itens[0].opcoes, dia: r.itens[0].dia };
  }
  return {
    ...anterior, itens: [item], dia,
    faltaTempo: !item.minutos && !item.opcoes, faltaMateria: !item.materia && !item.nova,
    faltaData: !dia.explicita && !!dia.duvida,
    texto: (novo.dia.explicita ? textoBase : anterior.texto) + ' ' + tn,
  };
}

/** Transforma o resultado em sessões prontas para salvar (opção escolhida em cada item). */
export function montarSessoes(res, escolha = 0) {
  const sessoes = [];
  res.itens.forEach((it) => {
    const materia = it.materia || titulo(it.nova || '');
    if (it.opcoes) {
      const op = it.opcoes[Math.min(escolha, it.opcoes.length - 1)];
      if (it.minutosDentro) { const x = D.deMinutosAbs(op.inicioAbs); sessoes.push({ data: x.data, inicio: x.hora, minutos: it.minutosDentro, materia }); }
      else dividirPorDia(op.inicioAbs, op.fimAbs).forEach((p) => sessoes.push({ ...p, materia }));
    } else sessoes.push({ data: (it.dia || res.dia).data, inicio: null, minutos: it.minutos, materia });
  });
  return sessoes.map((s) => ({ ...s, foco: null, obs: res.obs || '' }));
}

export const titulo = (t) => String(t).replace(/(^|\s)(\p{L})/gu, (_, a, c) => a + c.toUpperCase());

/** "das 14:00 às 16:00" de uma opção. */
export function rotuloHorario(op) {
  const a = D.deMinutosAbs(op.inicioAbs), b = D.deMinutosAbs(op.fimAbs);
  const cruza = Math.floor(op.inicioAbs / 1440) !== Math.floor((op.fimAbs - 1) / 1440);
  return `das ${a.hora} às ${b.hora}${cruza ? ' (passa da meia-noite)' : ''}`;
}
