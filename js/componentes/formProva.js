/* Formulário de prova/avaliação, usado no Calendário e em Provas e notas (um só código para os dois).
   Serve para escola (Prova bimestral, Simulado) e faculdade (P1, P2, Exame final, com nota e peso). */
import * as D from '../datas.js';
import { materias, provas, salvarProva, nomeProva, TIPOS_PROVA, LIMITE_MATERIA, LIMITE_PROVA_TXT } from '../armazenamento.js';
import { icone } from '../icones.js';
import { $, $$, esc } from '../ui.js';

/** "hoje", "amanhã", "em 5 dias", "ontem", "há 3 dias" */
export function quandoProva(iso) {
  const n = D.diferencaDias(D.hojeISO(), iso);
  return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n > 1 ? `em ${n} dias` : n === -1 ? 'ontem' : `há ${-n} dias`;
}

/** 7.5 → "7,5" */
export const numBR = (n, casas = 2) => (n == null ? '' : String(Math.round(n * 10 ** casas) / 10 ** casas).replace('.', ','));

/** Nota em texto: "7,5 de 10". */
export const textoNota = (p) => (p.nota == null ? '' : `${numBR(p.nota)} de ${numBR(p.notaMax)}`);

/** HTML do formulário. prova: a que está sendo editada (ou null); data: dia sugerido. */
export function htmlFormProva({ prova = null, data = D.hojeISO() } = {}) {
  const mats = materias();
  const p = prova || {};
  const tipo = p.tipo || '';
  return `<form class="prova-form" id="prova-form" novalidate>
    <h3>${prova ? `Editar ${esc(nomeProva(prova))}` : 'Marcar prova'}</h3>
    <div class="campo"><label for="pv-mat">Matéria</label><input id="pv-mat" list="pv-lista" maxlength="${LIMITE_MATERIA}" autocomplete="off" placeholder="ex.: Matemática" value="${esc(p.materia || '')}"><datalist id="pv-lista">${mats.map((m) => `<option value="${esc(m.nome)}">`).join('')}</datalist></div>
    ${mats.length ? `<div class="chips-escolha" id="pv-chips">${mats.slice(0, 12).map((m) => `<button type="button" data-pv-mat="${esc(m.nome)}" aria-pressed="${p.materia === m.nome}"><i class="ponto" style="background:${m.cor}"></i>${esc(m.nome)}</button>`).join('')}</div>` : ''}
    <div class="campo"><label for="pv-tipo">Tipo <span class="muted">(opcional)</span></label><input id="pv-tipo" list="pv-tipos" maxlength="30" autocomplete="off" placeholder="ex.: P1, Exame final, Trabalho" value="${esc(tipo)}"><datalist id="pv-tipos">${TIPOS_PROVA.map((t) => `<option value="${esc(t)}">`).join('')}</datalist></div>
    <div class="chips-escolha" id="pv-chips-tipo">${TIPOS_PROVA.map((t) => `<button type="button" data-pv-tipo="${esc(t)}" aria-pressed="${tipo === t}">${esc(t)}</button>`).join('')}</div>
    <div class="linha-campos">
      <div class="campo"><label for="pv-data">Dia</label><input type="date" id="pv-data" value="${p.data || data}"></div>
      <div class="campo"><label for="pv-hora">Horário <span class="muted">(opcional)</span></label><input type="time" id="pv-hora" value="${p.hora || ''}"></div>
    </div>
    <div class="campo"><label for="pv-tit">Nome <span class="muted">(opcional)</span></label><input id="pv-tit" maxlength="80" placeholder="ex.: Prova bimestral, ENEM" value="${esc(p.titulo || '')}"></div>
    <div class="campo"><label for="pv-obs">O que vai cair <span class="muted">(opcional)</span></label><textarea id="pv-obs" rows="3" maxlength="${LIMITE_PROVA_TXT}" placeholder="ex.: capítulos 3 e 4, trazer calculadora">${esc(p.obs || '')}</textarea></div>
    <fieldset class="pv-notas">
      <legend>Nota e peso <span class="muted">(opcional — dá para lançar depois)</span></legend>
      <div class="linha-campos linha-3">
        <div class="campo"><label for="pv-nota">Nota que tirou</label><input id="pv-nota" inputmode="decimal" autocomplete="off" placeholder="ex.: 7,5" value="${numBR(p.nota)}"></div>
        <div class="campo"><label for="pv-max">Vale quanto</label><input id="pv-max" inputmode="decimal" autocomplete="off" placeholder="10" value="${p.notaMax && p.notaMax !== 10 ? numBR(p.notaMax) : ''}"></div>
        <div class="campo"><label for="pv-peso">Peso</label><input id="pv-peso" inputmode="decimal" autocomplete="off" placeholder="1" value="${p.peso && p.peso !== 1 ? numBR(p.peso) : ''}"></div>
      </div>
      <p class="mini">Na faculdade é comum a P1 ter peso 1, a P2 peso 2, ou o exame valer 40% (peso 0,4). Sem peso, todas contam igual.</p>
    </fieldset>
    <div class="erros" id="pv-erros" role="alert"></div>
    <div class="form-acoes"><button type="submit" class="btn btn-primario">${icone('check')} ${prova ? 'Salvar alterações' : 'Salvar prova'}</button><button type="button" class="btn btn-fantasma" data-pv-cancelar>Cancelar</button></div>
  </form>`;
}

/** Liga os botões de matéria/tipo e o envio. aoSalvar(resultado) ao salvar; aoCancelar() no Cancelar. */
export function ligarFormProva(raiz, { id = null, aoSalvar, aoCancelar }) {
  const form = $('#prova-form', raiz); if (!form) return;
  const marcar = (sel, attr, valor) => $$(sel, form).forEach((b) => b.setAttribute('aria-pressed', b.dataset[attr] === valor));
  form.addEventListener('click', (e) => {
    const m = e.target.closest('[data-pv-mat]'); if (m) { $('#pv-mat', form).value = m.dataset.pvMat; marcar('[data-pv-mat]', 'pvMat', m.dataset.pvMat); return; }
    const t = e.target.closest('[data-pv-tipo]');
    if (t) { const v = t.getAttribute('aria-pressed') === 'true' ? '' : t.dataset.pvTipo; $('#pv-tipo', form).value = v; marcar('[data-pv-tipo]', 'pvTipo', v); return; }
    if (e.target.closest('[data-pv-cancelar]')) aoCancelar && aoCancelar();
  });
  $('#pv-tipo', form).addEventListener('input', (e) => marcar('[data-pv-tipo]', 'pvTipo', e.target.value.trim()));
  $('#pv-mat', form).addEventListener('input', (e) => marcar('[data-pv-mat]', 'pvMat', e.target.value.trim()));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (s) => $(s, form).value;
    const antiga = id ? provas().find((x) => x.id === id) : null;
    const r = salvarProva({ id, data: v('#pv-data'), materia: v('#pv-mat'), tipo: v('#pv-tipo'), titulo: v('#pv-tit'), hora: v('#pv-hora') || null, obs: v('#pv-obs'), nota: v('#pv-nota'), notaMax: v('#pv-max'), peso: v('#pv-peso') });
    if (!r.ok) { $('#pv-erros', form).innerHTML = `<ul>${r.erros.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`; $('#pv-erros', form).scrollIntoView({ block: 'nearest' }); return; }
    aoSalvar && aoSalvar(r, antiga);
  });
}
