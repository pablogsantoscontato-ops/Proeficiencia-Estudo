/* ==========================================================
   Armazenamento local (localStorage com prefixo próprio).
   Tudo que entra passa por validação: dados estranhos são descartados,
   nunca quebram o site.
   ========================================================== */
import { lerData, lerHora, dataValida, horaValida, hojeISO, somarDias } from './datas.js';
import * as BD from './bd.js';

export const PREFIXO = 'proficiency:';
export const APP = 'Proficiency Study';
export const VERSAO_DADOS = 1;
const CH = { registros: 'registros', metas: 'metas', prefs: 'prefs', chat: 'chat', dicas: 'dicas', materias: 'materias', foco: 'foco', provas: 'provas' };

export const LIMITE_OBS = 5000;
/** Começo da anotação que fica na memória (listas e buscas). O texto inteiro fica no banco e é lido só ao abrir a sessão. */
export const PREVIA_OBS = 160;
export const MAX_PROVAS = 3000;
export const LIMITE_PROVA_TXT = 300;
/** Tipos de avaliação (escola e faculdade). */
export const TIPOS_PROVA = ['P1', 'P2', 'P3', 'P4', 'Substitutiva', 'ADO', 'Exame final', 'Recuperação', 'Trabalho', 'Seminário', 'Simulado', 'Lista', 'Prova prática'];
export const MESES_SEMESTRE_PADRAO = { semestre1: 2, semestre2: 8 };
export const LIMITE_MATERIA = 40;
export const MAX_SESSAO_MIN = 16 * 60;
export const MAX_DIA_MIN = 24 * 60;
export const MAX_MATERIAS = 40;
export const DATA_MINIMA = '1950-01-01';

export const METAS_PADRAO = { diariaMin: 120, diasPorSemana: 5 };
export const PREFS_PADRAO = { lembreteConta: 7, nome: '', tema: 'escuro', animacoes: 'normais', texto: 'normal', ensino: 'escola', lembretes: true, somLembrete: true, antecedencia: 1, volTimer: 50, volAviso: 50, semestre1: 2, semestre2: 8, mediaAprovacao: 6, adosPorSemestre: 4, adoPontos: false, mascote: true, boasVindas: false };
export const TAMANHOS_TEXTO = { normal: 'Normal', grande: 'Grande', enorme: 'Muito grande' };
export const FOCO_PADRAO = { foco: 25, curta: 5, longa: 15, ciclos: 4, som: true, somTipo: 'sino', autoRegistrar: true };
export const TIPOS_SOM = ['sino', 'digital', 'marimba'];
export const CORES_MATERIA = ['#E5484D', '#F2B544', '#4CC38A', '#5B9CF0', '#B37FEB', '#F08C6A', '#3DC2C2', '#E87BB5', '#9AA65A', '#C9A27E'];
export const MATERIAS_PADRAO = [
  { nome: 'Inglês', cor: '#E5484D', metaMin: 30 },
  { nome: 'Tecnologia', cor: '#5B9CF0', metaMin: 45 },
  { nome: 'Matemática', cor: '#F2B544', metaMin: 0 },
];

/** Primeira cor da paleta ainda não usada na lista (repete só quando todas já foram usadas). */
export function corLivre(lista) {
  const usadas = new Set(lista.map((m) => String(m.cor).toUpperCase()));
  return CORES_MATERIA.find((c) => !usadas.has(c.toUpperCase())) || CORES_MATERIA[lista.length % CORES_MATERIA.length];
}

const ouvintes = new Set();
let revisao = 0;
let cacheRegistros = null;

function ler(chave, padrao) {
  try { const v = localStorage.getItem(PREFIXO + chave); return v ? JSON.parse(v) : padrao; } catch { return padrao; }
}
const gravarLocal = (chave, valor) => gravar(chave, valor);
function gravar(chave, valor) {
  try {
    const txt = JSON.stringify(valor);
    // Igual ao que já está guardado: não regrava (regravar faria as outras abas recarregarem à toa).
    if (localStorage.getItem(PREFIXO + chave) === txt) return true;
    localStorage.setItem(PREFIXO + chave, txt);
  } catch (e) { console.warn('Falha ao salvar', chave, e); return false; }
  if (CHAVES_CONTA.includes(chave)) avisarGravacao({ tipo: 'ajuste', chave });
  return true;
}

/* ---------- Ligação com a conta (js/nuvem.js) ----------
   Toda mudança feita aqui é avisada para ser enviada à conta da pessoa.
   O que chega da conta é aplicado em silêncio (não volta a ser enviado). */
export const CHAVES_CONTA = ['metas', 'prefs', 'materias', 'provas', 'foco', 'dicas'];
/* Preferências que são do aparelho, não da pessoa (não vão para a conta). */
const PREFS_DO_APARELHO = ['boasVindas', 'contaLembradaEm', 'lembreteConta'];
const ouvintesGravacao = new Set();
let silencio = 0;
export function aoGravarLocal(fn) { ouvintesGravacao.add(fn); }
function avisarGravacao(info) { if (!silencio) ouvintesGravacao.forEach((fn) => { try { fn(info); } catch (e) { console.error(e); } }); }
function emSilencio(fn) { silencio++; try { return fn(); } finally { silencio--; } }
export const temAjusteLocal = (k) => lerBruto(k) !== null;
/** Valor de um ajuste para guardar na conta. */
export function valorParaConta(k) {
  const v = ler(k, null);
  if (k === 'prefs' && v && typeof v === 'object') { const c = { ...v }; PREFS_DO_APARELHO.forEach((x) => delete c[x]); return c; }
  return v;
}
/** Aplica ajustes vindos da conta. Com {juntar}, listas (matérias, provas) são somadas às deste aparelho.
    Retorna as chaves que mudaram ao juntar (precisam voltar para a conta). */
/** Texto do valor com as chaves em ordem (para comparar sem se importar com a ordem). */
function canonico(v) {
  if (Array.isArray(v)) return '[' + v.map(canonico).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + canonico(v[k])).join(',') + '}';
  return JSON.stringify(v ?? null);
}
export function aplicarAjustesDaConta(recebidos, { juntar = false } = {}) {
  const juntadas = [];
  const antes = Object.fromEntries(CHAVES_CONTA.map((k) => [k, canonico(ler(k, null))]));
  const gravar = (k, v) => (canonico(v) === antes[k] ? true : gravarLocal(k, v)); // igual (mesmo em outra ordem): não mexe
  emSilencio(() => {
    for (const [k, valor] of Object.entries(recebidos)) {
      if (!CHAVES_CONTA.includes(k)) continue;
      if (k === 'prefs') {
        const local = ler('prefs', {}) || {};
        const aparelho = {}; PREFS_DO_APARELHO.forEach((x) => { if (x in local) aparelho[x] = local[x]; });
        gravar('prefs', { ...(valor && typeof valor === 'object' ? valor : {}), ...aparelho });
        continue;
      }
      if (juntar && k === 'materias' && Array.isArray(valor)) {
        const local = ler('materias', null);
        const lista = valor.slice(); const vistos = new Set(lista.map((m) => chaveMateria(m && m.nome)));
        let extra = 0;
        if (Array.isArray(local)) local.forEach((m) => { if (m && !vistos.has(chaveMateria(m.nome)) && lista.length < MAX_MATERIAS) { lista.push(m); vistos.add(chaveMateria(m.nome)); extra++; } });
        gravar('materias', lista); if (extra) juntadas.push(k);
        continue;
      }
      if (juntar && k === 'provas' && Array.isArray(valor)) {
        const local = ler('provas', []);
        const lista = valor.slice(); const vistos = new Set(lista.flatMap((x) => [x.id, assinaturaProva(x)]));
        let extra = 0;
        if (Array.isArray(local)) local.forEach((x) => { if (x && !vistos.has(x.id) && !vistos.has(assinaturaProva(x))) { lista.push(x); vistos.add(x.id); extra++; } });
        gravar('provas', lista.slice(-MAX_PROVAS)); if (extra) juntadas.push(k);
        continue;
      }
      gravar(k, valor);
    }
  });
  // Só redesenha a página se veio algo diferente do que já estava neste aparelho.
  if (CHAVES_CONTA.some((k) => canonico(ler(k, null)) !== antes[k])) notificar('tudo');
  return juntadas;
}
/** Aplica sessões vindas da conta (novas, editadas e apagadas). */
export function aplicarSessoesDaConta(vivas, apagadas) {
  const porId = new Map(registros().map((r) => [r.id, r]));
  // A conta manda de novo o que mudou há pouco (por segurança): ignora o que já está igual aqui.
  const igual = (a, b) => a && a.data === b.data && a.materia === nomeMateria(b.materia) && a.minutos === b.minutos
    && (a.inicio || null) === (b.inicio ? String(b.inicio).slice(0, 5) : null) && (a.foco ?? null) === (b.foco ?? null)
    && chaveObs(a) === chaveObs({ obs: limparTexto(b.obs, LIMITE_OBS) });
  apagadas = apagadas.filter((id) => porId.has(id));
  vivas = vivas.filter((r) => !igual(porId.get(r.id), r));
  if (!vivas.length && !apagadas.length) return;
  for (const id of apagadas) porId.delete(id);
  for (const r of vivas) { const v = validarRegistro(r, { manterId: true }); if (v.ok) porId.set(v.registro.id, v.registro); }
  emSilencio(() => salvarRegistros([...porId.values()]));
  emSilencio(() => [...new Set(vivas.map((r) => r.materia))].forEach((m) => garantirMateria(m, true)));
}
/** Tira sessões só deste aparelho (repetidas de uma que já está na conta). */
export function removerSemEnviar(ids) {
  const alvo = new Set(ids);
  emSilencio(() => salvarRegistros(registros().filter((r) => !alvo.has(r.id))));
}
/** Chave de "sessão igual" (dia, matéria, tempo, horário, concentração e anotação). */
export const chaveSessao = (r) => `${assinatura(r)}|${r.foco || ''}|${chaveObs(r)}`;
/** Ao sair da conta: os estudos saem deste aparelho (continuam na conta). Tema e tamanho do texto ficam. */
export function limparAparelho() {
  if (demo) sairDemo();
  const p = prefs();
  const visuais = { tema: p.tema, texto: p.texto, animacoes: p.animacoes, boasVindas: true, lembreteConta: p.lembreteConta, contaLembradaEm: new Date().toISOString() };
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIXO)).forEach((k) => localStorage.removeItem(k)); } catch { /* ignora */ }
  let espera = Promise.resolve();
  emSilencio(() => {
    gravar('prefs', visuais);
    if (BD.aberto()) { cacheRegistros = []; espera = BD.gravar({ limpar: true }).catch(falhaGravar); } else cacheRegistros = null;
  });
  notificar('tudo');
  return espera; // resolve quando o banco do aparelho terminou de limpar
}
/* ---------- Versão dos dados e migração ----------
   Se um dia o formato dos dados mudar: aumente VERSAO_DADOS e registre em
   MIGRACOES uma função que converte da versão N para N+1. Dados antigos — os
   guardados no navegador e os de arquivos de cópia — passam por todas as
   etapas, em ordem, até a versão atual. Nada é apagado no caminho. */
const CHAVE_VERSAO = 'versao-dados';
const MIGRACOES = {
  // 1: (d) => { /* converte o formato 1 para o 2 */ return d; },
};
/** Leva um objeto de dados {registros, materias, metas, prefs, foco, dicas} da versão `de` até a atual. */
export function migrarObjeto(obj, de) {
  let v = Number.isInteger(+de) && +de >= 1 ? +de : 1;
  let d = obj;
  while (v < VERSAO_DADOS) { const f = MIGRACOES[v]; if (f) { try { d = f(d) || d; } catch (e) { console.error('Migração', v, e); } } v++; }
  return d;
}
/** Roda uma vez ao abrir o site. Versão mais nova que a do código (ex.: site antigo aberto depois) é mantida, sem apagar nada. */
export function migrarArmazenamento() {
  try {
    const salvo = Number(localStorage.getItem(PREFIXO + CHAVE_VERSAO)) || 1;
    if (salvo < VERSAO_DADOS) {
      const d = migrarObjeto({ registros: ler(CH.registros, []), materias: ler(CH.materias, null), metas: ler(CH.metas, {}), prefs: ler(CH.prefs, {}), foco: ler(CH.foco, {}), dicas: ler(CH.dicas, []) }, salvo);
      ['registros', 'materias', 'metas', 'prefs', 'foco', 'dicas'].forEach((k) => { if (d[k] !== undefined && d[k] !== null) gravar(CH[k], d[k]); });
      cacheRegistros = null;
    }
    if (salvo <= VERSAO_DADOS) localStorage.setItem(PREFIXO + CHAVE_VERSAO, String(VERSAO_DADOS));
    return { de: salvo, para: Math.max(salvo, VERSAO_DADOS) };
  } catch (e) { console.warn('Migração não executada', e); return null; }
}
/** O navegador permite guardar dados? (modo privado restrito ou bloqueio de cookies podem impedir) */
let disponivel = null;
export function armazenamentoDisponivel() {
  // Testa uma vez só e fora do prefixo "proficiency:" (gravar ali faria as outras abas recarregarem).
  if (disponivel === null) { try { localStorage.setItem('ps-teste', '1'); localStorage.removeItem('ps-teste'); disponivel = true; } catch { disponivel = false; } }
  return disponivel;
}

export function lerBruto(chave) { try { return localStorage.getItem(PREFIXO + chave); } catch { return null; } }
export function gravarBruto(chave, txt) { localStorage.setItem(PREFIXO + chave, txt); }
export function removerBruto(chave) { try { localStorage.removeItem(PREFIXO + chave); } catch { /* ignora */ } }

export const getRevisao = () => revisao;
export function aoMudar(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); }
function notificar(tipo) { revisao++; ouvintes.forEach((fn) => { try { fn(tipo); } catch (e) { console.error(e); } }); }

/* ---------- Texto seguro ---------- */
export function limparTexto(t, max) {
  return String(t ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, max);
}
export const nomeMateria = (t) => limparTexto(t, LIMITE_MATERIA).replace(/\s+/g, ' ').trim();
/** Nome comparável: ignora maiúsculas, acentos e espaços extras ("Matematica" = "Matemática"). */
export const chaveMateria = (t) => nomeMateria(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/* ---------- Registros (sessões de estudo) ---------- */
const ordenar = (a, b) => a.data.localeCompare(b.data) || (a.inicio || '').localeCompare(b.inicio || '') || a.id.localeCompare(b.id);
/* ---------- Modo demonstração ----------
   As sessões de exemplo ficam só na memória desta aba: não são gravadas no aparelho nem enviadas para a conta.
   As sessões de verdade ficam guardadas, intactas, e voltam ao sair da demonstração. */
let demo = null, cacheReal = null;
export const emDemo = () => !!demo;
export const infoDemo = () => demo;
export function entrarDemo(lista, info) {
  if (!demo) cacheReal = BD.aberto() ? cacheRegistros : null;
  const l = []; const vistos = new Set();
  for (const r of lista) { const v = validarRegistro(r, { manterId: false }); if (v.ok && !vistos.has(v.registro.id)) { vistos.add(v.registro.id); l.push(v.registro); } }
  l.sort(ordenar);
  demo = { ...info, sessoes: l.length }; cacheRegistros = l;
  try { sessionStorage.setItem(PREFIXO + 'demo', JSON.stringify(info)); } catch { /* ignora */ }
  notificar('registros'); window.dispatchEvent(new CustomEvent('proficiency:demo'));
  return l.length;
}
export function sairDemo() {
  if (!demo) return;
  demo = null; cacheRegistros = cacheReal; cacheReal = null; // sem banco: relê do aparelho
  try { sessionStorage.removeItem(PREFIXO + 'demo'); } catch { /* ignora */ }
  notificar('registros'); window.dispatchEvent(new CustomEvent('proficiency:demo'));
}
export function demoSalva() { try { return JSON.parse(sessionStorage.getItem(PREFIXO + 'demo') || 'null'); } catch { return null; } }

export function registros() {
  if (demo) return cacheRegistros || (cacheRegistros = []);
  if (BD.aberto()) return cacheRegistros || (cacheRegistros = []);
  if (!cacheRegistros) {
    const lista = ler(CH.registros, []);
    cacheRegistros = [];
    const vistos = new Set();
    if (Array.isArray(lista)) for (const r of lista) {
      const v = validarRegistro(r, { manterId: true });
      if (!v.ok) continue;
      if (vistos.has(v.registro.id)) v.registro.id = novoId(); // id repetido: ganha um novo
      vistos.add(v.registro.id); cacheRegistros.push(v.registro);
    }
    cacheRegistros.sort(ordenar);
  }
  return cacheRegistros;
}
/** Começo da anotação, cortado no fim de uma palavra. */
export function previaObs(t) {
  if (t.length <= PREVIA_OBS) return t;
  const c = t.slice(0, PREVIA_OBS); const esp = c.lastIndexOf(' ');
  return (esp > PREVIA_OBS - 40 ? c.slice(0, esp) : c).trimEnd();
}
/** Troca anotações longas pela prévia (o texto inteiro vai para o banco). */
/** "Impressão digital" curta de um texto (para saber se duas anotações longas são iguais sem ler o texto inteiro). */
export function impressaoTexto(t) {
  let h = 0x811c9dc5; const s = String(t || '').trim();
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36) + '.' + s.length.toString(36);
}
function separarNotas(lista, notas) {
  for (let i = 0; i < lista.length; i++) {
    const r = lista[i];
    if (!r.obsLonga && r.obs && r.obs.length > PREVIA_OBS) {
      notas.push([r.id, r.obs]);
      lista[i] = { ...r, obs: previaObs(r.obs), obsLonga: true, obsHash: impressaoTexto(r.obs) };
    }
  }
}
function falhaGravar(e) {
  console.error('Falha ao gravar no banco', e);
  window.dispatchEvent(new CustomEvent('proficiency:erro-gravar', { detail: String(e && e.message || e) }));
}
let gravacoes = Promise.resolve(), gravacaoFalhou = false;
/** Espera o banco terminar de gravar tudo (usado ao restaurar cópias grandes). true = deu certo. */
export async function aguardarGravacao() { await gravacoes; const ok = !gravacaoFalhou; gravacaoFalhou = false; return ok; }
function salvarRegistros(lista, { limpar = false } = {}) {
  // garantia final: nunca gravar duas sessões com o mesmo ID
  const ids = new Set();
  lista.forEach((r) => { while (ids.has(r.id)) r.id = novoId(); ids.add(r.id); });
  lista.sort(ordenar);
  if (demo) { cacheRegistros = lista; notificar('registros'); return true; } // demonstração: só na memória
  if (BD.aberto()) {
    const antes = new Map((limpar ? [] : cacheRegistros || []).map((r) => [r.id, r]));
    const notas = []; separarNotas(lista, notas);
    const por = [], tirarNotas = [];
    for (const r of lista) {
      const a = antes.get(r.id);
      if (a !== r) por.push(r);
      if (a && a.obsLonga && !r.obsLonga) tirarNotas.push(r.id);
      antes.delete(r.id);
    }
    // sessões apagadas: a anotação longa fica guardada até a próxima abertura do site (permite "Desfazer")
    avisarGravacao({ tipo: 'sessoes', mudou: por.map((r) => r.id), tirou: [...antes.keys()] });
    const g = BD.gravar({ por, tirar: [...antes.keys()], notas, tirarNotas, limpar }).catch((e) => { falhaGravar(e); throw e; });
    gravacoes = gravacoes.then(() => g).catch(() => { gravacaoFalhou = true; });
    cacheRegistros = lista;
    notificar('registros');
    return true;
  }
  const antigos = new Map((cacheRegistros || []).map((r) => [r.id, r]));
  const ok = gravar(CH.registros, lista);
  if (ok) {
    const mudou = lista.filter((r) => antigos.get(r.id) !== r).map((r) => r.id);
    lista.forEach((r) => antigos.delete(r.id));
    avisarGravacao({ tipo: 'sessoes', mudou, tirou: [...antigos.keys()] });
    cacheRegistros = lista;
  } else cacheRegistros = null;
  notificar('registros');
  return ok;
}

/** Anotação completa de uma sessão (a da memória pode ser só o começo). */
export async function obsCompleta(r) {
  if (!r || !r.obsLonga || !BD.aberto()) return r ? r.obs || '' : '';
  try { return (await BD.lerNota(r.id)) ?? r.obs; } catch { return r.obs; }
}
/** Ids das sessões cuja anotação completa contém o texto (já normalizado). */
export async function procurarAnotacoes(termo, normalizar) {
  if (!BD.aberto() || !termo) return new Set();
  try { return await BD.procurarNotas(termo, normalizar); } catch { return new Set(); }
}
/** Sessões com a anotação inteira (para cópia de segurança e planilha). */
async function registrosCompletos() {
  const lista = registros();
  if (!BD.aberto() || !lista.some((r) => r.obsLonga)) return lista.map(({ obsLonga, obsHash, ...r }) => r);
  let notas = new Map();
  try { notas = await BD.todasNotas(); } catch (e) { console.warn(e); }
  return lista.map(({ obsLonga, obsHash, ...r }) => (obsLonga && notas.has(r.id) ? { ...r, obs: notas.get(r.id) } : r));
}

/** Abre o banco, traz as sessões antigas do localStorage e carrega tudo na memória. Chamado uma vez ao abrir o site. */
export async function iniciarArmazenamento() {
  const ok = await BD.abrir();
  if (!ok) return false;
  let doBanco = [];
  try { doBanco = await BD.todasSessoes(); } catch (e) { console.error(e); }
  const lista = []; const vistos = new Set();
  for (const r of doBanco) {
    const v = validarRegistro(r, { manterId: true });
    if (!v.ok || vistos.has(v.registro.id)) continue;
    vistos.add(v.registro.id); lista.push(v.registro);
  }
  // Mudança de endereço: sessões que estavam no localStorage passam para o banco (uma vez só).
  const bruto = lerBruto(CH.registros);
  if (bruto) {
    let antigos = [];
    try { antigos = JSON.parse(bruto); } catch { antigos = []; }
    const novos = [];
    if (Array.isArray(antigos)) for (const r of antigos) {
      const v = validarRegistro(r, { manterId: true });
      if (v.ok && !vistos.has(v.registro.id)) { vistos.add(v.registro.id); novos.push(v.registro); }
    }
    const notas = []; separarNotas(novos, notas);
    try {
      await BD.gravar({ por: novos, notas });
      lista.push(...novos);
      gravarBruto('registros-antigos', bruto); // guarda uma cópia por segurança, apagada na próxima abertura
      removerBruto(CH.registros);
    } catch (e) { console.error('Não foi possível mudar as sessões para o banco', e); }
  } else removerBruto('registros-antigos');
  lista.sort(ordenar);
  cacheRegistros = lista;
  // Limpeza: anotações de sessões que já foram apagadas.
  setTimeout(async () => {
    try {
      const ids = new Set(registros().filter((r) => r.obsLonga).map((r) => r.id));
      const sobras = (await BD.chavesNotas()).filter((k) => !ids.has(k));
      if (sobras.length) await BD.gravar({ tirarNotas: sobras });
    } catch { /* tenta de novo na próxima vez */ }
  }, 4000);
  return true;
}
export const usaBanco = () => BD.aberto();
export const registroPorId = (id) => registros().find((r) => r.id === id) || null;
export const registrosDoDia = (iso) => registros().filter((r) => r.data === iso);

// Id único: horário + contador crescente + sorteio (o contador evita colisões ao criar milhares no mesmo milissegundo).
let contadorId = 0;
const novoId = () => 's' + Date.now().toString(36) + (contadorId++ % 1679616).toString(36).padStart(4, '0') + Math.random().toString(36).slice(2, 6);

/** Valida e normaliza uma sessão. Retorna {ok, erros, registro}. */
export function validarRegistro(r, { manterId = true } = {}) {
  const erros = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { ok: false, erros: ['Registro inválido.'] };
  const hoje = hojeISO();
  if (!dataValida(r.data)) erros.push('Data inválida.');
  else if (r.data < DATA_MINIMA) erros.push('Data muito antiga.');
  else if (r.data > somarDias(hoje, 1)) erros.push('Não dá para registrar estudo em uma data futura.');
  const materia = nomeMateria(r.materia);
  if (!materia) erros.push('Informe a matéria.');
  const min = Number(r.minutos);
  if (!Number.isFinite(min) || min < 1) erros.push('Informe quanto tempo estudou (pelo menos 1 minuto).');
  else if (min > MAX_SESSAO_MIN) erros.push('Uma sessão pode ter no máximo 16 horas.');
  const inicio = r.inicio === '' || r.inicio == null ? null : r.inicio;
  if (inicio !== null && !horaValida(inicio)) erros.push('Horário de início inválido.');
  const foco = r.foco === '' || r.foco == null ? null : Number(r.foco);
  if (foco !== null && !(Number.isInteger(foco) && foco >= 1 && foco <= 5)) erros.push('Nível de concentração inválido.');
  if (erros.length) return { ok: false, erros };
  const reg = {
    id: manterId && typeof r.id === 'string' && /^[\w-]{2,40}$/.test(r.id) ? r.id : novoId(),
    data: r.data, materia, minutos: Math.round(min), inicio: inicio ? inicio.slice(0, 5) : null, foco,
    obs: limparTexto(r.obs, LIMITE_OBS),
  };
  if (r.obsLonga === true && reg.obs.length <= PREVIA_OBS) { // sessão guardada com só o começo da anotação
    reg.obsLonga = true;
    if (typeof r.obsHash === 'string' && /^[\w.]{1,20}$/.test(r.obsHash)) reg.obsHash = r.obsHash;
  }
  if (r.demo) reg.demo = true;
  if (typeof r.criadoEm === 'string' && r.criadoEm.length < 40) reg.criadoEm = r.criadoEm;
  return { ok: true, erros, registro: reg };
}

/** Salva (cria ou edita) uma sessão. Impede passar de 24 h no mesmo dia. */
export function salvarRegistro(dados) {
  const v = validarRegistro({ ...dados, criadoEm: dados.criadoEm || (dados.demo ? undefined : new Date().toISOString()) });
  if (!v.ok) return v;
  const lista = registros().slice();
  const i = lista.findIndex((x) => x.id === dados.id);
  const totalDia = lista.filter((x) => x.data === v.registro.data && x.id !== dados.id).reduce((s, x) => s + x.minutos, 0);
  if (totalDia + v.registro.minutos > MAX_DIA_MIN) return { ok: false, erros: [`Esse dia já tem ${Math.floor(totalDia / 60)}h ${totalDia % 60}min registrados; o total não pode passar de 24 horas.`] };
  // Sessão com todos os campos iguais a outra (dia, matéria, tempo, horário, concentração e anotação): não deixa repetir.
  const exata = lista.find((x) => x.id !== v.registro.id && sessoesIguais(x, v.registro));
  if (exata) return { ok: false, repetida: exata, erros: [`Já existe uma sessão exatamente igual (${exata.materia}, ${exata.minutos} min em ${exata.data.split('-').reverse().join('/')}${exata.inicio ? ' às ' + exata.inicio : ''}). Não salvei para não ficar repetida. Mude algum campo se for outra sessão.`] };
  if (i < 0) {
    // Também evita o toque duplo: mesma sessão salva de novo em seguida, ou no mesmo horário.
    const sig = assinatura(v.registro);
    const igual = lista.find((x) => assinatura(x) === sig && (v.registro.inicio || (x.criadoEm && Date.now() - Date.parse(x.criadoEm) < 5 * 60000)));
    if (igual) return { ok: false, repetida: igual, erros: [`Essa sessão já está registrada (${igual.materia}, ${igual.minutos} min${igual.inicio ? ' às ' + igual.inicio : ''}). Não salvei de novo para não ficar repetida.`] };
  }
  if (i >= 0) { v.registro.criadoEm = lista[i].criadoEm; lista[i] = v.registro; } else lista.push(v.registro);
  garantirMateria(v.registro.materia);
  const ok = salvarRegistros(lista);
  if (!ok) return { ok: false, erros: ['Não foi possível salvar: o armazenamento do navegador está cheio. Baixe uma cópia e apague registros antigos.'] };
  return { ok: true, registro: v.registro, editado: i >= 0 };
}

export function excluirRegistro(id) {
  const atual = registros(); const lista = atual.filter((r) => r.id !== id);
  if (lista.length !== atual.length) salvarRegistros(lista);
}
/** Exclui várias sessões de uma vez. Retorna quantas saíram (-1 se não conseguiu salvar). */
export function excluirVarios(ids) {
  const alvo = new Set(ids);
  const atual = registros(); const lista = atual.filter((r) => !alvo.has(r.id));
  const n = atual.length - lista.length;
  if (!n) return 0;
  return salvarRegistros(lista) === false ? -1 : n;
}
export function removerDemonstracao() {
  if (demo) return 0;
  const lista = registros().filter((r) => !r.demo);
  const n = registros().length - lista.length;
  salvarRegistros(lista);
  return n;
}
/** Sessões antigas de demonstração que ficaram misturadas com as reais (versões anteriores do site). */
export const temDemonstracao = () => !demo && registros().some((r) => r.demo);

export function adicionarVarios(lista) {
  const atuais = registros().slice();
  const porDia = new Map();
  atuais.forEach((r) => porDia.set(r.data, (porDia.get(r.data) || 0) + r.minutos));
  const ids = new Set(atuais.map((r) => r.id));
  let n = 0;
  for (const r of lista) {
    const v = validarRegistro(r, { manterId: false });
    if (!v.ok) continue;
    while (ids.has(v.registro.id)) v.registro.id = novoId();
    ids.add(v.registro.id);
    const t = (porDia.get(v.registro.data) || 0) + v.registro.minutos;
    if (t > MAX_DIA_MIN) continue;
    porDia.set(v.registro.data, t); atuais.push(v.registro); n++;
  }
  [...new Set(lista.map((r) => nomeMateria(r.materia)).filter(Boolean))].forEach((m) => garantirMateria(m, true));
  return salvarRegistros(atuais) ? n : -1;
}

/* ---------- Matérias ---------- */
export function materias() {
  const l = ler(CH.materias, null);
  const base = Array.isArray(l) ? l : MATERIAS_PADRAO;
  const vistos = new Set(); const out = [];
  for (const m of base) {
    if (!m || typeof m !== 'object') continue;
    const nome = nomeMateria(m.nome); const k = chaveMateria(nome);
    if (!nome || vistos.has(k)) continue;
    vistos.add(k);
    const meta = Number(m.metaMin);
    out.push({ nome, cor: /^#[0-9a-f]{6}$/i.test(m.cor) ? m.cor : CORES_MATERIA[out.length % CORES_MATERIA.length], metaMin: Number.isFinite(meta) && meta >= 0 && meta <= 720 ? Math.round(meta) : 0 });
    if (out.length >= MAX_MATERIAS) break;
  }
  return out;
}
export function salvarMaterias(lista) {
  gravar(CH.materias, lista.slice(0, MAX_MATERIAS).map((m) => ({ nome: nomeMateria(m.nome), cor: m.cor, metaMin: Math.max(0, Math.min(720, Math.round(Number(m.metaMin) || 0))) })).filter((m) => m.nome));
  notificar('materias');
}
export function acharMateria(nome) { const k = chaveMateria(nome); return materias().find((m) => chaveMateria(m.nome) === k) || null; }
export function garantirMateria(nome, silencioso) {
  if (demo) return; // matérias da demonstração não entram na sua lista
  const n = nomeMateria(nome);
  if (!n || acharMateria(n)) return;
  const l = materias();
  if (l.length >= MAX_MATERIAS) return;
  l.push({ nome: n, cor: corLivre(l), metaMin: 0 });
  gravar(CH.materias, l);
  if (!silencioso) notificar('materias');
}
export function corMateria(nome) {
  const m = acharMateria(nome);
  if (m) return m.cor;
  let h = 0; for (const c of String(nome)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CORES_MATERIA[h % CORES_MATERIA.length];
}

/* ---------- Metas, preferências e timer ---------- */
export function metas() {
  const m = { ...METAS_PADRAO, ...ler(CH.metas, {}) };
  const d = Number(m.diariaMin), s = Number(m.diasPorSemana);
  return { diariaMin: Number.isFinite(d) && d >= 5 && d <= 960 ? Math.round(d) : METAS_PADRAO.diariaMin, diasPorSemana: Number.isInteger(s) && s >= 1 && s <= 7 ? s : METAS_PADRAO.diasPorSemana };
}
export function salvarMetas(m) {
  const d = Number(m.diariaMin), s = Number(m.diasPorSemana ?? metas().diasPorSemana);
  if (!(d >= 5 && d <= 960)) return { ok: false, erro: 'A meta diária deve ficar entre 5 minutos e 16 horas.' };
  if (!(Number.isInteger(s) && s >= 1 && s <= 7)) return { ok: false, erro: 'Escolha de 1 a 7 dias de estudo por semana.' };
  gravar(CH.metas, { diariaMin: Math.round(d), diasPorSemana: s });
  notificar('metas');
  return { ok: true };
}
export function prefs() { return { ...PREFS_PADRAO, ...ler(CH.prefs, {}) }; }
export function salvarPrefs(parcial) {
  const p = { ...prefs(), ...parcial };
  p.nome = limparTexto(p.nome, 40);
  gravar(CH.prefs, p);
  notificar('prefs');
  return p;
}
export function configFoco() {
  const c = { ...FOCO_PADRAO, ...ler(CH.foco, {}) };
  const lim = (v, a, b, p) => (Number.isFinite(+v) && +v >= a && +v <= b ? Math.round(+v) : p);
  return { foco: lim(c.foco, 1, 180, 25), curta: lim(c.curta, 1, 60, 5), longa: lim(c.longa, 1, 90, 15), ciclos: lim(c.ciclos, 2, 12, 4), som: c.som !== false, somTipo: TIPOS_SOM.includes(c.somTipo) ? c.somTipo : 'sino', autoRegistrar: c.autoRegistrar !== false };
}
export function salvarConfigFoco(c) { gravar(CH.foco, { ...configFoco(), ...c }); notificar('foco'); }

/* ---------- Dicas marcadas como "Vou praticar" ---------- */
export function dicasPraticando() { const l = ler(CH.dicas, []); return Array.isArray(l) ? l.filter((x) => typeof x === 'string' && x.length < 40) : []; }
export function alternarDicaPraticando(id) {
  const l = dicasPraticando(); const i = l.indexOf(id);
  if (i >= 0) l.splice(i, 1); else l.push(id);
  gravar(CH.dicas, l); notificar('dicas');
  return i < 0;
}

/* ---------- Provas marcadas no calendário ---------- */
/** Lê número com vírgula ou ponto ("7,5"). '' / null → null; inválido → NaN. */
export function lerNumero(v) {
  if (v === '' || v == null) return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}
const arred = (n) => Math.round(n * 100) / 100;
/** Valida uma prova: {id, data, materia, titulo, tipo, hora, obs, nota, notaMax, peso}. Pode ser em qualquer data (inclusive futura). */
export function validarProva(p) {
  if (!p || typeof p !== 'object') return { ok: false, erros: ['Prova inválida.'] };
  const erros = [];
  if (!dataValida(p.data) || p.data < DATA_MINIMA) erros.push('Escolha o dia da prova.');
  const materia = nomeMateria(p.materia);
  const titulo = limparTexto(p.titulo, 80).replace(/\s+/g, ' ').trim();
  const hora = p.hora === '' || p.hora == null ? null : p.hora;
  if (hora !== null && !horaValida(hora)) erros.push('Horário inválido.');
  const tipo = limparTexto(p.tipo, 30).replace(/\s+/g, ' ').trim();
  let notaMax = lerNumero(p.notaMax); if (notaMax === null) notaMax = 10;
  if (!(notaMax > 0 && notaMax <= 1000)) { erros.push('O valor da prova deve ser entre 0,1 e 1000 (ex.: 10 ou 100).'); notaMax = 10; }
  const nota = lerNumero(p.nota);
  if (Number.isNaN(nota) || (nota !== null && (nota < 0 || nota > notaMax))) erros.push(`A nota deve ser um número de 0 a ${String(arred(notaMax)).replace('.', ',')}.`);
  let peso = lerNumero(p.peso); if (peso === null) peso = 1;
  if (!(peso > 0 && peso <= 100)) erros.push('O peso deve ser um número maior que 0 (ex.: 1, 2 ou 0,4).');
  if (erros.length) return { ok: false, erros };
  return { ok: true, prova: {
    id: typeof p.id === 'string' && /^[\w-]{2,40}$/.test(p.id) ? p.id : 'p' + novoId().slice(1),
    data: p.data, materia, titulo, tipo, hora: hora ? hora.slice(0, 5) : null, obs: limparTexto(p.obs, LIMITE_PROVA_TXT).trim(),
    nota: nota === null ? null : arred(nota), notaMax: arred(notaMax), peso: arred(peso), feita: p.feita === true,
  } };
}
export function provas() {
  const l = ler(CH.provas, []);
  const out = []; const ids = new Set();
  if (Array.isArray(l)) for (const p of l) { const v = validarProva(p); if (v.ok && !ids.has(v.prova.id)) { ids.add(v.prova.id); out.push(v.prova); } }
  return out.sort((a, b) => a.data.localeCompare(b.data) || (a.hora || '').localeCompare(b.hora || ''));
}
function gravarProvas(l) { const ok = gravar(CH.provas, l.slice(-MAX_PROVAS)); notificar('provas'); return ok; }
export function salvarProva(dados) {
  const v = validarProva(dados); if (!v.ok) return v;
  const l = provas(); const i = l.findIndex((x) => x.id === v.prova.id);
  const sig = assinaturaProva(v.prova);
  const igual = l.find((x) => x.id !== v.prova.id && assinaturaProva(x) === sig);
  if (igual) return { ok: false, repetida: igual, erros: [`${nomeProva(igual)} já está marcada para ${igual.data.split('-').reverse().join('/')}. Para mudar algo, use o botão Editar dela.`] };
  if (i < 0 && l.length >= MAX_PROVAS) return { ok: false, erros: [`Limite de ${MAX_PROVAS} provas. Apague provas antigas.`] };
  if (i >= 0) l[i] = v.prova; else l.push(v.prova);
  if (v.prova.materia) garantirMateria(v.prova.materia);
  if (!gravarProvas(l)) return { ok: false, erros: ['Não foi possível salvar a prova.'] };
  return { ok: true, prova: v.prova, editado: i >= 0 };
}
export function excluirProva(id) { const l = provas(); const n = l.filter((p) => p.id !== id); if (n.length !== l.length) gravarProvas(n); }
/** Mesma prova = mesmo dia, mesma matéria e mesmo tipo/nome (sem diferenciar maiúsculas e acentos). */
export const assinaturaProva = (p) => `${p.data}|${chaveMateria(p.materia || '')}|${chaveMateria(p.tipo || '')}|${chaveMateria(p.titulo || '')}`;
export const provasDoDia = (iso) => provas().filter((p) => p.data === iso);
/** Próximas provas a partir de hoje (inclui hoje). */
export const proximasProvas = (n = 5) => { const h = hojeISO(); return provas().filter((p) => p.data >= h).slice(0, n); };
export const nomeProva = (p) => p.titulo || (p.tipo ? (p.materia ? `${p.tipo} de ${p.materia}` : p.tipo) : p.materia ? `Prova de ${p.materia}` : 'Prova');
/** Escolheu "Faculdade/universidade" em Configurações: mostra semestre, notas, peso e ADO. */
/** Volume (0–100; 50 = padrão) como multiplicador do som: 50 → 1×, 100 → 2×, 0 → mudo. */
export const fatorVolume = (tipo) => { const v = +prefs()[tipo === 'timer' ? 'volTimer' : 'volAviso']; return (v >= 0 && v <= 100 ? v : 50) / 50; };
/** Quantos dias antes avisar das provas (0 = só no dia). */
export const antecedenciaAviso = () => { const v = +prefs().antecedencia; return Number.isInteger(v) && v >= 0 && v <= 60 ? v : 1; };
export const ehFaculdade = () => prefs().ensino === 'faculdade';
/** ADO: atividade extra que vale pontos a mais (não entra na média ponderada; soma no fim). */
export const ehADO = (p) => chaveMateria(p.tipo || '') === 'ado';
/** Prova substitutiva ("Sub"): não entra sozinha na média; troca a menor nota das provas (P1, P2…) ou a prova que você perdeu. */
export const ehSub = (p) => /^(sub|ps|substitutiva|prova substitutiva|prova sub)$/.test(chaveMateria(p.tipo || ''));
const ehProvaP = (p) => /^p\s?\d$/.test(chaveMateria(p.tipo || ''));
const nota10 = (p) => (p.nota / p.notaMax) * 10;
/**
 * Aplica a substitutiva de uma matéria. Devolve a lista que vale para a média (sem a Sub) e qual prova foi trocada.
 * Regra: se você perdeu uma prova (data já passou e sem nota), a Sub ocupa o lugar dela.
 * Senão, troca a menor nota entre P1, P2… (ou entre as provas, se não houver P1/P2), só se a Sub for maior.
 */
export function aplicarSub(lista) {
  const regulares = lista.filter((p) => !ehADO(p) && !ehSub(p));
  const sub = lista.filter((p) => ehSub(p) && p.nota != null).sort((a, b) => nota10(b) - nota10(a))[0];
  if (!sub) return { lista: regulares, trocada: null, sub: null };
  const cand = regulares.some(ehProvaP) ? regulares.filter(ehProvaP) : regulares;
  const perdida = cand.filter((p) => p.nota == null && p.data < sub.data).sort((a, b) => b.peso - a.peso)[0];
  let alvo = perdida;
  if (!alvo) {
    const menor = cand.filter((p) => p.nota != null).sort((a, b) => nota10(a) - nota10(b) || b.peso - a.peso)[0];
    if (menor && nota10(sub) > nota10(menor)) alvo = menor;
  }
  if (!alvo) return { lista: regulares, trocada: null, sub };
  return { lista: regulares.map((p) => (p === alvo ? { ...p, nota: nota10(sub), notaMax: 10 } : p)), trocada: alvo, sub };
}
/** A pessoa escolhe se as ADOs dão pontos na média (em muitas faculdades o professor só lança no fim do semestre). */
export const usaPontosADO = () => prefs().adoPontos === true;
export const pontosADO = (lista) => !usaPontosADO() ? 0 : lista.filter((p) => ehADO(p) && p.nota != null).reduce((s, p) => s + p.nota, 0);
/** Lança (ou apaga, com null) só a nota de uma prova. */
export function lancarNota(id, nota, notaMax) {
  const p = provas().find((x) => x.id === id); if (!p) return { ok: false, erros: ['Prova não encontrada.'] };
  return salvarProva({ ...p, nota, notaMax: notaMax == null || notaMax === '' ? p.notaMax : notaMax });
}
/** Marca (ou desmarca) uma ADO/atividade como entregue. */
export function marcarFeita(id, feita) {
  const p = provas().find((x) => x.id === id); if (!p) return { ok: false, erros: ['Atividade não encontrada.'] };
  return salvarProva({ ...p, feita: !!feita });
}

/* ---------- Semestres (faculdade) ---------- */
/** Meses em que começam o 1º e o 2º semestre (preferências; padrão fevereiro e agosto). */
export function mesesSemestre() {
  const p = prefs(); let s1 = +p.semestre1, s2 = +p.semestre2;
  if (!(s1 >= 1 && s1 <= 12 && s2 >= 1 && s2 <= 12 && s1 < s2)) ({ semestre1: s1, semestre2: s2 } = MESES_SEMESTRE_PADRAO);
  return { s1, s2 };
}
const fimMes = (a, m) => `${a}-${String(m).padStart(2, '0')}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}`;
const iniMes = (a, m) => `${a}-${String(m).padStart(2, '0')}-01`;
/** Semestre de um dia: {chave:'2026.2', ano, n, inicio, fim, rotulo}. Meses antes do 1º semestre contam no 2º do ano anterior. */
export function semestreDe(iso) {
  const { s1, s2 } = mesesSemestre();
  const a = +iso.slice(0, 4), m = +iso.slice(5, 7);
  const [ano, n] = m >= s2 ? [a, 2] : m >= s1 ? [a, 1] : [a - 1, 2];
  return semestre(ano, n);
}
export function semestre(ano, n) {
  const { s1, s2 } = mesesSemestre();
  const inicio = n === 1 ? iniMes(ano, s1) : iniMes(ano, s2);
  const fim = n === 1 ? fimMes(ano, s2 - 1) : s1 === 1 ? fimMes(ano, 12) : fimMes(ano + 1, s1 - 1);
  return { chave: `${ano}.${n}`, ano, n, inicio, fim, rotulo: `${n}º semestre de ${ano}` };
}
/** Média (0–10) das notas lançadas, ponderada pelo peso. null se nenhuma nota. */
export function mediaProvas(lista) {
  lista = aplicarSub(lista).lista;
  let s = 0, p = 0;
  for (const x of lista) if (x.nota != null && !ehADO(x)) { s += (x.nota / x.notaMax) * 10 * x.peso; p += x.peso; }
  return p ? s / p : null;
}

/** Renomeia uma matéria em tudo: lista, sessões já registradas e provas. */
export function renomearMateria(antigo, novo) {
  const n = nomeMateria(novo); if (!n) return 0;
  const k = chaveMateria(antigo);
  let mudou = 0;
  const lista = registros().map((r) => (chaveMateria(r.materia) === k ? (mudou++, { ...r, materia: n }) : r));
  if (mudou) salvarRegistros(lista);
  const pv = provas(); let mp = 0;
  pv.forEach((p) => { if (p.materia && chaveMateria(p.materia) === k) { p.materia = n; mp++; } });
  if (mp) gravarProvas(pv);
  return mudou;
}

/* ---------- Planilha ---------- */
/** Planilha CSV (Excel / Google Planilhas). Separador ";" e BOM para acentos. */
export async function exportarCSV() {
  const cab = ['Data', 'Matéria', 'Minutos', 'Horas', 'Início', 'Concentração (1-5)', 'Observações'];
  const q = (v) => { const t = v === null || v === undefined ? '' : String(v); return /[";\n\r]/.test(t) || /^[=+\-@]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const br = (iso) => iso.split('-').reverse().join('/');
  const linhas = (await registrosCompletos()).map((r) => [br(r.data), r.materia, r.minutos, (r.minutos / 60).toFixed(2).replace('.', ','), r.inicio || '', r.foco || '', r.obs].map(q).join(';'));
  return '﻿' + [cab.join(';'), ...linhas].join('\r\n');
}

/** Anotação para comparar: as longas ficam só com o começo na memória, então compara o começo. */
// Sessões antigas sem impressão comparam pelo começo + marca própria, então nunca são dadas como iguais a uma nova.
const chaveObs = (r) => { const o = (r.obs || '').trim(); return r.obsLonga ? 'L:' + (r.obsHash || 'antiga:' + o) : o.length > PREVIA_OBS ? 'L:' + impressaoTexto(o) : o; };
/** Duas sessões com todos os campos iguais. */
export const sessoesIguais = (a, b) => assinatura(a) === assinatura(b) && (a.foco || null) === (b.foco || null) && chaveObs(a) === chaveObs(b);
export const assinatura = (r) => `${r.data}|${chaveMateria(r.materia)}|${r.minutos}|${r.inicio || ''}`;

function cacheMaterias() { /* matérias são lidas direto do armazenamento */ }

/** Apaga todos os estudos e ajustes (neste aparelho; quem tem conta apaga na conta também — ver js/nuvem.js). */
export function apagarTudo() {
  if (demo) sairDemo();
  emSilencio(() => {
    Object.values(CH).forEach((c) => removerBruto(c));
    removerBruto('registros-antigos');
    if (BD.aberto()) { cacheRegistros = []; BD.gravar({ limpar: true }).catch(falhaGravar); } else cacheRegistros = null;
  });
  notificar('tudo');
}

export { lerData, lerHora };

/* ---------- Blocos do timer: limpeza automática ---------- */
/** Dias que cada bloco do timer fica guardado separado. Depois disso, os blocos do mesmo dia e matéria viram uma sessão só. */
export const DIAS_BLOCOS_TIMER = 30;
const RE_BLOCO = /^Bloco de foco \((\d+) min\) pelo timer\.$/;
const RE_JUNTADOS = /^(\d+) blocos? de foco pelo timer \(juntados depois de \d+ dias\)\.$/;
/** Quantos blocos do timer uma sessão representa (0 = não veio do timer). */
export function blocosTimer(r) {
  const o = (r && r.obs || '').trim();
  if (RE_BLOCO.test(o)) return 1;
  const m = o.match(RE_JUNTADOS);
  if (m) return +m[1];
  return /pelo timer/.test(o) ? 1 : 0;
}
export const ehDoTimer = (r) => blocosTimer(r) > 0;
const obsJuntados = (n) => `${n} ${n === 1 ? 'bloco' : 'blocos'} de foco pelo timer (juntados depois de ${DIAS_BLOCOS_TIMER} dias).`;
/** Id fixo da sessão juntada (o mesmo em todos os aparelhos, para não repetir na conta). */
const idJuntados = (data, materia, parte) => ('tj' + data.replace(/-/g, '') + impressaoTexto(chaveMateria(materia)).replace(/\./g, '_') + (parte ? '_' + parte : '')).slice(0, 40);
/**
 * Blocos do timer com mais de DIAS_BLOCOS_TIMER dias e sem anotação própria: os do mesmo dia e matéria
 * viram uma sessão só (ex.: 6 blocos de 25 min → 1 sessão de 2h30). O tempo estudado não muda; o banco fica menor.
 * Retorna quantos blocos foram juntados.
 */
export function juntarBlocosAntigos(hoje = hojeISO()) {
  if (demo) return 0;
  const limite = somarDias(hoje, -DIAS_BLOCOS_TIMER);
  const atual = registros();
  const grupos = new Map();
  for (const r of atual) {
    if (r.data >= limite || r.demo || r.foco || r.obsLonga) continue;
    const o = (r.obs || '').trim();
    if (!RE_BLOCO.test(o) && !RE_JUNTADOS.test(o)) continue;
    const k = r.data + '|' + chaveMateria(r.materia);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(r);
  }
  const tirar = new Set(), novos = [];
  let juntados = 0;
  for (const g of grupos.values()) {
    if (g.length < 2 && !(g.length === 1 && RE_BLOCO.test(g[0].obs.trim()))) continue; // já juntado
    g.sort(ordenar);
    const blocos = g.reduce((s, r) => s + blocosTimer(r), 0);
    let minutos = g.reduce((s, r) => s + r.minutos, 0);
    const inicio = g.find((r) => r.inicio)?.inicio || null;
    const { data, materia } = g[0];
    g.forEach((r) => tirar.add(r.id));
    // uma sessão tem no máximo 16 h: divide se precisar (quase nunca acontece)
    const partes = Math.ceil(minutos / MAX_SESSAO_MIN);
    for (let p = 0; p < partes; p++) {
      const min = Math.min(MAX_SESSAO_MIN, minutos); minutos -= min;
      const n = p === partes - 1 ? blocos - Math.floor(blocos / partes) * (partes - 1) : Math.floor(blocos / partes);
      novos.push({ id: idJuntados(data, materia, p), data, materia, minutos: min, inicio: p ? null : inicio, foco: null, obs: obsJuntados(Math.max(1, n)), criadoEm: g[0].criadoEm });
    }
    juntados += g.length;
  }
  if (!tirar.size) return 0;
  // a sessão juntada pode ter o mesmo id de uma das antigas: ela fica (com o valor novo)
  const novosIds = new Set(novos.map((r) => r.id));
  const lista = atual.filter((r) => !tirar.has(r.id) && !novosIds.has(r.id));
  for (const r of novos) { const v = validarRegistro(r, { manterId: true }); if (v.ok) lista.push(v.registro); }
  return salvarRegistros(lista) ? juntados : 0;
}
