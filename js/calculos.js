/* ==========================================================
   Cálculos de estudo. Tudo sai de um índice por dia (Map), recalculado
   só quando os dados mudam — rápido mesmo com 30 anos de registros.
   ========================================================== */
import * as D from './datas.js';
import { registros, metas, materias, getRevisao } from './armazenamento.js';

const cache = new Map();
export function memo(chave, fn) {
  const rev = getRevisao();
  const c = cache.get(chave);
  if (c && c.rev === rev) return c.v;
  const v = fn();
  cache.set(chave, { rev, v });
  if (cache.size > 200) cache.clear();
  return v;
}

/* ---------- Básico ---------- */
export const metaDia = () => metas().diariaMin;
export const metaSemana = () => metas().diariaMin * metas().diasPorSemana;
export const FOCOS = [
  { v: 1, rotulo: 'Muito disperso' }, { v: 2, rotulo: 'Disperso' }, { v: 3, rotulo: 'Normal' }, { v: 4, rotulo: 'Focado' }, { v: 5, rotulo: 'Muito focado' },
];
export const rotuloFoco = (v) => (FOCOS.find((s) => s.v === v) || {}).rotulo || 'Não informado';

/** Classe do dia em relação à meta diária. */
export function classificar(min, meta = metaDia()) {
  if (!min) return 'sem';
  if (min >= meta) return 'meta';
  if (min >= meta * 0.5) return 'parcial';
  return 'pouco';
}
export const ROTULO_CLASSE = { meta: 'Meta batida', parcial: 'Mais da metade', pouco: 'Menos da metade', sem: 'Sem estudo' };

export const inicioSemana = (iso) => D.somarDias(iso, -((D.diaSemana(iso) + 6) % 7)); // segunda-feira
export const fimSemana = (iso) => D.somarDias(inicioSemana(iso), 6);

/* ---------- Índice por dia ---------- */
export function porDia() {
  return memo('porDia', () => {
    const m = new Map();
    for (const r of registros()) {
      let d = m.get(r.data);
      if (!d) { d = { total: 0, sessoes: 0, materias: new Map() }; m.set(r.data, d); }
      d.total += r.minutos; d.sessoes++;
      d.materias.set(r.materia, (d.materias.get(r.materia) || 0) + r.minutos);
    }
    return m;
  });
}
export const minutosDoDia = (iso) => (porDia().get(iso) || { total: 0 }).total;
export const primeiraData = () => (registros()[0] || {}).data || null;
export const ultimaData = () => { const l = registros(); return l.length ? l[l.length - 1].data : null; };

export function noPeriodo(ini, fim) { return registros().filter((r) => r.data >= ini && r.data <= fim); }
export function intervaloUltimos(dias, base = D.hojeISO()) { return { ini: D.somarDias(base, -(dias - 1)), fim: base }; }

/** Resumo de um período (sem registros → nulos, nada inventado). */
export function resumo(ini, fim, meta = metaDia()) {
  return memo(`resumo:${ini}:${fim}:${meta}`, () => {
    const idx = porDia();
    const diasPeriodo = Math.max(1, D.diferencaDias(ini, fim) + 1);
    let total = 0, dias = 0, diasMeta = 0, sessoes = 0, melhor = null;
    const mat = new Map();
    // percorre o menor entre: dias do período ou dias com registro
    const iterar = diasPeriodo <= idx.size ? (fn) => { for (let i = 0; i < diasPeriodo; i++) { const d = D.somarDias(ini, i); const v = idx.get(d); if (v) fn(d, v); } }
      : (fn) => { idx.forEach((v, d) => { if (d >= ini && d <= fim) fn(d, v); }); };
    iterar((d, v) => {
      total += v.total; dias++; sessoes += v.sessoes;
      if (v.total >= meta) diasMeta++;
      if (!melhor || v.total > melhor.min) melhor = { data: d, min: v.total };
      v.materias.forEach((min, nome) => mat.set(nome, (mat.get(nome) || 0) + min));
    });
    const porMateria = [...mat.entries()].map(([nome, min]) => ({ nome, min })).sort((a, b) => b.min - a.min);
    return {
      ini, fim, diasPeriodo, total, dias, sessoes, diasMeta, melhor, porMateria,
      mediaDiaria: Math.round(total / diasPeriodo),
      mediaDiaEstudado: dias ? Math.round(total / dias) : null,
      mediaSessao: sessoes ? Math.round(total / sessoes) : null,
      consistencia: Math.round((dias / diasPeriodo) * 100),
    };
  });
}

/* ---------- Sequências ---------- */
export function sequencia(meta = metaDia()) {
  return memo('seq:' + meta, () => {
    const idx = porDia();
    const hoje = D.hojeISO();
    const contar = (cond) => {
      let dia = hoje, n = 0;
      if (!cond(dia)) dia = D.somarDias(dia, -1); // hoje ainda pode estudar
      while (cond(dia)) { n++; dia = D.somarDias(dia, -1); }
      return n;
    };
    const estudou = (d) => (idx.get(d)?.total || 0) > 0;
    const bateu = (d) => (idx.get(d)?.total || 0) >= meta;
    // recorde (dias seguidos com estudo)
    const datas = [...idx.keys()].sort();
    let rec = 0, cur = 0, ant = null;
    for (const d of datas) { cur = ant && D.diferencaDias(ant, d) === 1 ? cur + 1 : 1; rec = Math.max(rec, cur); ant = d; }
    return { atual: contar(estudou), meta: contar(bateu), recorde: rec, estudouHoje: estudou(hoje) };
  });
}

/** Consistência: % de dias com estudo nos últimos N dias (a partir do 1º registro, se for mais recente). */
export function consistencia(n = 30) {
  const hoje = D.hojeISO();
  const p = primeiraData();
  if (!p) return { pct: null, dias: 0, periodo: 0 };
  let ini = D.somarDias(hoje, -(n - 1));
  if (p > ini) ini = p;
  const r = resumo(ini, hoje);
  return { pct: r.consistencia, dias: r.dias, periodo: r.diasPeriodo };
}

/* ---------- Agrupamento adaptável (dia → semana → mês → ano) ---------- */
export function escolherModo(ini, fim) {
  const dias = D.diferencaDias(ini, fim) + 1;
  if (dias <= 45) return 'dia';
  if (dias <= 380) return 'semana';
  if (dias <= 366 * 8) return 'mes';
  return 'ano';
}
export function agrupar(ini, fim, modo = escolherModo(ini, fim)) {
  return memo(`agr:${ini}:${fim}:${modo}`, () => {
    const idx = porDia();
    const baldes = [];
    let cur = ini;
    let guarda = 0;
    while (cur <= fim && guarda++ < 5000) {
      const x = D.lerData(cur);
      let bFim, rotulo;
      if (modo === 'dia') { bFim = cur; rotulo = `${D.DIAS_CURTOS[D.diaSemana(cur)]} ${D.fmtDataCurta(cur)}`; }
      else if (modo === 'semana') { bFim = fimSemana(cur); rotulo = D.fmtDataCurta(cur); }
      else if (modo === 'mes') { bFim = D.fimMes(cur); rotulo = `${D.MESES_CURTOS[x.m - 1]}/${String(x.a).slice(2)}`; }
      else { bFim = D.paraISO(x.a, 12, 31); rotulo = String(x.a); }
      if (bFim > fim) bFim = fim;
      baldes.push({ ini: cur, fim: bFim, rotulo, total: 0, dias: 0, diasPeriodo: D.diferencaDias(cur, bFim) + 1 });
      cur = D.somarDias(bFim, 1);
    }
    // soma: percorre só os dias que têm registro
    if (baldes.length) {
      idx.forEach((v, d) => {
        if (d < ini || d > fim) return;
        let lo = 0, hi = baldes.length - 1;
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (baldes[mid].ini <= d) lo = mid; else hi = mid - 1; }
        const b = baldes[lo]; b.total += v.total; b.dias++;
      });
    }
    baldes.forEach((b) => { b.media = Math.round(b.total / b.diasPeriodo); });
    return { modo, baldes };
  });
}

/** Média por dia da semana (seg→dom) no período. */
export function porDiaDaSemana(ini, fim) {
  const idx = porDia();
  const soma = Array(7).fill(0), qtd = Array(7).fill(0);
  const dias = D.diferencaDias(ini, fim) + 1;
  // quantas vezes cada dia da semana aparece no período
  const dow0 = (D.diaSemana(ini) + 6) % 7;
  for (let k = 0; k < 7; k++) qtd[k] = Math.floor(dias / 7) + (((k - dow0 + 7) % 7) < dias % 7 ? 1 : 0);
  idx.forEach((v, d) => { if (d >= ini && d <= fim) soma[(D.diaSemana(d) + 6) % 7] += v.total; });
  return soma.map((s, k) => (qtd[k] ? Math.round(s / qtd[k]) : 0));
}

/** Minutos por faixa de horário de início (só sessões com início informado). */
export function porHorario(ini, fim) {
  const faixas = Array(24).fill(0); let n = 0;
  for (const r of registros()) { if (r.data < ini || r.data > fim || !r.inicio) continue; faixas[+r.inicio.slice(0, 2)] += r.minutos; n++; }
  return { faixas, n };
}

/** Distribuição dos dias do período por classe. */
export function distribuicao(ini, fim, meta = metaDia()) {
  const idx = porDia(); const d = { meta: 0, parcial: 0, pouco: 0, sem: 0 };
  const dias = D.diferencaDias(ini, fim) + 1;
  let com = 0;
  idx.forEach((v, dia) => { if (dia >= ini && dia <= fim) { d[classificar(v.total, meta)]++; com++; } });
  d.sem = Math.max(0, dias - com);
  return d;
}

/** Concentração média informada. */
export function focoMedio(lista) {
  const f = lista.filter((r) => r.foco); return f.length ? f.reduce((s, r) => s + r.foco, 0) / f.length : null;
}

/* ---------- Indicadores do painel ---------- */
export function indicadores() {
  return memo('ind', () => {
    const hoje = D.hojeISO();
    const md = metaDia(), ms = metaSemana();
    const semIni = inicioSemana(hoje);
    const semana = resumo(semIni, hoje);
    const semanaAnt = resumo(D.somarDias(semIni, -7), D.somarDias(semIni, -1));
    const ult7 = resumo(D.somarDias(hoje, -6), hoje);
    const ant7 = resumo(D.somarDias(hoje, -13), D.somarDias(hoje, -7));
    const mesIni = D.inicioMes(hoje);
    const mes = resumo(mesIni, hoje);
    const mesAnt = resumo(D.inicioMes(D.somarDias(mesIni, -1)), D.somarDias(mesIni, -1));
    const x = D.lerData(hoje);
    const ano = resumo(D.paraISO(x.a, 1, 1), hoje);
    const hojeMin = minutosDoDia(hoje);
    return {
      hoje, hojeMin, metaDia: md, metaSemana: ms, pctHoje: Math.round((hojeMin / md) * 100),
      semana, semanaAnt, ult7, ant7, mes, mesAnt, ano,
      pctSemana: Math.round((semana.total / ms) * 100),
      evolucao: ant7.total || ult7.total ? ult7.total - ant7.total : null,
      sequencia: sequencia(), consistencia: consistencia(30),
      total: registros().reduce((s, r) => s + r.minutos, 0),
    };
  });
}

/** Progresso de cada matéria com meta diária (hoje e na semana). */
export function progressoMaterias() {
  const hoje = D.hojeISO();
  const idx = porDia();
  const semIni = inicioSemana(hoje);
  const diasSem = D.diferencaDias(semIni, hoje) + 1;
  return materias().map((m) => {
    let semana = 0;
    for (let i = 0; i < diasSem; i++) semana += idx.get(D.somarDias(semIni, i))?.materias.get(m.nome) || 0;
    const hojeMin = idx.get(hoje)?.materias.get(m.nome) || 0;
    const metaSem = m.metaMin * metas().diasPorSemana;
    return { ...m, hoje: hojeMin, semana, metaSem, pctHoje: m.metaMin ? Math.round((hojeMin / m.metaMin) * 100) : null, pctSemana: metaSem ? Math.round((semana / metaSem) * 100) : null };
  });
}

/** Sugere o que estudar agora: a matéria com meta mais atrasada hoje. */
export function sugestaoAgora() {
  const l = progressoMaterias().filter((m) => m.metaMin > 0 && m.hoje < m.metaMin).sort((a, b) => (a.hoje / a.metaMin) - (b.hoje / b.metaMin));
  return l[0] || null;
}

/** Totais por semana (últimas N), para o histórico de metas. */
export function historicoSemanas(n = 12) {
  const hoje = D.hojeISO(); const ini = inicioSemana(hoje);
  return Array.from({ length: n }, (_, i) => {
    const a = D.somarDias(ini, -7 * (n - 1 - i)); const b = D.somarDias(a, 6) > hoje ? hoje : D.somarDias(a, 6);
    return { ini: a, fim: b, total: resumo(a, b).total };
  });
}

/** Total do mês de uma data qualquer. */
export function totalMes(iso) {
  const ini = D.inicioMes(iso), fim = D.fimMes(iso);
  const x = D.lerData(iso);
  return { ...resumo(ini, fim), m: x.m, a: x.a, diasMes: D.diasNoMes(x.m, x.a) };
}
