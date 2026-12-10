/* Página Sobre: o que é, tecnologias, perguntas gerais e créditos. */
import { icone, logo } from '../icones.js';
import { $ } from '../ui.js';
import { itemSanfona, destacar } from '../componentes/busca.js';

const TECNOLOGIAS = [
  ['codigo', 'HTML', 'Estrutura das páginas.'],
  ['brilho', 'CSS', 'Visual, layout responsivo para celular e computador, temas claro/escuro e animações.'],
  ['config', 'JavaScript', 'Funcionalidades, cálculos, calendário, timer de foco e a Lumi (chatbot local).'],
  ['estatisticas', 'Chart.js', 'Gráficos (incluído localmente no projeto).'],
  ['dados', 'localStorage', 'Armazenamento dos dados no próprio navegador.'],
  ['capelo', 'SVG', 'Logo, a corujinha Lumi e ícones.'],
  ['github', 'GitHub Pages', 'Publicação do site.'],
];
const FAQ = [
  ['Preciso criar conta?', 'Não. O site funciona sem cadastro.'],
  ['Onde ficam meus dados?', 'Ficam salvos no seu navegador, neste dispositivo. Nada é enviado para servidores.'],
  ['Posso usar em mais de um dispositivo?', 'Os dados não sincronizam automaticamente. Use a exportação e a importação de backup (em Configurações) para levar seus dados.'],
  ['A Lumi usa inteligência artificial externa?', 'Não. Ela funciona localmente, no próprio site, com reconhecimento de intenções e cálculos sobre os seus registros.'],
  ['Quanto tempo de dados o site aguenta?', 'Os gráficos se ajustam sozinhos (por dia, semana, mês ou ano) e foram testados com 30 anos de registros sem travar.'],
  ['Funciona sem internet?', 'Depois de aberto, os cálculos, gráficos, o timer e a Lumi funcionam no próprio navegador, sem depender de serviços externos.'],
];

export function montar(el) {
  el.innerHTML = `
  <section class="sobre-heroi card entra">
    <div class="sobre-logo">${logo(88)}</div>
    <div>
      <span class="pilula roxo">v1.0</span>
      <h1>Proficiency Study</h1>
      <p class="sub">Uma plataforma para registrar e acompanhar seus estudos: tempo por matéria, metas diárias, sequências, consistência, gráficos de até 30 anos, timer de foco e a Lumi, uma corujinha assistente — tudo salvo no seu navegador, sem cadastro.</p>
    </div>
  </section>

  <section class="grade grade-sobre">
    <article class="card entra">
      <div class="card-cab"><h2>${icone('codigo')} Tecnologias utilizadas</h2></div>
      <ul class="tec-lista">${TECNOLOGIAS.map(([ic, n, d]) => `<li><span class="tile-ic">${icone(ic)}</span><div><b>${n}</b><small>${d}</small></div></li>`).join('')}</ul>
    </article>
    <article class="card entra">
      <div class="card-cab"><h2>${icone('perguntas')} Perguntas gerais sobre o site</h2></div>
      <div class="sanfona" id="faq-sobre"></div>
    </article>
  </section>

  <section class="creditos card entra" aria-labelledby="cred-tit">
    <div class="creditos-ic">${icone('coracao')}</div>
    <div>
      <h2 id="cred-tit">Créditos</h2>
      <p class="creditos-txt">Desenvolvido por <b>Pablo Gonçalves Santos</b> + <b>Claude</b> e outras inteligências artificiais.</p>
      <p class="mini">Proficiency Study · ${new Date().getFullYear()}</p>
    </div>
  </section>`;
  const box = $('#faq-sobre', el);
  FAQ.forEach(([p, r], i) => box.appendChild(itemSanfona({ id: 'sobre' + i, titulo: p, termos: [], corpo: (b) => { const x = document.createElement('p'); destacar(x, r, []); b.appendChild(x); } })));
}
