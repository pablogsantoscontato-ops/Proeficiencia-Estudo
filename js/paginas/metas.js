/* Metas (geral e por matéria) e progresso */
import * as D from '../datas.js';
import * as C from '../calculos.js';
import { metas, salvarMetas, materias, salvarMaterias, registros, corLivre, LIMITE_MATERIA, MAX_MATERIAS, nomeMateria } from '../armazenamento.js';
import { icone } from '../icones.js';
import { $, $$, esc, anel, animarProgresso, contar, aviso, confirmar, botaoAjuda } from '../ui.js';
import { graficoSobDemanda, cores, hexAlpha } from '../graficos.js';
import { botaoSelecionar, barraSelecao, ajustarParcial, caixaItem } from '../componentes/selecao.js';

/** Formulário da meta geral (usado aqui, nas Configurações e nas boas-vindas). */
export function formMetasHTML(m) {
  return `<form id="form-metas" class="form-metas" novalidate>
    <div class="linha-campos">
      <div class="campo"><label for="m-h">Meta diária: horas</label><input type="number" id="m-h" inputmode="numeric" min="0" max="16" step="1" value="${Math.floor(m.diariaMin / 60)}"><span class="dica">Quanto tempo você quer estudar por dia, somando todas as matérias.</span></div>
      <div class="campo"><label for="m-m">e minutos</label><input type="number" id="m-m" inputmode="numeric" min="0" max="59" step="5" value="${m.diariaMin % 60}"><span class="dica">Ex.: 1 hora e 30 minutos.</span></div>
      <div class="campo"><label for="m-dias">Dias de estudo por semana</label><select id="m-dias">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option value="${n}" ${n === m.diasPorSemana ? 'selected' : ''}>${n} ${n === 1 ? 'dia' : 'dias'}</option>`).join('')}</select><span class="dica">Usado para calcular a meta da semana.</span></div>
    </div>
    <p class="mini" id="m-previa"></p>
    <div class="erros" id="m-erro" role="alert"></div>
    <button type="submit" class="btn btn-primario">${icone('check')} Salvar meta</button>
  </form>`;
}

export function ligarFormMetas(raiz, aoSalvar) {
  const ler = () => (Math.max(0, +$('#m-h', raiz).value || 0)) * 60 + Math.max(0, +$('#m-m', raiz).value || 0);
  const previa = () => {
    const d = ler(), n = +$('#m-dias', raiz).value;
    $('#m-previa', raiz).textContent = d ? `Meta da semana: ${D.fmtDur(d * n)} (${D.fmtDur(d)} × ${n} ${n === 1 ? 'dia' : 'dias'}). Por mês, cerca de ${D.fmtDur(Math.round((d * n * 30.4) / 7), true)}.` : '';
  };
  $$('#form-metas input, #form-metas select', raiz).forEach((i) => i.addEventListener('input', previa));
  previa();
  $('#form-metas', raiz).addEventListener('submit', (e) => {
    e.preventDefault();
    if (+$('#m-m', raiz).value > 59) { $('#m-erro', raiz).textContent = 'Os minutos vão de 0 a 59.'; return; }
    const r = salvarMetas({ diariaMin: ler(), diasPorSemana: +$('#m-dias', raiz).value });
    $('#m-erro', raiz).textContent = r.ok ? '' : r.erro;
    if (r.ok) { aviso('Meta salva. Indicadores recalculados.'); aoSalvar && aoSalvar(); }
  });
}

const SUGESTOES_MAT = ['Português', 'Espanhol', 'Física', 'Química', 'Biologia', 'História', 'Geografia', 'Programação', 'Redação', 'Filosofia'];

/** Controle de minutos com botões − e + (passos de 5). */
function passo(id, valor, rotulo, campo = '') {
  return `<div class="mat-passo" role="group" aria-label="${rotulo}">
    <button type="button" data-passo="-5" aria-label="Diminuir 5 minutos">${icone('menos')}</button>
    <input type="number" ${id ? `id="${id}"` : ''} ${campo ? `data-campo="${campo}"` : ''} inputmode="numeric" min="0" max="720" step="5" value="${valor}" aria-label="${rotulo}">
    <span>min/dia</span>
    <button type="button" data-passo="5" aria-label="Aumentar 5 minutos">${icone('plus')}</button>
  </div>`;
}

export function montar(el) {
  const m = metas();
  const ind = C.indicadores();


  el.innerHTML = `
  <div class="cab-pagina entra">
    <div><div class="cab-titulo"><h1>Metas e matérias</h1>${botaoAjuda('metas')}</div>
    <p class="sub">Defina quanto quer estudar por dia, no total e em cada matéria (ex.: Inglês 30 min, Tecnologia 45 min), e acompanhe seu progresso.</p></div>
  </div>
  <section class="grade grade-metas">
    <article class="card entra metas-anel">
      <div class="card-cab"><h2>${icone('alvo')} Meta da semana</h2><span class="mini">segunda a domingo</span></div>
      <div class="metas-anel-corpo">
        ${anel({ pct: ind.pctSemana, tam: 180, esp: 16, cls: 'anel-metas', conteudo: `<b class="anel-num" data-n="${ind.pctSemana}">0</b><span class="anel-pct">%</span><small>da meta semanal</small>` })}
        <div class="metas-nums">
          <div><small>Estudado</small><b>${D.fmtDur(ind.semana.total)}</b></div>
          <div><small>Meta da semana</small><b>${D.fmtDur(ind.metaSemana)}</b></div>
          <div><small>Hoje</small><b>${D.fmtDur(ind.hojeMin)} <span class="muted">/ ${D.fmtDur(ind.metaDia, true)}</span></b></div>
          <div><small>Sequência na meta</small><b>${ind.sequencia.meta} ${ind.sequencia.meta === 1 ? 'dia' : 'dias'}</b></div>
        </div>
      </div>
    </article>
    <article class="card entra">
      <div class="card-cab"><h2>${icone('relogio')} Meta geral</h2></div>
      ${formMetasHTML(m)}
    </article>
  </section>

  <section class="card entra">
    <div class="card-cab"><h2>${icone('tag')} Matérias e metas por matéria</h2><div class="cab-acoes"><span class="pilula" id="qtd-mat"></span>${botaoSelecionar('mat-sel')}</div></div>
    <p class="mini">Coloque 0 na meta se a matéria não tiver meta diária. As cores aparecem nos gráficos e no calendário.</p>
    <div class="sel-barra" id="mat-barra" hidden></div>
    <div id="lista-materias"></div>
    <form class="nova-mat" id="nova-mat" novalidate>
      <p class="nova-mat-tit">Adicionar matéria</p>
      <div class="nova-mat-linha">
        <label class="nova-mat-campo">
          <span class="nova-mat-ic">${icone('plus')}</span>
          <input id="nm-nome" maxlength="${LIMITE_MATERIA}" placeholder="Nome da matéria (ex.: Espanhol)" aria-label="Nome da nova matéria" autocomplete="off">
        </label>
        ${passo('nm-meta', 30, 'Meta diária da nova matéria')}
        <button class="btn btn-primario" type="submit">Adicionar</button>
      </div>
      <div class="sug-mat" id="sug-mat" aria-label="Sugestões de matérias"></div>
    </form>
  </section>

  <section class="grade grade-dash">
    <article class="card entra"><div class="card-cab"><h2>${icone('check')} Matérias hoje</h2></div><div id="prog-hoje"></div></article>
    <article class="card entra"><div class="card-cab"><h2>${icone('estatisticas')} Últimas 12 semanas</h2><span class="mini">linha = meta semanal</span></div><div class="grafico-caixa" id="g-sem"></div></article>
  </section>`;

  ligarFormMetas(el, () => window.dispatchEvent(new HashChangeEvent('hashchange')));

  /* ---------- Matérias (edição em lista) ---------- */
  let lista = materias();
  const usadas = new Map(); registros().forEach((r) => usadas.set(r.materia, (usadas.get(r.materia) || 0) + 1));
  let selModo = false; const sel = new Set();
  function renderBarra() {
    const barra = $('#mat-barra', el);
    barra.hidden = !selModo;
    $('#mat-sel', el).setAttribute('aria-pressed', selModo);
    $('#mat-sel', el).hidden = selModo || !lista.length;
    if (!selModo) return;
    barra.innerHTML = barraSelecao({ total: lista.length, n: sel.size });
    ajustarParcial(barra, sel.size, lista.length);
  }
  function renderMaterias() {
    [...sel].forEach((n) => { if (!lista.some((x) => x.nome === n)) sel.delete(n); });
    if (!lista.length) selModo = false;
    $('#qtd-mat', el).textContent = `${lista.length} de ${MAX_MATERIAS}`;
    $('#lista-materias', el).innerHTML = lista.length ? `<ul class="mat-edit${selModo ? ' com-sel' : ''}">${lista.map((x, i) => `<li data-i="${i}" style="--cor:${x.cor}" class="${sel.has(x.nome) ? 'marcado' : ''}">
        ${selModo ? caixaItem(esc(x.nome), esc(x.nome), sel.has(x.nome)) : ''}
        <label class="mat-cor" title="Mudar cor"><input type="color" value="${x.cor}" data-campo="cor" aria-label="Cor de ${esc(x.nome)}"><i></i></label>
        <div class="mat-info">
          <label class="mat-nome-caixa" title="Clique para renomear">
            <input class="mat-nome" value="${esc(x.nome)}" maxlength="${LIMITE_MATERIA}" data-campo="nome" aria-label="Nome da matéria" autocomplete="off">
            <span class="mat-lapis" aria-hidden="true">${icone('editar')}</span>
          </label>
          <span class="mat-uso">${usadas.get(x.nome) ? usadas.get(x.nome) + (usadas.get(x.nome) === 1 ? ' sessão registrada' : ' sessões registradas') : 'Nenhuma sessão ainda'}${x.metaMin ? '' : ' · sem meta diária'}</span>
        </div>
        ${passo('', x.metaMin, `Meta diária de ${esc(x.nome)} em minutos`, 'metaMin')}
        <button type="button" class="btn-icone perigo mat-remover" data-remover="${i}" aria-label="Remover ${esc(x.nome)}" title="Remover">${icone('lixo')}</button></li>`).join('')}</ul>`
      : '<p class="mini">Nenhuma matéria ainda. Adicione abaixo.</p>';
    renderSugestoes();
    renderBarra();
  }
  function salvar(msg) { salvarMaterias(lista); lista = materias(); renderMaterias(); renderProg(); if (msg) aviso(msg); }
  $('#mat-sel', el).addEventListener('click', () => { selModo = true; sel.clear(); renderMaterias(); });
  $('#mat-barra', el).addEventListener('change', (e) => {
    if (!e.target.matches('[data-sel-todas]')) return;
    if (e.target.checked) lista.forEach((x) => sel.add(x.nome)); else sel.clear();
    renderMaterias();
  });
  $('#mat-barra', el).addEventListener('click', async (e) => {
    if (e.target.closest('[data-sel-cancelar]')) { selModo = false; sel.clear(); renderMaterias(); return; }
    if (!e.target.closest('[data-sel-apagar]') || !sel.size) return;
    const todas = sel.size === lista.length;
    const nomes = [...sel];
    const ok = await confirmar({
      titulo: todas ? 'Apagar todas as matérias?' : `Apagar ${nomes.length} ${nomes.length === 1 ? 'matéria' : 'matérias'}?`,
      texto: `${nomes.length <= 4 ? nomes.join(', ') + '. ' : ''}Elas saem da lista e das metas. As sessões já registradas não são apagadas (dá para apagá-las em Registrar estudo → Histórico).`,
      ok: 'Apagar', perigo: true,
    });
    if (!ok) return;
    lista = lista.filter((x) => !sel.has(x.nome)); sel.clear(); selModo = false;
    salvar(`${nomes.length} ${nomes.length === 1 ? 'matéria apagada' : 'matérias apagadas'}.`);
  });
  $('#lista-materias', el).addEventListener('change', (e) => {
    if (e.target.matches('[data-sel]')) {
      const n = e.target.dataset.sel; if (e.target.checked) sel.add(n); else sel.delete(n);
      e.target.closest('li').classList.toggle('marcado', e.target.checked); renderBarra(); return;
    }
    const li = e.target.closest('[data-i]'); if (!li) return;
    const i = +li.dataset.i, campo = e.target.dataset.campo;
    if (campo === 'nome') {
      const n = nomeMateria(e.target.value);
      if (!n) { e.target.value = lista[i].nome; aviso('O nome não pode ficar vazio.', 'erro'); return; }
      if (lista.some((x, k) => k !== i && x.nome.toLowerCase() === n.toLowerCase())) { e.target.value = lista[i].nome; aviso('Já existe uma matéria com esse nome.', 'erro'); return; }
      lista[i].nome = n;
      salvar('Nome atualizado. Sessões antigas continuam com o nome anterior.');
    } else if (campo === 'metaMin') { lista[i].metaMin = Math.max(0, Math.min(720, Math.round(+e.target.value || 0))); salvar('Meta da matéria salva.'); }
    else if (campo === 'cor') { lista[i].cor = /^#[0-9a-f]{6}$/i.test(e.target.value) ? e.target.value : lista[i].cor; salvar(); }
  });
  $('#lista-materias', el).addEventListener('click', async (e) => {
    const bp = e.target.closest('[data-passo]');
    if (bp) {
      const li = bp.closest('[data-i]'); const i = +li.dataset.i;
      const novo = Math.max(0, Math.min(720, (lista[i].metaMin || 0) + +bp.dataset.passo));
      if (novo === lista[i].metaMin) return;
      lista[i].metaMin = novo; salvarMaterias(lista); lista = materias();
      $('input[data-campo="metaMin"]', li).value = novo; renderProg();
      return;
    }
    const b = e.target.closest('[data-remover]'); if (!b) return;
    const x = lista[+b.dataset.remover];
    const ok = await confirmar({ titulo: `Remover ${x.nome}?`, texto: 'A matéria sai da lista e das metas. As sessões já registradas não são apagadas.', ok: 'Remover', perigo: true });
    if (!ok) return;
    lista.splice(+b.dataset.remover, 1); salvar('Matéria removida.');
  });
  $('#nova-mat', el).addEventListener('submit', (e) => {
    e.preventDefault();
    const n = nomeMateria($('#nm-nome', el).value);
    if (!n) { aviso('Escreva o nome da matéria.', 'erro'); $('#nm-nome', el).focus(); return; }
    if (lista.length >= MAX_MATERIAS) { aviso(`Limite de ${MAX_MATERIAS} matérias.`, 'erro'); return; }
    if (lista.some((x) => x.nome.toLowerCase() === n.toLowerCase())) { aviso('Essa matéria já existe.', 'erro'); return; }
    lista.push({ nome: n, cor: corLivre(lista), metaMin: Math.max(0, Math.min(720, Math.round(+$('#nm-meta', el).value || 0))) });
    $('#nm-nome', el).value = '';
    salvar(`${n} adicionada.`);
  });
  // botões − / + do campo de meta da nova matéria
  $('#nova-mat', el).addEventListener('click', (e) => {
    const bp = e.target.closest('[data-passo]'); if (bp) { const i = $('#nm-meta', el); i.value = Math.max(0, Math.min(720, (+i.value || 0) + +bp.dataset.passo)); return; }
    const bs = e.target.closest('[data-sug]'); if (bs) { $('#nm-nome', el).value = bs.dataset.sug; $('#nova-mat', el).requestSubmit(); }
  });
  function renderSugestoes() {
    const tem = new Set(lista.map((x) => x.nome.toLowerCase()));
    const sug = SUGESTOES_MAT.filter((n) => !tem.has(n.toLowerCase())).slice(0, 6);
    $('#sug-mat', el).innerHTML = sug.length && lista.length < MAX_MATERIAS ? `<span>Sugestões:</span>${sug.map((n) => `<button type="button" class="chip chip-peq" data-sug="${esc(n)}">${icone('plus')} ${esc(n)}</button>`).join('')}` : '';
  }

  function renderProg() {
    const p = C.progressoMaterias().filter((x) => x.metaMin > 0);
    $('#prog-hoje', el).innerHTML = p.length ? `<ul class="lista-mat">${p.map((x) => `<li><div class="lm-topo"><span><i class="ponto" style="background:${x.cor}"></i>${esc(x.nome)}</span><b>${D.fmtDur(x.hoje, true)}<small> / ${D.fmtDur(x.metaMin, true)}</small>${x.hoje >= x.metaMin ? ' <span class="pilula verde">ok</span>' : ''}</b></div>
      <div class="barra fina"><div class="barra-valor" style="background:${x.cor}" data-alvo="${Math.min(100, x.pctHoje)}"></div></div>
      <small class="mini">Semana: ${D.fmtDur(x.semana, true)} de ${D.fmtDur(x.metaSem, true)}</small></li>`).join('')}</ul>`
      : '<p class="mini">Defina uma meta (em minutos) para alguma matéria e o progresso de hoje aparece aqui.</p>';
    animarProgresso($('#prog-hoje', el));
  }
  renderMaterias(); renderProg();

  graficoSobDemanda($('#g-sem', el), () => {
    const sem = C.historicoSemanas(12);
    const c = cores(); const meta = C.metaSemana();
    return {
      tipo: 'bar', categorias: true, registros: sem.filter((s) => s.total).length, pontos: 12,
      dados: { labels: sem.map((s) => D.fmtDataCurta(s.ini)), datasets: [
        { type: 'bar', label: 'Estudado', data: sem.map((s) => +(s.total / 60).toFixed(2)), backgroundColor: sem.map((s) => hexAlpha(c.roxo, s.total >= meta ? 0.95 : 0.5)), borderRadius: 6, maxBarThickness: 30, order: 2 },
        { type: 'line', label: 'Meta', data: sem.map(() => +(meta / 60).toFixed(2)), borderColor: c.texto, borderDash: [6, 5], borderWidth: 1.5, pointRadius: 0, order: 1 },
      ] },
      opcoes: { plugins: { legend: { display: false }, tooltip: { callbacks: { title: (it) => `Semana de ${D.fmtData(sem[it[0].dataIndex].ini)}`, label: (ctx) => (ctx.datasetIndex ? `Meta: ${D.fmtDur(meta)}` : `Estudado: ${D.fmtDur(sem[ctx.dataIndex].total)}`) } } }, scales: { y: { beginAtZero: true, ticks: { callback: (v) => v + 'h' } } } },
      fallback: { colunas: ['Semana', 'Total'], linhas: sem.map((s) => [D.fmtData(s.ini), D.fmtDur(s.total)]) },
    };
  });

  const num = $('.anel-num', el); if (num) contar(num, +num.dataset.n);
  animarProgresso(el);
}
