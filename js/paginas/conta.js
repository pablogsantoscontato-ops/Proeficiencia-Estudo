/* Minha conta: entrar, criar conta, recuperar senha e (já dentro) ver o que está salvo. */
import * as A from '../armazenamento.js';
import * as N from '../nuvem.js';
import { icone } from '../icones.js';
import { $, esc, aviso, confirmar } from '../ui.js';

const LOGOS = {
  google: '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>',
};
const NOMES = { google: 'Google', azure: 'Microsoft', apple: 'Apple', github: 'GitHub', facebook: 'Facebook', discord: 'Discord', linkedin_oidc: 'LinkedIn', twitter: 'X (Twitter)' };

let desassinar = null;
export function desmontar() { desassinar?.(); desassinar = null; }

export function montar(el, params = {}) {
  desmontar();
  const est = N.getEstadoNuvem();
  if (params.nova) return telaNovaSenha(el);
  if (params.modo === 'esqueci') return telaEsqueci(el, params.email || '');
  if (est.usuario) return telaConta(el);
  return telaEntrar(el, params.modo === 'criar' ? 'criar' : 'entrar');
}

/* ---------- Visitante: entrar ou criar conta ---------- */
function telaEntrar(el, modo) {
  const est = N.getEstadoNuvem();
  el.innerHTML = `
  <div class="cab-pagina entra"><div><h1>${modo === 'criar' ? 'Criar conta' : 'Entrar'}</h1>
    <p class="sub">É opcional e grátis. Com uma conta, seus estudos ficam salvos e aparecem em qualquer celular ou computador.</p></div></div>
  <div class="conta-grade">
    <section class="card entra conta-card">
      <div class="segmentos conta-abas" role="tablist">
        <button type="button" role="tab" data-modo="entrar" aria-selected="${modo === 'entrar'}" class="${modo === 'entrar' ? 'ativo' : ''}">Entrar</button>
        <button type="button" role="tab" data-modo="criar" aria-selected="${modo === 'criar'}" class="${modo === 'criar' ? 'ativo' : ''}">Criar conta</button>
      </div>
      ${est.erro ? `<div class="erros" role="alert">${esc(est.erro)}</div>` : ''}
      <div class="conta-provedores" id="ct-prov"></div>
      <form class="conta-form" id="ct-form" novalidate>
        ${modo === 'criar' ? `<div class="campo"><label for="ct-nome">Seu nome <small>(opcional)</small></label><input id="ct-nome" autocomplete="name" maxlength="40" value="${esc(A.prefs().nome || '')}"></div>` : ''}
        ${modo === 'criar' ? camposPerfil() : ''}
        <div class="campo"><label for="ct-email">E-mail</label><input id="ct-email" type="email" inputmode="email" autocomplete="email" required maxlength="120" placeholder="seuemail@exemplo.com"></div>
        <div class="campo"><label for="ct-senha">Senha</label>
          <div class="campo-com-btn"><input id="ct-senha" type="password" autocomplete="${modo === 'criar' ? 'new-password' : 'current-password'}" required minlength="6" maxlength="72">
          <button type="button" class="btn btn-fantasma btn-peq" id="ct-ver" aria-pressed="false">Mostrar</button></div>
          ${modo === 'criar' ? '<span class="dica">Pelo menos 6 letras ou números.</span>' : ''}</div>
        <div class="erros" id="ct-erro" role="alert" hidden></div>
        <button class="btn btn-primario btn-grande" type="submit" id="ct-ok">${modo === 'criar' ? 'Criar minha conta' : 'Entrar'}</button>
        ${modo === 'entrar' ? '<a class="link-btn" id="ct-esqueci" href="#conta?modo=esqueci">Esqueci minha senha</a>' : ''}
      </form>
      <div id="ct-resultado" aria-live="polite"></div>
      <a class="btn btn-fantasma conta-sem" href="#dashboard">Continuar sem conta</a>
    </section>
    <aside class="card entra conta-info">
      <h2>${icone('brilho')} Por que criar uma conta?</h2>
      <ul class="info-lista">
        <li><b>Nada se perde:</b> se trocar de celular, limpar o navegador ou o aparelho estragar, seus estudos continuam na conta.</li>
        <li><b>Em qualquer aparelho:</b> registre no celular e veja no computador. É só entrar com o mesmo e-mail.</li>
        <li><b>Sem arquivo para guardar:</b> tudo é salvo sozinho, a cada mudança.</li>
        <li><b>Funciona sem internet:</b> o que fizer sem conexão é enviado quando ela voltar.</li>
        <li><b>Só você vê:</b> ninguém mais tem acesso aos seus estudos.</li>
      </ul>
      ${A.registros().some((r) => !r.demo) ? `<p class="mini">Os ${A.registros().filter((r) => !r.demo).length.toLocaleString('pt-BR')} estudos que você já registrou neste aparelho vão junto para a conta.</p>` : ''}
    </aside>
  </div>`;

  el.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => telaEntrar(el, b.dataset.modo)));
  ligarEnsino(el);
  const senha = $('#ct-senha', el);
  $('#ct-ver', el).addEventListener('click', (e) => { const ver = senha.type === 'password'; senha.type = ver ? 'text' : 'password'; e.currentTarget.textContent = ver ? 'Esconder' : 'Mostrar'; e.currentTarget.setAttribute('aria-pressed', ver); });
  const erro = (t) => { const x = $('#ct-erro', el); x.textContent = t; x.hidden = !t; };

  N.provedoresAtivos().then((lista) => {
    const box = $('#ct-prov', el); if (!box) return;
    if (!lista.length) { box.remove(); return; }
    box.innerHTML = lista.map((p) => `<button type="button" class="btn btn-sec btn-grande btn-provedor" data-prov="${esc(p)}">${LOGOS[p] || icone('usuario')}<span>Continuar com ${esc(NOMES[p] || p)}</span></button>`).join('') + '<p class="conta-ou"><span>ou com e-mail</span></p>';
    box.querySelectorAll('[data-prov]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true; b.querySelector('span').textContent = 'Abrindo…';
      const r = await N.entrarCom(b.dataset.prov);
      if (!r.ok) { erro(r.erro); b.disabled = false; b.querySelector('span').textContent = `Continuar com ${NOMES[b.dataset.prov] || b.dataset.prov}`; }
    }));
  });

  $('#ct-form', el).addEventListener('submit', async (e) => {
    e.preventDefault(); erro('');
    const email = $('#ct-email', el).value.trim(), s = senha.value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { erro('Digite um e-mail válido, como seunome@gmail.com.'); $('#ct-email', el).focus(); return; }
    if (s.length < 6) { erro('A senha precisa ter pelo menos 6 letras ou números.'); senha.focus(); return; }
    let perfil = null;
    if (modo === 'criar') {
      perfil = lerPerfil(el);
      if (perfil.erro) { erro(perfil.erro); perfil.foco?.focus(); return; }
    }
    const bt = $('#ct-ok', el); bt.disabled = true; bt.textContent = modo === 'criar' ? 'Criando…' : 'Entrando…';
    if (modo === 'entrar') {
      const r = await N.entrarComEmail(email, s);
      bt.disabled = false; bt.textContent = 'Entrar';
      if (!r.ok) {
        erro(r.erro);
        if (/confirmou o e-mail/.test(r.erro)) mostrarReenvio(el, email);
        return;
      }
      aviso('Pronto, você entrou! Seus estudos estão sendo salvos na sua conta.');
      location.hash = '#conta';
      return;
    }
    const r = await N.cadastrar($('#ct-nome', el)?.value || '', email, s, perfil);
    bt.disabled = false; bt.textContent = 'Criar minha conta';
    if (!r.ok) { erro(r.erro); return; }
    if (r.jaExiste) { erro('Esse e-mail já tem conta. Toque em "Entrar" (ou em "Esqueci minha senha").'); return; }
    if (r.confirmar) {
      $('#ct-form', el).hidden = true; $('#ct-prov', el)?.remove();
      $('#ct-resultado', el).innerHTML = `<div class="conta-aviso">${icone('check')}<div><b>Falta só confirmar o e-mail</b>
        <p>Enviamos uma mensagem para <b>${esc(email)}</b>. Abra o e-mail e toque no link <b>"Confirm your mail"</b>. Você volta para o site já com a conta pronta.</p>
        <p class="mini">Não chegou? Veja a caixa de spam ou promoções, espere 1 minuto e toque em reenviar.</p></div></div>`;
      mostrarReenvio(el, email);
      return;
    }
    aviso('Conta criada! Seus estudos agora ficam salvos nela.');
    location.hash = '#conta';
  });

  $('#ct-esqueci', el)?.addEventListener('click', (e) => {
    const email = $('#ct-email', el).value.trim();
    if (email) { e.preventDefault(); location.hash = '#conta?' + new URLSearchParams({ modo: 'esqueci', email }); }
  });
  desassinar = N.assinarNuvem((s) => { if (s.usuario && location.hash.startsWith('#conta')) window.dispatchEvent(new HashChangeEvent('hashchange')); });
}

/* ---------- Idade e onde estuda (só no cadastro; depois, em Meu perfil) ---------- */
export function camposPerfil(p = {}, travado = false) {
  return `<div class="campo"><label for="ct-idade">Sua idade</label>
      <input id="ct-idade" type="number" inputmode="numeric" min="${N.IDADE_MIN}" max="${N.IDADE_MAX}" step="1" required placeholder="Ex.: 17" value="${p.idade ?? ''}" ${travado ? 'disabled' : ''} class="campo-idade"></div>
    <fieldset class="campo campo-ensino"><legend>Onde você estuda?</legend>
      <div class="ensino-opcoes" id="ct-ensino">${Object.entries(N.ENSINOS).map(([v, t]) => `<button type="button" class="ensino-op${p.ensino === v ? ' ativo' : ''}" data-ensino="${v}" aria-pressed="${p.ensino === v}" ${travado ? 'disabled' : ''}>${icone(v === 'faculdade' ? 'capelo' : 'livro')}<span>${t}</span></button>`).join('')}</div>
      <span class="dica">Faculdade mostra a página Provas e notas (semestre, notas, peso e ADOs).</span></fieldset>`;
}
export function ligarEnsino(el) {
  const box = $('#ct-ensino', el); if (!box) return;
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ensino]'); if (!b || b.disabled) return;
    box.querySelectorAll('[data-ensino]').forEach((x) => { x.classList.toggle('ativo', x === b); x.setAttribute('aria-pressed', x === b); });
  });
}
export function lerPerfil(el) {
  const campo = $('#ct-idade', el);
  const idade = Number(campo.value);
  const ensino = $('#ct-ensino [aria-pressed="true"]', el)?.dataset.ensino || '';
  if (!campo.value.trim() || !Number.isInteger(idade) || idade < N.IDADE_MIN || idade > N.IDADE_MAX) return { erro: `Escreva sua idade em anos (de ${N.IDADE_MIN} a ${N.IDADE_MAX}).`, foco: campo };
  if (!ensino) return { erro: 'Escolha onde você estuda: escola ou cursinho, ou faculdade.', foco: $('#ct-ensino button', el) };
  return { idade, ensino };
}

/* ---------- Esqueci minha senha ---------- */
function telaEsqueci(el, emailInicial) {
  el.innerHTML = `
  <div class="cab-pagina entra"><div><h1>Esqueci minha senha</h1>
    <p class="sub">Sem problema. Vamos mandar um link para o seu e-mail para você criar uma senha nova. Seus estudos continuam salvos.</p></div></div>
  <div class="conta-grade">
    <section class="card entra conta-card">
      <form class="conta-form" id="eq-form" novalidate>
        <div class="campo"><label for="eq-email">O e-mail da sua conta</label>
          <input id="eq-email" type="email" inputmode="email" autocomplete="email" required maxlength="120" placeholder="seuemail@exemplo.com" value="${esc(emailInicial)}"></div>
        <div class="erros" id="eq-erro" role="alert" hidden></div>
        <button class="btn btn-primario btn-grande" type="submit" id="eq-ok">Enviar link para criar senha nova</button>
      </form>
      <div id="eq-resultado" aria-live="polite"></div>
      <a class="btn btn-fantasma conta-sem" href="#conta">${icone('esq')} Voltar para Entrar</a>
    </section>
    <aside class="card entra conta-info">
      <h2>${icone('ajuda')} Como funciona</h2>
      <ol class="passos-lista">
        <li>Escreva o e-mail que você usou para criar a conta.</li>
        <li>Abra a mensagem que vai chegar (veja também o spam e as promoções).</li>
        <li>Toque no link: o site abre na tela <b>Criar senha nova</b>.</li>
        <li>Escolha a senha nova e pronto, você já entra.</li>
      </ol>
      <p class="mini">Entrou com o Google? Então não tem senha aqui: é só tocar em "Continuar com Google".</p>
    </aside>
  </div>`;
  const er = (t) => { const x = $('#eq-erro', el); x.textContent = t; x.hidden = !t; };
  const enviar = async (email, bt) => {
    bt.disabled = true; const txt = bt.textContent; bt.textContent = 'Enviando…';
    const r = await N.esqueciSenha(email);
    bt.textContent = txt;
    if (!r.ok) { bt.disabled = false; er(r.erro); return false; }
    setTimeout(() => { bt.disabled = false; }, 60000); // evita mandar vários e-mails seguidos
    return true;
  };
  $('#eq-form', el).addEventListener('submit', async (e) => {
    e.preventDefault(); er('');
    const email = $('#eq-email', el).value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { er('Digite um e-mail válido, como seunome@gmail.com.'); $('#eq-email', el).focus(); return; }
    if (!(await enviar(email, $('#eq-ok', el)))) return;
    $('#eq-form', el).hidden = true;
    $('#eq-resultado', el).innerHTML = `<div class="conta-aviso">${icone('check')}<div><b>Pronto! Se existir uma conta com ${esc(email)}, o link chega em instantes.</b>
      <p>Abra o e-mail e toque no link para criar a senha nova. Não chegou? Veja o spam, espere 1 minuto e peça de novo.</p></div></div>
      <div class="botoes-col"><button type="button" class="btn btn-sec" id="eq-de-novo" disabled>Mandar o link de novo</button>
      <button type="button" class="btn btn-fantasma" id="eq-outro">Usar outro e-mail</button></div>`;
    const novo = $('#eq-de-novo', el); setTimeout(() => { novo.disabled = false; }, 60000);
    novo.addEventListener('click', async () => { if (await enviar(email, novo)) aviso('Link enviado de novo. Confira a caixa de entrada e o spam.', 'ok', 6000); else aviso($('#eq-erro', el).textContent, 'erro', 6000); });
    $('#eq-outro', el).addEventListener('click', () => telaEsqueci(el, ''));
  });
}

function mostrarReenvio(el, email) {
  const box = $('#ct-resultado', el);
  if (box.querySelector('#ct-reenviar')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'btn btn-sec'; b.id = 'ct-reenviar'; b.textContent = 'Reenviar e-mail de confirmação';
  b.addEventListener('click', async () => {
    b.disabled = true;
    const r = await N.reenviarConfirmacao(email);
    aviso(r.ok ? 'E-mail reenviado. Confira a caixa de entrada e o spam.' : r.erro, r.ok ? 'ok' : 'erro', 6000);
    setTimeout(() => { b.disabled = false; }, 60000);
  });
  box.appendChild(b);
}

/* ---------- Nova senha (veio do link do e-mail) ---------- */
function telaNovaSenha(el) {
  const s = N.getEstadoNuvem();
  if (!s.usuario && s.status !== 'conectando') {
    el.innerHTML = `<div class="cab-pagina entra"><div><h1>Criar senha nova</h1></div></div>
    <section class="card entra conta-card"><div class="conta-aviso aviso-alerta">${icone('alerta')}<div><b>Esse link expirou ou já foi usado</b>
      <p>Por segurança, cada link só funciona uma vez e por pouco tempo. Peça um novo.</p></div></div>
      <a class="btn btn-primario btn-grande" href="#conta?modo=esqueci">Pedir um link novo</a>
      <a class="btn btn-fantasma conta-sem" href="#conta">Voltar para Entrar</a></section>`;
    desassinar = N.assinarNuvem((st) => { if (st.usuario) telaNovaSenha(el); });
    return;
  }
  el.innerHTML = `<div class="cab-pagina entra"><div><h1>Criar senha nova</h1><p class="sub">Escolha a senha que vai usar daqui para frente.</p></div></div>
  <section class="card entra conta-card"><form class="conta-form" id="ns-form" novalidate>
    <div class="campo"><label for="ns-1">Senha nova</label><input id="ns-1" type="password" autocomplete="new-password" minlength="6" maxlength="72" required></div>
    <div class="campo"><label for="ns-2">Repita a senha nova</label><input id="ns-2" type="password" autocomplete="new-password" minlength="6" maxlength="72" required></div>
    <div class="erros" id="ns-erro" role="alert" hidden></div>
    <button class="btn btn-primario btn-grande" type="submit">Salvar senha nova</button></form></section>`;
  $('#ns-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = $('#ns-1', el).value, b = $('#ns-2', el).value, er = $('#ns-erro', el);
    const msg = a.length < 6 ? 'A senha precisa ter pelo menos 6 letras ou números.' : a !== b ? 'As duas senhas estão diferentes.' : '';
    if (msg) { er.textContent = msg; er.hidden = false; return; }
    const r = await N.trocarSenha(a);
    if (!r.ok) { er.textContent = r.erro; er.hidden = false; return; }
    aviso('Senha nova salva!'); location.hash = '#conta';
  });
}

/* ---------- Já entrou: a conta ---------- */
function resumoPerfil() {
  const p = N.getEstadoNuvem().perfil;
  if (N.perfilIncompleto()) return 'Complete seu perfil: idade e onde estuda';
  return `${p.idade} anos · ${esc(N.ENSINOS[p.ensino])}`;
}
function textoStatus(s) {
  const quando = s.ultima ? new Date(s.ultima).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  if (s.status === 'salvando') {
    const p = s.progresso;
    if (p && p.tipo === 'enviando' && p.total > 50) return ['salvando', `Enviando seus estudos para a conta… ${p.feitos.toLocaleString('pt-BR')} de ${p.total.toLocaleString('pt-BR')}`];
    if (p && p.tipo === 'baixando' && p.feitos > 50) return ['salvando', `Trazendo seus estudos da conta… ${p.feitos.toLocaleString('pt-BR')}`];
    return ['salvando', 'Salvando na sua conta…'];
  }
  if (s.status === 'offline') return ['offline', `Sem internet agora. O que você fizer fica guardado neste aparelho e vai para a conta quando a conexão voltar${s.pendentes ? ` (${s.pendentes.toLocaleString('pt-BR')} ${s.pendentes === 1 ? 'mudança esperando' : 'mudanças esperando'})` : ''}.`];
  if (s.status === 'erro') return ['erro', `Não deu para salvar agora: ${s.erro} Vamos tentar de novo sozinhos.`];
  if (s.pendentes) return ['salvando', 'Salvando na sua conta…'];
  return ['ok', `Tudo salvo na sua conta${quando ? ` (última vez: ${quando})` : ''}.`];
}

function telaConta(el) {
  const s = N.getEstadoNuvem(); const u = s.usuario;
  const nome = A.prefs().nome || u.user_metadata?.nome || u.user_metadata?.full_name || '';
  const provedor = u.app_metadata?.provider || 'email';
  const foto = typeof u.user_metadata?.avatar_url === 'string' && /^https:\/\//.test(u.user_metadata.avatar_url) ? u.user_metadata.avatar_url : '';
  const reais = A.registros().filter((r) => !r.demo).length;
  el.innerHTML = `
  <div class="cab-pagina entra"><div><h1>Minha conta</h1><p class="sub">Seus estudos ficam salvos aqui e aparecem em qualquer aparelho em que você entrar.</p></div></div>
  <div class="conta-grade">
    <section class="card entra conta-card">
      <div class="conta-perfil">
        <span class="avatar avatar-grande">${foto ? `<img src="${esc(foto)}" alt="" referrerpolicy="no-referrer">` : nome ? esc(nome[0].toUpperCase()) : icone('usuario')}</span>
        <div><b>${esc(nome || 'Sua conta')}</b><small>${esc(u.email || '')}</small><small>Entrou com ${provedor === 'email' ? 'e-mail e senha' : esc(NOMES[provedor] || provedor)}</small></div>
      </div>
      <a class="conta-perfil-resumo" href="#perfil">${icone('usuario')}<span>${resumoPerfil()}</span><b>Meu perfil ›</b></a>
      <div class="conta-status" id="ct-status" role="status" aria-live="polite"></div>
      <div class="conta-numeros"><div><small>Sessões de estudo</small><b>${reais.toLocaleString('pt-BR')}</b></div><div><small>Matérias</small><b>${A.materias().length}</b></div><div><small>Provas marcadas</small><b>${A.provas().length}</b></div></div>
      <div class="botoes-col">
        <button class="btn btn-sec" id="ct-salvar">${icone('reiniciar')} Salvar agora</button>
        ${provedor === 'email' ? `<button class="btn btn-sec" id="ct-senha-nova">${icone('editar')} Trocar minha senha</button>` : ''}
        <button class="btn btn-sec" id="ct-sair">${icone('sair')} Sair da conta</button>
      </div>
    </section>
    <aside class="card entra zona-perigo">
      <div class="card-cab"><h2>${icone('alerta')} Excluir conta</h2></div>
      <p class="mini">Apaga a conta e todos os estudos salvos nela, em todos os aparelhos. Não dá para desfazer.</p>
      <button class="btn btn-perigo" id="ct-excluir">${icone('lixo')} Excluir minha conta</button>
    </aside>
  </div>`;

  const pintar = (st) => {
    const box = $('#ct-status', el); if (!box) return;
    const [tipo, txt] = textoStatus(st);
    box.className = `conta-status st-${tipo}`;
    box.innerHTML = `${icone(tipo === 'ok' ? 'check' : tipo === 'salvando' ? 'reiniciar' : 'alerta')}<span>${esc(txt)}</span>`;
  };
  pintar(s);
  desassinar = N.assinarNuvem((st) => { if (!st.usuario) { window.dispatchEvent(new HashChangeEvent('hashchange')); return; } pintar(st); });

  $('#ct-salvar', el).addEventListener('click', async () => { await N.salvarAgora(); const st = N.getEstadoNuvem(); aviso(st.status === 'salvo' ? 'Tudo salvo na sua conta.' : textoStatus(st)[1], st.status === 'salvo' ? 'ok' : 'info', 6000); });
  $('#ct-senha-nova', el)?.addEventListener('click', () => { location.hash = '#conta?nova=1'; });
  $('#ct-sair', el).addEventListener('click', async () => {
    const pend = N.getEstadoNuvem().pendentes;
    const ok = await confirmar({ titulo: 'Sair da conta?', texto: `Seus estudos continuam salvos na conta, mas saem deste aparelho. Para ver de novo, é só entrar com o mesmo e-mail.${pend && !navigator.onLine ? ' Atenção: há mudanças que ainda não foram enviadas porque está sem internet; elas serão perdidas se sair agora.' : ''}`, ok: 'Sair', cancelar: 'Ficar' });
    if (!ok) return;
    await N.sair();
    (await import('../chatbot/motor.js')).limparHistorico();
    aviso('Você saiu da conta.');
    location.hash = '#dashboard';
  });
  $('#ct-excluir', el).addEventListener('click', async () => {
    if (!(await confirmar({ titulo: 'Excluir sua conta?', texto: 'A conta e todos os estudos salvos nela serão apagados para sempre, em todos os aparelhos.', ok: 'Excluir conta', perigo: true }))) return;
    if (!(await confirmar({ titulo: 'Tem certeza?', texto: 'Última confirmação. Isso não pode ser desfeito.', ok: 'Sim, excluir', perigo: true }))) return;
    const r = await N.excluirConta();
    if (!r.ok) { aviso(r.erro, 'erro', 7000); return; }
    (await import('../chatbot/motor.js')).limparHistorico();
    aviso('Sua conta foi excluída.');
    location.hash = '#dashboard';
  });
}
