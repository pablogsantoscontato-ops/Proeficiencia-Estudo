/* Modo demonstração: mostra o site cheio de sessões de exemplo, só nesta aba.
   Nada vai para o aparelho nem para a conta; as sessões de verdade voltam ao sair. */
import * as D from './datas.js';
import * as A from './armazenamento.js';
import { icone } from './icones.js';

export const OPCOES_DEMO = [['1 mês', 30], ['6 meses', 182], ['1 ano', 365], ['5 anos', 1826], ['15 anos', 5479], ['30 anos', 10950]];

const OBS_DEMO = {
  'Inglês': ['Revisei o present perfect e fiz 20 exercícios.', 'Listening com podcast e anotações de vocabulário.', 'Leitura de um artigo e resumo em inglês.'],
  'Tecnologia': ['Estudei funções e arrays em JavaScript.', 'Fiz um mini projeto com HTML e CSS.', 'Assisti aula sobre Git e pratiquei commits.'],
  'Matemática': ['Lista de exercícios de porcentagem.', 'Revisão de equações do 2º grau.', 'Funções afins: teoria e 15 questões.'],
};

/** Gera sessões fictícias claramente marcadas como demonstração (determinístico). */
export function gerarDemo(dias) {
  const hoje = D.hojeISO();
  const mats = Object.keys(OBS_DEMO);
  const lista = [];
  let semente = 42;
  const rnd = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };
  for (let i = dias; i >= 1; i--) {
    const data = D.somarDias(hoje, -i);
    const fds = [0, 6].includes(D.diaSemana(data));
    if (rnd() < (fds ? 0.45 : 0.15)) continue; // alguns dias sem estudo
    const n = 1 + Math.floor(rnd() * (fds ? 2 : 3));
    let hora = 8 * 60 + Math.floor(rnd() * 11) * 60;
    for (let k = 0; k < n; k++) {
      const materia = mats[Math.floor(rnd() * mats.length)];
      const minutos = [25, 30, 40, 45, 50, 60, 75, 90][Math.floor(rnd() * 8)];
      const obsL = OBS_DEMO[materia];
      lista.push({ data, materia, minutos, inicio: D.paraHora(Math.min(hora, 23 * 60)), foco: 2 + Math.floor(rnd() * 4), obs: dias <= 400 && rnd() < 0.6 ? obsL[Math.floor(rnd() * obsL.length)] : '', demo: true });
      hora += minutos + 15 + Math.floor(rnd() * 90);
    }
  }
  return lista;
}


export function entrar(i) {
  const [nome, dias] = OPCOES_DEMO[i] || OPCOES_DEMO[2];
  return A.entrarDemo(gerarDemo(dias), { i, nome });
}
export const sair = () => A.sairDemo();

/** Faixa no topo de todas as páginas enquanto a demonstração estiver ligada. */
function faixa() {
  let f = document.getElementById('faixa-demo-global');
  const d = A.infoDemo();
  if (!d) { if (f) f.hidden = true; return; }
  if (!f) {
    f = document.createElement('div'); f.id = 'faixa-demo-global'; f.className = 'faixa-demo-global'; f.setAttribute('role', 'status');
    const main = document.getElementById('conteudo'); main.parentNode.insertBefore(f, main);
    f.addEventListener('click', (e) => { if (e.target.closest('[data-sair-demo]')) sair(); });
  }
  const h = `<span>${icone('sobre')} Você está vendo uma <b>demonstração</b> com ${d.nome} de estudos de exemplo. Nada disso vai para a sua conta.</span><button type="button" class="btn btn-primario btn-peq" data-sair-demo>Sair da demonstração</button>`;
  if (f.dataset.h !== h) { f.innerHTML = h; f.dataset.h = h; }
  f.hidden = false;
}
/** Chamado ao abrir o site: se a página foi recarregada no meio de uma demonstração, continua nela. */
export function iniciarDemo() {
  const s = A.demoSalva();
  if (s && OPCOES_DEMO[s.i]) entrar(s.i);
  window.addEventListener('proficiency:demo', faixa);
  faixa();
}
