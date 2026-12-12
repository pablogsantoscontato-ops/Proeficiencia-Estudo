/* ==========================================================
   Proficiency Study — inicialização, navegação e casca do aplicativo.
   ========================================================== */
import { PAGINAS, lerRota, ir } from './rotas.js';
import { icone, logo } from './icones.js';
import { $, $$, aplicarPreferenciasVisuais, instalarOndulacao, escalonar, esc, aviso } from './ui.js';
import { prefs, salvarPrefs, aoMudar, registros, migrarArmazenamento, iniciarArmazenamento, juntarBlocosAntigos } from './armazenamento.js';
import { aoMudarFora } from './bd.js';
import { iniciarLembretes } from './avisos.js';
import { destruirTodos } from './graficos.js';
import { iniciarMascote, atualizarMascote } from './mascote.js';
import { deveMostrarBoasVindas, abrirBoasVindas } from './boasVindas.js';
import * as T from './timer.js';
import * as N from './nuvem.js';
import { iniciarDemo } from './demo.js';
import { confirmar } from './ui.js';

let paginaAtual = null;
let moduloAtual = null;
let navegando = 0;

function marcarMenu(id) {
  $$('[data-pag]').forEach((a) => {
    const ativo = a.dataset.pag === id;
    a.classList.toggle('ativo', ativo);
    if (ativo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const mais = $('#btn-mais');
  if (mais) mais.classList.toggle('ativo', !['dashboard', 'estatisticas', 'foco', 'registrar'].includes(id));
}

/** Páginas do menu: "Provas e notas" só para quem escolheu faculdade em Configurações. */
const paginasMenu = () => PAGINAS.filter((p) => (!p.so || prefs().ensino === p.so) && (!p.comConta || N.logado()));
let ensinoMenu = null;

/* ---------- Navegação lateral (PC) ---------- */
function montarNavegacao() {
  ensinoMenu = prefs().ensino;
  const grupos = {};
  paginasMenu().forEach((p) => (grupos[p.grupo] ||= []).push(p));
  $('#nav-lateral').innerHTML = Object.entries(grupos).map(([g, itens]) => `
    <div class="nav-grupo"><span class="nav-grupo-titulo">${g}</span>
      ${itens.map((p) => `<a class="nav-item" href="#${p.id}" data-pag="${p.id}">${icone(p.icone)}<span>${p.titulo}</span></a>`).join('')}
    </div>`).join('');

  /* Barra inferior (celular): principais + botão de ação + Mais */
  const bi = $('#barra-inferior');
  const item = (p, rot) => `<a class="bn-item" href="#${p.id}" data-pag="${p.id}">${icone(p.icone)}<span>${rot}</span></a>`;
  const P = Object.fromEntries(PAGINAS.map((p) => [p.id, p]));
  bi.innerHTML = `${item(P.dashboard, 'Início')}${item(P.estatisticas, 'Gráficos')}
    <a class="bn-acao" href="#registrar" data-pag="registrar" aria-label="Registrar estudo">${icone('plus')}</a>
    ${item(P.foco, 'Foco')}
    <button class="bn-item" type="button" id="btn-mais" aria-haspopup="dialog" aria-expanded="false">${icone('grade')}<span>Mais</span></button>`;

  const outras = paginasMenu().filter((p) => !['dashboard', 'estatisticas', 'foco', 'registrar'].includes(p.id));
  $('#folha-mais').innerHTML = `<div class="folha-alca" aria-hidden="true"></div>
    <div class="folha-cab"><h2>Mais páginas</h2><button class="btn-icone" id="fechar-mais" aria-label="Fechar">${icone('x')}</button></div>
    <div class="folha-grade">${outras.map((p) => `<a class="folha-item" href="#${p.id}" data-pag="${p.id}">${icone(p.icone)}<span>${p.titulo}</span></a>`).join('')}</div>`;

  $('#btn-mais').addEventListener('click', abrirMais);
  $('#fechar-mais').addEventListener('click', fecharMais);
  $('#folha-fundo').addEventListener('click', fecharMais);
  $('#folha-mais').addEventListener('click', (e) => { if (e.target.closest('.folha-item')) fecharMais(); });
}
function abrirMais() {
  const f = $('#folha-mais'), fu = $('#folha-fundo');
  f.hidden = false; fu.hidden = false;
  requestAnimationFrame(() => { f.classList.add('vis'); fu.classList.add('vis'); });
  $('#btn-mais').setAttribute('aria-expanded', 'true');
  setTimeout(() => $('.folha-item', f)?.focus(), 50);
}
function fecharMais() {
  const f = $('#folha-mais'), fu = $('#folha-fundo');
  if (f.hidden) return;
  f.classList.remove('vis'); fu.classList.remove('vis');
  $('#btn-mais').setAttribute('aria-expanded', 'false');
  setTimeout(() => { f.hidden = true; fu.hidden = true; }, 260);
}

/* ---------- Tema claro / escuro ---------- */
function rotuloTema() {
  const escuro = document.documentElement.dataset.tema !== 'claro';
  $('#tema-pc').innerHTML = `${icone(escuro ? 'sol' : 'lua')}<span>${escuro ? 'Claro' : 'Escuro'}</span>`;
  $('#tema-movel').innerHTML = icone(escuro ? 'sol' : 'lua');
  $('#tema-pc').title = $('#tema-movel').title = escuro ? 'Mudar para o modo claro' : 'Mudar para o modo escuro';
}
function alternarTema() {
  const escuro = document.documentElement.dataset.tema !== 'claro';
  salvarPrefs({ tema: escuro ? 'claro' : 'escuro' });
}

/* ---------- Conta: rodapé da sidebar e botão do topo ---------- */
const FRASE_STATUS = { salvo: 'Salvo na sua conta', salvando: 'Salvando na conta…', conectando: 'Conectando…', offline: 'Sem internet: envia depois', erro: 'Vai tentar salvar de novo' };
/* Só troca o HTML se ficou diferente: redesenhar igual faz o topo e o menu piscarem. */
function trocarHTML(el, html) { if (el && el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; } }
function rodapeSidebar() {
  const p = prefs(); const s = N.getEstadoNuvem();
  const nome = p.nome || (s.usuario ? (s.usuario.email || '').split('@')[0] : '');
  const sub = s.usuario ? (s.pendentes && s.status === 'salvo' ? FRASE_STATUS.salvando : FRASE_STATUS[s.status] || FRASE_STATUS.salvo) : 'Entre para salvar na conta';
  trocarHTML($('#sidebar-rodape'), `<a class="rodape-user" href="#conta"><span class="avatar">${nome ? esc(nome[0].toUpperCase()) : icone('usuario')}</span>
    <div><b>${nome ? esc(nome) : 'Visitante'}</b><small>${esc(sub)}</small></div></a>`);
}
function botaoConta() {
  const s = N.getEstadoNuvem(); const p = prefs();
  const st = !s.usuario ? '' : s.status === 'offline' ? 'offline' : s.status === 'erro' ? 'erro' : s.status === 'salvando' || s.pendentes ? 'salvando' : 'ok';
  const inicial = esc(((p.nome || s.usuario?.email || '?')[0] || '?').toUpperCase());
  const rot = s.usuario ? `Minha conta: ${FRASE_STATUS[s.status] || FRASE_STATUS.salvo}` : 'Entrar ou criar conta (opcional)';
  for (const id of ['#conta-pc', '#conta-movel']) {
    const b = $(id); if (!b) continue;
    if (b.getAttribute('aria-label') !== rot) { b.setAttribute('aria-label', rot); b.title = rot; }
    if (b.dataset.st !== st) b.dataset.st = st;
    trocarHTML(b, s.usuario ? `<span class="conta-ini">${inicial}</span>${id === '#conta-pc' ? '<span>Minha conta</span>' : ''}<i class="conta-ponto" aria-hidden="true"></i>`
      : `${icone('usuario')}<span>Entrar</span>`);
  }
}

/* ---------- Roteamento ---------- */
async function navegar() {
  const { id, params } = lerRota();
  const meu = ++navegando;
  const main = $('#conteudo');
  const info = PAGINAS.find((p) => p.id === id);

  if (moduloAtual && moduloAtual.desmontar) { try { moduloAtual.desmontar(); } catch (e) { console.error(e); } }
  destruirTodos();

  marcarMenu(id);
  $('#titulo-pc').textContent = info.titulo;
  $('#titulo-movel').textContent = info.titulo;
  document.title = `${info.titulo} · Proficiency Study`;
  fecharMais();

  let mod;
  try { mod = await import(`./paginas/${id}.js`); }
  catch (e) {
    console.error(e);
    main.innerHTML = '<div class="pagina"><div class="card"><h2>Não foi possível abrir esta página.</h2><p>Recarregue o site e tente novamente.</p></div></div>';
    return;
  }
  if (meu !== navegando) return;

  const mudouPagina = paginaAtual !== id;
  main.classList.remove('transicao');
  main.innerHTML = '';
  const raiz = document.createElement('div');
  raiz.className = 'pagina';
  main.appendChild(raiz);
  try { await mod.montar(raiz, params); }
  catch (e) {
    console.error(e);
    raiz.innerHTML = '<div class="card"><h2>Ops, algo deu errado nesta página.</h2><p>O restante do site continua funcionando. Tente recarregar.</p></div>';
  }
  escalonar(raiz);
  if (mudouPagina) {
    void main.offsetWidth; main.classList.add('transicao');
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }
  moduloAtual = mod;
  paginaAtual = id;
  atualizarMascote(id);
}

export function recarregarPagina() { navegar(); }

/* ---------- Convite para entrar (opcional), a cada X dias escolhidos em Configurações ---------- */
async function lembrarConta() {
  if (!N.deveLembrarConta() || paginaAtual === 'conta' || document.querySelector('.modal-fundo')) return;
  N.adiarLembreteConta();
  const n = registros().filter((r) => !r.demo).length;
  const ok = await confirmar({
    titulo: 'Quer salvar seus estudos na sua conta?',
    texto: `${n ? `Você já tem ${n.toLocaleString('pt-BR')} ${n === 1 ? 'estudo registrado' : 'estudos registrados'} neste aparelho. ` : ''}Com uma conta (grátis), eles ficam guardados e aparecem em qualquer celular ou computador. Não é obrigatório: você pode continuar sem conta.`,
    ok: 'Entrar ou criar conta', cancelar: 'Agora não',
  });
  if (ok) location.hash = '#conta';
}

/* ---------- Atalhos de teclado ---------- */
function atalhos(e) {
  const alvo = e.target;
  const digitando = alvo.closest('input, textarea, select, [contenteditable="true"]');
  if (e.key === 'Escape') fecharMais();
  if (digitando || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); ir('registrar', { novo: Date.now() }); }
  if (e.key === '/') {
    const busca = $('.busca-input');
    if (busca) { e.preventDefault(); busca.focus(); }
  }
}

/* ---------- Mini timer (aparece fora da página Foco enquanto um bloco roda) ---------- */
function timerMini() {
  const b = document.createElement('a');
  b.id = 'timer-mini'; b.href = '#foco'; b.hidden = true;
  b.innerHTML = `${icone('timer')}<span></span>`;
  document.body.appendChild(b);
  T.assinar((e) => {
    const mostrar = e.rodando && paginaAtual !== 'foco';
    b.hidden = !mostrar;
    b.dataset.modo = e.modo;
    const txt = `${T.fmtRelogio(e.restanteMs)} · ${e.modo === 'foco' ? (e.materia || 'Foco') : T.MODOS[e.modo]}`;
    if (mostrar) { b.querySelector('span').textContent = txt; b.setAttribute('aria-label', `Timer de foco: ${txt}. Abrir timer`); }
    const base = document.title.replace(/^[\d:]+ · /, '');
    document.title = e.rodando ? `${T.fmtRelogio(e.restanteMs)} · ${base}` : base;
  });
  window.addEventListener('hashchange', () => setTimeout(() => { const e = T.obter(); b.hidden = !(e.rodando && paginaAtual !== 'foco'); }, 50));
  T.retomar();
}

/* ---------- Início ---------- */
/** Pede ao navegador para não apagar os dados do site sozinho (quando ele permite). */
function protegerDados() {
  try {
    if (!navigator.storage || !navigator.storage.persist || !registros().length) return;
    navigator.storage.persisted().then((ja) => { if (!ja) navigator.storage.persist().catch(() => {}); }).catch(() => {});
  } catch { /* navegador sem suporte: segue normal */ }
}

async function iniciar() {
  migrarArmazenamento();
  await iniciarArmazenamento(); // sessões ficam no banco do navegador (IndexedDB); sem ele, segue no localStorage
  aplicarPreferenciasVisuais();
  $('#logo-pc').innerHTML = logo(36);
  $('#logo-movel').innerHTML = logo(34);
  montarNavegacao();
  rotuloTema();
  rodapeSidebar();
  botaoConta();
  let logadoMenu = N.logado();
  N.assinarNuvem(() => {
    botaoConta(); rodapeSidebar();
    if (N.logado() !== logadoMenu) { logadoMenu = N.logado(); montarNavegacao(); marcarMenu(paginaAtual); } // "Meu perfil" só aparece com conta
  });
  iniciarDemo(); // antes da conta: na demonstração a conta fica parada
  N.iniciarNuvem(); // conta (opcional): só conecta se a pessoa já entrou antes
  instalarOndulacao();
  // Blocos do timer com mais de 30 dias: os do mesmo dia e matéria viram uma sessão só (o banco fica menor).
  // Espera um pouco para a conta trazer o que veio de outros aparelhos antes.
  setTimeout(() => { try { juntarBlocosAntigos(); } catch (e) { console.warn('Juntar blocos do timer', e); } }, 15000);

  $('#tema-pc').addEventListener('click', alternarTema);
  $('#tema-movel').addEventListener('click', alternarTema);
  $('#pular').addEventListener('click', (e) => { e.preventDefault(); $('#conteudo').focus(); });
  document.addEventListener('keydown', atalhos);
  // Campos numéricos: "maxlength" não vale para type=number, então limitamos aqui (evita números absurdos colados).
  document.addEventListener('input', (e) => {
    const i = e.target;
    if (i instanceof HTMLInputElement && i.type === 'number' && i.value.length > 5) i.value = i.value.slice(0, 5);
  });
  window.addEventListener('hashchange', navegar);

  /* Páginas de leitura se atualizam sozinhas quando os dados mudam (ex.: estudo salvo pela Lumi). */
  let tAtualizar = 0;
  aoMudar((tipo) => {
    if ((tipo === 'registros' || tipo === 'metas' || tipo === 'materias' || tipo === 'tudo') && ['dashboard', 'estatisticas', 'calendario', 'metas', 'provas', 'registrar'].includes(paginaAtual) && !document.querySelector('.pagina form :focus, .pagina textarea:focus, .pagina input:focus')) {
      clearTimeout(tAtualizar);
      tAtualizar = setTimeout(() => { if (!document.querySelector('.rapido-ok')) navegar(); }, 300);
    }
  });
  aoMudar((tipo) => {
    if (tipo === 'prefs' || tipo === 'tudo') {
      const temaAntes = document.documentElement.dataset.tema;
      aplicarPreferenciasVisuais(); rotuloTema(); rodapeSidebar(); botaoConta();
      if (prefs().ensino !== ensinoMenu) { montarNavegacao(); marcarMenu(paginaAtual); }
      atualizarMascote(paginaAtual);
      if (temaAntes !== document.documentElement.dataset.tema) navegar(); // redesenha gráficos com as cores do tema
    }
  });
  /* Alterações feitas em outra aba do mesmo navegador */
  window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith('proficiency:') && !e.key.endsWith(':foco-estado') && e.oldValue !== e.newValue) location.reload(); });
  aoMudarFora(() => location.reload());
  iniciarLembretes(); // lembretes de prova/ADO e avisos do aparelho
  window.addEventListener('proficiency:erro-gravar', () => aviso(N.logado() ? 'Este aparelho está sem espaço. Seus estudos continuam salvos na sua conta.' : 'Não foi possível salvar neste aparelho (sem espaço). Entre na sua conta para guardar seus estudos.', 'erro', 7000));
  window.matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (prefs().tema === 'sistema') { aplicarPreferenciasVisuais(); rotuloTema(); navegar(); } });

  iniciarMascote();
  timerMini();
  protegerDados();
  navegar().finally(() => {
    window.__psPronto?.(); // avisa a página de emergência (index.html) que o site abriu
    const c = $('#carregando');
    c.classList.add('saindo');
    setTimeout(() => c.remove(), 450);
    if (deveMostrarBoasVindas()) setTimeout(abrirBoasVindas, 350);
    else setTimeout(lembrarConta, 1500);
  });
}

iniciar();
