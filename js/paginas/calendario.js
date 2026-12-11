/* Calendário de estudo: visão por mês ou por ano, com saltos para qualquer mês, ano ou data.
   Fevereiro tem 29 dias em anos bissextos (calculado, nunca fixo). */
import * as D from '../datas.js';
import * as C from '../calculos.js';
import { registros, corMateria, materias, provas, provasDoDia, proximasProvas, salvarProva, excluirProva, nomeProva, obsCompleta, PREVIA_OBS, LIMITE_MATERIA, LIMITE_PROVA_TXT } from '../armazenamento.js';
import { icone } from '../icones.js';
import { $, $$, esc, botaoAjuda, aviso, confirmar } from '../ui.js';

let atual = null; // {a, m}
let visao = 'mes';
let selecionado = null;
let formProva = null; // null | {id?} prova sendo marcada/editada no dia selecionado

/** "hoje", "amanhã", "em 5 dias", "há 3 dias" */
function quandoProva(iso) {
  const n = D.diferencaDias(D.hojeISO(), iso);
  return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n > 1 ? `em ${n} dias` : n === -1 ? 'ontem' : `há ${-n} dias`;
}

/** Intensidade do dia em relação à meta: q1 (<50%), q2 (50–99%), q3 (meta), q4 (150%+). */
const nivel = (min, meta) => (!min ? 'cinza' : min >= meta * 1.5 ? 'q4' : min >= meta ? 'q3' : min >= meta * 0.5 ? 'q2' : 'q1');
const MESES = D.NOMES_MESES.map((n) => n[0].toUpperCase() + n.slice(1));

export function montar(el, params) {
  const hoje = D.lerData(D.hojeISO());
  const prim = C.primeiraData();
  const anoMin = Math.min(prim ? D.lerData(prim).a : hoje.a, hoje.a - 30);
  const ini = { a: anoMin, m: 1 };
  const anoMax = hoje.a + 3; // provas podem ser marcadas com antecedência
  visao = 'mes';
  if (params.mes && /^\d{4}-\d{2}$/.test(params.mes)) { const [a, m] = params.mes.split('-').map(Number); if (m >= 1 && m <= 12) atual = { a, m }; }
  if (params.ano && /^\d{4}$/.test(params.ano)) { atual = { a: +params.ano, m: atual?.m || 1 }; visao = 'ano'; }
  if (params.data && D.dataValida(params.data)) { const x = D.lerData(params.data); atual = { a: x.a, m: x.m }; }
  if (!atual) atual = { a: hoje.a, m: hoje.m };
  if (atual.a < ini.a || (atual.a === ini.a && atual.m < ini.m)) atual = { a: ini.a, m: ini.m };
  selecionado = params.data && D.dataValida(params.data) ? params.data : null;

  const anos = []; for (let a = anoMax; a >= anoMin; a--) anos.push(a);

  el.innerHTML = `
  <div class="cab-pagina entra">
    <div><div class="cab-titulo"><h1>Calendário</h1>${botaoAjuda('calendario')}</div>
    <p class="sub">Cada quadrado é um dia: quanto mais vermelho, mais você estudou em relação à meta. Toque em um dia para ver o que estudou ou para <b>marcar uma prova</b>.</p></div>
    <button type="button" class="btn btn-primario" id="cal-nova-prova">${icone('plus')} Marcar prova</button>
  </div>
  <div class="card entra cal-barra">
    <div class="segmentos" role="tablist" aria-label="Tipo de visualização">
      <button type="button" role="tab" data-visao="mes">Mês</button><button type="button" role="tab" data-visao="ano">Ano inteiro</button>
    </div>
    <div class="cal-saltos">
      <label class="campo campo-inline" id="wrap-mes"><span class="rotulo">Mês</span><select id="sel-mes">${MESES.map((n, i) => `<option value="${i + 1}">${n}</option>`).join('')}</select></label>
      <label class="campo campo-inline"><span class="rotulo">Ano</span><select id="sel-ano">${anos.map((a) => `<option value="${a}">${a}</option>`).join('')}</select></label>
      <label class="campo campo-inline"><span class="rotulo">Ir para a data</span><input type="date" id="sel-data" min="${anoMin}-01-01" max="${anoMax}-12-31"></label>
      <button type="button" class="btn btn-sec btn-peq" id="cal-hoje">Hoje</button>
    </div>
    <div class="cal-atalhos" aria-label="Atalhos">
      <span class="mini">Atalhos:</span>
      <button type="button" class="chip" data-voltar="1">Mês passado</button>
      <button type="button" class="chip" data-voltar="6">6 meses atrás</button>
      <button type="button" class="chip" data-voltar="12">1 ano atrás</button>
    </div>
  </div>
  <div class="grade grade-cal">
    <section class="card entra cal-card">
      <div class="cal-topo">
        <button class="btn-icone" id="cal-ant" aria-label="Anterior">${icone('esq')}</button>
        <h2 id="cal-titulo" aria-live="polite"></h2>
        <button class="btn-icone" id="cal-prox" aria-label="Próximo">${icone('dir')}</button>
      </div>
      <div id="cal-corpo"></div>
      <div class="cal-legenda">
        <span><i class="ponto cal-cinza"></i>Sem estudo</span><span><i class="ponto cal-q1"></i>Menos da metade</span><span><i class="ponto cal-q2"></i>Mais da metade</span>
        <span><i class="ponto cal-q3"></i>Meta batida</span><span><i class="ponto cal-q4"></i>150% da meta</span>
        <span><i class="cal-prova-leg" aria-hidden="true">P</i>Dia de prova</span>
      </div>
    </section>
    <aside class="grade cal-lado">
      <section class="card entra" id="cal-provas"></section>
      <section class="card entra" id="cal-total"></section>
      <section class="card entra" id="cal-detalhe"></section>
    </aside>
  </div>`;

  const corpo = $('#cal-corpo', el);
  const selMes = $('#sel-mes', el), selAno = $('#sel-ano', el), selData = $('#sel-data', el);

  $('#cal-ant', el).onclick = () => mudar(-1);
  $('#cal-prox', el).onclick = () => mudar(1);
  $('#cal-hoje', el).onclick = () => { atual = { a: hoje.a, m: hoje.m }; visao = 'mes'; selecionado = D.hojeISO(); render(); };
  selMes.onchange = () => { atual = { ...atual, m: +selMes.value }; selecionado = null; render(); };
  selAno.onchange = () => { atual = { ...atual, a: +selAno.value }; selecionado = null; render(); };
  selData.onchange = () => { if (!D.dataValida(selData.value)) return; const x = D.lerData(selData.value); atual = { a: x.a, m: x.m }; visao = 'mes'; selecionado = selData.value; render(); };
  $$('[data-visao]', el).forEach((b) => (b.onclick = () => { visao = b.dataset.visao; render(); }));
  $$('[data-voltar]', el).forEach((b) => (b.onclick = () => {
    const iso = D.somarMeses(D.paraISO(hoje.a, hoje.m, 1), -Number(b.dataset.voltar));
    const x = D.lerData(iso); atual = { a: x.a, m: x.m }; visao = 'mes'; selecionado = null; render();
  }));
  const antesIni = (a, m) => a < ini.a || (a === ini.a && m < ini.m);

  // Gesto de deslizar (celular)
  let x0 = null, y0 = null;
  corpo.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  corpo.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) mudar(dx < 0 ? 1 : -1);
    x0 = null;
  }, { passive: true });

  corpo.addEventListener('click', (e) => {
    const mes = e.target.closest('[data-abrir-mes]');
    if (mes) { const [a, m] = mes.dataset.abrirMes.split('-').map(Number); atual = { a, m }; visao = 'mes'; selecionado = null; render(); return; }
    const b = e.target.closest('[data-dia]');
    if (b) { selecionado = b.dataset.dia; formProva = null; marcarSel(); detalhe(); if (window.matchMedia('(max-width: 1099px)').matches) $('#cal-detalhe', el).scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  });
  corpo.addEventListener('keydown', (e) => {
    const b = e.target.closest('.cal-grade [data-dia]'); if (!b) return;
    const passos = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (passos[e.key] === undefined) return;
    e.preventDefault();
    const novo = D.somarDias(b.dataset.dia, passos[e.key]);
    const x = D.lerData(novo);
    selecionado = novo;
    if (x.m !== atual.m || x.a !== atual.a) { atual = { a: x.a, m: x.m }; render(); } else { marcarSel(); detalhe(); }
    $(`.cal-grade [data-dia="${novo}"]`, el)?.focus();
  });

  function mudar(n) {
    if (visao === 'ano') { if (atual.a + n < ini.a) return; atual = { ...atual, a: atual.a + n }; }
    else { let m = atual.m + n, a = atual.a; if (m < 1) { m = 12; a--; } if (m > 12) { m = 1; a++; } if (antesIni(a, m)) return; atual = { a, m }; }
    selecionado = null;
    corpo.classList.remove('desliza-esq', 'desliza-dir'); void corpo.offsetWidth;
    corpo.classList.add(n > 0 ? 'desliza-esq' : 'desliza-dir');
    render();
  }

  function sincronizarControles() {
    if (![...selAno.options].some((o) => +o.value === atual.a)) selAno.insertAdjacentHTML('beforeend', `<option value="${atual.a}">${atual.a}</option>`);
    if (visao === 'mes' && antesIni(atual.a, atual.m)) atual = { a: ini.a, m: ini.m };
    [...selMes.options].forEach((o) => { o.disabled = antesIni(atual.a, +o.value); });
    selMes.value = atual.m; selAno.value = atual.a;
    $('#cal-ant', el).disabled = visao === 'ano' ? atual.a <= ini.a : antesIni(atual.m === 1 ? atual.a - 1 : atual.a, atual.m === 1 ? 12 : atual.m - 1);
    $$('[data-voltar]', el).forEach((b) => { const x = D.lerData(D.somarMeses(D.paraISO(hoje.a, hoje.m, 1), -Number(b.dataset.voltar))); b.hidden = antesIni(x.a, x.m); });
    $('.cal-atalhos', el).hidden = $$('[data-voltar]', el).every((b) => b.hidden);
    $('#wrap-mes', el).hidden = visao === 'ano';
    $$('[data-visao]', el).forEach((b) => b.setAttribute('aria-selected', b.dataset.visao === visao));
    $('#cal-ant', el).setAttribute('aria-label', visao === 'ano' ? 'Ano anterior' : 'Mês anterior');
    $('#cal-prox', el).setAttribute('aria-label', visao === 'ano' ? 'Próximo ano' : 'Próximo mês');
    history.replaceState(null, '', visao === 'ano' ? `#calendario?ano=${atual.a}` : `#calendario?mes=${atual.a}-${String(atual.m).padStart(2, '0')}`);
  }

  function render() {
    sincronizarControles();
    if (visao === 'ano') { renderAno(); totalAno(); } else { renderMes(); totalMes(); }
    detalhe(); listaProvas();
  }
  /** Mapa dia → provas (para desenhar o calendário). */
  function provasPorDia() { const m = new Map(); provas().forEach((p) => { if (!m.has(p.data)) m.set(p.data, []); m.get(p.data).push(p); }); return m; }

  function listaProvas() {
    const box = $('#cal-provas', el);
    const prox = proximasProvas(6);
    box.innerHTML = `<div class="card-cab"><h2>${icone('alvo')} Próximas provas</h2></div>
      ${prox.length ? `<ul class="provas-lista">${prox.map((p) => `<li><button type="button" class="prova-item" data-ir-prova="${p.data}">
        <span class="prova-dia"><b>${D.lerData(p.data).d}</b><small>${D.MESES_CURTOS[D.lerData(p.data).m - 1]}</small></span>
        <span class="prova-info"><b>${esc(nomeProva(p))}</b><small>${esc(D.fmtDataLonga(p.data))}${p.hora ? ' · às ' + p.hora : ''}</small></span>
        <span class="pilula ${D.diferencaDias(D.hojeISO(), p.data) <= 3 ? 'amarelo' : ''}">${quandoProva(p.data)}</span></button></li>`).join('')}</ul>`
      : '<p class="mini">Nenhuma prova marcada. Toque em <b>Marcar prova</b> ou em um dia do calendário.</p>'}`;
  }
  $('#cal-provas', el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-ir-prova]'); if (!b) return;
    const x = D.lerData(b.dataset.irProva); atual = { a: x.a, m: x.m }; visao = 'mes'; selecionado = b.dataset.irProva; formProva = null; render();
    if (window.matchMedia('(max-width: 1099px)').matches) $('#cal-detalhe', el).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#cal-nova-prova', el).addEventListener('click', () => {
    if (!selecionado || selecionado < D.hojeISO()) selecionado = D.hojeISO();
    const x = D.lerData(selecionado); atual = { a: x.a, m: x.m }; visao = 'mes'; formProva = {}; render();
    $('#cal-detalhe', el).scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => $('#pv-mat', el)?.focus({ preventScroll: true }), 350);
  });

  function infoDia(iso, mapa, meta) {
    const v = mapa.get(iso);
    const min = v ? v.total : 0;
    return { v, min, cl: C.classificar(min, meta), cor: nivel(min, meta) };
  }

  function renderMes() {
    const { a, m } = atual;
    $('#cal-titulo', el).textContent = `${MESES[m - 1]} de ${a}`;
    const meta = C.metaDia();
    const mapa = C.porDia();
    const offset = D.diaSemana(D.paraISO(a, m, 1));
    const dias = D.diasNoMes(m, a);
    const hojeIso = D.hojeISO();
    const pvs = provasPorDia();
    let html = `<div class="cal-semana" aria-hidden="true">${D.DIAS_CURTOS.map((d) => `<span>${d}</span>`).join('')}</div><div class="cal-grade" role="grid">`;
    for (let i = 0; i < offset; i++) html += '<span class="cal-vazio" aria-hidden="true"></span>';
    for (let d = 1; d <= dias; d++) {
      const iso = D.paraISO(a, m, d);
      const { v, min, cl, cor } = infoDia(iso, mapa, meta);
      const pv = pvs.get(iso);
      const dica = (v ? `${D.fmtData(iso)}: ${D.fmtDur(min)} · ${C.ROTULO_CLASSE[cl]}` : `${D.fmtData(iso)}: sem estudo`) + (pv ? ` · Prova: ${pv.map(nomeProva).join(', ')}` : '');
      html += `<button type="button" class="cal-dia cal-${cor}${iso === hojeIso ? ' hoje' : ''}${iso > hojeIso ? ' futuro' : ''}${pv ? ' tem-prova' : ''}" data-dia="${iso}" role="gridcell" aria-label="${esc(dica)}" title="${esc(dica)}" tabindex="${iso === (selecionado || hojeIso) ? 0 : -1}">
        <span class="cal-num">${d}</span>${pv ? `<span class="cal-prova" aria-hidden="true">Prova</span>` : ''}${v ? `<span class="cal-h">${D.fmtDur(min, true)}</span>` : ''}</button>`;
    }
    corpo.innerHTML = html + '</div>';
    const grade = $('.cal-grade', corpo);
    if (!$('[tabindex="0"]', grade)) grade.querySelector('.cal-dia')?.setAttribute('tabindex', '0');
    marcarSel();
  }

  function renderAno() {
    const { a } = atual;
    $('#cal-titulo', el).textContent = `Ano de ${a}`;
    const meta = C.metaDia();
    const mapa = C.porDia();
    const hojeIso = D.hojeISO();
    const pvs = provasPorDia();
    let html = '<div class="cal-ano">';
    for (let m = 1; m <= 12; m++) {
      const offset = D.diaSemana(D.paraISO(a, m, 1));
      const dias = D.diasNoMes(m, a);
      let n = 0, cel = '';
      for (let i = 0; i < offset; i++) cel += '<i class="ca-vazio"></i>';
      for (let d = 1; d <= dias; d++) {
        const iso = D.paraISO(a, m, d);
        const { v, min, cor } = infoDia(iso, mapa, meta);
        if (v) n++;
        const pv = pvs.get(iso);
        cel += `<i class="ca-d cal-${cor}${iso === hojeIso ? ' hoje' : ''}${iso > hojeIso ? ' futuro' : ''}${pv ? ' ca-prova' : ''}" title="${D.fmtData(iso)}${v ? ': ' + D.fmtDur(min) : ''}${pv ? ' · Prova: ' + esc(pv.map(nomeProva).join(', ')) : ''}"></i>`;
      }
      html += `<button type="button" class="ca-mes" data-abrir-mes="${a}-${m}" aria-label="Abrir ${MESES[m - 1]} de ${a}: ${n} dias com estudo">
        <span class="ca-nome">${MESES[m - 1]}<small>${n ? n + (n === 1 ? ' dia' : ' dias') : '—'}</small></span><span class="ca-grade">${cel}</span></button>`;
    }
    corpo.innerHTML = html + '</div><p class="mini cal-ano-dica">Toque em um mês para abri-lo.</p>';
  }

  function marcarSel() {
    $$('.cal-grade .cal-dia', corpo).forEach((b) => { const s = b.dataset.dia === selecionado; b.classList.toggle('sel', s); b.setAttribute('aria-selected', s); if (s) b.tabIndex = 0; });
  }

  function totalMes() {
    const t = C.totalMes(D.paraISO(atual.a, atual.m, 1));
    const meta = C.metaDia();
    const top = t.porMateria.slice(0, 4);
    $('#cal-total', el).innerHTML = `<div class="card-cab"><h2>${icone('relogio')} Resumo de ${MESES[atual.m - 1].toLowerCase()}</h2><span class="pilula">${t.diasMes} dias${atual.m === 2 && t.diasMes === 29 ? ' · bissexto' : ''}</span></div>
      ${t.sessoes ? `<div class="total-mes"><b>${D.fmtDur(t.total)}</b><span>de estudo em ${t.dias} ${t.dias === 1 ? 'dia' : 'dias'} (${t.sessoes} ${t.sessoes === 1 ? 'sessão' : 'sessões'})</span></div>
      <div class="resumo-grade"><div><small>Média por dia do mês</small><b>${D.fmtDur(Math.round(t.total / t.diasMes), true)}</b></div><div><small>Dias na meta (${D.fmtDur(meta, true)})</small><b>${t.diasMeta} de ${t.diasMes}</b></div></div>
      <div class="barra" title="Dias com estudo no mês"><div class="barra-valor" style="width:${Math.round((t.dias / t.diasMes) * 100)}%"></div></div>
      <ul class="lista-mat compacta">${top.map((m) => `<li><div class="lm-topo"><span><i class="ponto" style="background:${corMateria(m.nome)}"></i>${esc(m.nome)}</span><b>${D.fmtDur(m.min, true)}</b></div></li>`).join('')}</ul>`
      : '<p class="mini">Nenhum estudo registrado neste mês.</p>'}`;
  }

  function totalAno() {
    const { a } = atual;
    const box = $('#cal-total', el);
    const r = C.resumo(D.paraISO(a, 1, 1), D.paraISO(a, 12, 31));
    if (!r.sessoes) { box.innerHTML = `<div class="card-cab"><h2>${icone('relogio')} Resumo de ${a}</h2></div><p class="mini">Nenhum estudo registrado neste ano.</p>`; return; }
    let melhor = null;
    for (let m = 1; m <= 12; m++) { const t = C.resumo(D.paraISO(a, m, 1), D.paraISO(a, m, D.diasNoMes(m, a))); if (!melhor || t.total > melhor.t) melhor = { m, t: t.total }; }
    const diasAno = D.diasNoAno(a);
    box.innerHTML = `<div class="card-cab"><h2>${icone('relogio')} Resumo de ${a}</h2><span class="pilula">${diasAno} dias${diasAno === 366 ? ' · bissexto' : ''}</span></div>
      <div class="total-mes"><b>${D.fmtDur(r.total)}</b><span>de estudo em ${r.dias} ${r.dias === 1 ? 'dia' : 'dias'}</span></div>
      <div class="resumo-grade"><div><small>Média nos dias estudados</small><b>${D.fmtDur(r.mediaDiaEstudado, true)}</b></div><div><small>Dias na meta</small><b>${r.diasMeta}</b></div>
      <div><small>Melhor mês</small><b>${MESES[melhor.m - 1]}</b></div><div><small>Matéria campeã</small><b>${esc(r.porMateria[0].nome)}</b></div></div>`;
    box.insertAdjacentHTML('beforeend', todosAnos(a));
  }
  /** Comparação de todos os anos com estudo (clique para abrir o ano). */
  function todosAnos(a) {
    const p = C.primeiraData(); if (!p) return '';
    const hojeA = D.lerData(D.hojeISO()).a;
    const ini = Math.max(D.lerData(p).a, hojeA - 40);
    const lista = [];
    for (let y = hojeA; y >= ini; y--) { const t = C.resumo(D.paraISO(y, 1, 1), D.paraISO(y, 12, 31)).total; if (t || y === hojeA) lista.push({ y, t }); }
    if (lista.length < 2) return '';
    const max = Math.max(...lista.map((x) => x.t)) || 1;
    return `<div class="anos-lista"><p class="anos-tit">Todos os anos</p><ul>${lista.map((x) => `<li><button type="button" data-ir-ano="${x.y}" class="${x.y === a ? 'atual' : ''}" ${x.y === a ? 'aria-current="true"' : ''}>
      <span class="anos-y">${x.y}</span><span class="anos-barra"><i style="width:${Math.max(2, Math.round((x.t / max) * 100))}%"></i></span><b>${D.fmtDur(x.t, true)}</b></button></li>`).join('')}</ul></div>`;
  }
  $('#cal-total', el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-ir-ano]'); if (!b) return;
    atual = { ...atual, a: +b.dataset.irAno }; visao = 'ano'; render();
  });

  /** Provas do dia selecionado + formulário para marcar ou editar. */
  function blocoProvas() {
    const lista = provasDoDia(selecionado);
    const pf = formProva;
    const editando = pf && pf.id ? lista.find((p) => p.id === pf.id) : null;
    const mats = materias();
    const form = pf ? `<form class="prova-form" id="prova-form" novalidate>
        <h3>${editando ? 'Editar prova' : 'Marcar prova'} · ${esc(D.fmtData(selecionado))}</h3>
        <div class="campo"><label for="pv-mat">Matéria da prova</label><input id="pv-mat" list="pv-lista" maxlength="${LIMITE_MATERIA}" autocomplete="off" placeholder="ex.: Matemática" value="${esc(editando ? editando.materia : '')}"><datalist id="pv-lista">${mats.map((m) => `<option value="${esc(m.nome)}">`).join('')}</datalist></div>
        ${mats.length ? `<div class="chips-escolha" id="pv-chips">${mats.slice(0, 12).map((m) => `<button type="button" data-pv-mat="${esc(m.nome)}" aria-pressed="${editando && editando.materia === m.nome}"><i class="ponto" style="background:${m.cor}"></i>${esc(m.nome)}</button>`).join('')}</div>` : ''}
        <div class="linha-campos">
          <div class="campo"><label for="pv-data">Dia</label><input type="date" id="pv-data" value="${selecionado}"></div>
          <div class="campo"><label for="pv-hora">Horário <span class="muted">(opcional)</span></label><input type="time" id="pv-hora" value="${editando && editando.hora ? editando.hora : ''}"></div>
        </div>
        <div class="campo"><label for="pv-tit">Nome da prova <span class="muted">(opcional)</span></label><input id="pv-tit" maxlength="80" placeholder="ex.: Prova bimestral, Simulado, ENEM" value="${esc(editando ? editando.titulo : '')}"></div>
        <div class="campo"><label for="pv-obs">O que vai cair <span class="muted">(opcional)</span></label><textarea id="pv-obs" rows="3" maxlength="${LIMITE_PROVA_TXT}" placeholder="ex.: capítulos 3 e 4, trazer calculadora">${esc(editando ? editando.obs : '')}</textarea></div>
        <div class="erros" id="pv-erros" role="alert"></div>
        <div class="form-acoes"><button type="submit" class="btn btn-primario">${icone('check')} ${editando ? 'Salvar alterações' : 'Salvar prova'}</button><button type="button" class="btn btn-fantasma" data-pv-cancelar>Cancelar</button></div>
      </form>` : '';
    const itens = lista.filter((p) => !editando || p.id !== editando.id).map((p) => `<li class="prova-dia-item" data-pv="${p.id}">
        <span class="prova-selo" aria-hidden="true">Prova</span>
        <span class="ds-info"><b>${esc(nomeProva(p))}</b><small>${p.hora ? 'às ' + p.hora + ' · ' : ''}${quandoProva(p.data)}${p.titulo && p.materia ? ' · ' + esc(p.materia) : ''}</small>${p.obs ? `<small class="prova-obs">${esc(p.obs)}</small>` : ''}</span>
        <span class="prova-acoes"><button type="button" class="btn-icone" data-pv-editar="${p.id}" aria-label="Editar ${esc(nomeProva(p))}" title="Editar">${icone('editar')}</button><button type="button" class="btn-icone perigo" data-pv-apagar="${p.id}" aria-label="Apagar ${esc(nomeProva(p))}" title="Apagar">${icone('lixo')}</button></span></li>`).join('');
    return `${itens ? `<ul class="det-provas">${itens}</ul>` : ''}${form || `<button type="button" class="btn btn-sec btn-bloco" data-pv-nova>${icone('plus')} ${lista.length ? 'Marcar outra prova neste dia' : 'Marcar prova neste dia'}</button>`}`;
  }

  function detalhe() {
    const box = $('#cal-detalhe', el);
    if (visao === 'ano') { box.hidden = true; return; }
    box.hidden = false;
    if (!selecionado) { box.innerHTML = `<div class="card-cab"><h2>${icone('calendario')} Detalhes do dia</h2></div><p class="mini">Toque em um dia do calendário para ver as sessões de estudo daquele dia ou marcar uma prova.</p>`; return; }
    const sess = registros().filter((x) => x.data === selecionado);
    const meta = C.metaDia();
    const podeRegistrar = selecionado <= D.hojeISO();
    if (!sess.length) {
      box.innerHTML = `<div class="card-cab"><h2>${icone('calendario')} ${esc(D.fmtDataLonga(selecionado))}</h2></div>
        ${blocoProvas()}
        <p class="mini">${podeRegistrar ? 'Nenhum estudo registrado neste dia.' : 'Este dia ainda não chegou.'}</p>
        ${podeRegistrar ? `<a class="btn btn-primario btn-bloco" href="#registrar?data=${selecionado}">${icone('plus')} Registrar estudo neste dia</a>` : ''}`;
      return;
    }
    const total = sess.reduce((s, r) => s + r.minutos, 0);
    const cl = C.classificar(total, meta), diff = total - meta;
    const longa = (r) => r.obsLonga || (r.obs && r.obs.length > PREVIA_OBS);
    box.innerHTML = `<div class="card-cab"><h2>${icone('livro')} ${esc(D.fmtDataLonga(selecionado))}</h2><span class="pilula ${cl === 'meta' ? 'verde' : cl === 'parcial' ? 'amarelo' : ''}">${C.ROTULO_CLASSE[cl]}</span></div>
      ${blocoProvas()}
      <div class="det-grade">
        <div><small>Total estudado</small><b>${D.fmtDur(total)}</b></div>
        <div><small>Sua meta</small><b>${D.fmtDur(meta)}</b></div>
        <div><small>Diferença</small><b class="cl-${cl}">${diff >= 0 ? '+' : '−'}${D.fmtDur(Math.abs(diff))}</b></div>
      </div>
      <ul class="det-sessoes">${sess.map((r) => `<li data-sessao="${r.id}"><i class="ponto" style="background:${corMateria(r.materia)};margin-top:6px"></i><span class="ds-info"><b>${esc(r.materia)} · ${D.fmtDur(r.minutos)}</b><small>${r.inicio ? 'às ' + r.inicio : 'sem horário'}${r.foco ? ' · ' + esc(C.rotuloFoco(r.foco)) : ''}</small>${r.obs ? `<span class="ds-obs">“${esc(r.obs.slice(0, PREVIA_OBS))}${longa(r) ? '…' : ''}”</span>${longa(r) ? '<button type="button" class="link-btn" data-ler-obs>Ler anotação inteira</button>' : ''}` : ''}</span><a class="btn-icone" href="#registrar?id=${r.id}" aria-label="Editar sessão de ${esc(r.materia)}" title="Editar">${icone('editar')}</a></li>`).join('')}</ul>
      ${podeRegistrar ? `<a class="btn btn-sec btn-bloco" href="#registrar?data=${selecionado}">${icone('plus')} Adicionar sessão neste dia</a>` : ''}`;
  }

  /* Ações do cartão do dia: provas e "ler anotação inteira". */
  const det = $('#cal-detalhe', el);
  det.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-pv-nova]')) { formProva = {}; detalhe(); $('#pv-mat', el)?.focus(); return; }
    if (t.closest('[data-pv-cancelar]')) { formProva = null; detalhe(); return; }
    const ed = t.closest('[data-pv-editar]'); if (ed) { formProva = { id: ed.dataset.pvEditar }; detalhe(); $('#pv-mat', el)?.focus(); return; }
    const chip = t.closest('[data-pv-mat]'); if (chip) { $('#pv-mat', el).value = chip.dataset.pvMat; $$('[data-pv-mat]', el).forEach((b) => b.setAttribute('aria-pressed', b === chip)); return; }
    const ap = t.closest('[data-pv-apagar]');
    if (ap) {
      const p = provas().find((x) => x.id === ap.dataset.pvApagar); if (!p) return;
      if (!(await confirmar({ titulo: `Apagar ${nomeProva(p)}?`, texto: `A prova de ${D.fmtData(p.data)} sai do calendário.`, ok: 'Apagar', perigo: true }))) return;
      excluirProva(p.id); aviso('Prova apagada.'); render(); return;
    }
    const ler = t.closest('[data-ler-obs]');
    if (ler) {
      const r = registros().find((x) => x.id === ler.closest('[data-sessao]').dataset.sessao); if (!r) return;
      ler.disabled = true; ler.textContent = 'Carregando…';
      const txt = await obsCompleta(r);
      const span = ler.previousElementSibling; span.classList.add('ds-obs-toda'); span.textContent = `“${txt}”`; ler.remove();
    }
  });
  det.addEventListener('submit', (e) => {
    if (e.target.id !== 'prova-form') return;
    e.preventDefault();
    const dados = { id: formProva && formProva.id, data: $('#pv-data', el).value, materia: $('#pv-mat', el).value, titulo: $('#pv-tit', el).value, hora: $('#pv-hora', el).value || null, obs: $('#pv-obs', el).value };
    const r = salvarProva(dados);
    if (!r.ok) { $('#pv-erros', el).innerHTML = `<ul>${r.erros.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`; return; }
    formProva = null;
    aviso(`${nomeProva(r.prova)} ${r.editado ? 'atualizada' : 'marcada'} para ${D.fmtData(r.prova.data)} (${quandoProva(r.prova.data)}).`);
    const x = D.lerData(r.prova.data); atual = { a: x.a, m: x.m }; selecionado = r.prova.data; render();
  });

  render();
}
