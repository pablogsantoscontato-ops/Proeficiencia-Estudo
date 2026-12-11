/* Registrar estudo (qualquer data) + histórico com pesquisa, filtro por matéria, edição e exclusão. */
import * as D from '../datas.js';
import * as C from '../calculos.js';
import { botaoSelecionar, barraSelecao, ajustarParcial, caixaItem } from '../componentes/selecao.js';
import { registros, registroPorId, excluirRegistro, excluirVarios, materias, corMateria, LIMITE_OBS, LIMITE_MATERIA, DATA_MINIMA, nomeMateria, obsCompleta, procurarAnotacoes, PREVIA_OBS } from '../armazenamento.js';
import { icone } from '../icones.js';
import { esc, $, $$, aviso, confirmar, debounce, botaoAjuda, vazio, normalizar } from '../ui.js';
import { salvarSessao, TEMPOS_RAPIDOS } from '../registroRapido.js';

const POR_PAGINA = 20;
let estado;

export function montar(el, params) {
  const hoje = D.hojeISO();
  estado = { editando: null, ordem: 'recentes', limite: POR_PAGINA, filtroMat: '', filtroTxt: '', filtroData: '', idsNotas: null };
  const mats = materias();

  el.innerHTML = `
  <div class="cab-pagina entra">
    <div><div class="cab-titulo"><h1>Registrar estudo</h1>${botaoAjuda('registrar')}</div>
    <p class="sub">Anote cada sessão de estudo: o dia, a matéria, quanto tempo durou e o que você estudou. Pode registrar dias anteriores também.</p></div>
  </div>
  <div class="grade grade-reg">
    <form class="card entra" id="form-reg" novalidate>
      <div class="card-cab"><h2 id="form-tit">${icone('registrar')} Nova sessão</h2><button type="button" class="btn btn-fantasma btn-peq" id="cancelar-ed" hidden>Cancelar edição</button></div>
      <fieldset class="bloco"><legend>Quando e o quê</legend>
        <div class="linha-campos">
          <div class="campo"><label for="f-data">Dia do estudo</label><input type="date" id="f-data" required min="${DATA_MINIMA}" max="${hoje}"><span class="dica">O dia em que você estudou. Já vem com hoje.</span></div>
          <div class="campo"><label for="f-mat">Matéria</label><input id="f-mat" list="lista-mat" maxlength="${LIMITE_MATERIA}" required autocomplete="off" placeholder="ex.: Inglês"><datalist id="lista-mat">${mats.map((m) => `<option value="${esc(m.nome)}">`).join('')}</datalist><span class="dica">Escolha uma das suas matérias ou escreva uma nova (até ${LIMITE_MATERIA} letras).</span></div>
        </div>
        <div class="chips-escolha chips-mat" id="chips-mat" aria-label="Matérias cadastradas">${mats.map((m) => `<button type="button" data-mat="${esc(m.nome)}"><i class="ponto" style="background:${m.cor}"></i>${esc(m.nome)}</button>`).join('')}</div>
      </fieldset>
      <fieldset class="bloco"><legend>Quanto tempo estudou</legend><p class="bloco-expl">Toque num tempo pronto ou digite horas e minutos.</p>
        <div class="chips-escolha" id="chips-tempo">${TEMPOS_RAPIDOS.map((t) => `<button type="button" data-min="${t}">${D.fmtDur(t)}</button>`).join('')}</div>
        <div class="linha-campos">
          <div class="campo"><label for="f-h">Horas</label><input type="number" id="f-h" inputmode="numeric" min="0" max="16" step="1" placeholder="0"></div>
          <div class="campo"><label for="f-m">Minutos</label><input type="number" id="f-m" inputmode="numeric" min="0" max="59" step="1" placeholder="0"></div>
          <div class="campo"><label for="f-ini">Começou às <span class="muted">(opcional)</span></label><input type="time" id="f-ini"><span class="dica">Ajuda a descobrir seu melhor horário para estudar.</span></div>
        </div></fieldset>
      <fieldset class="bloco"><legend>Como foi sua concentração? <span class="muted">(opcional)</span></legend><p class="bloco-expl">Toque na opção que mais combina com essa sessão.</p>
        <div class="sensacoes" role="radiogroup" aria-label="Nível de concentração">
          ${C.FOCOS.map((s) => `<label class="sens"><input type="radio" name="foco" value="${s.v}"><span><i class="sens-n">${s.v}</i>${s.rotulo}</span></label>`).join('')}
        </div></fieldset>
      <div class="campo"><label for="f-obs">O que você estudou? <span class="muted">(opcional)</span></label>
        <span class="dica">Escreva à vontade: cabem até ${LIMITE_OBS.toLocaleString('pt-BR')} caracteres (umas duas páginas). O site continua leve mesmo com anos de anotações.</span>
        <textarea id="f-obs" maxlength="${LIMITE_OBS}" rows="5" placeholder="Ex.: Aprendi sobre função do 2º grau (fórmula de Bhaskara) e fiz 15 exercícios."></textarea>
        <span class="contador" id="contador" aria-live="polite">0 / ${LIMITE_OBS.toLocaleString('pt-BR')}</span></div>
      <div class="previa" id="previa" aria-live="polite"></div>
      <div class="erros" id="erros" role="alert"></div>
      <div class="form-acoes">
        <button type="submit" class="btn btn-primario" id="salvar">${icone('check')} Salvar sessão</button>
        <button type="button" class="btn btn-fantasma" id="limpar-form">Limpar</button>
      </div>
    </form>

    <section class="card entra" id="historico">
      <div class="card-cab"><h2>${icone('livro')} Histórico</h2><div class="cab-acoes"><span class="pilula" id="hist-qtd"></span>${botaoSelecionar('h-sel')}</div></div>
      <div class="hist-filtros">
        <div class="campo"><label for="h-mat">Matéria</label><select id="h-mat"><option value="">Todas</option></select></div>
        <div class="campo"><label for="h-data">Dia</label><input type="date" id="h-data" min="${DATA_MINIMA}" max="${hoje}"></div>
        <div class="campo"><label for="h-txt">Pesquisar</label><input type="search" id="h-txt" maxlength="60" placeholder="ex.: 07/12 ou verbos"></div>
        <div class="campo"><label for="h-ord">Ordem</label><select id="h-ord"><option value="recentes">Mais recentes</option><option value="antigos">Mais antigos</option><option value="longos">Mais longos</option></select></div>
      </div>
      <div class="sel-barra" id="h-barra" hidden></div>
      <div id="hist-lista"></div>
    </section>
  </div>`;

  const f = (id) => $('#' + id, el);

  function marcarChips() {
    const mat = normalizar(f('f-mat').value);
    $$('#chips-mat [data-mat]', el).forEach((b) => b.setAttribute('aria-pressed', normalizar(b.dataset.mat) === mat && mat !== ''));
    const min = minutosForm();
    $$('#chips-tempo [data-min]', el).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.min === min));
  }
  function minutosForm() { return (Math.max(0, +f('f-h').value || 0)) * 60 + Math.max(0, +f('f-m').value || 0); }
  function porMinutos(min) { f('f-h').value = min >= 60 ? Math.floor(min / 60) : ''; f('f-m').value = min % 60 || (min >= 60 ? '' : 0); }
  function contador() {
    const n = f('f-obs').value.length;
    const c = f('contador'); c.textContent = `${n.toLocaleString('pt-BR')} / ${LIMITE_OBS.toLocaleString('pt-BR')}`;
    c.classList.toggle('quase', n > LIMITE_OBS * 0.9);
  }

  // vazio = true: "Limpar" apaga tudo de verdade (sem matéria e sem tempo pré-escolhidos)
  const preencherNovo = (data, vazio = false) => {
    estado.editando = null;
    f('f-data').value = data && D.dataValida(data) && data <= hoje ? data : hoje;
    if (vazio) { f('f-mat').value = ''; f('f-h').value = ''; f('f-m').value = ''; }
    else { f('f-mat').value = mats[0]?.nome || ''; porMinutos(30); }
    f('f-ini').value = ''; f('f-obs').value = ''; f('f-obs').disabled = false; f('salvar').disabled = false;
    $$('input[name="foco"]', el).forEach((r) => (r.checked = false));
    f('form-tit').innerHTML = `${icone('registrar')} Nova sessão`;
    f('cancelar-ed').hidden = true; f('erros').innerHTML = '';
    marcarChips(); contador(); previa();
  };
  const preencherEdicao = (r) => {
    estado.editando = r;
    f('f-data').value = r.data; f('f-mat').value = r.materia; porMinutos(r.minutos); f('f-ini').value = r.inicio || ''; f('f-obs').value = r.obs || '';
    if (r.obsLonga) { // o texto inteiro fica no banco: busca antes de deixar salvar, para não cortar a anotação
      const obs = f('f-obs'), btn = f('salvar');
      obs.disabled = true; btn.disabled = true; obs.value = 'Carregando a anotação…';
      obsCompleta(r).then((t) => { if (estado.editando !== r) return; obs.value = t; obs.disabled = false; btn.disabled = false; contador(); });
    } else { f('f-obs').disabled = false; f('salvar').disabled = false; }
    $$('input[name="foco"]', el).forEach((x) => (x.checked = +x.value === r.foco));
    f('form-tit').innerHTML = `${icone('editar')} Editando: ${esc(r.materia)} em ${D.fmtData(r.data)}`;
    f('cancelar-ed').hidden = false; f('erros').innerHTML = '';
    marcarChips(); contador(); previa();
  };

  function lerForm() {
    const foco = $('input[name="foco"]:checked', el);
    return {
      id: estado.editando ? estado.editando.id : undefined,
      data: f('f-data').value, materia: f('f-mat').value, minutos: minutosForm(), inicio: f('f-ini').value || null,
      foco: foco ? +foco.value : null, obs: f('f-obs').value.trim(),
      demo: estado.editando ? estado.editando.demo : false, criadoEm: estado.editando ? estado.editando.criadoEm : undefined,
    };
  }

  function previa() {
    const r = lerForm();
    const box = f('previa');
    if (!D.dataValida(r.data) || !r.minutos) { box.innerHTML = '<p class="mini">Escolha o dia e o tempo para ver como fica o seu dia.</p>'; return; }
    const ja = C.minutosDoDia(r.data) - (estado.editando && estado.editando.data === r.data ? estado.editando.minutos : 0);
    const total = ja + r.minutos, meta = C.metaDia();
    const mat = nomeMateria(r.materia);
    box.innerHTML = `<div class="previa-grade">
      <div><small>Esta sessão</small><b>${D.fmtDur(r.minutos)}</b></div>
      <div><small>Total do dia</small><b class="destaque">${D.fmtDur(total)}</b></div>
      <div><small>Meta do dia (${D.fmtDur(meta, true)})</small><b class="cl-${C.classificar(total, meta)}">${total >= meta ? 'batida ✓' : 'faltam ' + D.fmtDur(meta - total)}</b></div>
    </div>
    <p class="mini">${esc(D.fmtDataLonga(r.data))}${mat ? ' · ' + esc(mat) : ''}${ja ? ` · já havia ${D.fmtDur(ja)} registrados nesse dia` : ''}.${total > 1440 ? ' <b class="erro-txt">O dia passaria de 24 horas.</b>' : ''}</p>`;
  }

  f('chips-mat').addEventListener('click', (e) => { const b = e.target.closest('[data-mat]'); if (!b) return; f('f-mat').value = b.dataset.mat; marcarChips(); previa(); });
  f('chips-tempo').addEventListener('click', (e) => { const b = e.target.closest('[data-min]'); if (!b) return; porMinutos(+b.dataset.min); marcarChips(); previa(); });
  ['f-data', 'f-mat', 'f-h', 'f-m'].forEach((id) => f(id).addEventListener('input', () => { marcarChips(); previa(); }));
  f('f-obs').addEventListener('input', contador);
  f('limpar-form').addEventListener('click', () => {
    preencherNovo(null, true);
    history.replaceState(null, '', '#registrar');
    aviso('Formulário limpo.', 'info', 1800);
    f('f-mat').focus();
  });
  f('cancelar-ed').addEventListener('click', () => { preencherNovo(); history.replaceState(null, '', '#registrar'); });

  f('form-reg').addEventListener('submit', (e) => {
    e.preventDefault();
    const dados = lerForm();
    const erros = [];
    if (+f('f-m').value > 59) erros.push('Os minutos vão de 0 a 59 (use o campo de horas para o resto).');
    if (+f('f-h').value < 0 || +f('f-m').value < 0) erros.push('O tempo não pode ser negativo.');
    if (dados.data > hoje) erros.push('Não dá para registrar estudo em uma data futura.');
    const res = erros.length ? { ok: false, erros } : salvarSessao(dados);
    if (!res.ok) { f('erros').innerHTML = `<ul>${res.erros.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`; return; }
    aviso(res.editado ? 'Sessão atualizada. Indicadores recalculados.' : `${D.fmtDur(res.registro.minutos)} de ${res.registro.materia} registrados em ${D.fmtData(res.registro.data)}.`);
    history.replaceState(null, '', '#registrar');
    const ultimaData = res.registro.data;
    preencherNovo(ultimaData);
    atualizarSelectMat();
    renderHistorico();
  });

  /* ---------- Histórico ---------- */
  function atualizarSelectMat() {
    const nomes = [...new Set([...materias().map((m) => m.nome), ...registros().map((r) => r.materia)])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    f('h-mat').innerHTML = '<option value="">Todas</option>' + nomes.map((n) => `<option ${n === estado.filtroMat ? 'selected' : ''}>${esc(n)}</option>`).join('');
  }
  const sel = new Set(); let selModo = false; let filtrados = [];
  function renderBarraHist() {
    const barra = f('h-barra');
    barra.hidden = !selModo;
    f('h-sel').hidden = selModo || !registros().length;
    if (!selModo) return;
    const ids = new Set(filtrados.map((r) => r.id));
    [...sel].forEach((id) => { if (!ids.has(id)) sel.delete(id); });
    barra.innerHTML = barraSelecao({ total: filtrados.length, n: sel.size, acao: 'Excluir' });
    ajustarParcial(barra, sel.size, filtrados.length);
  }
  function renderHistorico() {
    let lista = registros().slice();
    if (estado.filtroMat) lista = lista.filter((r) => r.materia === estado.filtroMat);
    if (estado.filtroData) lista = lista.filter((r) => r.data === estado.filtroData);
    if (estado.filtroTxt) {
      const iso = D.brParaISO(estado.filtroTxt);
      const t = normalizar(estado.filtroTxt);
      const nas = estado.idsNotas;
      lista = lista.filter((r) => (iso && r.data === iso) || D.fmtData(r.data).includes(estado.filtroTxt) || normalizar(r.obs || '').includes(t) || normalizar(r.materia).includes(t) || (nas && nas.has(r.id)));
    }
    if (estado.ordem === 'recentes') lista.reverse();
    else if (estado.ordem === 'longos') lista.sort((a, b) => b.minutos - a.minutos);
    filtrados = lista;
    const n = registros().length;
    if (!n) selModo = false;
    renderBarraHist();
    const totalFiltro = lista.reduce((s, r) => s + r.minutos, 0);
    f('hist-qtd').textContent = `${n} ${n === 1 ? 'sessão' : 'sessões'}`;
    const box = f('hist-lista');
    if (!n) { box.innerHTML = vazio({ icone: 'livro', titulo: 'Seu histórico está vazio', texto: 'As sessões aparecem aqui, com opção de editar e excluir.' }); return; }
    if (!lista.length) { box.innerHTML = vazio({ icone: 'busca', titulo: 'Nenhuma sessão encontrada', texto: 'Tente outra matéria, dia ou texto.', acao: '<button class="btn btn-sec btn-peq" id="h-limpar">Limpar filtros</button>' }); $('#h-limpar', box).onclick = limparFiltros; return; }
    const pag = lista.slice(0, estado.limite);
    box.innerHTML = `${estado.filtroMat || estado.filtroData || estado.filtroTxt ? `<p class="mini hist-soma">${lista.length} ${lista.length === 1 ? 'sessão' : 'sessões'} · total ${D.fmtDur(totalFiltro)}</p>` : ''}
    <ul class="hist${selModo ? ' com-sel' : ''}">${pag.map((r) => `<li class="hist-item${sel.has(r.id) ? ' marcado' : ''}" data-id="${r.id}">
        ${selModo ? caixaItem(r.id, `sessão de ${esc(r.materia)} em ${D.fmtData(r.data)}`, sel.has(r.id)) : ''}
        <span class="hist-cor" style="background:${corMateria(r.materia)}" aria-hidden="true"></span>
        <div class="hist-info">
          <b>${esc(r.materia)} <span class="muted">· ${esc(D.fmtDataMedia(r.data))}</span>${r.demo ? ' <span class="pilula roxo">demo</span>' : ''}</b>
          <span class="mini">${r.inicio ? 'começou ' + r.inicio : 'sem horário'}${r.foco ? ' · ' + esc(C.rotuloFoco(r.foco)) : ''}</span>
          ${r.obs ? `<span class="mini hist-obs">“${esc(r.obs.length > PREVIA_OBS ? r.obs.slice(0, PREVIA_OBS) : r.obs)}${r.obsLonga || r.obs.length > PREVIA_OBS ? '…' : ''}”</span>${r.obsLonga || r.obs.length > PREVIA_OBS ? `<button type="button" class="link-btn" data-acao="ler">Ler anotação inteira</button>` : ''}` : ''}
        </div>
        <b class="hist-dur">${D.fmtDur(r.minutos, true)}</b>
        <div class="hist-acoes">
          <button class="btn-icone" data-acao="editar" aria-label="Editar sessão de ${esc(r.materia)} em ${D.fmtData(r.data)}" title="Editar">${icone('editar')}</button>
          <button class="btn-icone perigo" data-acao="excluir" aria-label="Excluir sessão de ${esc(r.materia)} em ${D.fmtData(r.data)}" title="Excluir">${icone('lixo')}</button>
        </div></li>`).join('')}</ul>
    ${lista.length > estado.limite ? `<div class="ver-mais"><button class="btn btn-sec" id="h-mais">Ver mais (${lista.length - estado.limite} restantes)</button></div>` : ''}`;
    $('#h-mais', box)?.addEventListener('click', () => { estado.limite += POR_PAGINA; renderHistorico(); });
  }
  function limparFiltros() { estado.filtroMat = ''; estado.filtroData = ''; estado.filtroTxt = ''; f('h-mat').value = ''; f('h-data').value = ''; f('h-txt').value = ''; renderHistorico(); }

  f('h-sel').addEventListener('click', () => { selModo = true; sel.clear(); renderHistorico(); });
  f('h-barra').addEventListener('change', (e) => {
    if (!e.target.matches('[data-sel-todas]')) return;
    if (e.target.checked) filtrados.forEach((r) => sel.add(r.id)); else sel.clear();
    renderHistorico();
  });
  f('h-barra').addEventListener('click', async (e) => {
    if (e.target.closest('[data-sel-cancelar]')) { selModo = false; sel.clear(); renderHistorico(); return; }
    if (!e.target.closest('[data-sel-apagar]') || !sel.size) return;
    const escolhidas = registros().filter((r) => sel.has(r.id));
    const min = escolhidas.reduce((s, r) => s + r.minutos, 0);
    const todas = escolhidas.length === registros().length;
    const ok = await confirmar({
      titulo: todas ? 'Excluir todas as sessões?' : `Excluir ${escolhidas.length} ${escolhidas.length === 1 ? 'sessão' : 'sessões'}?`,
      texto: `${D.fmtDur(min)} de estudo ${escolhidas.length === 1 ? 'será removido' : 'serão removidos'} do histórico e das estatísticas. Isso não pode ser desfeito — se quiser, baixe uma cópia antes em Configurações.`,
      ok: 'Excluir', perigo: true,
    });
    if (!ok) return;
    const n = excluirVarios([...sel]);
    if (n < 0) { aviso('Não foi possível salvar a exclusão.', 'erro'); return; }
    if (estado.editando && sel.has(estado.editando.id)) preencherNovo();
    sel.clear(); selModo = false;
    aviso(`${n} ${n === 1 ? 'sessão excluída' : 'sessões excluídas'}. Indicadores atualizados.`);
    atualizarSelectMat(); renderHistorico();
  });
  f('hist-lista').addEventListener('change', (e) => {
    if (!e.target.matches('[data-sel]')) return;
    const id = e.target.dataset.sel; if (e.target.checked) sel.add(id); else sel.delete(id);
    e.target.closest('li').classList.toggle('marcado', e.target.checked);
    renderBarraHist();
  });
  f('hist-lista').addEventListener('click', async (e) => {
    if (selModo && !e.target.closest('.sel-check, a, button')) {
      const cb = e.target.closest('.hist-item')?.querySelector('[data-sel]');
      if (cb) { cb.checked = !cb.checked; cb.dispatchEvent(new Event('change', { bubbles: true })); }
      return;
    }
    const b = e.target.closest('[data-acao]'); if (!b) return;
    const r = registroPorId(b.closest('[data-id]').dataset.id); if (!r) return;
    if (b.dataset.acao === 'ler') {
      const span = b.previousElementSibling;
      b.disabled = true; b.textContent = 'Carregando…';
      const t = await obsCompleta(r);
      span.classList.add('hist-obs-toda'); span.textContent = `“${t}”`;
      b.remove();
      return;
    }
    if (b.dataset.acao === 'editar') { preencherEdicao(r); f('form-reg').scrollIntoView({ behavior: 'smooth', block: 'start' }); f('f-mat').focus({ preventScroll: true }); return; }
    const ok = await confirmar({ titulo: 'Excluir sessão?', texto: `${D.fmtDur(r.minutos)} de ${r.materia} em ${D.fmtData(r.data)} serão removidos. As estatísticas serão atualizadas.`, ok: 'Excluir', perigo: true });
    if (!ok) return;
    const li = b.closest('.hist-item'); li.classList.add('saindo');
    setTimeout(() => {
      excluirRegistro(r.id);
      if (estado.editando && estado.editando.id === r.id) preencherNovo();
      aviso('Sessão excluída. Indicadores atualizados.');
      renderHistorico();
    }, 220);
  });
  f('h-mat').addEventListener('change', (e) => { estado.filtroMat = e.target.value; estado.limite = POR_PAGINA; renderHistorico(); });
  f('h-data').addEventListener('input', (e) => { estado.filtroData = e.target.value; estado.limite = POR_PAGINA; renderHistorico(); });
  f('h-txt').addEventListener('input', debounce((e) => {
    const txt = e.target.value.trim();
    estado.filtroTxt = txt; estado.idsNotas = null; estado.limite = POR_PAGINA; renderHistorico();
    // procura também dentro das anotações inteiras (guardadas no banco)
    const t = normalizar(txt);
    if (t.length >= 3) procurarAnotacoes(t, normalizar).then((ids) => { if (estado.filtroTxt !== txt || !ids.size) return; estado.idsNotas = ids; renderHistorico(); });
  }, 250));
  f('h-ord').addEventListener('change', (e) => { estado.ordem = e.target.value; renderHistorico(); });

  const alvo = params.id ? registroPorId(params.id) : null;
  if (alvo) preencherEdicao(alvo);
  else preencherNovo(params.data);
  if (params.materia && !alvo) { f('f-mat').value = nomeMateria(params.materia); marcarChips(); previa(); }
  if (params.filtro) { estado.filtroMat = params.filtro; }
  atualizarSelectMat();
  renderHistorico();
  if (params.novo || params.data || alvo) setTimeout(() => f('f-mat').focus({ preventScroll: true }), 60);
}
