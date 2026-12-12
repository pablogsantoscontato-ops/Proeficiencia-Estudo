/* Provas e notas (faculdade): avaliações por semestre, com tipo, peso, nota, ADOs e média de cada matéria.
   Só aparece no menu para quem escolheu "Faculdade / universidade" em Configurações.
   Marcar e editar usam o mesmo formulário do Calendário (componentes/formProva.js). */
import * as D from '../datas.js';
import { provas, excluirProva, lancarNota, marcarFeita, nomeProva, corMateria, prefs, salvarPrefs, semestreDe, semestre, mesesSemestre, mediaProvas, aplicarSub, ehSub, pontosADO, usaPontosADO, ehADO, ehFaculdade, lerNumero } from '../armazenamento.js';
import { icone } from '../icones.js';
import { $, esc, aviso, confirmar, botaoAjuda, vazio } from '../ui.js';
import { htmlFormProva, ligarFormProva, quandoProva, numBR, textoNota } from '../componentes/formProva.js';

const MESES = D.NOMES_MESES.map((n) => n[0].toUpperCase() + n.slice(1));
let sem = null;   // {ano, n}
let form = null;  // null | {id?, tipo?}
let notaAberta = null; // id da avaliação com o campo "lançar nota" aberto

/** Média que falta tirar nas avaliações sem nota para chegar à média de aprovação (escala 0–10). */
function precisaTirar(lista, alvo) {
  let soma = 0, pesoTotal = 0, pesoFalta = 0;
  for (const p of aplicarSub(lista).lista) { pesoTotal += p.peso; if (p.nota == null) pesoFalta += p.peso; else soma += (p.nota / p.notaMax) * 10 * p.peso; }
  if (!pesoFalta) return null;
  return (alvo * pesoTotal - soma) / pesoFalta;
}

/** Para quem marcou "Escola": explica e oferece ligar o modo faculdade. */
function convite(el) {
  el.innerHTML = `
  <div class="cab-pagina entra"><div><div class="cab-titulo"><h1>Provas e notas</h1>${botaoAjuda('provas')}</div>
    <p class="sub">Notas por semestre, peso, P1/P2, exame e ADO são para quem faz faculdade.</p></div></div>
  <section class="card entra">${vazio({ icone: 'capelo', titulo: 'Você faz faculdade ou universidade?', texto: 'Se sim, toque no botão abaixo para ver as notas do semestre, o peso de cada prova e as ADOs. Dá para desligar depois em Configurações. Quem não faz faculdade continua marcando provas normalmente no Calendário.', acao: '<div class="pn-convite"><button type="button" class="btn btn-primario" id="pn-ligar">Sim, faço faculdade</button><a class="btn btn-sec" href="#calendario">Ir para o Calendário</a></div>' })}</section>`;
  $('#pn-ligar', el).addEventListener('click', async () => {
    const N = await import('../nuvem.js');
    if (N.logado()) { location.hash = '#perfil'; aviso('Com conta, mude "Onde você estuda" no seu perfil.', 'info'); return; } // respeita o limite de 1 mudança por dia
    salvarPrefs({ ensino: 'faculdade' }); aviso('Pronto! Coisas de faculdade ligadas.'); montar(el, {});
  });
}

export function montar(el, params = {}) {
  if (!ehFaculdade()) { convite(el); return; }
  const atual = semestreDe(D.hojeISO());
  const m = /^(\d{4})\.([12])$/.exec(params.semestre || '');
  sem = m ? { ano: +m[1], n: +m[2] } : { ano: atual.ano, n: atual.n };
  form = params.nova ? {} : null;
  notaAberta = null;

  el.innerHTML = `
  <div class="cab-pagina entra">
    <div><div class="cab-titulo"><h1>Provas e notas</h1>${botaoAjuda('provas')}</div>
    <p class="sub">Marque as provas (P1, P2, exame, trabalho…) e as ADOs, lance a nota quando sair e veja a média de cada matéria no semestre. Nenhum campo é obrigatório.</p></div>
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
    <summary>${icone('config')} Ajustes: média para passar, ADOs e meses do semestre</summary>
    <div class="linha-campos pn-ajustes-campos">
      <div class="campo"><label for="pn-media">Média para passar</label><input id="pn-media" inputmode="decimal" autocomplete="off"></div>
      <div class="campo"><label for="pn-ados">ADOs por semestre</label><input id="pn-ados" inputmode="numeric" autocomplete="off"></div>
    </div>
    <div class="alternar pn-ado-pontos"><div><b>As ADOs dão pontos na média?</b><small>Ligue se na sua faculdade a ADO vale ponto extra. Se o professor só lança no fim do semestre, pode deixar desligado e ligar depois — nada se perde.</small></div>
      <div class="segmentos" id="pn-ado-pontos"><button type="button" data-v="nao">Não usar</button><button type="button" data-v="sim">Contar na média</button></div></div>
    <div class="linha-campos pn-ajustes-campos">
      <div class="campo"><label for="pn-s1">1º semestre começa em</label><select id="pn-s1">${MESES.map((n, i) => `<option value="${i + 1}">${n}</option>`).join('')}</select></div>
      <div class="campo"><label for="pn-s2">2º semestre começa em</label><select id="pn-s2">${MESES.map((n, i) => `<option value="${i + 1}">${n}</option>`).join('')}</select></div>
    </div>
    <p class="mini">As notas são convertidas para 0 a 10 na média, mesmo que a prova valha 100 ou 30. A média de cada matéria é ponderada pelo peso; se você ligar os pontos de ADO, eles somam no fim (até 10). Não faz faculdade? Desligue em <a href="#config">Configurações</a>.</p>
  </details>`;

  const alvo = () => { const v = +prefs().mediaAprovacao; return v >= 0 && v <= 10 ? v : 6; };
  const metaADO = () => { const v = +prefs().adosPorSemestre; return Number.isInteger(v) && v >= 0 && v <= 20 ? v : 4; };

  function desenharForm() {
    const box = $('#pn-form', el);
    if (!form) { box.hidden = true; box.innerHTML = ''; return; }
    const editando = form.id ? provas().find((p) => p.id === form.id) : null;
    const s = semestre(sem.ano, sem.n);
    const hoje = D.hojeISO();
    box.hidden = false;
    box.innerHTML = htmlFormProva({ prova: editando, data: hoje >= s.inicio && hoje <= s.fim ? hoje : s.inicio, tipo: form.tipo || '' });
    ligarFormProva(box, { id: form.id || null, aoCancelar: () => { form = null; desenharForm(); }, aoSalvar: (r) => {
      form = null;
      aviso(`${nomeProva(r.prova)} ${r.editado ? 'atualizada' : 'marcada'} para ${D.fmtData(r.prova.data)} (${quandoProva(r.prova.data)}).`);
      const x = semestreDe(r.prova.data); sem = { ano: x.ano, n: x.n }; render();
    } });
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const dia = (p) => `<span class="prova-dia"><b>${D.lerData(p.data).d}</b><small>${D.MESES_CURTOS[D.lerData(p.data).m - 1]}</small></span>`;
  const acoes = (p) => `<span class="prova-acoes"><button type="button" class="btn-icone" data-editar="${p.id}" aria-label="Editar ${esc(nomeProva(p))}" title="Editar">${icone('editar')}</button><button type="button" class="btn-icone perigo" data-apagar="${p.id}" aria-label="Apagar ${esc(nomeProva(p))}" title="Apagar">${icone('lixo')}</button></span>`;
  function campoNota(p) {
    if (notaAberta !== p.id) return '';
    const ado = ehADO(p);
    return `<form class="pn-lancar" data-lancar="${p.id}">
      <label>${ado ? 'Pontos extras' : 'Nota'} <input name="nota" inputmode="decimal" autocomplete="off" value="${numBR(p.nota)}" placeholder="${ado ? 'ex.: 0,5' : 'ex.: 7,5'}"></label>
      ${ado ? '' : `<label>de <input name="max" inputmode="decimal" autocomplete="off" value="${numBR(p.notaMax)}"></label>`}
      <button type="submit" class="btn btn-primario btn-peq">Salvar</button>
      ${p.nota != null ? `<button type="button" class="btn btn-fantasma btn-peq" data-tirar-nota>${ado ? 'Tirar pontos' : 'Tirar nota'}</button>` : ''}
      <button type="button" class="btn btn-fantasma btn-peq" data-fechar-nota>Cancelar</button></form>`;
  }

  let trocas = { trocada: null, sub: null }; // da matéria sendo desenhada
  function linha(p) {
    const passou = p.data < D.hojeISO();
    const sub = ehSub(p);
    const nomeT = (x) => esc(x.titulo || x.tipo || 'prova');
    const obsSub = sub ? (p.nota == null ? ' · troca a menor nota (ou a prova que você perdeu)' : trocas.sub === p && trocas.trocada ? ` · <b>substituiu a ${nomeT(trocas.trocada)}</b>` : trocas.sub === p ? ' · não trocou nenhuma nota (as outras já são maiores)' : '')
      : trocas.trocada === p ? ' · <b>trocada pela substitutiva</b>' : '';
    const nota = p.nota != null
      ? `<button type="button" class="pn-nota tem" data-nota="${p.id}" title="Mudar a nota"><b>${numBR(p.nota)}</b><small>de ${numBR(p.notaMax)}</small></button>`
      : `<button type="button" class="pn-nota ${passou ? 'falta' : ''}" data-nota="${p.id}">${passou ? 'Lançar nota' : quandoProva(p.data)}</button>`;
    return `<li class="pn-item" data-pv="${p.id}">${dia(p)}
      <span class="pn-info"><b>${esc(p.titulo || p.tipo || 'Prova')}</b><small>${p.titulo && p.tipo ? esc(p.tipo) + ' · ' : ''}${p.peso !== 1 ? 'peso ' + numBR(p.peso) + ' · ' : ''}${D.fmtData(p.data)}${p.hora ? ' às ' + p.hora : ''}${obsSub}</small></span>
      ${nota}${acoes(p)}${campoNota(p)}</li>`;
  }

  function linhaADO(p) {
    const atrasada = !p.feita && p.data < D.hojeISO();
    return `<li class="pn-item${p.feita ? ' ado-feita' : ''}" data-pv="${p.id}">${dia(p)}
      <span class="pn-info"><b>${esc(p.titulo || (p.materia ? `ADO de ${p.materia}` : 'ADO'))}</b><small>${p.feita ? 'entregue' : atrasada ? 'prazo passou' : 'entregar ' + quandoProva(p.data)}${p.nota != null && usaPontosADO() ? ' · +' + numBR(p.nota) + ' ponto' + (p.nota === 1 ? '' : 's') : ''}</small></span>
      <button type="button" class="pn-nota ${p.feita ? 'tem' : atrasada ? 'falta' : ''}" data-feita="${p.id}" aria-pressed="${p.feita}">${p.feita ? '✓ Entregue' : 'Marcar entregue'}</button>
      ${usaPontosADO() ? `<button type="button" class="link-btn" data-nota="${p.id}">${p.nota != null ? 'Mudar pontos' : 'Lançar pontos'}</button>` : ''}
      ${acoes(p)}${campoNota(p)}</li>`;
  }

  function cartaoADO(ados) {
    const meta = metaADO();
    const feitas = ados.filter((p) => p.feita).length;
    const pts = pontosADO(ados);
    const pct = meta ? Math.min(100, Math.round((feitas / meta) * 100)) : 0;
    return `<section class="card entra pn-ado">
      <div class="card-cab"><h2>${icone('brilho')} ADOs do semestre</h2><span class="pilula ${meta && feitas >= meta ? 'verde' : ''}">${feitas} de ${meta} entregues</span></div>
      <p class="mini">Atividades extras do semestre. ${meta ? `Faltam <b>${Math.max(0, meta - feitas)}</b>.` : ''}${pts ? ` Pontos extras até agora: <b>+${numBR(pts)}</b>.` : ''}${usaPontosADO() ? '' : ' Os pontos de ADO não entram na média (<button type="button" class="link-btn" data-abrir-ajustes>mudar</button>).'}</p>
      ${meta ? `<div class="barra pn-barra-ado" role="progressbar" aria-valuemin="0" aria-valuemax="${meta}" aria-valuenow="${feitas}" aria-label="ADOs entregues"><div class="barra-valor" style="width:${pct}%"></div></div>` : ''}
      ${ados.length ? `<ul class="pn-lista">${ados.map(linhaADO).join('')}</ul>` : ''}
      <button type="button" class="btn btn-sec btn-bloco" data-nova-ado>${icone('plus')} Marcar ADO</button></section>`;
  }

  function cartaoMateria(nome, lista, ados) {
    const base = mediaProvas(lista);
    const bonus = pontosADO(ados);
    const media = base == null ? null : Math.min(10, base + bonus);
    const meta = alvo();
    trocas = aplicarSub(lista);
    const faltam = trocas.lista.filter((p) => p.nota == null).length;
    const subPendente = lista.some((p) => ehSub(p) && p.nota == null);
    const pilula = media == null ? '<span class="pilula">sem nota</span>'
      : `<span class="pilula ${media >= meta ? 'verde' : 'amarelo'}">média ${numBR(media, 1)}</span>`;
    let rodape;
    if (media == null) rodape = 'Ainda sem notas. Quando sair o resultado, toque em <b>Lançar nota</b>.';
    else if (!faltam) rodape = media >= meta ? `Média final <b>${numBR(media, 1)}</b>: passou na média (${numBR(meta, 1)}).`
      : subPendente ? (() => {
        // menor nota na Sub (0 a 10, de 0,1 em 0,1) que faz a média chegar lá
        const sp = lista.find((p) => ehSub(p) && p.nota == null);
        let precisa = null;
        for (let n = 0; n <= 100; n++) { const m = mediaProvas(lista.map((p) => (p === sp ? { ...p, nota: n / 10, notaMax: 10 } : p))); if (m != null && Math.min(10, m + bonus) >= meta - 1e-9) { precisa = n / 10; break; } }
        return precisa == null ? `Média <b>${numBR(media, 1)}</b>, abaixo de ${numBR(meta, 1)}. Nem com 10 na <b>substitutiva</b> daria para chegar lá; converse com o professor sobre exame ou recuperação.`
          : `Média <b>${numBR(media, 1)}</b>, abaixo de ${numBR(meta, 1)}. Na <b>substitutiva</b>, tirando <b>${numBR(precisa, 1)}</b> ou mais (de 10), ela troca a sua menor nota e você fecha com ${numBR(meta, 1)}.`;
      })()
      : `Média final <b>${numBR(media, 1)}</b>: ficou abaixo da média (${numBR(meta, 1)}).`;
    else {
      const n = precisaTirar(lista, meta - bonus);
      rodape = n <= 0 ? `Já garantiu a média ${numBR(meta, 1)}, mesmo tirando 0 no que falta.`
        : n > 10 ? `Para fechar com ${numBR(meta, 1)} seria preciso mais de 10 no que falta. Converse com o professor sobre exame ou recuperação.`
        : `Para fechar com ${numBR(meta, 1)}, precisa tirar <b>${numBR(Math.ceil(n * 10) / 10, 1)}</b> (de 10) ${faltam > 1 ? `em média nas ${faltam} avaliações que faltam` : 'na avaliação que falta'}.`;
    }
    return `<section class="card entra pn-mat">
      <div class="card-cab"><h2><i class="ponto" style="background:${nome ? corMateria(nome) : 'var(--texto-3)'}"></i>${esc(nome || 'Sem matéria')}</h2>${pilula}</div>
      <ul class="pn-lista">${lista.map(linha).join('')}</ul>
      ${bonus ? `<p class="mini pn-bonus">Inclui <b>+${numBR(bonus)}</b> ponto${bonus === 1 ? '' : 's'} de ADO.</p>` : ''}
      <p class="mini pn-rodape">${rodape}</p></section>`;
  }

  function render() {
    const s = semestre(sem.ano, sem.n);
    const atualS = semestreDe(D.hojeISO());
    $('#pn-titulo', el).textContent = s.rotulo;
    $('#pn-periodo', el).textContent = `${D.fmtData(s.inicio)} a ${D.fmtData(s.fim)}`;
    $('#pn-atual', el).hidden = s.chave === atualS.chave;
    const todas = provas().filter((p) => p.data >= s.inicio && p.data <= s.fim);
    const ados = todas.filter(ehADO), lista = todas.filter((p) => !ehADO(p));
    const corpo = $('#pn-corpo', el);
    let html;
    if (!lista.length) {
      html = `<section class="card entra">${vazio({ icone: 'capelo', titulo: 'Nenhuma prova neste semestre', texto: 'Toque em Marcar prova para anotar a data. A nota e o peso podem ser lançados depois.', acao: '<button type="button" class="btn btn-primario" data-nova>Marcar prova</button>' })}</section>
        <div class="grade pn-grade">${cartaoADO(ados)}</div>`;
    } else {
      const grupos = new Map();
      lista.forEach((p) => { const k = p.materia || ''; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(p); });
      const adosDe = (n) => ados.filter((p) => (p.materia || '') === n && n);
      const nomes = [...grupos.keys()].sort((a, b) => (!a) - (!b) || a.localeCompare(b, 'pt-BR'));
      const medias = nomes.map((n) => { const b = mediaProvas(grupos.get(n)); return b == null ? null : Math.min(10, b + pontosADO(adosDe(n))); }).filter((x) => x != null);
      const geral = medias.length ? medias.reduce((a, b) => a + b, 0) / medias.length : null;
      const comNota = lista.filter((p) => p.nota != null).length;
      const prox = todas.find((p) => p.data >= D.hojeISO() && !p.feita);
      const semNota = lista.filter((p) => p.nota == null && p.data < D.hojeISO()).length;
      html = `<div class="grade pn-resumo entra">
          <div class="card"><small>Média geral do semestre</small><b>${geral == null ? '—' : numBR(geral, 1)}</b><span class="mini">${geral == null ? 'sem notas ainda' : `média das ${medias.length} matéria${medias.length > 1 ? 's' : ''} com nota`}</span></div>
          <div class="card"><small>Provas</small><b>${lista.length}</b><span class="mini">${comNota} com nota${semNota ? ` · <b>${semNota} esperando nota</b>` : ''}</span></div>
          <div class="card"><small>Próxima</small><b class="pn-prox">${prox ? esc(nomeProva(prox)) : '—'}</b><span class="mini">${prox ? `${D.fmtData(prox.data)} · ${quandoProva(prox.data)}` : 'nenhuma marcada'}</span></div>
        </div>
        <div class="grade pn-grade">${nomes.map((n) => cartaoMateria(n, grupos.get(n), adosDe(n))).join('')}${cartaoADO(ados)}</div>`;
    }
    corpo.innerHTML = html;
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
    if (t.closest('[data-abrir-ajustes]')) { const a = $('#pn-ajustes', el); a.open = true; a.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (t.closest('[data-nova-ado]')) { form = { tipo: 'ADO' }; desenharForm(); return; }
    const ed = t.closest('[data-editar]'); if (ed) { form = { id: ed.dataset.editar }; desenharForm(); return; }
    const fe = t.closest('[data-feita]');
    if (fe) { const r = marcarFeita(fe.dataset.feita, fe.getAttribute('aria-pressed') !== 'true'); if (r.ok) aviso(r.prova.feita ? `${nomeProva(r.prova)} marcada como entregue.` : `${nomeProva(r.prova)} voltou para "a entregar".`); render(); return; }
    const nt = t.closest('[data-nota]'); if (nt) { notaAberta = notaAberta === nt.dataset.nota ? null : nt.dataset.nota; render(); $(`[data-lancar="${notaAberta}"] input`, el)?.focus(); return; }
    if (t.closest('[data-fechar-nota]')) { notaAberta = null; render(); return; }
    if (t.closest('[data-tirar-nota]')) { const r = lancarNota(notaAberta, null); notaAberta = null; if (r.ok) aviso('Nota retirada.'); render(); return; }
    const ap = t.closest('[data-apagar]');
    if (ap) {
      const p = provas().find((x) => x.id === ap.dataset.apagar); if (!p) return;
      if (!(await confirmar({ titulo: `Apagar ${nomeProva(p)}?`, texto: `A avaliação de ${D.fmtData(p.data)}${p.nota != null ? ' e a nota dela' : ''} saem do site.`, ok: 'Apagar', perigo: true }))) return;
      excluirProva(p.id); aviso('Apagada.'); render();
    }
  });
  corpo.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-lancar]'); if (!f) return;
    e.preventDefault();
    const nota = f.elements.nota.value.trim();
    if (!nota) { aviso('Digite o valor (ex.: 7,5).', 'erro'); f.elements.nota.focus(); return; }
    const p = provas().find((x) => x.id === f.dataset.lancar);
    const r = p && ehADO(p) ? (marcarFeita(p.id, true), lancarNota(p.id, nota)) : lancarNota(f.dataset.lancar, nota, f.elements.max ? f.elements.max.value.trim() : '');
    if (!r.ok) { aviso(r.erros[0], 'erro'); f.elements.nota.focus(); return; }
    notaAberta = null;
    aviso(ehADO(r.prova) ? `+${numBR(r.prova.nota)} ponto(s) na ${nomeProva(r.prova)}.` : `Nota ${textoNota(r.prova)} lançada em ${nomeProva(r.prova)}.`);
    render();
  });

  /* Ajustes */
  const inMedia = $('#pn-media', el), inAdos = $('#pn-ados', el), s1 = $('#pn-s1', el), s2 = $('#pn-s2', el);
  const mostrarAjustes = () => { const { s1: a, s2: b } = mesesSemestre(); s1.value = a; s2.value = b; inMedia.value = numBR(alvo(), 1); inAdos.value = metaADO(); };
  mostrarAjustes();
  const segPontos = $('#pn-ado-pontos', el);
  const marcarPontos = () => segPontos.querySelectorAll('[data-v]').forEach((b) => { const on = (b.dataset.v === 'sim') === usaPontosADO(); b.classList.toggle('ativo', on); b.setAttribute('aria-pressed', on); });
  marcarPontos();
  segPontos.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    salvarPrefs({ adoPontos: b.dataset.v === 'sim' }); marcarPontos();
    aviso(b.dataset.v === 'sim' ? 'Pontos de ADO ligados: agora dá para lançar os pontos e eles somam na média.' : 'Pontos de ADO desligados: não entram na média (os já lançados ficam guardados).');
    render();
  });
  inMedia.addEventListener('change', () => {
    const v = lerNumero(inMedia.value);
    if (v === null || Number.isNaN(v) || v < 0 || v > 10) { aviso('A média para passar deve ser de 0 a 10 (ex.: 6 ou 7).', 'erro'); mostrarAjustes(); return; }
    salvarPrefs({ mediaAprovacao: Math.round(v * 10) / 10 }); aviso(`Média para passar: ${numBR(v, 1)}.`); render();
  });
  inAdos.addEventListener('change', () => {
    const v = Number(inAdos.value.trim());
    if (!Number.isInteger(v) || v < 0 || v > 20) { aviso('Digite quantas ADOs há por semestre (de 0 a 20).', 'erro'); mostrarAjustes(); return; }
    salvarPrefs({ adosPorSemestre: v }); aviso(`${v} ADO${v === 1 ? '' : 's'} por semestre.`); render();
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
