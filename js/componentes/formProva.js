/* Formulário de prova/avaliação, usado no Calendário e em Provas e notas (um só código para os dois).
   Escola: só o básico (matéria, dia, horário, nome, o que vai cair).
   Faculdade (escolhida em Configurações): também tipo (P1, P2, ADO, Exame…), nota, peso e "entregue".
   Nenhum campo é obrigatório além do dia. */
import * as D from '../datas.js';
import { materias, provas, salvarProva, nomeProva, ehFaculdade, usaPontosADO, TIPOS_PROVA, LIMITE_MATERIA, LIMITE_PROVA_TXT } from '../armazenamento.js';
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

const opc = '<span class="muted">(opcional)</span>';
const ehTipoADO = (t) => (t || '').trim().toLowerCase() === 'ado';

/** HTML do formulário. prova: a que está sendo editada (ou null); data: dia sugerido; tipo: tipo já escolhido. */
export function htmlFormProva({ prova = null, data = D.hojeISO(), tipo: tipoInicial = '' } = {}) {
  const mats = materias();
  const p = prova || {};
  const fac = ehFaculdade();
  const tipo = p.tipo || tipoInicial;
  const ado = ehTipoADO(tipo);
  const camposFaculdade = fac ? `
    <div class="campo"><label for="pv-tipo">Tipo ${opc}</label><input id="pv-tipo" list="pv-tipos" maxlength="30" autocomplete="off" placeholder="ex.: P1, ADO, Exame final" value="${esc(tipo)}"><datalist id="pv-tipos">${TIPOS_PROVA.map((t) => `<option value="${esc(t)}">`).join('')}</datalist></div>
    <div class="chips-escolha" id="pv-chips-tipo">${TIPOS_PROVA.map((t) => `<button type="button" data-pv-tipo="${esc(t)}" aria-pressed="${tipo === t}">${esc(t)}</button>`).join('')}</div>` : '';
  const notas = fac ? `
    <fieldset class="pv-notas${ado ? ' eh-ado' : ''}${usaPontosADO() ? '' : ' sem-pontos'}" id="pv-notas">
      <legend><span class="nao-ado">Nota e peso</span><span class="so-ado">Entrega da ADO</span> ${opc} <span class="muted">— dá para preencher depois</span></legend>
      <label class="pv-feita so-ado"><input type="checkbox" id="pv-feita" ${p.feita ? 'checked' : ''}> Já entreguei esta ADO</label>
      <div class="linha-campos linha-3">
        <div class="campo"><label for="pv-nota"><span class="nao-ado">Nota que tirou</span><span class="so-ado">Pontos extras ganhos</span></label><input id="pv-nota" inputmode="decimal" autocomplete="off" placeholder="${ado ? 'ex.: 0,5' : 'ex.: 7,5'}" value="${numBR(p.nota)}"></div>
        <div class="campo nao-ado"><label for="pv-max">Vale quanto</label><input id="pv-max" inputmode="decimal" autocomplete="off" placeholder="10" value="${p.notaMax && p.notaMax !== 10 ? numBR(p.notaMax) : ''}"></div>
        <div class="campo nao-ado"><label for="pv-peso">Peso</label><input id="pv-peso" inputmode="decimal" autocomplete="off" placeholder="1" value="${p.peso && p.peso !== 1 ? numBR(p.peso) : ''}"></div>
      </div>
      <p class="mini nao-ado">Ex.: P1 peso 1 e P2 peso 2 (a P2 vale o dobro). Sem peso, todas contam igual.</p>
      <p class="mini so-ado com-pontos">Opcional: se o professor ainda não lançou, deixe em branco e lance depois.</p>
      <p class="mini so-ado so-sem-pontos">Os pontos de ADO estão desligados. Se na sua faculdade a ADO vale ponto, ligue em Provas e notas → Ajustes.</p>
    </fieldset>` : '';
  return `<form class="prova-form" id="prova-form" novalidate>
    <h3>${prova ? `Editar ${esc(nomeProva(prova))}` : fac ? 'Marcar prova ou atividade' : 'Marcar prova'}</h3>
    <p class="mini">Só o dia é necessário. Preencha o resto se quiser.</p>
    <div class="campo"><label for="pv-mat">Matéria ${opc}</label><input id="pv-mat" list="pv-lista" maxlength="${LIMITE_MATERIA}" autocomplete="off" placeholder="ex.: Matemática" value="${esc(p.materia || '')}"><datalist id="pv-lista">${mats.map((m) => `<option value="${esc(m.nome)}">`).join('')}</datalist></div>
    ${mats.length ? `<div class="chips-escolha" id="pv-chips">${mats.slice(0, 12).map((m) => `<button type="button" data-pv-mat="${esc(m.nome)}" aria-pressed="${p.materia === m.nome}"><i class="ponto" style="background:${m.cor}"></i>${esc(m.nome)}</button>`).join('')}</div>` : ''}
    ${camposFaculdade}
    <div class="linha-campos">
      <div class="campo"><label for="pv-data">Dia${fac ? ' (ou prazo de entrega)' : ''}</label><input type="date" id="pv-data" value="${p.data || data}"></div>
      <div class="campo"><label for="pv-hora">Horário ${opc}</label><input type="time" id="pv-hora" value="${p.hora || ''}"></div>
    </div>
    <div class="campo"><label for="pv-tit">Nome ${opc}</label><input id="pv-tit" maxlength="80" placeholder="ex.: Prova bimestral, ENEM" value="${esc(p.titulo || '')}"></div>
    <div class="campo"><label for="pv-obs">${fac ? 'O que vai cair ou o que entregar' : 'O que vai cair'} ${opc}</label><textarea id="pv-obs" rows="3" maxlength="${LIMITE_PROVA_TXT}" placeholder="ex.: capítulos 3 e 4, trazer calculadora">${esc(p.obs || '')}</textarea></div>
    ${notas}
    <div class="erros" id="pv-erros" role="alert"></div>
    <div class="form-acoes"><button type="submit" class="btn btn-primario">${icone('check')} ${prova ? 'Salvar alterações' : 'Salvar'}</button><button type="button" class="btn btn-fantasma" data-pv-cancelar>Cancelar</button></div>
  </form>`;
}

/** Liga os botões de matéria/tipo e o envio. aoSalvar(resultado) ao salvar; aoCancelar() no Cancelar. */
export function ligarFormProva(raiz, { id = null, aoSalvar, aoCancelar }) {
  const form = $('#prova-form', raiz); if (!form) return;
  const campo = (s) => $(s, form);
  const marcar = (sel, attr, valor) => $$(sel, form).forEach((b) => b.setAttribute('aria-pressed', b.dataset[attr] === valor));
  const modoADO = () => { const n = campo('#pv-notas'); if (n) n.classList.toggle('eh-ado', ehTipoADO(campo('#pv-tipo').value)); };
  form.addEventListener('click', (e) => {
    const m = e.target.closest('[data-pv-mat]'); if (m) { campo('#pv-mat').value = m.dataset.pvMat; marcar('[data-pv-mat]', 'pvMat', m.dataset.pvMat); return; }
    const t = e.target.closest('[data-pv-tipo]');
    if (t) { const v = t.getAttribute('aria-pressed') === 'true' ? '' : t.dataset.pvTipo; campo('#pv-tipo').value = v; marcar('[data-pv-tipo]', 'pvTipo', v); modoADO(); return; }
    if (e.target.closest('[data-pv-cancelar]')) aoCancelar && aoCancelar();
  });
  campo('#pv-tipo')?.addEventListener('input', (e) => { marcar('[data-pv-tipo]', 'pvTipo', e.target.value.trim()); modoADO(); });
  campo('#pv-mat').addEventListener('input', (e) => marcar('[data-pv-mat]', 'pvMat', e.target.value.trim()));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const antiga = id ? provas().find((x) => x.id === id) : null;
    // Começa da prova antiga: campos que não aparecem (ex.: nota no modo escola) continuam como estavam.
    const dados = { ...(antiga || {}), id, data: campo('#pv-data').value, materia: campo('#pv-mat').value, titulo: campo('#pv-tit').value, hora: campo('#pv-hora').value || null, obs: campo('#pv-obs').value };
    if (campo('#pv-tipo')) {
      dados.tipo = campo('#pv-tipo').value;
      const ado = ehTipoADO(dados.tipo);
      if (!(ado && !usaPontosADO())) dados.nota = campo('#pv-nota').value;
      if (ado) { dados.feita = campo('#pv-feita').checked || (usaPontosADO() && campo('#pv-nota').value.trim() !== ''); dados.notaMax = ''; dados.peso = ''; }
      else { dados.notaMax = campo('#pv-max').value; dados.peso = campo('#pv-peso').value; }
    }
    const r = salvarProva(dados);
    if (!r.ok) { campo('#pv-erros').innerHTML = `<ul>${r.erros.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`; campo('#pv-erros').scrollIntoView({ block: 'nearest' }); return; }
    aoSalvar && aoSalvar(r, antiga);
  });
}
