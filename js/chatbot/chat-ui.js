/* Interface do chat da Lumi (reaproveitada pela página e pelo mascote flutuante).
   Todo texto é inserido com textContent: nada digitado vira HTML. */
import { icone, mascote } from '../icones.js';
import { confirmar, aviso } from '../ui.js';
import * as M from './motor.js';
import { modelos, nomesMaterias } from './acoes.js';

export function criarChat(raiz, { compacto = false, aoLimpar } = {}) {
  raiz.classList.add('chat');
  if (compacto) raiz.classList.add('chat-compacto');
  raiz.innerHTML = `
    <div class="chat-msgs" role="log" aria-live="polite" aria-label="Conversa com a Lumi"></div>
    <div class="chat-topicos" id="chat-topicos" hidden>
      <div class="chat-topicos-cab"><strong>Sugestões</strong><button type="button" class="chat-topicos-fechar" aria-label="Fechar sugestões">${icone('x')}</button></div>
      <div class="chat-topicos-abas" role="tablist" aria-label="Tópicos"></div>
      <div class="chat-topicos-lista" role="tabpanel"></div>
    </div>
    <form class="chat-form" autocomplete="off">
      <button type="button" class="btn chat-btn-sug" aria-expanded="false" aria-controls="chat-topicos" title="Sugestões por tópico">${icone('dicas')}<span>Sugestões</span></button>
      <div class="chat-campo">
        <textarea class="chat-input" rows="1" maxlength="600" placeholder="Pergunte à Lumi…" aria-label="Escreva sua mensagem"></textarea>
        <span class="chat-contador" aria-live="off">0/${M.LIMITES.MAX_CARACTERES}</span>
      </div>
      <button class="btn btn-primario chat-enviar" type="submit" aria-label="Enviar mensagem">${icone('enviar')}</button>
    </form>
    <p class="chat-aviso-medico">${M.AVISO_MEDICO}</p>`;
  const msgs = raiz.querySelector('.chat-msgs');
  const form = raiz.querySelector('.chat-form');
  const input = raiz.querySelector('.chat-input');
  const cont = raiz.querySelector('.chat-contador');
  const btn = raiz.querySelector('.chat-enviar');
  let renderizadas = new Set();

  /* Painel de sugestões por tópico: tocar numa pergunta coloca ela no campo (não envia). */
  const painel = raiz.querySelector('.chat-topicos');
  const btSug = raiz.querySelector('.chat-btn-sug');
  const abas = painel.querySelector('.chat-topicos-abas');
  const lista = painel.querySelector('.chat-topicos-lista');
  let topicoAtual = M.TOPICOS[0].id;
  function mostrarTopico(id) {
    topicoAtual = id;
    abas.querySelectorAll('button').forEach((b) => { const on = b.dataset.t === id; b.classList.toggle('ativo', on); b.setAttribute('aria-selected', on); });
    const t = M.TOPICOS.find((x) => x.id === id);
    const mat1 = nomesMaterias()[0] || 'Inglês';
    const itens = t.itens ? t.itens.map((texto) => ({ texto: texto.replace('{materia}', mat1) })) : modelos();
    lista.innerHTML = '';
    itens.forEach((it) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chat-topico-item'; b.textContent = it.texto;
      b.addEventListener('click', () => {
        abrirPainel(false);
        if (it.partes) preencherModelo(it);
        else { input.value = it.texto; atualizarContador(); input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
      });
      lista.appendChild(b);
    });
    if (!t.itens) { const d = document.createElement('p'); d.className = 'chat-topicos-dica'; d.textContent = 'A frase vai para o campo com a matéria marcada. Troque o que quiser e envie.'; lista.appendChild(d); }
  }
  M.TOPICOS.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip chat-topico-aba'; b.dataset.t = t.id; b.setAttribute('role', 'tab');
    b.innerHTML = `${icone(t.icone)}<span></span>`; b.querySelector('span').textContent = t.nome;
    b.addEventListener('click', () => mostrarTopico(t.id));
    abas.appendChild(b);
  });
  function abrirPainel(abrir = painel.hidden) {
    painel.hidden = !abrir;
    btSug.setAttribute('aria-expanded', abrir);
    btSug.classList.toggle('ativo', abrir);
    if (abrir) { mostrarTopico(topicoAtual); abas.querySelector('.ativo')?.focus(); }
  }
  btSug.addEventListener('click', () => abrirPainel());
  painel.querySelector('.chat-topicos-fechar').addEventListener('click', () => { abrirPainel(false); btSug.focus(); });
  painel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { abrirPainel(false); btSug.focus(); } });

  function bolha(m, nova) {
    const el = document.createElement('div');
    el.className = `msg msg-${m.de === 'user' ? 'user' : 'bot'}${nova ? ' msg-nova' : ''}`;
    el.dataset.id = m.id;
    if (m.de !== 'user') {
      const av = document.createElement('span'); av.className = 'msg-avatar'; av.innerHTML = mascote(28); el.appendChild(av);
    }
    const corpo = document.createElement('div'); corpo.className = 'msg-corpo';
    const p = document.createElement('p'); p.textContent = m.texto; corpo.appendChild(p);
    if (m.selecao) {
      // lista para marcar (ex.: matérias para apagar)
      const sel = document.createElement('div'); sel.className = 'chat-selecao';
      m.selecao.opcoes.forEach((o) => {
        const lb = document.createElement('label'); lb.className = 'chat-selecao-item';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = o.nome; cb.disabled = !!m.usado; cb.checked = !!(m.marcadas && m.marcadas.includes(o.nome));
        const nm = document.createElement('span'); nm.className = 'chat-selecao-nome'; nm.textContent = o.nome;
        const inf = document.createElement('small'); inf.textContent = o.info || '';
        lb.append(cb, nm, inf); sel.appendChild(lb);
      });
      corpo.appendChild(sel);
    }
    if (m.botoes) {
      const bx = document.createElement('div'); bx.className = 'msg-botoes';
      m.botoes.forEach((b, i) => {
        const bt = document.createElement('button');
        bt.type = 'button';
        const estilo = b.estilo || b.tipo;
        bt.className = 'btn ' + (estilo === 'sim' ? 'btn-sim' : estilo === 'nao' ? 'btn-nao' : 'btn-opcao') + (b.rotulo.length > 22 || ['duvida', 'categoria'].includes(b.tipo) ? ' btn-largo' : '');
        bt.textContent = b.rotulo;
        bt.disabled = !!m.usado;
        if (b.tipo === 'modelo') { bt.className = 'btn btn-opcao btn-largo btn-modelo'; bt.disabled = false; bt.title = 'Toque para editar e enviar'; bt.addEventListener('click', () => preencherModelo(b.valor)); }
        else if (b.tipo === 'enviarSelecao') bt.addEventListener('click', () => {
          const nomes = [...corpo.querySelectorAll('.chat-selecao input:checked')].map((x) => x.value);
          if (!nomes.length) { aviso('Marque pelo menos uma matéria.', 'info'); return; }
          bx.querySelectorAll('button').forEach((x) => (x.disabled = true));
          corpo.querySelectorAll('.chat-selecao input').forEach((x) => (x.disabled = true));
          M.enviarSelecao(m.id, nomes);
        });
        else bt.addEventListener('click', () => { bx.querySelectorAll('button').forEach((x) => (x.disabled = true)); M.clicarBotao(m.id, i); });
        bx.appendChild(bt);
      });
      corpo.appendChild(bx);
    }
    el.appendChild(corpo);
    return el;
  }

  function render(evento) {
    const est = M.getEstado();
    // pedido de apagar tudo em aberto: o campo lembra a frase exata
    input.placeholder = est.pendente && est.pendente.tipo === 'apagarTudo' ? `Digite "${M.FRASE_APAGAR}"` : 'Pergunte à Lumi…';
    const visiveis = est.mensagens.slice(-M.LIMITES.MAX_NA_TELA);
    if (evento === 'limpo' || evento === 'inicial') { msgs.innerHTML = ''; renderizadas = new Set(); }
    // remove as que saíram da janela visível
    const ids = new Set(visiveis.map((m) => m.id));
    [...msgs.querySelectorAll('.msg')].forEach((el) => { if (!ids.has(el.dataset.id)) { el.remove(); renderizadas.delete(el.dataset.id); } });
    msgs.querySelector('.digitando')?.remove();
    visiveis.forEach((m) => {
      if (renderizadas.has(m.id)) {
        if (m.usado) msgs.querySelector(`[data-id="${m.id}"]`)?.querySelectorAll('.msg-botoes button').forEach((b) => (b.disabled = true));
        return;
      }
      msgs.appendChild(bolha(m, evento !== 'inicial'));
      renderizadas.add(m.id);
    });
    if (!est.mensagens.length) {
      const boas = document.createElement('div');
      boas.className = 'chat-boas';
      boas.innerHTML = `${mascote(56)}<h3>Oi! Eu sou a Lumi, sua corujinha dos estudos.</h3><p>Me conte o que estudou, em qualquer ordem, que eu registro. Antes de salvar eu pergunto "É isso?".</p><div class="chat-exemplos"></div><p class="chat-dica">Toque numa frase: ela vai para o campo com a matéria marcada. Troque o que quiser e envie.</p>`;
      const ex = boas.querySelector('.chat-exemplos');
      modelos().forEach((mod) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip chip-sug'; b.textContent = mod.texto;
        b.title = 'Toque para editar e enviar';
        b.addEventListener('click', () => preencherModelo(mod));
        ex.appendChild(b);
      });
      msgs.querySelector('.chat-boas') || msgs.appendChild(boas);
    } else msgs.querySelector('.chat-boas')?.remove();
    if (est.respondendo) {
      const d = document.createElement('div');
      d.className = 'msg msg-bot digitando';
      d.innerHTML = `<span class="msg-avatar">${mascote(28)}</span><div class="msg-corpo"><span class="pontos" aria-label="O assistente está digitando"><i></i><i></i><i></i></span></div>`;
      msgs.appendChild(d);
    }
    btn.disabled = est.respondendo;
    msgs.scrollTop = msgs.scrollHeight;
  }

  function atualizarContador() {
    const n = input.value.length;
    cont.textContent = `${n}/${M.LIMITES.MAX_CARACTERES}`;
    cont.classList.toggle('excedeu', n > M.LIMITES.MAX_CARACTERES);
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
  }

  /* Frase-modelo no campo: marca a 1ª parte (matéria, tempo, dia...). Tab pula para a próxima. */
  let modeloAtivo = null;
  function marcarParte(desde) {
    const m = modeloAtivo;
    while (m && m.i < m.partes.length) {
      const parte = m.partes[m.i++];
      const at = input.value.indexOf(parte, desde);
      if (at >= 0) { input.setSelectionRange(at, at + parte.length); return true; }
    }
    modeloAtivo = null;
    return false;
  }
  function preencherModelo(mod) {
    input.value = mod.texto; atualizarContador();
    input.focus();
    modeloAtivo = { partes: mod.partes, i: 0 };
    marcarParte(0);
  }

  function enviar() {
    modeloAtivo = null;
    const r = M.enviar(input.value);
    if (!r.ok) { if (!r.silencioso) aviso(r.motivo, 'info'); return; }
    input.value = ''; atualizarContador();
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); enviar(); });
  input.addEventListener('input', atualizarContador);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); return; }
    if (e.key === 'Tab' && !e.shiftKey && modeloAtivo && marcarParte(input.selectionEnd)) e.preventDefault();
  });

  const des = M.assinar(render);
  render('inicial');

  return {
    focar() { input.focus(); },
    preencher(t) { input.value = t; atualizarContador(); input.focus(); },
    async limpar() {
      const ok = await confirmar({ titulo: 'Limpar conversa?', texto: 'Isso apaga as mensagens da tela e o histórico guardado neste aparelho.', ok: 'Limpar chat', perigo: true });
      if (ok) { M.limparHistorico(); aviso('Conversa apagada.'); aoLimpar && aoLimpar(); }
    },
    destruir() { des(); },
  };
}
