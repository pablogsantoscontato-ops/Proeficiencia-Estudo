/* ==========================================================
   Armazenamento local (localStorage com prefixo próprio).
   Tudo que entra passa por validação: dados estranhos são descartados,
   nunca quebram o site.
   ========================================================== */
import { lerData, lerHora, dataValida, horaValida, hojeISO, somarDias } from './datas.js';

export const PREFIXO = 'proficiency:';
export const APP = 'Proficiency Study';
export const VERSAO_DADOS = 1;
const CH = { registros: 'registros', metas: 'metas', prefs: 'prefs', chat: 'chat', dicas: 'dicas', materias: 'materias', foco: 'foco' };

export const LIMITE_OBS = 1000;
export const LIMITE_MATERIA = 40;
export const MAX_SESSAO_MIN = 16 * 60;
export const MAX_DIA_MIN = 24 * 60;
export const MAX_MATERIAS = 40;
export const DATA_MINIMA = '1950-01-01';

export const METAS_PADRAO = { diariaMin: 120, diasPorSemana: 5 };
export const PREFS_PADRAO = { nome: '', tema: 'escuro', animacoes: 'normais', mascote: true, boasVindas: false, ultimoBackup: null, lembreteBackupAte: null };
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
function gravar(chave, valor) {
  try { localStorage.setItem(PREFIXO + chave, JSON.stringify(valor)); return true; }
  catch (e) { console.warn('Falha ao salvar', chave, e); return false; }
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
export function armazenamentoDisponivel() {
  try { const k = PREFIXO + '__teste'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch { return false; }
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
const chaveMateria = (t) => nomeMateria(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/* ---------- Registros (sessões de estudo) ---------- */
const ordenar = (a, b) => a.data.localeCompare(b.data) || (a.inicio || '').localeCompare(b.inicio || '') || a.id.localeCompare(b.id);
export function registros() {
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
function salvarRegistros(lista) {
  // garantia final: nunca gravar duas sessões com o mesmo ID
  const ids = new Set();
  lista.forEach((r) => { while (ids.has(r.id)) r.id = novoId(); ids.add(r.id); });
  lista.sort(ordenar);
  const ok = gravar(CH.registros, lista);
  if (ok) cacheRegistros = lista; else cacheRegistros = null;
  notificar('registros');
  return ok;
}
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
  const lista = registros().filter((r) => !r.demo);
  const n = registros().length - lista.length;
  salvarRegistros(lista);
  return n;
}
export const temDemonstracao = () => registros().some((r) => r.demo);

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

/* ---------- Backup ---------- */
export function exportarBackup() {
  let chat = null;
  try { chat = JSON.parse(lerBruto(CH.chat) || 'null'); } catch { chat = null; }
  return {
    app: APP, versao: VERSAO_DADOS, exportadoEm: new Date().toISOString(),
    formato: 'Cópia do Proficiency Study. Para restaurar: Configurações → Restaurar uma cópia.',
    registros: registros(), materias: materias(), metas: metas(), prefs: prefs(), foco: configFoco(), dicas: dicasPraticando(),
    chat: chat && Array.isArray(chat.mensagens) ? { mensagens: chat.mensagens } : null,
  };
}

/** Planilha CSV (Excel / Google Planilhas). Separador ";" e BOM para acentos. */
export function exportarCSV() {
  const cab = ['Data', 'Matéria', 'Minutos', 'Horas', 'Início', 'Concentração (1-5)', 'Observações'];
  const q = (v) => { const t = v === null || v === undefined ? '' : String(v); return /[";\n\r]/.test(t) || /^[=+\-@]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const br = (iso) => iso.split('-').reverse().join('/');
  const linhas = registros().map((r) => [br(r.data), r.materia, r.minutos, (r.minutos / 60).toFixed(2).replace('.', ','), r.inicio || '', r.foco || '', r.obs].map(q).join(';'));
  return '﻿' + [cab.join(';'), ...linhas].join('\r\n');
}

/** Valida um backup e retorna um relatório. */
export function analisarBackup(obj) {
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.registros)) {
    return { ok: false, erro: 'Arquivo não reconhecido. Use uma cópia exportada pelo Proficiency Study.' };
  }
  if (obj.registros.length > 200000) return { ok: false, erro: 'O arquivo tem registros demais para ser lido com segurança.' };
  const validos = [], rejeitados = [];
  const ids = new Set(); const porDia = new Map();
  obj.registros.forEach((r, i) => {
    const v = validarRegistro(r, { manterId: true });
    if (!v.ok) { rejeitados.push({ linha: i + 1, data: r && typeof r.data === 'string' ? r.data.slice(0, 12) : '', motivo: v.erros[0] }); return; }
    if (ids.has(v.registro.id)) v.registro.id = novoId() + i;
    const t = (porDia.get(v.registro.data) || 0) + v.registro.minutos;
    if (t > MAX_DIA_MIN) { rejeitados.push({ linha: i + 1, data: v.registro.data, motivo: 'O dia passaria de 24 horas de estudo.' }); return; }
    porDia.set(v.registro.data, t); ids.add(v.registro.id); validos.push(v.registro);
  });
  return { ok: true, validos, rejeitados, metas: obj.metas, prefs: obj.prefs, dicas: obj.dicas, chat: obj.chat, materias: obj.materias, foco: obj.foco };
}

/** Assinatura de uma sessão para comparar arquivo x dados atuais. */
export const assinatura = (r) => `${r.data}|${chaveMateria(r.materia)}|${r.minutos}|${r.inicio || ''}`;

export function aplicarBackup(analise, modo = 'mesclar') {
  let lista;
  if (modo === 'substituir') lista = analise.validos.slice();
  else {
    lista = registros().slice();
    const porId = new Map(lista.map((r, i) => [r.id, i]));
    const sigs = new Set(lista.map(assinatura));
    const porDia = new Map(); lista.forEach((r) => porDia.set(r.data, (porDia.get(r.data) || 0) + r.minutos));
    for (const r of analise.validos) {
      if (porId.has(r.id)) { const i = porId.get(r.id); porDia.set(r.data, (porDia.get(r.data) || 0) - lista[i].minutos); lista[i] = r; porDia.set(r.data, (porDia.get(r.data) || 0) + r.minutos); continue; }
      if (sigs.has(assinatura(r))) continue;
      const t = (porDia.get(r.data) || 0) + r.minutos;
      if (t > MAX_DIA_MIN) continue;
      porDia.set(r.data, t); lista.push(r); sigs.add(assinatura(r));
    }
  }
  if (Array.isArray(analise.materias)) {
    const atuais = modo === 'substituir' ? [] : materias();
    const k = new Set(atuais.map((m) => chaveMateria(m.nome)));
    analise.materias.forEach((m) => { if (m && !k.has(chaveMateria(m.nome))) { atuais.push(m); k.add(chaveMateria(m.nome)); } });
    gravar(CH.materias, atuais); cacheMaterias();
  }
  if (analise.metas && typeof analise.metas === 'object') salvarMetas({ ...metas(), ...analise.metas });
  if (analise.foco && typeof analise.foco === 'object') salvarConfigFoco(analise.foco);
  if (analise.prefs && typeof analise.prefs === 'object') {
    const p = analise.prefs, novo = {};
    if (typeof p.nome === 'string') novo.nome = limparTexto(p.nome, 40);
    if (['escuro', 'claro', 'sistema'].includes(p.tema)) novo.tema = p.tema;
    if (['normais', 'reduzidas', 'desligadas'].includes(p.animacoes)) novo.animacoes = p.animacoes;
    if (typeof p.mascote === 'boolean') novo.mascote = p.mascote;
    gravar(CH.prefs, { ...prefs(), ...novo, boasVindas: true });
  }
  if (Array.isArray(analise.dicas)) {
    const set = new Set(modo === 'substituir' ? [] : dicasPraticando());
    analise.dicas.filter((x) => typeof x === 'string' && x.length < 40).forEach((x) => set.add(x));
    gravar(CH.dicas, [...set]);
  }
  if (analise.chat && Array.isArray(analise.chat.mensagens)) {
    let atual = null;
    try { atual = JSON.parse(lerBruto(CH.chat) || 'null'); } catch { atual = null; }
    const vazio = !atual || !Array.isArray(atual.mensagens) || !atual.mensagens.length;
    if (modo === 'substituir' || vazio) {
      const msgs = analise.chat.mensagens.filter((m) => m && typeof m.texto === 'string' && (m.de === 'user' || m.de === 'bot'))
        .slice(-100).map((m) => ({ id: String(m.id || '').slice(0, 30) || 'm' + Math.random().toString(36).slice(2), de: m.de, texto: m.texto.slice(0, 800), t: Number(m.t) || Date.now() }));
      gravar(CH.chat, { mensagens: msgs, pendente: null });
    }
  }
  [...new Set(lista.map((r) => r.materia))].forEach((m) => garantirMateria(m, true));
  const ok = salvarRegistros(lista);
  notificar('tudo');
  return ok;
}
function cacheMaterias() { /* matérias são lidas direto do armazenamento */ }

export function apagarTudo() {
  Object.values(CH).forEach((c) => removerBruto(c));
  cacheRegistros = null;
  notificar('tudo');
}

export function usoArmazenamento() {
  let bytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIXO)) bytes += (k.length + (localStorage.getItem(k) || '').length) * 2;
    }
  } catch { /* ignora */ }
  return bytes;
}

export { lerData, lerHora };
