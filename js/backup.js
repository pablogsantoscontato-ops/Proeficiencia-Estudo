/* Backup: baixar cópia (JSON ou planilha CSV) e ler arquivo para restaurar.
   Usado pela página Configurações e pela Lumi. Nada é alterado antes da pessoa confirmar. */
import * as A from './armazenamento.js';
import { hojeISO } from './datas.js';

/* Sem limite de tamanho para a cópia .json: arquivos grandes são lidos aos pedaços (8 MB por vez).
   A planilha .csv é lida de uma vez, então tem limite. */
export const TAMANHO_MAX_CSV = 300 * 1024 * 1024;
const PEDACO = 8 * 1024 * 1024;
const LIMITE_LEITURA_DIRETA = 40 * 1024 * 1024; // acima disso, lê aos pedaços (não monta um texto gigante)

/** Baixa um arquivo. `conteudo` pode ser texto ou uma lista de pedaços de texto (para arquivos enormes). */
export function baixar(nome, conteudo, tipo = 'application/json') {
  const blob = new Blob(Array.isArray(conteudo) ? conteudo : [conteudo], { type: tipo + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const marcarBackup = () => { try { A.salvarPrefs({ ultimoBackup: new Date().toISOString(), lembreteBackupAte: null }); } catch { /* ignora */ } };

/** Monta a cópia em pedaços: JSON normal, mas com UMA SESSÃO POR LINHA.
    Assim qualquer programa lê como JSON, e o site consegue ler aos pedaços cópias de qualquer tamanho. */
export async function pedacosBackup() {
  const { registros, ...resto } = await A.exportarBackup();
  const cab = { app: resto.app, versao: resto.versao, exportadoEm: resto.exportadoEm, formato: resto.formato,
    leitura: 'JSON com uma sessão de estudo por linha (dentro de "registros"). Pode ser aberto em qualquer editor de texto.' };
  const depois = { ...resto }; for (const k of Object.keys(cab)) delete depois[k];
  const partes = [JSON.stringify(cab).slice(0, -1) + ',\n"registros":[\n'];
  for (let i = 0; i < registros.length; i++) partes.push((i ? ',\n' : '') + JSON.stringify(registros[i]));
  partes.push('\n],\n' + JSON.stringify(depois).slice(1) + '\n');
  return partes;
}

export async function baixarBackup() {
  const nome = `proficiency-study-backup-${hojeISO()}.json`;
  baixar(nome, await pedacosBackup());
  marcarBackup();
  return nome;
}

export async function baixarCSV() {
  const nome = `proficiency-study-sessoes-${hojeISO()}.csv`;
  baixar(nome, await A.exportarCSV(), 'text/csv');
  marcarBackup();
  return nome;
}

/* ---------- Leitura tolerante (versões antigas/novas e outros formatos) ----------
   Aceita cópias de qualquer versão do site, cópias "embrulhadas", listas simples
   de sessões e nomes de campo alternativos (em português ou inglês). */
const pega = (o, nomes) => { for (const n of nomes) if (o[n] !== undefined && o[n] !== null && o[n] !== '') return o[n]; return undefined; };
/** Data em vários formatos → AAAA-MM-DD (ou o texto original, que a validação rejeita). */
export function dataFlex(t) {
  const x = String(t ?? '').trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(x);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(x);
  if (m) { const a = m[3].length === 2 ? (+m[3] > 50 ? '19' : '20') + m[3] : m[3]; return `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return x;
}
/** Duração em vários formatos → minutos. Ex.: 90 · "1h30" · "1h" · "45min" · "01:30" · "1,5" (com emHoras). */
export function duracaoFlex(t, emHoras = false) {
  if (typeof t === 'number') return Math.round(emHoras ? t * 60 : t);
  const x = String(t ?? '').trim().toLowerCase().replace(',', '.');
  let m = /^(\d+(?:\.\d+)?)\s*h(?:oras?)?\s*(?:(\d+)\s*(?:m|min|minutos?)?)?$/.exec(x);
  if (m) return Math.round(+m[1] * 60 + (+m[2] || 0));
  m = /^(\d+):(\d{2})(?::\d{2})?$/.exec(x);
  if (m) return +m[1] * 60 + +m[2];
  m = /^(\d+(?:\.\d+)?)\s*(?:m|min|minutos?)?$/.exec(x);
  if (m) return Math.round(emHoras ? +m[1] * 60 : +m[1]);
  return NaN;
}
function normalizarSessao(r) {
  if (!r || typeof r !== 'object') return r;
  if (r.data && r.materia && r.minutos !== undefined) return r; // já está no formato atual
  const horas = pega(r, ['horas', 'hours']);
  const min = pega(r, ['minutos', 'min', 'minutes', 'duracao', 'duração', 'tempo', 'duration']);
  return {
    ...r,
    data: dataFlex(pega(r, ['data', 'dia', 'date', 'day'])),
    materia: pega(r, ['materia', 'matéria', 'disciplina', 'assunto', 'subject', 'topic', 'topico', 'tópico']),
    minutos: min !== undefined ? duracaoFlex(min) : horas !== undefined ? duracaoFlex(horas, true) : undefined,
    inicio: pega(r, ['inicio', 'início', 'hora', 'start', 'horario', 'horário', 'comecou', 'começou']) ?? null,
    foco: pega(r, ['foco', 'concentracao', 'concentração', 'focus']) ?? null,
    obs: pega(r, ['obs', 'observacoes', 'observações', 'notas', 'anotacoes', 'anotações', 'notes', 'descricao', 'descrição']) ?? '',
  };
}
/** Coloca uma cópia (de qualquer versão) no formato atual. Retorna {obj, aviso}. */
export function normalizarBackup(bruto) {
  let obj = Array.isArray(bruto) ? { registros: bruto } : { ...bruto };
  if (obj.dados && typeof obj.dados === 'object' && !Array.isArray(obj.registros)) obj = { ...obj.dados, app: obj.app ?? obj.dados.app, versao: obj.versao ?? obj.dados.versao, exportadoEm: obj.exportadoEm ?? obj.dados.exportadoEm };
  if (!Array.isArray(obj.registros)) { const l = pega(obj, ['sessoes', 'sessões', 'sessions', 'estudos', 'records']); if (Array.isArray(l)) obj.registros = l; }
  if (Array.isArray(obj.registros)) obj.registros = obj.registros.map(normalizarSessao);
  const v = Number(obj.versao) || 1;
  let aviso = null;
  if (v < A.VERSAO_DADOS) obj = A.migrarObjeto(obj, v);
  else if (v > A.VERSAO_DADOS) aviso = 'Esta cópia foi feita por uma versão mais nova do site. Tudo o que for reconhecido será importado normalmente.';
  return { obj, aviso };
}
/* ---------- Leitura aos pedaços (cópias de qualquer tamanho) ----------
   Percorre o JSON sem montar um texto gigante: cada sessão da lista de sessões é lida e convertida sozinha;
   o resto do arquivo (matérias, metas, provas…) é pequeno e é lido no fim. Funciona com qualquer formatação
   (uma sessão por linha, tudo numa linha só ou com recuo), com cópias "embrulhadas" ({dados:{…}}) e listas simples. */
const CHAVES_SESSOES = new Set(['registros', 'sessoes', 'sessões', 'sessions', 'estudos', 'records']);
export async function lerJSONAosPedacos(arq, progresso) {
  const dec = new TextDecoder('utf-8');
  const resto = []; const sessoes = [];
  const pilha = []; // {tipo:'{'|'[', lista: é a lista de sessões?}
  let emTexto = false, escape = false, chave = '', guardando = false, chavePendente = null, ultimaString = null;
  let pulando = false;          // dentro da lista de sessões (fora do resto)
  let elemNivel = 0, elemTexto = ''; // sessão sendo lida (pode atravessar pedaços)
  const fimTexto = /["\\]/g;
  for (let pos = 0, primeiro = true; pos < arq.size; pos += PEDACO) {
    let t = dec.decode(await arq.slice(pos, pos + PEDACO).arrayBuffer(), { stream: pos + PEDACO < arq.size });
    if (primeiro) { t = t.replace(/^\uFEFF/, ''); primeiro = false; }
    let ini = 0, iniElem = elemNivel ? 0 : -1;
    for (let i = 0; i < t.length; i++) {
      if (emTexto) {
        // A barra do pedaço anterior "protege" este caractere: pula ele.
        if (escape) { escape = false; continue; }
        // Pula direto para a próxima aspa ou barra (rápido em anotações longas).
        fimTexto.lastIndex = i;
        const m = fimTexto.exec(t);
        if (!m) { if (guardando && chave.length < 60) chave += t.slice(i, i + 60); i = t.length; break; }
        if (guardando && chave.length < 60) chave += t.slice(i, m.index);
        i = m.index;
        if (t[i] === '\\') { if (i + 1 < t.length) i++; else escape = true; continue; } // barra: o próximo caractere faz parte do texto
        emTexto = false; if (guardando) { ultimaString = chave; guardando = false; }
        continue;
      }
      if (escape) { escape = false; continue; }
      const c = t[i];
      if (c === '"') { emTexto = true; const topo = pilha[pilha.length - 1]; guardando = !elemNivel && topo && topo.tipo === '{'; chave = ''; continue; }
      if (c === ':') { chavePendente = ultimaString; ultimaString = null; continue; }
      if (c === '{' || c === '[') {
        const topo = pilha[pilha.length - 1];
        if (topo && topo.lista && c === '{' && !elemNivel) { elemNivel = pilha.length + 1; iniElem = i; }
        const ehLista = !elemNivel && c === '[' && ((!topo) || (pilha.length <= 2 && CHAVES_SESSOES.has(String(chavePendente || '').toLowerCase())));
        pilha.push({ tipo: c, lista: ehLista });
        chavePendente = null;
        if (ehLista && !pulando) { resto.push(t.slice(ini, i + 1)); pulando = true; }
        continue;
      }
      if (c === '}' || c === ']') {
        const saiu = pilha.pop();
        if (elemNivel && pilha.length < elemNivel) {
          const txt = elemTexto + t.slice(iniElem, i + 1); elemTexto = ''; elemNivel = 0; iniElem = -1;
          try { sessoes.push(JSON.parse(txt)); } catch { sessoes.push(null); }
        }
        if (saiu && saiu.lista && pulando) { pulando = false; ini = i; }
        continue;
      }
      if (c === ',') { chavePendente = null; ultimaString = null; }
    }
    if (elemNivel && iniElem >= 0) elemTexto += t.slice(iniElem);
    if (!pulando) resto.push(t.slice(ini));
    if (progresso) { progresso(Math.min(1, (pos + PEDACO) / arq.size)); await new Promise((r) => setTimeout(r, 0)); }
  }
  if (pilha.length || emTexto) throw new Error('incompleto');
  const base = JSON.parse(resto.join(''));
  if (Array.isArray(base)) return sessoes;
  // Coloca as sessões de volta na lista certa (inclusive cópias "embrulhadas" em {dados:{…}})
  const alvo = base.dados && typeof base.dados === 'object' && !Array.isArray(base.registros) && Object.keys(base.dados).some((k) => CHAVES_SESSOES.has(k.toLowerCase())) ? base.dados : base;
  const k = Object.keys(alvo).find((x) => CHAVES_SESSOES.has(x.toLowerCase()) && Array.isArray(alvo[x]));
  if (k) alvo[k] = sessoes; else if (sessoes.length) alvo.registros = sessoes;
  return base;
}

/** Decide pelo conteúdo, não só pela extensão (arquivos renomeados ou sem extensão também funcionam). */
const pareceJSON = (t) => /^\s*[[{]/.test(t);

/** Lê e valida um arquivo de backup (.json) ou a planilha (.csv) do próprio site.
    Retorna {ok, analise} ou {ok:false, erro}. Nunca lança erro. */
export async function lerArquivo(arq, { progresso, aosPedacos } = {}) {
  try {
    if (!arq) return { ok: false, erro: 'Nenhum arquivo selecionado.' };
    if (!arq.size) return { ok: false, erro: 'O arquivo está vazio.' };
    const ext = (/\.([a-z0-9]+)$/i.exec(arq.name || '') || [])[1]?.toLowerCase() || '';
    if (ext && !['json', 'csv', 'tsv', 'txt'].includes(ext)) return { ok: false, erro: 'Formato não reconhecido. Use o arquivo .json ("Baixar cópia dos meus dados") ou uma planilha .csv.' };
    const comeco = (await arq.slice(0, 4096).text()).replace(/^\uFEFF/, '');
    if (!comeco.trim()) return { ok: false, erro: 'O arquivo está vazio.' };
    const corrompido = { ok: false, erro: 'O arquivo está corrompido ou incompleto: não foi possível ler o conteúdo. Baixe a cópia de novo no aparelho de origem.' };
    if (!pareceJSON(comeco)) {
      if (arq.size > TAMANHO_MAX_CSV) return { ok: false, erro: 'Planilha muito grande (máximo de 300 MB). Para cópias maiores use o arquivo .json, que não tem limite.' };
      return lerCSV((await arq.text()).replace(/^\uFEFF/, ''));
    }
    let obj;
    if (aosPedacos || arq.size > LIMITE_LEITURA_DIRETA) {
      try { obj = await lerJSONAosPedacos(arq, progresso); } catch { return corrompido; }
    } else {
      const texto = (await arq.text()).replace(/^\uFEFF/, '');
      try { obj = JSON.parse(texto); } catch { return corrompido; }
      if (progresso) progresso(1);
    }
    if (!obj || typeof obj !== 'object') return { ok: false, erro: 'Arquivo não reconhecido. Use uma cópia exportada pelo Proficiency Study.' };
    if (!Array.isArray(obj) && obj.app && obj.app !== A.APP && !(obj.dados && obj.dados.app === A.APP)) return { ok: false, erro: `Este arquivo é de outro aplicativo (${String(obj.app).slice(0, 30)}), não do Proficiency Study.` };
    const norm = normalizarBackup(obj); obj = norm.obj;
    if (obj.app && obj.app !== A.APP) return { ok: false, erro: `Este arquivo é de outro aplicativo (${String(obj.app).slice(0, 30)}), não do Proficiency Study.` };
    if (Array.isArray(obj.registros) && obj.registros.length && obj.registros.every((r) => r && r.dataDormir && !r.materia)) return { ok: false, erro: 'Este arquivo parece ser de um app de sono, não do Proficiency Study.' };
    const an = A.analisarBackup(obj);
    if (!an.ok) return { ok: false, erro: an.erro };
    an.formato = 'json';
    an.exportadoEm = typeof obj.exportadoEm === 'string' ? obj.exportadoEm : null;
    an.versao = obj.versao ?? null;
    an.aviso = norm.aviso;
    return { ok: true, analise: an };
  } catch (e) {
    console.error(e);
    return { ok: false, erro: 'Não foi possível ler o arquivo. Tente novamente ou use outra cópia.' };
  }
}

/* ---------- Planilha CSV ---------- */
function dividirCSV(texto, sep) {
  const linhas = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter((l) => l.some((x) => x.trim()));
}
const horaCSV = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec((t || '').trim()); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''; };
const semAcento = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function lerCSV(texto) {
  const primeira = texto.split(/\r?\n/)[0] || '';
  const conta = (c) => (primeira.match(new RegExp(c === '\t' ? '\t' : '\\' + c, 'g')) || []).length;
  const sep = ['\t', ';', ','].reduce((a, b) => (conta(b) > conta(a) ? b : a), ';');
  const linhas = dividirCSV(texto, sep);
  const cab = (linhas[0] || []).map(semAcento);
  // nomes aceitos por coluna (português e inglês); "*" no fim = começa com
  const col = (nomes) => cab.findIndex((c) => nomes.some((n) => (n.endsWith('*') ? c.startsWith(n.slice(0, -1)) : c.split(/[^a-z0-9]+/)[0] === n)));
  const iData = col(['data', 'dia', 'date', 'day']);
  const iMat = col(['materia', 'disciplina', 'assunto', 'subject', 'topico', 'topic']);
  const iMin = col(['minutos', 'min', 'minutes', 'duracao', 'tempo', 'duration']);
  const iHoras = iMin < 0 ? col(['horas', 'hours']) : -1;
  const iIni = col(['inicio', 'hora', 'horario', 'start', 'comecou']), iFoco = col(['concentracao*', 'foco', 'focus']), iObs = col(['observ*', 'obs', 'notas', 'anotac*', 'notes', 'descricao', 'comentario*']);
  if (iData < 0 || iMat < 0 || (iMin < 0 && iHoras < 0)) {
    return { ok: false, erro: 'Não encontrei as colunas da planilha. Ela precisa ter, na primeira linha, colunas de data (Data/Dia), matéria (Matéria/Disciplina) e tempo (Minutos/Duração ou Horas).' };
  }
  if (linhas.length > 200001) return { ok: false, erro: 'A planilha tem linhas demais para ser lida com segurança.' };
  const regs = linhas.slice(1).map((l) => ({
    data: dataFlex(l[iData]), materia: l[iMat], minutos: iMin >= 0 ? duracaoFlex(l[iMin]) : duracaoFlex(l[iHoras], true),
    inicio: iIni >= 0 ? horaCSV(l[iIni]) || null : null, foco: iFoco >= 0 && String(l[iFoco] || '').trim() ? l[iFoco].trim() : null,
    obs: iObs >= 0 ? l[iObs] || '' : '',
  }));
  const an = A.analisarBackup({ registros: regs });
  if (!an.ok) return an;
  an.formato = 'csv'; an.exportadoEm = null; an.versao = null;
  an.metas = undefined; an.prefs = undefined; an.dicas = undefined; an.chat = undefined; an.materias = undefined; an.foco = undefined;
  // A planilha não traz IDs: reaproveita o ID de uma sessão idêntica já existente para não duplicar.
  // Cada ID existente é usado uma vez só: duas sessões idênticas na planilha não podem ganhar o mesmo ID.
  const porSig = new Map();
  A.registros().forEach((r) => { const k = A.assinatura(r); if (!porSig.has(k)) porSig.set(k, []); porSig.get(k).push(r.id); });
  an.validos.forEach((r) => { const ids = porSig.get(A.assinatura(r)); if (ids && ids.length) r.id = ids.shift(); });
  return { ok: true, analise: an };
}

/* ---------- Prévia detalhada ---------- */
const CAMPOS = ['data', 'materia', 'minutos', 'inicio', 'foco', 'obs'];
// Anotações longas ficam só com o começo na memória: para elas compara pela "impressão digital" do texto inteiro.
const igual = (a, b) => (a.obsLonga || b.obsLonga ? A.sessoesIguais(a, b) : CAMPOS.every((k) => String(a[k] ?? '') === String(b[k] ?? '')));

/** Compara o arquivo com o que já está no navegador. */
export function detalharImportacao(an) {
  const atuais = A.registros();
  const porId = new Map(atuais.map((r) => [r.id, r]));
  const sigs = new Set(atuais.map(A.assinatura));
  const novas = [], iguais = [], diferentes = [];
  an.validos.forEach((r) => {
    const ex = porId.get(r.id);
    if (ex) { if (igual(r, ex)) iguais.push(r); else diferentes.push({ arquivo: r, atual: ex }); }
    else if (sigs.has(A.assinatura(r))) iguais.push(r);
    else novas.push(r);
  });
  const datas = an.validos.map((r) => r.data).sort();
  const total = an.validos.reduce((s, r) => s + r.minutos, 0);
  const dias = new Set(an.validos.map((r) => r.data)).size;
  const mats = new Map(); an.validos.forEach((r) => mats.set(r.materia, (mats.get(r.materia) || 0) + r.minutos));
  const top = [...mats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n);
  const idsArq = new Set(an.validos.map((r) => r.id));
  const sigsArq = new Set(an.validos.map(A.assinatura));
  const soEmAtual = atuais.filter((r) => !idsArq.has(r.id) && !sigsArq.has(A.assinatura(r))).length;
  return {
    total: an.validos.length, minutos: total, dias, materias: mats.size, top,
    novas, iguais, diferentes, soEmAtual, demo: an.validos.filter((r) => r.demo).length,
    inicio: datas[0] || null, fim: datas[datas.length - 1] || null, atuais: atuais.length,
  };
}

/** Resumo do que existe no backup, para mostrar antes de restaurar (usado pela Lumi). */
export function resumoBackup(an) {
  const itens = [`${an.validos.length} ${an.validos.length === 1 ? 'sessão de estudo' : 'sessões de estudo'}`];
  if (Array.isArray(an.materias) && an.materias.length) itens.push(`${an.materias.length} ${an.materias.length === 1 ? 'matéria' : 'matérias'}`);
  if (an.metas) itens.push('metas');
  if (an.prefs) itens.push('preferências');
  if (Array.isArray(an.dicas) && an.dicas.length) itens.push(`${an.dicas.length} ${an.dicas.length === 1 ? 'técnica' : 'técnicas'} em prática`);
  if (an.chat && Array.isArray(an.chat.mensagens) && an.chat.mensagens.length) itens.push('conversa com a Lumi');
  return itens;
}
