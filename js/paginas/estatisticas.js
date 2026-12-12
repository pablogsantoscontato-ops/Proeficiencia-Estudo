/* Estatísticas e gráficos com filtros de período (de 7 dias a 30 anos). */
import * as D from '../datas.js';
import * as C from '../calculos.js';
import { registros, corMateria, materias, DATA_MINIMA } from '../armazenamento.js';
import { icone } from '../icones.js';
import { $, $$, esc, debounce, botaoAjuda, contar, aviso } from '../ui.js';
import { graficoSobDemanda, cores, corClasse, htmlVazio, gradienteArea, hexAlpha } from '../graficos.js';

const FILTROS = [
  { id: '7', rot: '7 dias' }, { id: '30', rot: '30 dias' }, { id: '90', rot: '90 dias' },
  { id: '1a', rot: '1 ano' }, { id: 'tudo', rot: 'Tudo' }, { id: 'pers', rot: 'Personalizado' },
];
const MODOS = [{ id: 'auto', rot: 'Automático' }, { id: 'dia', rot: 'Por dia' }, { id: 'semana', rot: 'Por semana' }, { id: 'mes', rot: 'Por mês' }, { id: 'ano', rot: 'Por ano' }];
const MAX_BALDES = 400;
let filtro = '30';
let pers = null;
let modoEsc = 'auto';
/** Matérias escolhidas no filtro. null = todas. */
let matSel = null;
let tirarOuvintes = () => {};
export function desmontar() { tirarOuvintes(); }

function intervalo() {
  const hoje = D.hojeISO();
  if (filtro === '1a') return { ini: D.somarDias(D.somarMeses(hoje, -12), 1), fim: hoje };
  if (filtro === 'tudo') { const p = C.primeiraData(); return p ? { ini: p < hoje ? p : hoje, fim: hoje } : C.intervaloUltimos(7); }
  if (filtro === 'pers' && pers) return pers;
  return C.intervaloUltimos(+filtro || 30);
}
/** Modo escolhido pela pessoa, ou automático; nunca gera barras demais (evita travar). */
function modo(ini, fim) {
  const dias = D.diferencaDias(ini, fim) + 1;
  const ordem = ['dia', 'semana', 'mes', 'ano'];
  const est = { dia: dias, semana: dias / 7, mes: dias / 30.4, ano: dias / 365 };
  let m = modoEsc === 'auto' ? C.escolherModo(ini, fim) : modoEsc;
  while (est[m] > MAX_BALDES && m !== 'ano') m = ordem[ordem.indexOf(m) + 1];
  return m;
}
const hrs = (min) => +(min / 60).toFixed(2);
/** Rótulo do eixo em horas: 14000 → "14 mil h". */
const fmtEixo = (v) => (Math.abs(v) >= 1000 ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil h' : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'h');
const NOME_MODO = { dia: 'dia', semana: 'semana', mes: 'mês', ano: 'ano' };

export function montar(el) {
  el.innerHTML = `
  <div class="cab-pagina entra">
    <div><div class="cab-titulo"><h1>Estatísticas</h1>${botaoAjuda('estatisticas')}</div>
    <p class="sub">Gráficos que se ajustam ao período: de uma semana até 30 anos de estudo, sem travar.</p></div>
  </div>
  <div class="filtros-est entra">
    <div class="segmentos" role="tablist" aria-label="Período">${FILTROS.map((f) => `<button role="tab" data-f="${f.id}" aria-selected="${f.id === filtro}">${f.rot}</button>`).join('')}</div>
    <div class="pers" id="pers" ${filtro === 'pers' ? '' : 'hidden'}>
      <div class="campo"><label for="p-ini">De</label><input type="date" id="p-ini" min="${DATA_MINIMA}"></div>
      <div class="campo"><label for="p-fim">Até</label><input type="date" id="p-fim" min="${DATA_MINIMA}"></div>
      <button class="btn btn-sec" id="p-ok">Aplicar</button>
    </div>
    <div class="filtros-linha">
      <div class="campo campo-peq"><label for="e-modo">Agrupar</label><select id="e-modo">${MODOS.map((m) => `<option value="${m.id}" ${m.id === modoEsc ? 'selected' : ''}>${m.rot}</option>`).join('')}</select></div>
      <div class="campo campo-peq multi" id="e-mat-c"><span class="rotulo-campo" id="e-mat-l">Matérias</span>
        <button type="button" class="multi-btn" id="e-mat" aria-haspopup="true" aria-expanded="false" aria-labelledby="e-mat-l e-mat"><span id="e-mat-txt">Todas</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
        <div class="multi-painel" id="e-mat-p" hidden role="group" aria-labelledby="e-mat-l">
          <button type="button" class="btn btn-sec btn-peq multi-todas" id="e-mat-todas"></button>
          <div class="multi-lista" id="e-mat-lista"></div>
          <div class="multi-acoes"><button type="button" class="btn btn-fantasma btn-peq" id="e-mat-cancel">Cancelar</button><button type="button" class="btn btn-primario btn-peq" id="e-mat-ok">Aplicar</button></div>
        </div></div>
    </div>
    <p class="mini" id="periodo-txt"></p>
  </div>
  <section class="grade grade-resumo" id="resumo"></section>
  <section class="grade grade-graf">
    <article class="card entra span-2"><div class="card-cab"><h2>${icone('estatisticas')} Tempo de estudo</h2><span class="mini" id="modo-txt"></span></div><div class="grafico-caixa alto" id="g1"></div></article>
    <article class="card entra"><div class="card-cab"><h2>${icone('tag')} Por matéria</h2></div><div class="grafico-caixa" id="g2"></div></article>
    <article class="card entra"><div class="card-cab"><h2>${icone('subir')} Total acumulado</h2></div><div class="grafico-caixa" id="g3"></div></article>
    <article class="card entra"><div class="card-cab"><h2>${icone('calendario')} Média por dia da semana</h2></div><div class="grafico-caixa" id="g4"></div></article>
    <article class="card entra"><div class="card-cab"><h2>${icone('relogio')} Horários em que você estuda</h2></div><div class="grafico-caixa" id="g5"></div></article>
    <article class="card entra"><div class="card-cab"><h2>${icone('metas')} Dias em relação à meta</h2></div><div class="grafico-caixa" id="g6"></div></article>
  </section>`;

  const nomes = [...new Set([...materias().map((m) => m.nome), ...registros().map((r) => r.materia)])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (matSel) { matSel = new Set([...matSel].filter((n) => nomes.includes(n))); if (!matSel.size || matSel.size === nomes.length) matSel = null; }
  /** Está filtrando? (nenhuma ou todas marcadas = sem filtro) */
  const filtrando = () => !!matSel;
  const passa = (m) => !matSel || matSel.has(m);
  const umaSo = () => (matSel && matSel.size === 1 ? [...matSel][0] : '');

  /** Soma por balde, opcionalmente só de uma matéria. */
  function baldes(ini, fim) {
    const m = modo(ini, fim);
    const ag = C.agrupar(ini, fim, m);
    if (!filtrando()) return ag;
    const b = ag.baldes.map((x) => ({ ...x, total: 0, dias: 0 }));
    const idx = C.porDia();
    idx.forEach((v, d) => {
      if (d < ini || d > fim) return;
      let min = 0; v.materias.forEach((x, nome) => { if (matSel.has(nome)) min += x; }); if (!min) return;
      let lo = 0, hi = b.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (b[mid].ini <= d) lo = mid; else hi = mid - 1; }
      b[lo].total += min; b[lo].dias++;
    });
    b.forEach((x) => { x.media = Math.round(x.total / x.diasPeriodo); });
    return { modo: m, baldes: b };
  }
  const listaPeriodo = (ini, fim) => C.noPeriodo(ini, fim).filter((r) => passa(r.materia));

  const gerar = {
    g1() {
      const { ini, fim } = intervalo();
      const ag = baldes(ini, fim);
      if (!ag.baldes.some((b) => b.total)) return { vazio: htmlVazio('Sem estudo registrado neste período.') };
      const c = cores();
      const meta = filtrando() ? materias().filter((m) => matSel.has(m.nome)).reduce((t, m) => t + (m.metaMin || 0), 0) : C.metaDia();
      const porDia = ag.modo === 'dia';
      // Por dia: total do dia. Agrupado: total do período (mais intuitivo) + média diária no tooltip.
      const vals = ag.baldes.map((b) => hrs(b.total));
      const metaBalde = (b) => hrs(meta * b.diasPeriodo);
      const cor = umaSo() ? corMateria(umaSo()) : c.roxo;
      return {
        tipo: 'bar', pontos: ag.baldes.length, registros: ag.baldes.filter((b) => b.total).length,
        dados: {
          labels: ag.baldes.map((b) => b.rotulo),
          datasets: [
            { type: 'bar', label: 'Tempo estudado', data: vals, backgroundColor: ag.baldes.map((b) => (porDia && !filtrando() ? hexAlpha(corClasse(C.classificar(b.total, meta)) || c.grade, 0.85) : hexAlpha(cor, b.total >= meta * b.diasPeriodo && meta ? 0.95 : 0.7))), borderRadius: 6, maxBarThickness: 34, order: 2 },
            ...(meta ? [{ type: 'line', label: 'Meta', data: ag.baldes.map(metaBalde), borderColor: c.texto, borderDash: [6, 5], borderWidth: 1.5, pointRadius: 0, stepped: porDia ? false : 'middle', order: 1 }] : []),
          ],
        },
        opcoes: {
          plugins: { legend: { display: false }, tooltip: { callbacks: {
            title: (it) => { const b = ag.baldes[it[0].dataIndex]; return b.ini === b.fim ? D.fmtDataLonga(b.ini) : `${D.fmtData(b.ini)} a ${D.fmtData(b.fim)}`; },
            label: (ctx) => { const b = ag.baldes[ctx.dataIndex]; if (ctx.dataset.label === 'Meta') return `Meta: ${D.fmtDur(meta * b.diasPeriodo)}`; return porDia ? `Estudou: ${D.fmtDur(b.total)}` : `Total: ${D.fmtDur(b.total)} · média ${D.fmtDur(b.media)}/dia · ${b.dias} ${b.dias === 1 ? 'dia' : 'dias'} com estudo`; },
          } } },
          scales: { y: { beginAtZero: true, ticks: { callback: fmtEixo } } },
        },
        fallback: { colunas: ['Período', 'Tempo'], linhas: ag.baldes.map((b) => [b.rotulo, D.fmtDur(b.total)]) },
      };
    },
    g2() {
      const { ini, fim } = intervalo();
      const r = C.resumo(ini, fim);
      r.porMateria = r.porMateria.filter((m) => passa(m.nome));
      if (!r.porMateria.length) return { vazio: htmlVazio('Sem estudo registrado neste período.') };
      const c = cores();
      const top = r.porMateria.slice(0, 9);
      const resto = r.porMateria.slice(9).reduce((s, m) => s + m.min, 0);
      const itens = resto ? [...top, { nome: 'Outras', min: resto }] : top;
      return {
        tipo: 'doughnut', pontos: itens.length,
        dados: { labels: itens.map((m) => m.nome), datasets: [{ data: itens.map((m) => hrs(m.min)), backgroundColor: itens.map((m) => (m.nome === 'Outras' ? c.grade : corMateria(m.nome))), borderColor: c.card, borderWidth: 3, hoverOffset: 6 }] },
        opcoes: { cutout: '62%', interaction: { mode: 'nearest', intersect: true }, plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${D.fmtDur(itens[ctx.dataIndex].min)} (${Math.round((itens[ctx.dataIndex].min / r.total) * 100)}%)` } } }, scales: { x: { display: false }, y: { display: false } } },
        fallback: { colunas: ['Matéria', 'Tempo'], linhas: itens.map((m) => [m.nome, D.fmtDur(m.min)]) },
      };
    },
    g3() {
      const { ini, fim } = intervalo();
      const ag = baldes(ini, fim);
      if (!ag.baldes.some((b) => b.total)) return { vazio: htmlVazio('Sem estudo registrado neste período.') };
      const c = cores();
      let soma = 0;
      const acum = ag.baldes.map((b) => { soma += b.total; return hrs(soma); });
      return {
        tipo: 'line', pontos: ag.baldes.length,
        dados: { labels: ag.baldes.map((b) => b.rotulo), datasets: [
          { label: 'Acumulado', data: acum, borderColor: c.roxo2, backgroundColor: gradienteArea(c.roxo, 0.38), fill: true, tension: 0.3, pointRadius: ag.baldes.length > 30 ? 0 : 3, pointBackgroundColor: c.roxo2, borderWidth: 2.5 },
        ] },
        opcoes: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `Acumulado: ${D.fmtDur(Math.round(ctx.raw * 60))}` } } }, scales: { y: { beginAtZero: true, ticks: { callback: fmtEixo } } } },
        fallback: { colunas: ['Período', 'Acumulado'], linhas: ag.baldes.map((b, i) => [b.rotulo, D.fmtDur(Math.round(acum[i] * 60))]) },
      };
    },
    g4() {
      const { ini, fim } = intervalo();
      const lista = listaPeriodo(ini, fim);
      if (!lista.length) return { vazio: htmlVazio('Sem estudo registrado neste período.') };
      const soma = Array(7).fill(0); lista.forEach((r) => { soma[(D.diaSemana(r.data) + 6) % 7] += r.minutos; });
      const dias = D.diferencaDias(ini, fim) + 1; const dow0 = (D.diaSemana(ini) + 6) % 7;
      const qtd = Array.from({ length: 7 }, (_, k) => Math.floor(dias / 7) + (((k - dow0 + 7) % 7) < dias % 7 ? 1 : 0));
      const med = soma.map((s, k) => (qtd[k] ? Math.round(s / qtd[k]) : 0));
      const c = cores(); const rot = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
      const max = Math.max(...med);
      return {
        tipo: 'bar', categorias: true, registros: lista.length, pontos: 7,
        dados: { labels: rot, datasets: [{ label: 'Média', data: med.map(hrs), backgroundColor: med.map((v) => hexAlpha(c.roxo, v === max && v ? 0.95 : 0.55)), borderRadius: 8, maxBarThickness: 44 }] },
        opcoes: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `Média: ${D.fmtDur(med[ctx.dataIndex])} por ${rot[ctx.dataIndex].toLowerCase()}` } } }, scales: { y: { beginAtZero: true, ticks: { callback: fmtEixo } } } },
        fallback: { colunas: ['Dia', 'Média'], linhas: rot.map((r, i) => [r, D.fmtDur(med[i])]) },
      };
    },
    g5() {
      const { ini, fim } = intervalo();
      const lista = listaPeriodo(ini, fim).filter((r) => r.inicio);
      if (!lista.length) return { vazio: htmlVazio('Informe o horário de início nas sessões para ver em que horas você mais estuda.') };
      const faixas = [{ rot: 'Madrugada', a: 0, b: 5 }, { rot: 'Manhã', a: 6, b: 11 }, { rot: 'Tarde', a: 12, b: 17 }, { rot: 'Noite', a: 18, b: 23 }];
      const tot = faixas.map((f) => lista.filter((r) => { const h = +r.inicio.slice(0, 2); return h >= f.a && h <= f.b; }).reduce((s, r) => s + r.minutos, 0));
      const c = cores(); const pal = [c.azul, c.amarelo, c.roxo, c.roxo2];
      return {
        tipo: 'bar', categorias: true, registros: lista.length, pontos: 4,
        dados: { labels: faixas.map((f) => f.rot), datasets: [{ label: 'Tempo', data: tot.map(hrs), backgroundColor: pal.map((x) => hexAlpha(x, 0.85)), borderRadius: 8, maxBarThickness: 56 }] },
        opcoes: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${D.fmtDur(tot[ctx.dataIndex])} (${faixas[ctx.dataIndex].a}h–${faixas[ctx.dataIndex].b}h59)` } } }, scales: { x: { beginAtZero: true, ticks: { callback: fmtEixo }, grid: { display: true } }, y: { grid: { display: false } } } },
        fallback: { colunas: ['Período do dia', 'Tempo'], linhas: faixas.map((f, i) => [f.rot, D.fmtDur(tot[i])]) },
      };
    },
    g6() {
      const { ini, fim } = intervalo();
      const d = C.distribuicao(ini, fim);
      const total = d.meta + d.parcial + d.pouco + d.sem;
      if (total === d.sem) return { vazio: htmlVazio('Sem estudo registrado neste período.') };
      const c = cores(); const chaves = ['meta', 'parcial', 'pouco', 'sem'];
      return {
        tipo: 'bar', categorias: true, registros: total - d.sem, pontos: 4,
        dados: { labels: ['Meta batida', '≥ metade', '< metade', 'Sem estudo'], datasets: [{ label: 'Dias', data: chaves.map((k) => d[k]), backgroundColor: chaves.map((k) => hexAlpha(k === 'sem' ? c.texto : corClasse(k), k === 'sem' ? 0.35 : 0.85)), borderRadius: 8, maxBarThickness: 56 }] },
        opcoes: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.raw} ${ctx.raw === 1 ? 'dia' : 'dias'} (${Math.round((ctx.raw / total) * 100)}%)` } } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
        fallback: { colunas: ['Faixa', 'Dias'], linhas: chaves.map((k) => [C.ROTULO_CLASSE[k], d[k]]) },
      };
    },
  };

  /** Meta diária das matérias escolhidas (ou a meta geral, sem filtro). */
  const metaFiltro = () => (filtrando() ? materias().filter((m) => matSel.has(m.nome)).reduce((t, m) => t + (m.metaMin || 0), 0) : C.metaDia());
  /** Mesmo resumo do C.resumo, mas só com as matérias escolhidas. */
  function resumoF(ini, fim) {
    if (!filtrando()) return C.resumo(ini, fim);
    const meta = metaFiltro();
    const diasPeriodo = Math.max(1, D.diferencaDias(ini, fim) + 1);
    const porD = new Map(); const mat = new Map(); let sessoes = 0;
    for (const x of listaPeriodo(ini, fim)) { sessoes++; porD.set(x.data, (porD.get(x.data) || 0) + x.minutos); mat.set(x.materia, (mat.get(x.materia) || 0) + x.minutos); }
    let total = 0, diasMeta = 0, melhor = null;
    porD.forEach((min, d) => { total += min; if (meta && min >= meta) diasMeta++; if (!melhor || min > melhor.min) melhor = { data: d, min }; });
    const dias = porD.size;
    return { ini, fim, diasPeriodo, total, dias, sessoes, diasMeta, melhor, porMateria: [...mat.entries()].map(([nome, min]) => ({ nome, min })).sort((a, b) => b.min - a.min),
      mediaDiaria: Math.round(total / diasPeriodo), mediaDiaEstudado: dias ? Math.round(total / dias) : null, mediaSessao: sessoes ? Math.round(total / sessoes) : null, consistencia: Math.round((dias / diasPeriodo) * 100) };
  }
  function resumoHTML() {
    const { ini, fim } = intervalo();
    const r = resumoF(ini, fim);
    const dias = r.diasPeriodo;
    const rAnt = resumoF(D.somarDias(ini, -dias), D.somarDias(ini, -1));
    const ev = r.total || rAnt.total ? r.total - rAnt.total : null;
    const lista = listaPeriodo(ini, fim);
    const foco = C.focoMedio(lista);
    const m = modo(ini, fim);
    $('#periodo-txt', el).textContent = `${D.fmtData(ini)} a ${D.fmtData(fim)} · ${dias.toLocaleString('pt-BR')} ${dias === 1 ? 'dia' : 'dias'} · ${r.sessoes.toLocaleString('pt-BR')} ${r.sessoes === 1 ? 'sessão' : 'sessões'}`;
    $('#modo-txt', el).textContent = m === 'dia' ? 'Uma barra por dia · linha = meta' : `Total por ${NOME_MODO[m]} · linha = meta do período`;
    const tile = (ic, t, v, d) => `<div class="tile entra"><div class="tile-cab"><span class="tile-ic">${icone(ic)}</span>${t}</div><div class="tile-valor">${v}</div><div class="tile-desc">${d}</div></div>`;
    if (!r.sessoes) return `<div class="card span-all">${htmlVazio('Sem estudo registrado neste período. Escolha outro filtro ou registre uma sessão.')}</div>`;
    const top = r.porMateria[0];
    return [
      tile('relogio', 'Total no período', D.fmtDur(r.total, true), `${r.dias} ${r.dias === 1 ? 'dia' : 'dias'} com estudo`),
      tile('estatisticas', 'Média por dia', D.fmtDur(r.mediaDiaria, true), `Nos dias estudados: ${D.fmtDur(r.mediaDiaEstudado, true)}`),
      tile('alvo', 'Consistência', `<span class="conta" data-n="${r.consistencia}">${r.consistencia}</span><small>%</small>`, `${r.dias} de ${dias} dias com estudo`),
      tile('trofeu', 'Meta batida', `<span class="conta" data-n="${r.diasMeta}">${r.diasMeta}</span><small> ${r.diasMeta === 1 ? 'dia' : 'dias'}</small>`, (metaFiltro() ? `Meta diária: ${D.fmtDur(metaFiltro(), true)}` : 'Sem meta para estas matérias')),
      tile('estrela', 'Melhor dia', D.fmtDur(r.melhor.min, true), D.fmtData(r.melhor.data)),
      tile('tag', 'Matéria campeã', esc(top.nome), `${D.fmtDur(top.min, true)} · ${Math.round((top.min / r.total) * 100)}% do tempo`),
      tile('timer', 'Sessão média', D.fmtDur(r.mediaSessao, true), foco ? `Concentração média ${foco.toFixed(1).replace('.', ',')}/5` : `${r.sessoes} sessões`),
      tile(ev !== null && ev < 0 ? 'descer' : 'subir', 'Evolução', ev === null ? '—' : (ev >= 0 ? '+' : '−') + D.fmtDur(Math.abs(ev), true), ev === null ? 'Sem dados no período anterior' : 'vs. período anterior do mesmo tamanho'),
    ].join('');
  }

  const ctrls = {};
  function atualizar() {
    $('#resumo', el).innerHTML = resumoHTML();
    $$('.conta', el).forEach((x) => contar(x, +x.dataset.n));
    Object.keys(gerar).forEach((k) => {
      if (ctrls[k]) ctrls[k].destruir();
      ctrls[k] = graficoSobDemanda($('#' + k, el), gerar[k]);
    });
  }
  const atualizarDeb = debounce(atualizar, 150);

  $('.segmentos', el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    filtro = b.dataset.f;
    $$('.segmentos [data-f]', el).forEach((x) => x.setAttribute('aria-selected', x === b));
    $('#pers', el).hidden = filtro !== 'pers';
    if (filtro === 'pers') {
      const it = pers || C.intervaloUltimos(30);
      $('#p-ini', el).value = it.ini; $('#p-fim', el).value = it.fim;
      if (!pers) pers = it;
    }
    atualizarDeb();
  });
  $('#p-ok', el).addEventListener('click', () => {
    const ini = $('#p-ini', el).value, fim = $('#p-fim', el).value;
    if (!D.dataValida(ini) || !D.dataValida(fim) || ini > fim) { aviso('Escolha um período válido (data inicial antes da final).', 'erro'); return; }
    if (D.diferencaDias(ini, fim) > 366 * 40) { aviso('Use um período de até 40 anos.', 'erro'); return; }
    pers = { ini, fim };
    atualizarDeb();
  });
  $('#e-modo', el).addEventListener('change', (e) => { modoEsc = e.target.value; atualizarDeb(); });
  /* filtro de matérias: marca as que quiser, "Marcar todas / Desmarcar todas" num botão só, e Aplicar */
  const mBtn = $('#e-mat', el), mPainel = $('#e-mat-p', el), mLista = $('#e-mat-lista', el), mTodas = $('#e-mat-todas', el);
  const txtSel = () => (!matSel ? 'Todas' : matSel.size === 1 ? [...matSel][0] : matSel.size === 2 ? [...matSel].join(' e ') : `${matSel.size} matérias`);
  $('#e-mat-txt', el).textContent = txtSel();
  const marcadas = () => [...mLista.querySelectorAll('input:checked')].map((i) => i.value);
  const pintaTodas = () => { const n = marcadas().length; mTodas.textContent = n === nomes.length ? 'Desmarcar todas' : 'Marcar todas'; $('#e-mat-ok', el).disabled = !n; };
  const abrir = (v) => {
    mPainel.hidden = !v; mBtn.setAttribute('aria-expanded', String(v));
    if (!v) return;
    mLista.innerHTML = nomes.length ? nomes.map((n) => `<label class="multi-item"><input type="checkbox" value="${esc(n)}" ${passa(n) ? 'checked' : ''}><i style="background:${corMateria(n)}"></i><span>${esc(n)}</span></label>`).join('') : '<p class="mini">Nenhuma matéria ainda.</p>';
    pintaTodas();
  };
  mBtn.addEventListener('click', (e) => { e.stopPropagation(); abrir(mPainel.hidden); });
  mLista.addEventListener('change', pintaTodas);
  mTodas.addEventListener('click', () => { const tudo = marcadas().length === nomes.length; mLista.querySelectorAll('input').forEach((i) => { i.checked = !tudo; }); pintaTodas(); });
  $('#e-mat-cancel', el).addEventListener('click', () => { abrir(false); mBtn.focus(); });
  $('#e-mat-ok', el).addEventListener('click', () => {
    const m = marcadas(); if (!m.length) return;
    matSel = m.length === nomes.length ? null : new Set(m);
    $('#e-mat-txt', el).textContent = txtSel(); mBtn.classList.toggle('ativo', !!matSel);
    abrir(false); atualizarDeb();
    aviso(matSel ? `Mostrando ${matSel.size === 1 ? 'só ' + [...matSel][0] : matSel.size + ' matérias'}.` : 'Mostrando todas as matérias.');
  });
  mBtn.classList.toggle('ativo', !!matSel);
  const fora = (e) => { if (!mPainel.hidden && !e.target.closest('#e-mat-c')) abrir(false); };
  const esc2 = (e) => { if (e.key === 'Escape' && !mPainel.hidden) { abrir(false); mBtn.focus(); } };
  tirarOuvintes(); document.addEventListener('click', fora); document.addEventListener('keydown', esc2);
  tirarOuvintes = () => { document.removeEventListener('click', fora); document.removeEventListener('keydown', esc2); tirarOuvintes = () => {}; };

  atualizar();
}
