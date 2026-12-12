/* Timer de foco (estilo Pomodoro) — a sessão concluída vira registro de estudo automaticamente. */
import * as D from '../datas.js';
import * as C from '../calculos.js';
import { materias, configFoco, salvarConfigFoco, corMateria, registros, excluirRegistro, registroPorId, blocosTimer, ehDoTimer, DIAS_BLOCOS_TIMER } from '../armazenamento.js';
import * as T from '../timer.js';
import { icone } from '../icones.js';
import { $, $$, esc, aviso, botaoAjuda, confirmar } from '../ui.js';

let desassinar = null;

export function montar(el, params) {
  if (desassinar) desassinar();
  const mats = materias();
  if (params.materia) T.definirMateria(params.materia);
  const c = configFoco();
  const R = 120, CIRC = 2 * Math.PI * R;

  el.innerHTML = `
  <div class="cab-pagina entra">
    <div><div class="cab-titulo"><h1>Timer de foco</h1>${botaoAjuda('foco')}</div>
    <p class="sub">Estude em blocos com pausas. Quando um bloco de foco termina, o tempo é registrado sozinho na matéria escolhida.</p></div>
  </div>
  <section class="foco-palco entra" id="palco" data-modo="foco">
    <div class="foco-modos segmentos" role="tablist" aria-label="Tipo de bloco">
      ${Object.entries(T.MODOS).map(([k, v]) => `<button type="button" role="tab" data-modo="${k}">${v}</button>`).join('')}
    </div>
    <div class="foco-relogio">
      <svg viewBox="0 0 280 280" class="foco-anel" aria-hidden="true">
        <circle cx="140" cy="140" r="${R}" class="fa-trilho"/>
        <circle cx="140" cy="140" r="${R}" class="fa-valor" id="fa-valor" stroke-dasharray="${CIRC}" stroke-dashoffset="${CIRC}" transform="rotate(-90 140 140)"/>
      </svg>
      <div class="foco-centro">
        <span class="foco-tempo" id="tempo" role="timer" aria-live="off">25:00</span>
        <span class="foco-rot" id="rotulo">Foco</span>
      </div>
    </div>
    <div class="foco-acoes">
      <button type="button" class="btn-icone grande" id="b-reiniciar" aria-label="Reiniciar bloco" title="Reiniciar">${icone('reiniciar')}</button>
      <button type="button" class="foco-play" id="b-play"><span id="play-txt">Começar</span></button>
      <button type="button" class="btn-icone grande" id="b-pular" aria-label="Encerrar bloco agora" title="Encerrar bloco agora">${icone('pular')}</button>
    </div>
    <p class="foco-ciclo" id="ciclo"></p>
  </section>

  <section class="grade grade-dash">
    <article class="card entra">
      <div class="card-cab"><h2>${icone('tag')} Estudando agora</h2></div>
      <p class="mini">Escolha a matéria deste bloco. Ao terminar, o tempo entra no seu histórico.</p>
      <div class="chips-escolha chips-mat" id="foco-mats">${mats.map((m) => `<button type="button" data-mat="${esc(m.nome)}"><i class="ponto" style="background:${m.cor}"></i>${esc(m.nome)}</button>`).join('')}</div>
      ${mats.length ? '' : '<p class="mini">Cadastre matérias em <a href="#metas">Metas e matérias</a>.</p>'}
      <div class="foco-hoje" id="foco-hoje"></div>
    </article>
    <article class="card entra">
      <div class="card-cab"><h2>${icone('config')} Ajustes do timer</h2></div>
      <form id="f-cfg" class="linha-campos foco-cfg" novalidate>
        <div class="campo"><label for="c-foco">Foco (min)</label><input type="number" id="c-foco" min="1" max="180" value="${c.foco}"></div>
        <div class="campo"><label for="c-curta">Pausa curta (min)</label><input type="number" id="c-curta" min="1" max="60" value="${c.curta}"></div>
        <div class="campo"><label for="c-longa">Pausa longa (min)</label><input type="number" id="c-longa" min="1" max="90" value="${c.longa}"></div>
        <div class="campo"><label for="c-ciclos">Pausa longa a cada</label><select id="c-ciclos">${[2, 3, 4, 5, 6, 8].map((n) => `<option value="${n}" ${n === c.ciclos ? 'selected' : ''}>${n} blocos</option>`).join('')}</select></div>
      </form>
      <div class="alternar"><div><b>Registrar automaticamente</b><small>Salva o bloco de foco como sessão de estudo</small></div><label class="interruptor"><input type="checkbox" id="c-auto" ${c.autoRegistrar ? 'checked' : ''} aria-label="Registrar automaticamente"><span></span></label></div>
      <div class="alternar"><div><b>Som ao terminar</b><small>Um aviso curto no fim de cada bloco · <a href="#config">mudar o volume</a></small></div><label class="interruptor"><input type="checkbox" id="c-som" ${c.som ? 'checked' : ''} aria-label="Som ao terminar"><span></span></label></div>
      <div class="sons-timer${c.som ? '' : ' desligado'}" id="sons" role="radiogroup" aria-label="Escolha o som do fim do timer">
        ${Object.entries(T.SONS).map(([id, s]) => `<button type="button" role="radio" class="som-op" data-som="${id}" aria-checked="${id === c.somTipo}">
          <span class="som-play">${icone('play')}</span><span><b>${s.nome}</b><small>${s.desc}</small></span></button>`).join('')}
      </div>
      <div class="alternar" id="linha-notif" ${'Notification' in window ? '' : 'hidden'}><div><b>Aviso do navegador</b><small>Notifica quando a aba estiver em segundo plano</small></div><button type="button" class="btn btn-sec btn-peq" id="c-notif">Permitir</button></div>
    </article>
  </section>

  <section class="card entra timer-dias" aria-labelledby="td-tit">
    <div class="card-cab"><h2 id="td-tit">${icone('calendario')} Sessões do timer por dia</h2></div>
    <p class="aviso-info-txt td-aviso" role="note">${icone('alerta')}<span><b>Atenção:</b> cada bloco do timer fica guardado separado por <b>${DIAS_BLOCOS_TIMER} dias</b>. Depois disso, para economizar espaço, os blocos do mesmo dia e da mesma matéria são <b>juntados em uma sessão só</b> (ex.: 6 blocos de 25 min viram 1 sessão de 2h30). O tempo estudado não se perde: continua nas estatísticas, no calendário e na sua sequência. Blocos em que você escreveu uma anotação ficam como estão.</span></p>
    <div class="td-escolha">
      <button type="button" class="btn-icone" id="td-ant" aria-label="Dia anterior" title="Dia anterior">${icone('esq')}</button>
      <div class="campo td-campo"><label for="td-dia" class="sr">Escolha o dia</label><input type="date" id="td-dia"></div>
      <button type="button" class="btn-icone" id="td-prox" aria-label="Próximo dia" title="Próximo dia">${icone('dir')}</button>
      <button type="button" class="btn btn-sec btn-peq" id="td-hoje">Hoje</button>
    </div>
    <div id="td-resumo" aria-live="polite"></div>
    <p class="hoje-tit td-tit-lista">Últimos dias com timer</p>
    <ul class="td-lista" id="td-lista"></ul>
  </section>`;

  const f = (id) => $('#' + id, el);
  const palco = f('palco');
  f('foco-hoje').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-excluir]'); if (!b) return;
    const r = registroPorId(b.dataset.excluir); if (!r) return;
    const ok = await confirmar({ titulo: 'Excluir sessão?', texto: `${D.fmtDur(r.minutos)} de ${r.materia} hoje serão removidos.`, ok: 'Excluir', perigo: true });
    if (!ok) return;
    excluirRegistro(r.id); aviso('Sessão excluída.'); renderHoje(); renderDias();
  });

  function render(e, evento) {
    palco.dataset.modo = e.modo;
    $$('[data-modo]', palco).forEach((b) => b.getAttribute('role') === 'tab' && b.setAttribute('aria-selected', b.dataset.modo === e.modo));
    f('tempo').textContent = T.fmtRelogio(e.restanteMs);
    f('rotulo').textContent = e.modo === 'foco' ? (e.materia ? `Foco em ${e.materia}` : 'Foco') : T.MODOS[e.modo];
    f('fa-valor').style.strokeDashoffset = String(CIRC * (1 - Math.min(1, Math.max(0, e.progresso))));
    f('play-txt').textContent = e.rodando ? 'Pausar' : e.restanteMs < e.totalMs ? 'Continuar' : 'Começar';
    f('b-play').classList.toggle('rodando', e.rodando);
    f('ciclo').innerHTML = `Bloco <b>#${e.ciclo}</b> de ${e.config.ciclos} · ${e.feitosHoje} ${e.feitosHoje === 1 ? 'bloco concluído' : 'blocos concluídos'} hoje`;
    $$('#foco-mats [data-mat]', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.mat === e.materia));
    if (evento !== 'tick') { renderHoje(); renderDias(); }
    if (evento === 'fim' || evento === 'pulou') {
      const r = T.ultimoResultado;
      if (evento === 'fim' && e.modo !== 'foco' && r && r.reg && r.reg.ok) aviso(`Bloco concluído! ${D.fmtDur(r.minutos)} de ${r.reg.registro.materia} registrados. Hora da pausa.`);
      else if (evento === 'fim' && e.modo === 'foco') aviso('Pausa encerrada. Bora voltar ao foco?');
    }
  }
  function renderHoje() {
    const hoje = D.hojeISO();
    const d = C.porDia().get(hoje);
    const meta = C.metaDia();
    const total = d ? d.total : 0;
    const doTimer = registros().filter((r) => r.data === hoje).reduce((n, r) => n + blocosTimer(r), 0);
    f('foco-hoje').innerHTML = `<div class="resumo-grade"><div><small>Estudado hoje</small><b>${D.fmtDur(total)}</b></div><div><small>Meta do dia</small><b>${total >= meta ? 'batida ✓' : 'faltam ' + D.fmtDur(meta - total)}</b></div></div>
      ${d ? `<div class="mat-chips">${[...d.materias.entries()].map(([n, m]) => `<span class="mat-chip"><i class="ponto" style="background:${corMateria(n)}"></i>${esc(n)} <b>${D.fmtDur(m, true)}</b></span>`).join('')}</div>` : ''}
      <p class="mini">${doTimer ? `${doTimer} ${doTimer === 1 ? 'sessão veio' : 'sessões vieram'} do timer hoje.` : 'Dica: comece com um bloco de 25 minutos sem celular por perto.'}</p>
      ${sessoesHoje(hoje)}`;
  }
  /** Sessões de hoje com editar/excluir — para corrigir um bloco que ficou com tempo errado. */
  function sessoesHoje(hoje) {
    const l = registros().filter((r) => r.data === hoje).reverse();
    return `<div class="hoje-sessoes">
      <p class="hoje-tit">Sessões de hoje</p>
      ${l.length ? `<ul>${l.map((r) => `<li data-id="${r.id}"><i class="ponto" style="background:${corMateria(r.materia)}"></i>
        <span class="hs-txt"><b>${esc(r.materia)}</b> · ${D.fmtDur(r.minutos, true)}${r.inicio ? ` <small>às ${r.inicio}</small>` : ''}${ehDoTimer(r) ? ` <small class="hs-timer">${blocosTimer(r) > 1 ? blocosTimer(r) + ' blocos do timer' : 'timer'}</small>` : ''}</span>
        <a class="btn-icone" href="#registrar?id=${r.id}" aria-label="Editar sessão de ${esc(r.materia)}" title="Editar">${icone('editar')}</a>
        <button type="button" class="btn-icone perigo" data-excluir="${r.id}" aria-label="Excluir sessão de ${esc(r.materia)}" title="Excluir">${icone('lixo')}</button></li>`).join('')}</ul>` : '<p class="mini">Nenhuma sessão hoje ainda.</p>'}
      <p class="mini hoje-ajuda">Esqueceu de ligar ou de parar o timer? Corrija o tempo no lápis ou <a href="#registrar?novo=1">registre à mão</a>.</p>
    </div>`;
  }

  /* ---------- Sessões do timer por dia ---------- */
  let diaEscolhido = D.hojeISO();
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  /** Resumo de um dia: blocos do timer, tempo total e cada matéria (ex.: "Inglês · 6 × 25 min"). */
  function resumoDia(iso) {
    const doDia = registros().filter((r) => r.data === iso && ehDoTimer(r));
    const blocos = doDia.reduce((n, r) => n + blocosTimer(r), 0);
    const minutos = doDia.reduce((n, r) => n + r.minutos, 0);
    const porMat = new Map();
    for (const r of doDia) {
      const m = porMat.get(r.materia) || { blocos: 0, minutos: 0, tamanhos: new Map(), juntado: false };
      m.blocos += blocosTimer(r); m.minutos += r.minutos;
      if (blocosTimer(r) > 1) m.juntado = true; else m.tamanhos.set(r.minutos, (m.tamanhos.get(r.minutos) || 0) + 1);
      porMat.set(r.materia, m);
    }
    return { blocos, minutos, porMat };
  }
  function detalheMat(m) {
    if (!m.juntado && m.tamanhos.size === 1) { const [[min, n]] = [...m.tamanhos]; return `${n} × ${D.fmtDur(min, true)}`; }
    return `${plural(m.blocos, 'sessão', 'sessões')} · ${D.fmtDur(m.minutos, true)}${m.juntado ? ' <small class="hs-timer">juntadas</small>' : ''}`;
  }
  function renderDias() {
    const hoje = D.hojeISO();
    if (diaEscolhido > hoje) diaEscolhido = hoje;
    f('td-dia').value = diaEscolhido; f('td-dia').max = hoje;
    f('td-prox').disabled = diaEscolhido >= hoje;
    const r = resumoDia(diaEscolhido);
    const nomeDia = diaEscolhido === hoje ? 'Hoje' : diaEscolhido === D.somarDias(hoje, -1) ? 'Ontem' : `${D.DIAS_CURTOS[D.diaSemana(diaEscolhido)]}, ${D.fmtData(diaEscolhido)}`;
    f('td-resumo').innerHTML = r.blocos
      ? `<div class="resumo-grade"><div><small>${esc(nomeDia)}</small><b>${plural(r.blocos, 'sessão', 'sessões')}</b></div><div><small>Tempo no timer</small><b>${D.fmtDur(r.minutos)}</b></div></div>
        <ul class="td-mats">${[...r.porMat.entries()].map(([n, m]) => `<li><i class="ponto" style="background:${corMateria(n)}"></i><b>${esc(n)}</b><span>${detalheMat(m)}</span></li>`).join('')}</ul>`
      : `<p class="mini">${esc(nomeDia)}: nenhuma sessão do timer.</p>`;
    // últimos dias (até 30 dias atrás) que têm sessões do timer
    const desde = D.somarDias(hoje, -DIAS_BLOCOS_TIMER);
    const dias = new Map();
    for (const x of registros()) {
      if (x.data < desde || !ehDoTimer(x)) continue;
      const d = dias.get(x.data) || { blocos: 0, minutos: 0 };
      d.blocos += blocosTimer(x); d.minutos += x.minutos; dias.set(x.data, d);
    }
    const lista = [...dias.entries()].sort((a, b) => b[0].localeCompare(a[0]));
    f('td-lista').innerHTML = lista.length
      ? lista.map(([iso, d]) => `<li><button type="button" data-dia="${iso}" aria-pressed="${iso === diaEscolhido}"><span>${iso === hoje ? 'Hoje' : `${D.DIAS_CURTOS[D.diaSemana(iso)]}, ${D.fmtDataCurta(iso)}`}</span><span>${plural(d.blocos, 'sessão', 'sessões')} · <b>${D.fmtDur(d.minutos, true)}</b></span></button></li>`).join('')
      : '<li class="mini">Nenhuma sessão do timer nos últimos 30 dias.</li>';
  }
  const irPara = (iso) => { if (iso && D.dataValida(iso)) { diaEscolhido = iso; renderDias(); } };
  f('td-dia').addEventListener('change', () => irPara(f('td-dia').value));
  f('td-ant').addEventListener('click', () => irPara(D.somarDias(diaEscolhido, -1)));
  f('td-prox').addEventListener('click', () => irPara(D.somarDias(diaEscolhido, 1)));
  f('td-hoje').addEventListener('click', () => irPara(D.hojeISO()));
  f('td-lista').addEventListener('click', (e) => { const b = e.target.closest('[data-dia]'); if (b) irPara(b.dataset.dia); });

  desassinar = T.assinar(render);
  const sair = new MutationObserver(() => { if (!el.isConnected || !el.contains(palco)) { desassinar && desassinar(); desassinar = null; sair.disconnect(); } });
  sair.observe(el, { childList: true });

  f('b-play').addEventListener('click', () => {
    const e = T.obter();
    if (!e.rodando && e.modo === 'foco' && !e.materia) { aviso('Escolha a matéria que você vai estudar.', 'erro'); return; }
    T.bip(0); // destrava o áudio no celular (precisa de um toque)
    T.alternar();
  });
  f('b-reiniciar').addEventListener('click', () => T.reiniciar());
  f('b-pular').addEventListener('click', () => {
    const e = T.obter();
    const r = T.pular();
    if (e.modo === 'foco' && r) aviso(r.reg && r.reg.ok ? `${D.fmtDur(r.minutos)} de ${r.reg.registro.materia} registrados.` : r.minutos < 1 ? 'Bloco encerrado (menos de 1 minuto, nada foi registrado).' : r.reg && !r.reg.ok ? r.reg.erros[0] : 'Bloco encerrado.');
  });
  palco.addEventListener('click', (e) => { const b = e.target.closest('[role="tab"][data-modo]'); if (b) T.trocarModo(b.dataset.modo); });
  f('foco-mats').addEventListener('click', (e) => { const b = e.target.closest('[data-mat]'); if (b) T.definirMateria(b.dataset.mat); });

  const salvarCfg = () => {
    const lim = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v || a)));
    const v = { foco: lim(f('c-foco').value, 1, 180), curta: lim(f('c-curta').value, 1, 60), longa: lim(f('c-longa').value, 1, 90) };
    f('c-foco').value = v.foco; f('c-curta').value = v.curta; f('c-longa').value = v.longa; // mostra o valor corrigido
    salvarConfigFoco({ ...v, ciclos: +f('c-ciclos').value, autoRegistrar: f('c-auto').checked, som: f('c-som').checked });
    T.aplicarConfig();
  };
  $$('#f-cfg input, #f-cfg select', el).forEach((i) => i.addEventListener('change', () => { salvarCfg(); aviso('Ajustes do timer salvos.'); }));
  f('c-auto').addEventListener('change', () => { salvarCfg(); aviso(f('c-auto').checked ? 'Blocos de foco serão registrados automaticamente.' : 'Registro automático desligado.'); });
  f('c-som').addEventListener('change', () => { salvarCfg(); f('sons').classList.toggle('desligado', !f('c-som').checked); if (f('c-som').checked) T.bip(1); });
  f('sons').addEventListener('click', (e) => {
    const b = e.target.closest('[data-som]'); if (!b) return;
    salvarConfigFoco({ somTipo: b.dataset.som });
    $$('[data-som]', el).forEach((x) => x.setAttribute('aria-checked', x === b));
    T.tocarSom(b.dataset.som, { forcar: true }); // prévia
    b.classList.remove('tocando'); void b.offsetWidth; b.classList.add('tocando');
    aviso(`Som "${T.SONS[b.dataset.som].nome}" escolhido${f('c-som').checked ? '' : ' (ligue "Som ao terminar" para ouvir no fim)'}.`, 'ok', 2200);
  });
  f('c-notif')?.addEventListener('click', async () => {
    const p = await (await import('../avisos.js')).pedirPermissao();
    aviso(p === 'granted' ? 'Avisos permitidos: o fim do timer e os lembretes de prova aparecem mesmo com o site em segundo plano.' : p === 'indisponivel' ? 'Este navegador não suporta avisos.' : 'O navegador não permitiu os avisos.', p === 'granted' ? 'ok' : 'erro');
  });

  // Espaço inicia/pausa (fora de campos de texto)
  const tecla = (e) => {
    if (!el.contains(palco)) { document.removeEventListener('keydown', tecla); return; }
    if (e.code === 'Space' && !e.target.closest('input, textarea, select, button, a')) { e.preventDefault(); f('b-play').click(); }
  };
  document.addEventListener('keydown', tecla);
}
