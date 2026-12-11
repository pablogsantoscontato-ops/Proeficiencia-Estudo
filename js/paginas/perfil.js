/* Meu perfil: nome, idade e onde estuda.
   Idade e "onde estuda" são preenchidos no cadastro e podem mudar uma vez a cada 24 horas
   (quem garante é o banco, não só esta tela). O nome pode mudar quando quiser. */
import * as A from '../armazenamento.js';
import * as N from '../nuvem.js';
import { icone } from '../icones.js';
import { $, esc, aviso } from '../ui.js';
import { camposPerfil, ligarEnsino, lerPerfil } from './conta.js';

let desassinar = null, relogio = 0;
export function desmontar() { desassinar?.(); desassinar = null; clearInterval(relogio); }

export function montar(el, params = {}) {
  desmontar();
  const est = N.getEstadoNuvem();
  if (!est.usuario) {
    el.innerHTML = `<div class="cab-pagina entra"><div><h1>Meu perfil</h1><p class="sub">O perfil fica na sua conta.</p></div></div>
    <section class="card entra conta-card">
      <div class="conta-aviso">${icone('usuario')}<div><b>${est.status === 'conectando' ? 'Abrindo sua conta…' : 'Entre na sua conta para ver o perfil'}</b>
        <p>No perfil ficam sua idade e onde você estuda. Criar conta é opcional e grátis.</p></div></div>
      ${est.status === 'conectando' ? '' : '<a class="btn btn-primario btn-grande" href="#conta">Entrar</a><a class="btn btn-sec btn-grande" href="#conta?modo=criar">Criar conta</a>'}
    </section>`;
    const antes = est.status;
    desassinar = N.assinarNuvem((s) => {
      if (s.usuario || (antes === 'conectando' && s.status !== 'conectando')) { desmontar(); montar(el, params); }
    });
    return;
  }
  desenhar(el, params);
  N.atualizarPerfil(); // traz a versão mais nova (pode ter mudado em outro aparelho)
  let ultimo = JSON.stringify(est.perfil);
  desassinar = N.assinarNuvem((s) => {
    if (!s.usuario) { window.dispatchEvent(new HashChangeEvent('hashchange')); return; }
    const agora = JSON.stringify(s.perfil);
    if (agora !== ultimo && !el.querySelector('#pf-form [data-sujo]')) { ultimo = agora; desenhar(el, params); }
  });
}

function desenhar(el, params) {
  clearInterval(relogio);
  const s = N.getEstadoNuvem(); const u = s.usuario; const p = s.perfil || {};
  const incompleto = N.perfilIncompleto();
  const libera = incompleto ? null : N.proximaMudancaPerfil();
  const nome = A.prefs().nome || u.user_metadata?.nome || u.user_metadata?.full_name || '';
  const foto = typeof u.user_metadata?.avatar_url === 'string' && /^https:\/\//.test(u.user_metadata.avatar_url) ? u.user_metadata.avatar_url : '';
  const desde = p.criado_em ? new Date(p.criado_em).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }) : '';
  el.innerHTML = `
  <div class="cab-pagina entra"><div><h1>Meu perfil</h1><p class="sub">Suas informações ficam na sua conta e aparecem em qualquer aparelho em que você entrar.</p></div></div>
  ${incompleto ? `<div class="conta-aviso entra">${icone('brilho')}<div><b>${params.completar ? 'Falta pouco! ' : ''}Complete seu perfil</b>
    <p>Conte sua idade e onde você estuda. Assim o site mostra o que faz sentido para você (quem faz faculdade ganha a página Provas e notas).</p></div></div>` : ''}
  <div class="conta-grade">
    <section class="card entra conta-card">
      <div class="conta-perfil">
        <span class="avatar avatar-grande">${foto ? `<img src="${esc(foto)}" alt="" referrerpolicy="no-referrer">` : nome ? esc(nome[0].toUpperCase()) : icone('usuario')}</span>
        <div><b>${esc(nome || 'Sem nome')}</b><small>${esc(u.email || '')}</small>${desde ? `<small>Conta criada em ${desde}</small>` : ''}</div>
      </div>
      <dl class="perfil-dados">
        <div><dt>Idade</dt><dd>${p.idade != null ? `${p.idade} anos` : '<i>Não informada</i>'}</dd></div>
        <div><dt>Onde estuda</dt><dd>${p.ensino ? esc(N.ENSINOS[p.ensino]) : '<i>Não informado</i>'}</dd></div>
      </dl>
      <a class="btn btn-sec" href="#conta">${icone('config')} Senha, sair e excluir conta</a>
    </section>

    <section class="card entra conta-card">
      <div class="card-cab"><h2>${icone('editar')} ${incompleto ? 'Completar perfil' : 'Mudar perfil'}</h2></div>
      <form class="conta-form" id="pf-form" novalidate>
        <div class="campo"><label for="pf-nome">Como quer ser chamado(a)</label>
          <input id="pf-nome" autocomplete="name" maxlength="40" value="${esc(nome)}" placeholder="Seu nome ou apelido"><span class="dica">O nome pode mudar quando quiser.</span></div>
        ${camposPerfil(p, !!libera)}
        ${libera ? `<div class="conta-aviso aviso-trava" id="pf-trava">${icone('relogio')}<div><b>Idade e onde estuda só mudam uma vez por dia</b>
          <p>Você mudou há pouco. Poderá mudar de novo <b id="pf-quando">${N.textoQuando(libera)}</b>.</p></div></div>`
          : `<p class="mini">${icone('relogio')} ${incompleto ? 'Depois de salvar, idade e onde estuda só poderão mudar de novo daqui a 24 horas. Confira antes de salvar.' : 'Idade e onde estuda podem mudar uma vez a cada 24 horas. Confira antes de salvar.'}</p>`}
        <div class="erros" id="pf-erro" role="alert" hidden></div>
        <button class="btn btn-primario btn-grande" type="submit" id="pf-ok">${icone('check')} Salvar</button>
      </form>
    </section>
  </div>`;

  ligarEnsino(el);
  const form = $('#pf-form', el);
  form.addEventListener('input', () => form.setAttribute('data-sujo', '1'));
  form.addEventListener('click', (e) => { if (e.target.closest('[data-ensino]')) form.setAttribute('data-sujo', '1'); });
  const erro = (t) => { const x = $('#pf-erro', el); x.textContent = t; x.hidden = !t; };

  if (libera) relogio = setInterval(() => { if (!N.proximaMudancaPerfil()) desenhar(el, params); }, 30000); // destrava sozinho

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); erro('');
    const bt = $('#pf-ok', el);
    const novoNome = $('#pf-nome', el).value.trim().slice(0, 40);
    let mudouAlgo = false;
    if (novoNome !== (A.prefs().nome || '')) { A.salvarPrefs({ nome: novoNome }); mudouAlgo = true; }
    if (!libera) {
      const dados = lerPerfil(el);
      if (dados.erro) { erro(dados.erro); dados.foco?.focus(); return; }
      bt.disabled = true; bt.textContent = 'Salvando…';
      const r = await N.salvarPerfil(dados);
      bt.disabled = false; bt.innerHTML = `${icone('check')} Salvar`;
      if (!r.ok) { erro(r.erro); if (r.travado) desenhar(el, params); return; }
      if (!r.igual) mudouAlgo = true;
    }
    form.removeAttribute('data-sujo');
    aviso(mudouAlgo ? 'Perfil salvo!' : 'Nada mudou.', mudouAlgo ? 'ok' : 'info');
    desenhar(el, {});
  });
}
