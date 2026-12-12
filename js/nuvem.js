/* ==========================================================
   Conta e nuvem (Supabase).
   - Entrar é OPCIONAL. Sem conta, o site funciona igual, guardando neste aparelho.
   - Com conta, cada mudança vai para a conta da pessoa. Este aparelho guarda uma
     cópia de trabalho só para o site abrir rápido e funcionar sem internet;
     o que for feito sem internet é enviado assim que a conexão voltar.
   - A biblioteca do Supabase só é baixada quando a pessoa usa a conta.
   - Segurança: a chave abaixo é pública (feita para ficar no site). Quem protege
     os dados são as regras do banco: cada pessoa só lê e muda as próprias linhas.
   ========================================================== */
import * as A from './armazenamento.js';

const URL_SUPABASE = 'https://bcdstwkopsmjeeducnyb.supabase.co';
const CHAVE_PUBLICA = 'sb_publishable_UokkZ_uXgUs51uZZ8ywNKw_xC5f9EIw';
const BIBLIOTECA = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const CHAVE_SESSAO = 'sb-bcdstwkopsmjeeducnyb-auth-token';
const LOTE = 500;           // sessões por envio
const PAGINA = 1000;        // sessões por leitura
const SOBREPOR_MS = 2 * 60000; // relê 2 min para trás (nada escapa entre duas leituras)

/* Informações de controle (fora do prefixo "proficiency:" para não recarregar outras abas a cada envio). */
const K = { perfil: 'ps-nuvem:perfil', dono: 'ps-nuvem:dono', pend: 'ps-nuvem:pendentes', curS: 'ps-nuvem:cursor-sessoes', curA: 'ps-nuvem:cursor-ajustes', ultima: 'ps-nuvem:ultima' };
const lerJ = (k, p) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : p; } catch { return p; } };
const gravarJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço: tenta de novo depois */ } };
const tirar = (k) => { try { localStorage.removeItem(k); } catch { /* ignora */ } };

/* ---------- Estado ---------- */
const estado = { perfil: lerJ('ps-nuvem:perfil', null), usuario: null, status: 'visitante', pendentes: 0, ultima: lerJ(K.ultima, null), erro: '', progresso: null };
const assinantes = new Set();
export const getEstadoNuvem = () => estado;
export const logado = () => !!estado.usuario;
/* saiu da demonstração: confere a conta de novo (o que mudou em outros aparelhos nesse meio tempo) */
window.addEventListener('proficiency:demo', () => { if (!A.emDemo() && estado.usuario) sincronizar(); });
export function assinarNuvem(fn) { assinantes.add(fn); return () => assinantes.delete(fn); }
const mesmo = (a, b) => a === b || (a && b && typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));
function mudar(parcial) {
  // Só avisa a tela se algo mudou de verdade (evita redesenhar e piscar à toa).
  const mudou = Object.keys(parcial).filter((k) => !mesmo(estado[k], parcial[k]));
  if (!mudou.length) return;
  Object.assign(estado, parcial);
  [...assinantes].forEach((fn) => { try { fn(estado); } catch (e) { console.error(e); } }); }

/* ---------- Pendências (o que ainda não chegou na conta) ---------- */
let pend = lerJ(K.pend, null) || { s: {}, d: {}, a: {} };
let versao = 0;
function salvarPend() { gravarJ(K.pend, pend); mudar({ pendentes: contarPend() }); }
const contarPend = () => Object.keys(pend.s).length + Object.keys(pend.d).length + Object.keys(pend.a).length;
function marcarSessoes(mudou = [], tirou = []) {
  for (const id of mudou) { pend.s[id] = ++versao; delete pend.d[id]; }
  for (const id of tirou) { pend.d[id] = ++versao; delete pend.s[id]; }
}

/* ---------- Biblioteca e cliente ---------- */
let cliente = null, carregando = null;
async function obterCliente() {
  if (cliente) return cliente;
  if (!carregando) {
    carregando = import(BIBLIOTECA).then(({ createClient }) => {
      cliente = createClient(URL_SUPABASE, CHAVE_PUBLICA, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      cliente.auth.onAuthStateChange((evento, sessao) => {
        // O Supabase pede para não esperar dentro deste aviso: o trabalho roda logo depois.
        setTimeout(() => {
          if (evento === 'PASSWORD_RECOVERY') { location.hash = '#conta?nova=1'; return; }
          if (sessao?.user && (!estado.usuario || estado.usuario.id !== sessao.user.id)) entrou(sessao.user);
          else if (sessao?.user) mudar({ usuario: sessao.user });
          if (evento === 'SIGNED_OUT' && estado.usuario) saiuDeFora();
        }, 0);
      });
      return cliente;
    }).catch((e) => { carregando = null; throw e; });
  }
  return carregando;
}
const temSessaoGuardada = () => { try { return !!localStorage.getItem(CHAVE_SESSAO); } catch { return false; } };
const voltandoDoLogin = () => /[?&](code|error_description)=/.test(location.search);
/** Endereço do site, sem # (é para onde o Google e os e-mails devolvem a pessoa). */
const enderecoSite = () => location.origin + location.pathname;

/** Chamado ao abrir o site. Só carrega a biblioteca se a pessoa já usa conta (ou está voltando do login). */
export async function iniciarNuvem() {
  A.aoGravarLocal(aoGravarLocal);
  window.addEventListener('online', () => { falhas = 0; sincronizar(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizar(); else aoSair(); });
  window.addEventListener('pagehide', aoSair);
  setInterval(() => { if (document.visibilityState === 'visible') sincronizar(); }, 3 * 60000);
  mudar({ pendentes: contarPend() });
  if (!temSessaoGuardada() && !voltandoDoLogin()) return;
  mudar({ status: 'conectando' });
  try {
    const c = await obterCliente();
    const { data, error } = await c.auth.getSession();
    if (voltandoDoLogin()) {
      const q = new URLSearchParams(location.search);
      if (q.get('error_description')) mudar({ erro: traduzirErro({ message: q.get('error_description') }) });
      history.replaceState(null, '', location.pathname + location.hash); // tira o código do endereço
    }
    if (error) throw error;
    if (data.session?.user) await entrou(data.session.user);
    else mudar({ status: 'visitante' });
  } catch (e) {
    console.warn('Conta: sem conexão agora', e);
    // Sem internet ao abrir: quem já entrou continua usando o que está neste aparelho.
    mudar({ status: A.prefs() && lerJ(K.dono, '') ? 'offline' : 'visitante' });
  }
}

/* ---------- Entrar, cadastrar, sair ---------- */
export function traduzirErro(e) {
  const m = String(e?.message || e || '').toLowerCase();
  if (!navigator.onLine || /failed to fetch|network|load failed|networkerror/.test(m)) return 'Sem conexão com a internet. Confira o Wi-Fi ou os dados móveis e tente de novo.';
  if (/invalid login credentials/.test(m)) return 'E-mail ou senha incorretos. Confira e tente de novo.';
  if (/email not confirmed/.test(m)) return 'Você ainda não confirmou o e-mail. Abra a mensagem que enviamos (veja também a caixa de spam) e toque no link.';
  if (/already registered|already been registered|user already exists/.test(m)) return 'Esse e-mail já tem conta. Use "Entrar".';
  if (/password should be at least|password is too short|weak password/.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/rate limit|too many|security purposes/.test(m)) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  if (/invalid email|unable to validate email|email address .* is invalid/.test(m)) return 'Esse e-mail parece estar escrito errado.';
  if (/signups not allowed|signup.*disabled/.test(m)) return 'Novos cadastros estão fechados no momento.';
  if (/provider is not enabled|unsupported provider/.test(m)) return 'Essa forma de entrar ainda não está disponível.';
  if (/same password|different from the old/.test(m)) return 'A nova senha precisa ser diferente da antiga.';
  if (/expired|invalid.*(token|code|flow)|code verifier/.test(m)) return 'Esse link expirou ou já foi usado. Peça um novo.';
  if (/session missing|not authenticated|no session/.test(m)) return 'Esse link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".';
  return 'Não foi possível concluir agora. Tente de novo em instantes.';
}
async function chamar(fn) {
  try { const c = await obterCliente(); const r = await fn(c); if (r?.error) return { ok: false, erro: traduzirErro(r.error), bruto: r.error }; return { ok: true, ...r }; }
  catch (e) { return { ok: false, erro: traduzirErro(e) }; }
}

let provedoresCache = null;
/** Formas de entrar ligadas no Supabase (Google etc.). */
export async function provedoresAtivos() {
  if (provedoresCache) return provedoresCache;
  try {
    const r = await fetch(`${URL_SUPABASE}/auth/v1/settings`, { headers: { apikey: CHAVE_PUBLICA } });
    const j = await r.json();
    provedoresCache = Object.entries(j.external || {}).filter(([k, v]) => v && !['email', 'phone', 'anonymous_users'].includes(k)).map(([k]) => k);
  } catch { return []; }
  return provedoresCache;
}

export const entrarComEmail = (email, senha) => chamar((c) => c.auth.signInWithPassword({ email: email.trim(), password: senha }));
/** Cria a conta. Idade e onde estuda vão junto e o banco já cria o perfil com eles. */
export async function cadastrar(nome, email, senha, { idade, ensino } = {}) {
  const dados = { nome: nome.trim().slice(0, 40), idade: String(idade), ensino };
  const r = await chamar((c) => c.auth.signUp({ email: email.trim(), password: senha, options: { data: dados, emailRedirectTo: enderecoSite() } }));
  if (!r.ok) return r;
  if (nome.trim()) A.salvarPrefs({ nome: nome.trim().slice(0, 40) });
  if (ENSINOS[ensino]) A.salvarPrefs({ ensino }); // o site já se ajusta (faculdade mostra Provas e notas)
  // Sem sessão = falta confirmar o e-mail. Lista de identidades vazia = e-mail que já tinha conta.
  const jaExiste = r.data?.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0;
  return { ok: true, confirmar: !r.data?.session, jaExiste };
}
export const reenviarConfirmacao = (email) => chamar((c) => c.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: enderecoSite() } }));
export const entrarCom = (provedor) => chamar((c) => c.auth.signInWithOAuth({ provider: provedor, options: { redirectTo: enderecoSite() } }));
export const esqueciSenha = (email) => chamar((c) => c.auth.resetPasswordForEmail(email.trim(), { redirectTo: enderecoSite() }));
export const trocarSenha = (nova) => chamar((c) => c.auth.updateUser({ password: nova }));

/** Sai da conta. Os estudos saem deste aparelho, mas continuam na conta. */
export async function sair() {
  if (contarPend() && navigator.onLine) await empurrar().catch(() => {});
  const r = await chamar((c) => c.auth.signOut({ scope: 'local' }));
  await limparAparelho();
  return r;
}
/** Exclui a conta e tudo o que está nela. */
export async function excluirConta() {
  const r = await chamar((c) => c.rpc('excluir_minha_conta'));
  if (!r.ok) return r;
  await chamar((c) => c.auth.signOut({ scope: 'local' }));
  await limparAparelho();
  return { ok: true };
}
/** Apaga os estudos da conta (a conta continua existindo). Usado por "Apagar todos os meus dados". */
export async function apagarDadosDaConta() {
  if (!estado.usuario) return { ok: true };
  const uid = estado.usuario.id;
  const r1 = await chamar((c) => c.from('sessoes').delete().eq('user_id', uid));
  const r2 = await chamar((c) => c.from('ajustes').delete().eq('user_id', uid));
  if (!r1.ok || !r2.ok) return r1.ok ? r2 : r1;
  pend = { s: {}, d: {}, a: {} }; salvarPend();
  return { ok: true };
}
async function limparAparelho() {
  const espera = A.limparAparelho();
  clearTimeout(tEnviar); clearTimeout(tTentar); falhas = 0;
  [K.dono, K.pend, K.curS, K.curA, K.ultima, K.perfil].forEach(tirar);
  pend = { s: {}, d: {}, a: {} };
  mudar({ perfil: null, usuario: null, status: 'visitante', pendentes: 0, ultima: null, progresso: null });
  await espera;
}
async function saiuDeFora() { await limparAparelho(); location.reload(); } // conta encerrada em outro lugar

/* ---------- Mudanças feitas neste aparelho: vão sozinhas para a conta ---------- */
const ESPERA_MS = 400;                               // junta cliques seguidos num envio só
const NOVAS_TENTATIVAS = [3, 10, 30, 60, 120];       // segundos entre tentativas, se falhar
let tEnviar = 0, tTentar = 0, falhas = 0;
function aoGravarLocal(info) {
  if (info.tipo === 'sessoes') marcarSessoes(info.mudou, info.tirou);
  else if (info.tipo === 'ajuste') pend.a[info.chave] = ++versao;
  else return;
  salvarPend();
  if (!estado.usuario) return; // visitante: fica neste aparelho até entrar numa conta
  clearTimeout(tEnviar);
  tEnviar = setTimeout(enviarAgora, ESPERA_MS);
}
/** Envia o que está pendente. Se cair a internet, tenta de novo sozinho (3 s, 10 s, 30 s…). */
async function enviarAgora() {
  clearTimeout(tEnviar); clearTimeout(tTentar);
  if (!estado.usuario || !contarPend() || A.emDemo()) return; // na demonstração a conta fica parada
  if (sincronizando) { await sincronizando; if (!contarPend()) return; }
  mudar({ status: 'salvando' });
  try {
    // repete enquanto chegarem mudanças novas durante o envio
    for (let i = 0; i < 5 && contarPend(); i++) await empurrar();
    falhas = 0;
    const agora = new Date().toISOString();
    gravarJ(K.ultima, agora);
    mudar({ status: contarPend() ? 'salvando' : 'salvo', ultima: agora, erro: '', progresso: null });
    if (contarPend()) tEnviar = setTimeout(enviarAgora, ESPERA_MS);
  } catch (e) {
    console.warn('Envio para a conta', e);
    const semRede = !navigator.onLine || /failed to fetch|network|load failed|fetch/i.test(String(e?.message || e));
    mudar({ status: semRede ? 'offline' : 'erro', erro: traduzirErro(e), progresso: null });
    const s = NOVAS_TENTATIVAS[Math.min(falhas++, NOVAS_TENTATIVAS.length - 1)];
    tTentar = setTimeout(enviarAgora, s * 1000);
  }
}
/* Fechando ou trocando de aba: envia na hora o que faltar (sem esperar os 0,4 s). */
function aoSair() { if (estado.usuario && contarPend()) enviarAgora(); }

/* ---------- Ao entrar ---------- */
async function entrou(usuario) {
  if (A.emDemo()) A.sairDemo(); // entrou na conta: sai da demonstração
  mudar({ usuario, erro: '' });
  if (usuario.user_metadata?.nome && !A.prefs().nome) A.salvarPrefs({ nome: String(usuario.user_metadata.nome).slice(0, 40) });
  const dono = lerJ(K.dono, '');
  if (dono && dono !== usuario.id) { await A.limparAparelho(); pend = { s: {}, d: {}, a: {} }; [K.curS, K.curA].forEach(tirar); }
  const primeiraVez = dono !== usuario.id;
  if (primeiraVez) {
    // O que já está neste aparelho (estudos feitos sem conta) entra na conta, sem repetir o que a conta já tem.
    marcarSessoes(A.registros().filter((r) => !r.demo).map((r) => r.id), []);
    for (const k of A.CHAVES_CONTA) if (A.temAjusteLocal(k)) pend.a[k] = ++versao;
    salvarPend();
  }
  await sincronizar({ primeiraVez });
  if (primeiraVez && estado.status !== 'offline' && estado.status !== 'erro') gravarJ(K.dono, usuario.id);
  // Conta sem idade ou sem "onde estuda" (ex.: entrou pelo Google): pede para completar, uma vez por aparelho.
  if (primeiraVez && estado.perfil && perfilIncompleto()) location.hash = '#perfil?completar=1';
}

/* ---------- Sincronizar ---------- */
let sincronizando = null;
export function sincronizar(opcoes = {}) {
  if (!estado.usuario || A.emDemo()) return Promise.resolve(); // na demonstração a conta fica parada
  if (sincronizando) return sincronizando;
  sincronizando = (async () => {
    try {
      // Conferência de fundo (voltar para a aba, a cada 3 min): silenciosa. "Salvando…" só quando há algo a enviar.
      if (contarPend() || opcoes.primeiraVez || estado.status !== 'salvo') mudar({ status: 'salvando' });
      await puxar(opcoes);
      await empurrar();
      await carregarPerfil();
      const agora = new Date().toISOString();
      gravarJ(K.ultima, agora);
      mudar({ status: 'salvo', ultima: agora, erro: '', progresso: null });
    } catch (e) {
      if (e?.demo) { mudar({ status: 'salvo', progresso: null }); return; } // entrou na demonstração no meio: retoma ao sair
      console.warn('Sincronização', e);
      const semRede = !navigator.onLine || /failed to fetch|network|load failed|fetch/i.test(String(e?.message || e));
      mudar({ status: semRede ? 'offline' : 'erro', erro: traduzirErro(e), progresso: null });
    } finally {
      sincronizando = null;
      if (estado.usuario && contarPend() && estado.status === 'salvo') { clearTimeout(tEnviar); tEnviar = setTimeout(enviarAgora, ESPERA_MS); }
    }
  })();
  return sincronizando;
}
export const salvarAgora = () => sincronizar();

/** Entrou na demonstração durante a conferência: para sem tocar nas suas sessões (volta a conferir ao sair). */
const paraSeDemo = () => { if (A.emDemo()) throw Object.assign(new Error('demonstração'), { demo: true }); };
const falhou = (r) => { if (r.error) throw r.error; return r.data; };

/** Traz da conta o que mudou desde a última vez. */
async function puxar({ primeiraVez = false } = {}) {
  const c = await obterCliente();
  const uid = estado.usuario.id;
  // Ajustes
  const curA = lerJ(K.curA, null);
  let qa = c.from('ajustes').select('chave,valor,atualizado_em').eq('user_id', uid);
  if (curA && !primeiraVez) qa = qa.gte('atualizado_em', new Date(Date.parse(curA) - SOBREPOR_MS).toISOString());
  const ajustes = falhou(await qa);
  const recebidos = {};
  let maxA = curA;
  for (const a of ajustes) {
    if (!maxA || a.atualizado_em > maxA) maxA = a.atualizado_em;
    if (pend.a[a.chave] && !primeiraVez) continue; // mudança deste aparelho ainda não enviada: ela vale
    recebidos[a.chave] = a.valor;
  }
  if (Object.keys(recebidos).length) {
    paraSeDemo();
    const juntou = A.aplicarAjustesDaConta(recebidos, { juntar: primeiraVez });
    // Na primeira vez, o que veio da conta vale; listas (matérias, provas) são somadas e reenviadas.
    for (const k of Object.keys(recebidos)) { if (juntou.includes(k)) pend.a[k] = ++versao; else delete pend.a[k]; }
    salvarPend();
  }
  if (maxA) gravarJ(K.curA, maxA);

  // Sessões, em páginas (contas com muitos anos de estudo)
  let cur = primeiraVez ? null : lerJ(K.curS, null);
  let desde = cur ? new Date(Date.parse(cur.t) - SOBREPOR_MS).toISOString() : null;
  let chave = null; // posição dentro desta leitura: [atualizado_em, id]
  let lidas = 0;
  const idsNaConta = primeiraVez ? new Map() : null;
  for (;;) {
    let q = c.from('sessoes').select('id,data,materia,minutos,inicio,foco,obs,criado_em,apagado,atualizado_em')
      .eq('user_id', uid).order('atualizado_em', { ascending: true }).order('id', { ascending: true }).limit(PAGINA);
    if (chave) q = q.or(`atualizado_em.gt."${chave[0]}",and(atualizado_em.eq."${chave[0]}",id.gt."${chave[1]}")`);
    else if (desde) q = q.gte('atualizado_em', desde);
    const linhas = falhou(await q);
    if (!linhas.length) break;
    const vivas = [], apagadas = [];
    for (const l of linhas) {
      if (idsNaConta) idsNaConta.set(l.id, l);
      if (pend.s[l.id] && !primeiraVez) continue;
      if (pend.d[l.id]) continue;
      if (l.apagado) apagadas.push(l.id);
      else vivas.push({ id: l.id, data: l.data, materia: l.materia, minutos: l.minutos, inicio: l.inicio, foco: l.foco, obs: l.obs, criadoEm: l.criado_em || undefined });
    }
    if (primeiraVez) {
      // Sessão que já está na conta não precisa subir de novo (a da conta vale).
      for (const v of vivas) delete pend.s[v.id];
      for (const id of apagadas) delete pend.s[id];
    }
    paraSeDemo();
    A.aplicarSessoesDaConta(vivas, apagadas);
    lidas += linhas.length;
    const u = linhas[linhas.length - 1];
    chave = [u.atualizado_em, u.id];
    if (!cur || u.atualizado_em > cur.t) cur = { t: u.atualizado_em };
    if (lidas >= PAGINA) mudar({ progresso: { tipo: 'baixando', feitos: lidas } }); // só contas grandes mostram andamento
    if (linhas.length < PAGINA) break;
  }
  if (primeiraVez) {
    // Estudos feitos sem conta, iguais a algum que a conta já tem: ficam só com o da conta.
    const daConta = new Set(A.registros().filter((r) => idsNaConta.has(r.id)).map(A.chaveSessao));
    const repetidas = A.registros().filter((r) => pend.s[r.id] && !idsNaConta.has(r.id) && daConta.has(A.chaveSessao(r)));
    if (repetidas.length) { A.removerSemEnviar(repetidas.map((r) => r.id)); repetidas.forEach((r) => delete pend.s[r.id]); }
    salvarPend();
  }
  if (cur) gravarJ(K.curS, cur);
}

/** Envia para a conta o que foi mudado neste aparelho. */
let empurrando = null;
async function empurrar() {
  if (!estado.usuario || A.emDemo()) return; // demonstração: nada vai para a conta
  if (empurrando) return empurrando;
  empurrando = (async () => {
    const c = await obterCliente();
    const uid = estado.usuario.id;
    const total = contarPend();
    let feitos = 0;
    // Sessões novas ou editadas
    for (;;) {
      const ids = Object.keys(pend.s).slice(0, LOTE);
      if (!ids.length) break;
      const snap = ids.map((id) => pend.s[id]);
      const porId = new Map(A.registros().map((r) => [r.id, r]));
      const linhas = [];
      for (const id of ids) {
        const r = porId.get(id);
        if (!r) { pend.d[id] = ++versao; continue; } // não existe mais: vira exclusão
        if (r.demo) continue; // demonstração não vai para a conta
        linhas.push({ user_id: uid, id: r.id, data: r.data, materia: r.materia, minutos: r.minutos, inicio: r.inicio || null, foco: r.foco || null, obs: await A.obsCompleta(r), criado_em: r.criadoEm || null, apagado: false });
      }
      if (linhas.length) falhou(await c.from('sessoes').upsert(linhas, { onConflict: 'user_id,id' }));
      ids.forEach((id, i) => { if (pend.s[id] === snap[i]) delete pend.s[id]; });
      salvarPend(); feitos += ids.length;
      if (total > LOTE) mudar({ progresso: { tipo: 'enviando', feitos, total } });
    }
    // Sessões apagadas (marcadas como apagadas, para os outros aparelhos também apagarem)
    for (;;) {
      const ids = Object.keys(pend.d).slice(0, LOTE);
      if (!ids.length) break;
      const snap = ids.map((id) => pend.d[id]);
      falhou(await c.from('sessoes').update({ apagado: true, obs: '' }).eq('user_id', uid).in('id', ids));
      ids.forEach((id, i) => { if (pend.d[id] === snap[i]) delete pend.d[id]; });
      salvarPend(); feitos += ids.length;
    }
    // Metas, matérias, provas, preferências…
    const chaves = Object.keys(pend.a);
    if (chaves.length) {
      const snap = chaves.map((k) => pend.a[k]);
      const linhas = chaves.filter((k) => A.CHAVES_CONTA.includes(k)).map((k) => ({ user_id: uid, chave: k, valor: A.valorParaConta(k) }));
      if (linhas.length) falhou(await c.from('ajustes').upsert(linhas, { onConflict: 'user_id,chave' }));
      chaves.forEach((k, i) => { if (pend.a[k] === snap[i]) delete pend.a[k]; });
      salvarPend();
    }
  })().finally(() => { empurrando = null; });
  return empurrando;
}

/* ---------- Perfil: idade e onde estuda ---------- */
export const ENSINOS = { escola: 'Escola ou cursinho', faculdade: 'Faculdade ou universidade' };
export const IDADE_MIN = 5, IDADE_MAX = 120;
const DIA_MS = 864e5;
export const perfilIncompleto = () => !estado.perfil || estado.perfil.idade == null || !estado.perfil.ensino;
/** Quando idade e "onde estuda" podem mudar de novo (null = já pode). */
export function proximaMudancaPerfil() {
  const t = Date.parse(estado.perfil?.alterado_em || '');
  return Number.isFinite(t) && t + DIA_MS > Date.now() ? new Date(t + DIA_MS) : null;
}
function aplicarPerfil(p) {
  if (p?.ensino && A.prefs().ensino !== p.ensino) A.salvarPrefs({ ensino: p.ensino }); // o perfil manda
  if (mesmo(estado.perfil, p) && lerJ(K.perfil, null)) return; // nada mudou
  gravarJ(K.perfil, p);
  mudar({ perfil: p });
}
const CAMPOS_PERFIL = 'idade,ensino,alterado_em,criado_em';
/** Lê o perfil da conta (contas antigas ganham um perfil vazio). */
async function carregarPerfil() {
  if (!estado.usuario) return;
  const c = await obterCliente();
  let p = falhou(await c.from('perfis').select(CAMPOS_PERFIL).eq('user_id', estado.usuario.id).maybeSingle());
  if (!p) p = falhou(await c.from('perfis').insert({ user_id: estado.usuario.id }).select(CAMPOS_PERFIL).single());
  aplicarPerfil(p);
}
export const atualizarPerfil = () => carregarPerfil().then(() => ({ ok: true }), (e) => ({ ok: false, erro: traduzirErro(e) }));
/** Muda idade e onde estuda. O banco só deixa uma mudança a cada 24 horas. */
export async function salvarPerfil({ idade, ensino }) {
  if (!estado.usuario) return { ok: false, erro: 'Entre na sua conta para mudar o perfil.' };
  idade = Number(idade);
  if (!Number.isInteger(idade) || idade < IDADE_MIN || idade > IDADE_MAX) return { ok: false, erro: `Escreva sua idade em anos, de ${IDADE_MIN} a ${IDADE_MAX}.` };
  if (!ENSINOS[ensino]) return { ok: false, erro: 'Escolha onde você estuda.' };
  const p = estado.perfil;
  if (p && p.idade === idade && p.ensino === ensino) return { ok: true, igual: true };
  const r = await chamar((c) => c.from('perfis').update({ idade, ensino }).eq('user_id', estado.usuario.id).select(CAMPOS_PERFIL).single());
  if (!r.ok) {
    if (/perfil_um_por_dia/.test(r.bruto?.message || '')) {
      const quando = new Date(r.bruto.hint || Date.now() + DIA_MS);
      await carregarPerfil().catch(() => {});
      return { ok: false, travado: true, liberaEm: quando, erro: `Você já mudou seu perfil nas últimas 24 horas. Poderá mudar de novo ${textoQuando(quando)}.` };
    }
    return r;
  }
  aplicarPerfil(r.data);
  return { ok: true };
}
/** "hoje às 14:30", "amanhã às 09:05" ou "em 12/12 às 09:05". */
export function textoQuando(d) {
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dif = Math.round((dia(d) - dia(new Date())) / DIA_MS);
  return dif <= 0 ? `hoje às ${hora}` : dif === 1 ? `amanhã às ${hora}` : `em ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hora}`;
}

/* ---------- Lembrete para entrar ---------- */
export const DIAS_LEMBRETE = [3, 7, 15, 30];
/** Deve mostrar o convite para entrar? (visitante, e já passaram X dias desde o último) */
export function deveLembrarConta() {
  if (estado.usuario || temSessaoGuardada()) return false;
  const p = A.prefs();
  const dias = Number(p.lembreteConta);
  if (!dias) return false; // a pessoa escolheu "não lembrar"
  if (!p.contaLembradaEm) { A.salvarPrefs({ contaLembradaEm: new Date().toISOString() }); return false; } // conta a partir do primeiro uso
  return Date.now() - Date.parse(p.contaLembradaEm) >= dias * 864e5;
}
export const adiarLembreteConta = () => A.salvarPrefs({ contaLembradaEm: new Date().toISOString() });

/* Usado só nos testes automáticos (simula o servidor sem criar contas de verdade). */
export const _teste = { usarCliente(c) { cliente = c; carregando = Promise.resolve(c); }, entrou: (u) => entrou(u), aoSair: () => aoSair() };
