/* ==========================================================
   Banco do navegador (IndexedDB) para as sessões de estudo.
   Por quê: o localStorage guarda só uns 5 MB por site. Com anotações de até
   5.000 caracteres por dia, 30 anos passariam disso. O IndexedDB aguenta
   centenas de MB e grava cada sessão separada, então salvar continua rápido
   mesmo com décadas de registros.

   Duas "gavetas":
   - sessoes: a sessão (data, matéria, tempo…) com só o começo da anotação.
     É o que fica na memória e alimenta gráficos, listas e buscas.
   - notas:   o texto completo da anotação, lido só quando alguém abre a sessão.
   Se o navegador não tiver IndexedDB, o site continua usando o localStorage.
   ========================================================== */
const NOME = 'proficiency-study';
const VERSAO = 1;
export const SESSOES = 'sessoes';
export const NOTAS = 'notas';

let db = null;
let canal = null;
const ouvintesFora = new Set();

/** Abre o banco. Resolve true se deu certo, false se o navegador não permitir. */
export function abrir() {
  if (db) return Promise.resolve(true);
  return new Promise((ok) => {
    let r;
    try { r = indexedDB.open(NOME, VERSAO); } catch { ok(false); return; }
    const t = setTimeout(() => ok(false), 8000); // navegador travado: segue sem o banco
    r.onupgradeneeded = () => {
      const b = r.result;
      if (!b.objectStoreNames.contains(SESSOES)) b.createObjectStore(SESSOES, { keyPath: 'id' });
      if (!b.objectStoreNames.contains(NOTAS)) b.createObjectStore(NOTAS);
    };
    r.onsuccess = () => {
      clearTimeout(t);
      db = r.result;
      db.onversionchange = () => { db.close(); db = null; };
      try {
        canal = new BroadcastChannel('proficiency-study');
        canal.onmessage = (e) => ouvintesFora.forEach((fn) => fn(e.data));
      } catch { canal = null; }
      ok(true);
    };
    r.onerror = r.onblocked = () => { clearTimeout(t); ok(false); };
  });
}
export const aberto = () => !!db;

function transacao(lojas, modo, fn) {
  return new Promise((ok, erro) => {
    if (!db) { erro(new Error('Banco fechado')); return; }
    let t, res;
    try { t = db.transaction(lojas, modo); res = fn(t); } catch (e) { erro(e); return; }
    t.oncomplete = () => ok(res && typeof res === 'object' && 'result' in res ? res.result : res);
    t.onerror = () => erro(t.error);
    t.onabort = () => erro(t.error || new Error('Gravação cancelada'));
  });
}

export const todasSessoes = () => transacao(SESSOES, 'readonly', (t) => t.objectStore(SESSOES).getAll());
export const lerNota = (id) => transacao(NOTAS, 'readonly', (t) => t.objectStore(NOTAS).get(id)).then((v) => (typeof v === 'string' ? v : null));
export const chavesNotas = () => transacao(NOTAS, 'readonly', (t) => t.objectStore(NOTAS).getAllKeys());

/** Todas as anotações completas (para a cópia de segurança e a planilha). */
export function todasNotas() {
  return transacao(NOTAS, 'readonly', (t) => {
    const mapa = new Map();
    t.objectStore(NOTAS).openCursor().onsuccess = (e) => { const c = e.target.result; if (c) { mapa.set(c.key, c.value); c.continue(); } };
    return mapa;
  });
}

/** Procura um texto (já normalizado) dentro das anotações completas. Devolve os ids que contêm. */
export function procurarNotas(termo, normalizar) {
  return transacao(NOTAS, 'readonly', (t) => {
    const ids = new Set();
    t.objectStore(NOTAS).openCursor().onsuccess = (e) => { const c = e.target.result; if (!c) return; if (normalizar(c.value).includes(termo)) ids.add(c.key); c.continue(); };
    return ids;
  });
}

/** Grava tudo de uma vez, numa só transação (ou tudo entra, ou nada). */
export function gravar({ por = [], tirar = [], notas = [], tirarNotas = [], limpar = false }) {
  return transacao([SESSOES, NOTAS], 'readwrite', (t) => {
    const s = t.objectStore(SESSOES), n = t.objectStore(NOTAS);
    if (limpar) { s.clear(); n.clear(); }
    tirar.forEach((id) => s.delete(id));
    tirarNotas.forEach((id) => n.delete(id));
    por.forEach((r) => s.put(r));
    notas.forEach(([id, txt]) => n.put(txt, id));
  }).then(() => { try { canal?.postMessage('mudou'); } catch { /* ignora */ } });
}

/** Avisa quando outra aba do mesmo navegador mudou os dados. */
export function aoMudarFora(fn) { ouvintesFora.add(fn); }
