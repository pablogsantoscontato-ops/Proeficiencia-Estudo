/* Página da Lumi (chat em tela cheia no celular). */
import { criarChat } from '../chatbot/chat-ui.js';
import { prefs, salvarPrefs } from '../armazenamento.js';
import { icone, mascote } from '../icones.js';
import { $, aviso, botaoAjuda } from '../ui.js';

let chat = null;

export function montar(el, params) {
  const oculto = !prefs().mascote;
  el.classList.add('pagina-chat');
  el.innerHTML = `
  <div class="cab-pagina cab-chat entra">
    <div class="cab-titulo"><span class="cab-mascote">${mascote(44)}</span><div><div class="cab-titulo"><h1>Lumi, a corujinha</h1>${botaoAjuda('assistente')}</div>
    <p class="sub">Pergunte como vão seus estudos ou peça para ela fazer por você: registrar uma sessão, mudar metas, iniciar o timer de foco, baixar a planilha. Ela sempre confirma antes de alterar algo.</p></div></div>
    <div class="cab-chat-acoes">
      ${oculto ? `<button class="btn btn-sec btn-peq" id="reativar">${icone('assistente')} Reativar Lumi flutuante</button>` : ''}
      <button class="btn btn-sec btn-peq" id="o-que-faz">O que ela sabe fazer?</button>
      <button class="btn btn-fantasma btn-peq" id="limpar-chat">${icone('vassoura')} Limpar chat</button>
    </div>
  </div>
  <section class="card chat-pagina entra" id="chat-area"></section>`;
  chat = criarChat($('#chat-area', el));
  $('#limpar-chat', el).onclick = () => chat.limpar();
  $('#o-que-faz', el).onclick = async () => (await import('../chatbot/motor.js')).enviar('O que você sabe fazer?');
  const re = $('#reativar', el);
  if (re) re.onclick = () => { salvarPrefs({ mascote: true }); aviso('Lumi reativada! Ela aparece no canto das outras páginas.'); re.remove(); };
  if (params.q) chat.preencher(String(params.q).slice(0, 300));
  else if (window.matchMedia('(min-width: 1024px)').matches) chat.focar();
}

export function desmontar() { if (chat) { chat.destruir(); chat = null; } }
