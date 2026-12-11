/* Provas e notas: avaliações por semestre (escola ou faculdade), com tipo, peso, nota e média de cada matéria.
   Marcar e editar usam o mesmo formulário do Calendário (componentes/formProva.js). */
import * as D from '../datas.js';
import { provas, excluirProva, lancarNota, nomeProva, corMateria, prefs, salvarPrefs, semestreDe, semestre, mesesSemestre, mediaProvas, lerNumero } from '../armazenamento.js';
import { icone } from '../icones.js';
import { $, esc, aviso, confirmar, botaoAjuda, vazio } from '../ui.js';
import { htmlFormProva, ligarFormProva, quandoProva, numBR, textoNota } from '../componentes/formProva.js';

const MESES = D.NOMES_MESES.map((n) => n[0].toUpperCase() + n.slice(1));
let sem = null;   // {ano, n}
let form = null;  // null | {id?}
let notaAberta = null; // id da prova com o campo "lançar nota" aberto

/** Média que falta tirar nas avaliações sem nota para chegar à média de aprovação (escala 0–10). */
function precisaTirar(lista, alvo) {
  let soma = 0, pesoTotal = 0, pesoFalta = 0;
  for (const p of lista) { pesoTotal += p.peso; if (p.nota == null) pesoFalta += p.peso; else soma += (p.nota / p.notaMax) * 10 * p.peso; }
  if (!pesoFalta) return null;
  return (alvo * pesoTotal - soma) / pesoFalta;
}

export function montar(el, params = {}) {
  const atual = semestreDe(D.hojeISO());
  const m = /^(\d{4})\.([12])$/.exec(params.semestre || '');
  sem = m ? { ano: +m[1], n: +m[2] } : { ano: atual.ano, n: atual.n };
  form = params.nova ? {} : null;
  notaAberta = null;

  el.innerHTML = `
  <div class="cab-pagina entra">
    <div><div class="cab-titulo"><h1>Provas e notas</h1>${botaoAjuda('provas')}</div>
    <p class="sub">Para escola e faculdade: marque as provas (P1, P2, exame, trabalho…), lance a nota quando sair e veja a média de cada matéria no semestre.</p></div>
    <button type="button" class="btn btn-primario" id="pn-nova">${icone('plus')} Marcar prova</button>
  </div>
  <section class="card entra" id="pn-form" hidden></section>
  <div class="card entra pn-barra">
    <button type="button" class="btn-icone" id="pn-ant" aria-label="Semestre anterior">${icone('esq')}</button>
    <div class="pn-sem"><h2 id="pn-titulo" aria-live="polite"></h2><small id="pn-periodo" class="mini"></small></div>
    <button type="button" class="btn-icone" id="pn-prox" aria-label="Próximo semestre">${icone('dir')}</button>
    <button type="button" class="btn btn-sec btn-peq" id="pn-atual">Semestre atual</button>
  </div>
  <div id="pn-corpo"></div>
  <details class="card entra pn-ajustes" id="pn-ajustes">
    <summary>${icone('config')} Ajustes: média para passar e meses do semestre</summary>
    <div class="linha-campos linha-3">
      <div class="campo"><label for="pn-media">Média para passar</label><input id="pn-media" inputmode="decimal" autocomplete="off"></div>
      <div class="campo"><label for="pn-s1">1º semestre começa em</label><select id="pn-s1">${MESES.map((n, i) => `<option value="${i + 1}">${n}</option>`).join('')}</select></div>
      <div class="campo"><label for="pn-s2">2º semestre começa em</label><select id="pn-s2">${MESES.map((n, i) => `<option value="${i + 1}">${n}</option>`).join('')}</select></div>
    </div>
    <p class="mini">As notas são convertidas para 0 a 10 para calcular a média, mesmo que a prova valha 100 ou 30. A média de cada matéria é ponderada pelo peso de cada avaliação.</p>
  </details>`;

  const alvo = () => { const v = +prefs().mediaAprovacao; return v >= 0 && v <= 10 ? v : 6; };

  function desenharForm() {
    const box = $('#pn-form', el);
    if (!form) { box.hidden = true; box.innerHTML = ''; return; }
    const editando = form.id ? provas().find((p) => p.id === form.id) : null;
    const s = semestre(sem.ano, sem.n);
    const hoje = D.hojeISO();
    box.hidden = false;
    box.innerHTML = htmlFormProva({ prova: editando, data: hoje >= s.inicio && hoje <= s.fim ? hoje : s.inicio });
    ligarFormProva(box, { id: form.id || null, aoCancelar: () => { form = null; desenharForm(); }, aoSalvar: (r) => {
      form = null;
      aviso(`${nomeProva(r.prova)} ${r.editado ? 'atualizada' : 'marcada'} para ${D.fmtData(r.prova.data)} (${quandoProva(r.prova.data)}).`);
      const x = semestreDe(r.prova.data); sem = { ano: x.ano, n: x.n }; render();
    } });
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#pv-mat', box)?.focus({ preventScroll: true });
  }

  function linha(p) {
    const aberta = notaAberta === p.id;
    const passou = p.data < D.hojeISO();
    const nota = p.nota != null
      ? `<button type="button" class="pn-nota tem" data-nota="${p.id}" title="Mudar a nota"><b>${numBR(p.nota)}</b><small>de ${numBR(p.notaMax)}</small></button>`
      : `<button type="button" class="pn-nota ${passou ? 'falta' : ''}" data-nota="${p.id}">${passou ? 'Lançar nota' : quandoProva(p.data)}</button>`;
    const campo = aberta ? `<form class="pn-lancar" data-lancar="${p.id}">
        <label>Nota <input name="nota" inputmode="decimal" autocomplete="off" value="${numBR(p.nota)}" placeholder="ex.: 7,5"></label>
        <label>de <input name="max" inputmode="decimal" autocomplete="off" value="${numBR(p.notaMax)}"></label>
        <button type="submit" class="btn btn-primario btn-peq">Salvar nota</button>
        ${p.nota != null ? '<button type="button" class="btn btn-fantasma btn-peq" data-tirar-nota>Tirar nota</button>' : ''}
        <button type="button" class="btn btn-fantasma btn-peq" data-fechar-nota>Cancelar</button></form>` : '';
    return `<li class="pn-item" data-pv="${p.id}">
      <span class="prova-dia"><b>${D.lerData(p.data).d}</b><small>${D.MESES_CURTOS[D.lerData(p.data).m - 1]}</small></span>
      <span class="pn-info"><b>${esc(p.titulo || p.tipo || 'Prova')}</b><small>${p.titulo && p.tipo ? esc(p.tipo) + ' · ' : ''}${p.peso !== 1 ? 'peso ' + numBR(p.peso) + ' · ' : ''}${D.fmtData(p.data)}${p.hora ? ' às ' + p.hora : ''}</small></span>
      ${nota}
      <span class="prova-acoes"><button type="button" class="btn-icone" data-editar="${p.id}" aria-label="Editar ${esc(nomeProva(p))}" title="Editar">${icone('editar')}</button><button type="button" class="btn-icone perigo" data-apagar="${p.id}" aria-label="Apagar ${esc(nomeProva(p))}" title="Apagar">${icone('lixo')}</button></span>
      ${campo}</li>`;
  }

  function cartaoMateria(nome, lista) {
    const media = mediaProvas(lista);
    const meta = alvo();
    const faltam = lista.filter((p) => p.nota == null).length;
    const pilula = media == null ? '<span class="pilula">sem nota</span>'
      : `<span class="pilula ${media >= meta ? 'verde' : 'amarelo'}">média ${numBR(media, 1)}</span>`;
    let rodape;
    if (media == null) rodape = 'Ainda sem notas. Quando sair o resultado, toque em <b>Lançar nota</b>.';
    else if (!faltam) rodape = media >= meta ? `Média final <b>${numBR(media, 1)}</b>: passou na média (${numBR(meta, 1)}).` : `Média final <b>${numBR(media, 1)}</b>: ficou abaixo da média (${numBR(meta, 1)}).`;
    else {
      const n = precisaTirar(lista, meta);
      rodape = n <= 0 ? `Já garantiu a média ${numBR(meta, 1)}, mesmo tirando 0 no que falta.`
        : n > 10 ? `Para fechar com ${numBR(meta, 1)} seria preciso mais de 10 no que falta. Converse com o professor sobre exame ou recuperação.`
        : `Para fechar com ${numBR(meta, 1)}, precisa tirar <b>${numBR(Math.ceil(n * 10) / 10, 1)}</b> (de 10) ${faltam > 1 ? `em média nas ${faltam} avaliações que faltam` : 'na avaliação que falta'}.`;
    }
    return `<section class="card entra pn-mat">
      <div class="card-cab"><h2><i class="ponto" style="background:${nome ? corMateria(nome) : 'var(--texto-3)'}"></i>${esc(nome || 'Sem matéria')}</h2>${pilula}</div>
      <ul class="pn-lista">${lista.map(linha).join('')}</ul>
      <p class="mini pn-rodape">${rodape}</p></section>`;
  }

  function render() {
    const s = semestre(sem.ano, sem.n);
    const atualS = semestreDe(D.hojeISO());
    $('#pn-titulo', el).textContent = s.rotulo;
    $('#pn-periodo', el).textContent = `${D.fmtData(s.inicio)} a ${D.fmtData(s.fim)}`;
    $('#pn-atual', el).hidden = s.chave === atualS.chave;
    const lista = provas().filter((p) => p.data >= s.inicio && p.data <= s.fim);
    const corpo = $('#pn-corpo', el);
    if (!lista.length) {
      corpo.innerHTML = `<section class="card entra">${vazio({ icone: 'capelo', titulo: 'Nenhuma prova neste semestre', texto: 'Toque em Marcar prova para anotar a data. A nota e o peso podem ser lançados depois.', acao: '<button type="button" class="btn btn-primario" data-nova>Marcar prova</button>' })}</section>`;
    } else {
      const grupos = new Map();
      lista.forEach((p) => { const k = p.materia || ''; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(p); });
      const nomes = [...grupos.keys()].sort((a, b) => (!a) - (!b) || a.localeCompare(b, 'pt-BR'));
      const medias = nomes.map((n) => mediaProvas(grupos.get(n))).filter((m) => m != null);
      const geral = medias.length ? medias.reduce((a, b) => a + b, 0) / medias.length : null;
      const comNota = lista.filter((p) => p.nota != null).length;
      const prox = lista.find((p) => p.data >= D.hojeISO());
      const semNota = lista.filter((p) => p.nota == null && p.data < D.hojeISO()).length;
      corpo.innerHTML = `<div class="grade pn-resumo entra">
          <div class="card"><small>Média geral do semestre</small><b>${geral == null ? '—' : numBR(geral, 1)}</b><span class="mini">${geral == null ? 'sem notas ainda' : `média das ${medias.length} matéria${medias.length > 1 ? 's' : ''} com nota`}</span></div>
          <div class="card"><small>Avaliações</small><b>${lista.length}</b><span class="mini">${comNota} com nota${semNota ? ` · <b>${semNota} esperando nota</b>` : ''}</span></div>
          <div class="card"><small>Próxima</small><b class="pn-prox">${prox ? esc(nomeProva(prox)) : '—'}</b><span class="mini">${prox ? `${D.fmtData(prox.data)} · ${quandoProva(prox.data)}` : 'nenhuma marcada'}</span></div>
        </div>
        <div class="grade pn-grade">${nomes.map((n) => cartaoMateria(n, grupos.get(n))).join('')}</div>`;
    }
    desenharForm();
  }

  /* Ações */
  $('#pn-nova', el).addEventListener('click', () => { form = {}; desenharForm(); });
  $('#pn-ant', el).addEventListener('click', () => { sem = sem.n === 1 ? { ano: sem.ano - 1, n: 2 } : { ano: sem.ano, n: 1 }; form = null; render(); });
  $('#pn-prox', el).addEventListener('click', () => { sem = sem.n === 2 ? { ano: sem.ano + 1, n: 1 } : { ano: sem.ano, n: 2 }; form = null; render(); });
  $('#pn-atual', el).addEventListener('click', () => { const a = semestreDe(D.hojeISO()); sem = { ano: a.ano, n: a.n }; render(); });

  const corpo = $('#pn-corpo', el);
  corpo.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-nova]')) { form = {}; desenharForm(); return; }
    const ed = t.closest('[data-editar]'); if (ed) { form = { id: ed.dataset.editar }; desenharForm(); return; }
    const nt = t.closest('[data-nota]'); if (nt) { notaAberta = notaAberta === nt.dataset.nota ? null : nt.dataset.nota; render(); $(`[data-lancar="${notaAberta}"] input`, el)?.focus(); return; }
    if (t.closest('[data-fechar-nota]')) { notaAberta = null; render(); return; }
    if (t.closest('[data-tirar-nota]')) { const r = lancarNota(notaAberta, null); notaAberta = null; if (r.ok) aviso('Nota retirada.'); render(); return; }
    const ap = t.closest('[data-apagar]');
    if (ap) {
      const p = provas().find((x) => x.id === ap.dataset.apagar); if (!p) return;
      if (!(await confirmar({ titulo: `Apagar ${nomeProva(p)}?`, texto: `A avaliação de ${D.fmtData(p.data)}${p.nota != null ? ' e a nota dela' : ''} saem do site.`, ok: 'Apagar', perigo: true }))) return;
      excluirProva(p.id); aviso('Prova apagada.'); render();
    }
  });
  corpo.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-lancar]'); if (!f) return;
    e.preventDefault();
    const nota = f.elements.nota.value.trim();
    if (!nota) { aviso('Digite a nota (ex.: 7,5).', 'erro'); f.elements.nota.focus(); return; }
    const r = lancarNota(f.dataset.lancar, nota, f.elements.max.value.trim());
    if (!r.ok) { aviso(r.erros[0], 'erro'); f.elements.nota.focus(); return; }
    notaAberta = null; aviso(`Nota ${textoNota(r.prova)} lançada em ${nomeProva(r.prova)}.`); render();
  });

  /* Ajustes */
  const inMedia = $('#pn-media', el), s1 = $('#pn-s1', el), s2 = $('#pn-s2', el);
  const mostrarAjustes = () => { const { s1: a, s2: b } = mesesSemestre(); s1.value = a; s2.value = b; inMedia.value = numBR(alvo(), 1); };
  mostrarAjustes();
  inMedia.addEventListener('change', () => {
    const v = lerNumero(inMedia.value);
    if (v === null || Number.isNaN(v) || v < 0 || v > 10) { aviso('A média para passar deve ser de 0 a 10 (ex.: 6 ou 7).', 'erro'); mostrarAjustes(); return; }
    salvarPrefs({ mediaAprovacao: Math.round(v * 10) / 10 }); aviso(`Média para passar: ${numBR(v, 1)}.`); render();
  });
  const mudarMeses = () => {
    const a = +s1.value, b = +s2.value;
    if (a >= b) { aviso('O 2º semestre precisa começar depois do 1º.', 'erro'); mostrarAjustes(); return; }
    salvarPrefs({ semestre1: a, semestre2: b }); aviso('Meses do semestre atualizados.');
    const x = semestreDe(D.hojeISO()); sem = { ano: x.ano, n: x.n }; render();
  };
  s1.addEventListener('change', mudarMeses); s2.addEventListener('change', mudarMeses);

  render();
}
