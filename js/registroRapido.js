/* Registro rápido de estudo (Painel): escolha a matéria, o tempo e salve.
   Pensado para quem não quer preencher formulário. */
import * as D from './datas.js';
import * as C from './calculos.js';
import { materias, salvarRegistro, nomeMateria } from './armazenamento.js';
import { icone } from './icones.js';
import { $, $$, aviso, celebrar, esc } from './ui.js';

export const TEMPOS_RAPIDOS = [15, 25, 30, 45, 60, 90, 120];

/** Salva uma sessão e comemora se a meta do dia foi batida agora. */
export function salvarSessao(dados) {
  const antes = C.minutosDoDia(dados.data);
  const r = salvarRegistro(dados);
  if (r.ok) {
    const meta = C.metaDia();
    const depois = C.minutosDoDia(dados.data);
    if (dados.data === D.hojeISO() && antes < meta && depois >= meta) celebrar('Meta do dia batida!');
  }
  return r;
}

export function cardRegistroRapido(aoSalvar) {
  const mats = materias();
  let materia = mats[0]?.nome || '';
  let minutos = 30;
  const el = document.createElement('section');
  el.className = 'card rapido entra';
  el.innerHTML = `
    <div class="rapido-cab">
      <span class="rapido-ic">${icone('registrar')}</span>
      <div><h2>Estudou agora há pouco?</h2><p class="mini">Escolha a matéria e o tempo. Leva 5 segundos.</p></div>
    </div>
    <div class="rapido-bloco">
      <span class="rotulo">Matéria</span>
      <div class="chips-escolha" data-grupo="mat" role="radiogroup" aria-label="Matéria">
        ${mats.map((m, i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-mat="${esc(m.nome)}"><i class="ponto" style="background:${m.cor}"></i>${esc(m.nome)}</button>`).join('')}
        <button type="button" class="chip-nova" data-nova="1">${icone('plus')} Outra</button>
      </div>
      <input class="rapido-nova" id="rap-nova" maxlength="40" placeholder="Nome da matéria (ex.: Espanhol)" hidden>
    </div>
    <div class="rapido-bloco">
      <span class="rotulo">Quanto tempo?</span>
      <div class="chips-escolha" role="radiogroup" aria-label="Tempo de estudo">
        ${TEMPOS_RAPIDOS.map((t) => `<button type="button" role="radio" aria-checked="${t === minutos}" data-min="${t}">${D.fmtDur(t)}</button>`).join('')}
      </div>
    </div>
    <div class="rapido-pe">
      <button type="button" class="btn btn-primario" id="rap-salvar">${icone('check')} Salvar estudo de hoje</button>
      <a class="btn btn-fantasma" href="#registrar?novo=1">Mais detalhes</a>
    </div>`;
  const nova = $('#rap-nova', el);
  el.addEventListener('click', (e) => {
    const bm = e.target.closest('[data-mat]');
    if (bm) { materia = bm.dataset.mat; nova.hidden = true; $$('[data-mat]', el).forEach((x) => x.setAttribute('aria-checked', x === bm)); return; }
    if (e.target.closest('[data-nova]')) { nova.hidden = false; nova.focus(); $$('[data-mat]', el).forEach((x) => x.setAttribute('aria-checked', 'false')); materia = ''; return; }
    const bt = e.target.closest('[data-min]');
    if (bt) { minutos = +bt.dataset.min; $$('[data-min]', el).forEach((x) => x.setAttribute('aria-checked', x === bt)); }
  });
  $('#rap-salvar', el).addEventListener('click', () => {
    const mat = nova.hidden ? materia : nomeMateria(nova.value);
    if (!mat) { aviso('Escolha ou escreva a matéria.', 'erro'); (nova.hidden ? $('[data-mat]', el) : nova)?.focus(); return; }
    const r = salvarSessao({ data: D.hojeISO(), materia: mat, minutos, inicio: null, foco: null, obs: '' });
    if (!r.ok) { aviso(r.erros[0], 'erro'); return; }
    el.classList.add('rapido-ok');
    el.innerHTML = `<div class="rapido-feito">${icone('check')}<div><b>${D.fmtDur(minutos)} de ${esc(mat)} salvos!</b><span>Hoje você já estudou ${D.fmtDur(C.minutosDoDia(D.hojeISO()))}.</span></div></div>`;
    aviso('Estudo registrado.');
    setTimeout(() => aoSalvar && aoSalvar(), 1400);
  });
  return el;
}
