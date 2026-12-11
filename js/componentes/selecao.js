/* Seleção em massa (selecionar, selecionar todas, apagar).
   Fica escondida até a pessoa tocar em "Selecionar", para não poluir a tela. */
import { icone } from '../icones.js';

export const botaoSelecionar = (id, rotulo = 'Selecionar') => `<button type="button" class="btn btn-sec btn-peq btn-sel" id="${id}" aria-pressed="false">${icone('check')} <span>${rotulo}</span></button>`;

/** Conteúdo da barra: "Selecionar todas", contador, Apagar e Cancelar. */
export function barraSelecao({ total, n, acao = 'Apagar' }) {
  return `<label class="sel-todas"><input type="checkbox" data-sel-todas ${total && n === total ? 'checked' : ''} ${total ? '' : 'disabled'}><span>Selecionar todas</span></label>
    <span class="sel-conta" aria-live="polite"><b>${n}</b> de ${total}</span>
    <div class="sel-botoes">
      <button type="button" class="btn btn-perigo btn-peq" data-sel-apagar ${n ? '' : 'disabled'}>${icone('lixo')} ${acao}${n ? ` (${n})` : ''}</button>
      <button type="button" class="btn btn-fantasma btn-peq" data-sel-cancelar>Cancelar</button>
    </div>`;
}
/** Marca o "Selecionar todas" como parcial quando só parte está escolhida. */
export function ajustarParcial(barra, n, total) {
  const cb = barra.querySelector('[data-sel-todas]');
  if (cb) cb.indeterminate = n > 0 && n < total;
}
export const caixaItem = (valor, rotulo, marcado) => `<label class="sel-check" title="Selecionar"><input type="checkbox" data-sel="${valor}" ${marcado ? 'checked' : ''} aria-label="Selecionar ${rotulo}"></label>`;
