/* Boas-vindas na primeira visita — feita para quem não tem prática com sites:
   só 2 passos, um botão grande por tela dizendo exatamente o que acontece,
   e "Passo 1 de 2" escrito por extenso. Pode ser pulada. */
import * as A from './armazenamento.js';
import { icone, logo } from './icones.js';
import { $, $$ } from './ui.js';

const METAS = [30, 60, 90, 120, 180, 240];
const fmtMeta = (m) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)}h${m % 60}` : `${m / 60} ${m === 60 ? 'hora' : 'horas'}`);

export function deveMostrarBoasVindas() {
  return !A.prefs().boasVindas && !A.registros().length;
}

export function abrirBoasVindas() {
  const m = A.metas();
  let passo = 0, meta = METAS.includes(m.diariaMin) ? m.diariaMin : 120;
  const escolhidas = new Set(A.materias().map((x) => x.nome));
  const SUGERIDAS = ['Inglês', 'Tecnologia', 'Matemática', 'Português', 'Espanhol', 'Programação', 'Física', 'Química', 'Biologia', 'História'];
  const opcoes = [...new Set([...A.materias().map((x) => x.nome), ...SUGERIDAS])].slice(0, 12);
  const fundo = document.createElement('div');
  fundo.className = 'modal-fundo bv-fundo';
  fundo.innerHTML = `<div class="modal bv" role="dialog" aria-modal="true" aria-labelledby="bv-tit">
    <p class="bv-etapa" aria-live="polite"></p>
    <div class="bv-passos" aria-hidden="true"><i></i><i></i></div>
    <div class="bv-corpo"></div>
  </div>`;
  const corpo = $('.bv-corpo', fundo);
  const anterior = document.activeElement;

  const telas = [
    () => `<div class="bv-topo">${logo(44)}</div>
      <h2 id="bv-tit">Bem-vindo ao Proficiency Study</h2>
      <p class="modal-txt">Aqui você anota quanto tempo estudou e de qual matéria, e o site mostra seu progresso, sequências e metas.</p>
      <ul class="bv-lista">
        <li>${icone('check')}<div><b>Sem cadastro e sem senha</b><span>Tudo fica guardado só neste aparelho.</span></div></li>
        <li>${icone('check')}<div><b>Registrar leva 5 segundos</b><span>Ou use o timer de foco, que registra sozinho.</span></div></li>
      </ul>
      <div class="bv-acoes">
        <button class="btn btn-primario bv-grande" data-acao="prox">Começar ${icone('dir')}</button>
        <button class="bv-link" data-acao="pular">Agora não, quero só olhar</button>
      </div>`,
    () => `<h2 id="bv-tit">Só duas perguntas</h2>
      <p class="bv-pergunta" id="bv-q1">1. Quanto você quer estudar por dia?</p>
      <p class="bv-ajuda">Toque em uma opção. Se não souber, deixe 2 horas (dá para mudar depois).</p>
      <div class="bv-metas" role="radiogroup" aria-labelledby="bv-q1">
        ${METAS.map((x) => `<button type="button" role="radio" aria-checked="${x === meta}" data-meta="${x}">${fmtMeta(x)}</button>`).join('')}
      </div>
      <p class="bv-pergunta" id="bv-q2">2. Quais matérias você estuda?</p>
      <p class="bv-ajuda">Toque para marcar ou desmarcar. Você pode criar outras depois.</p>
      <div class="bv-metas bv-mats" role="group" aria-labelledby="bv-q2">
        ${opcoes.map((x) => `<button type="button" aria-pressed="${escolhidas.has(x)}" data-mat="${x}">${x}</button>`).join('')}
      </div>
      <div class="bv-acoes">
        <button class="btn btn-primario bv-grande" data-acao="fim">${icone('check')} Pronto, começar a usar</button>
        <button class="bv-link" data-acao="voltar">${icone('esq')} Voltar</button>
      </div>`,
  ];

  function mostrar(dir = 1) {
    corpo.innerHTML = telas[passo]();
    corpo.style.setProperty('--dir', dir);
    corpo.classList.remove('bv-anim'); void corpo.offsetWidth; corpo.classList.add('bv-anim');
    $('.bv-etapa', fundo).textContent = `Passo ${passo + 1} de ${telas.length}`;
    $$('.bv-passos i', fundo).forEach((x, i) => x.classList.toggle('on', i <= passo));
    corpo.querySelector('.btn-primario').focus();
  }

  function salvar() {
    A.salvarMetas({ ...A.metas(), diariaMin: meta });
    const atuais = A.materias();
    const manter = atuais.filter((x) => escolhidas.has(x.nome));
    const novas = [...escolhidas].filter((n) => !atuais.some((x) => x.nome === n)).map((nome, i) => ({ nome, cor: A.CORES_MATERIA[(manter.length + i) % A.CORES_MATERIA.length], metaMin: 0 }));
    if (manter.length + novas.length) A.salvarMaterias([...manter, ...novas]);
  }

  function fechar(destino) {
    A.salvarPrefs({ boasVindas: true });
    fundo.classList.remove('vis');
    document.removeEventListener('keydown', tecla, true);
    setTimeout(() => fundo.remove(), 250);
    if (destino) { location.hash = destino; window.dispatchEvent(new HashChangeEvent('hashchange')); }
    else if (anterior && anterior.focus) anterior.focus();
  }

  fundo.addEventListener('click', (e) => {
    const bMeta = e.target.closest('[data-meta]');
    if (bMeta) { meta = +bMeta.dataset.meta; $$('[data-meta]', fundo).forEach((x) => x.setAttribute('aria-checked', +x.dataset.meta === meta)); return; }
    const bMat = e.target.closest('[data-mat]');
    if (bMat) { const n = bMat.dataset.mat; if (escolhidas.has(n)) escolhidas.delete(n); else escolhidas.add(n); bMat.setAttribute('aria-pressed', escolhidas.has(n)); return; }
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    const a = b.dataset.acao;
    if (a === 'pular') fechar();
    else if (a === 'voltar') { passo = 0; mostrar(-1); }
    else if (a === 'prox') { passo = 1; mostrar(1); }
    else if (a === 'fim') {
      salvar();
      fechar('#dashboard');
      setTimeout(() => document.querySelector('.rapido [data-mat]')?.focus(), 500);
    }
  });
  const tecla = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); fechar(); }
    if (e.key === 'Tab') {
      const els = $$('button, input', fundo); const i = els.indexOf(document.activeElement);
      e.preventDefault(); els[(i + (e.shiftKey ? -1 : 1) + els.length) % els.length].focus();
    }
  };
  document.addEventListener('keydown', tecla, true);
  document.body.appendChild(fundo);
  requestAnimationFrame(() => { fundo.classList.add('vis'); mostrar(); });
}
