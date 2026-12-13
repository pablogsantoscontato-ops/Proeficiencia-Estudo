/* ==========================================================
   Ações da Lumi: além de responder, ela faz coisas.
   Ações que mudam dados pedem confirmação e oferecem "Desfazer";
   as que só mudam a tela (navegar, tema, nome, timer) são feitas na hora.
   ========================================================== */
import * as D from '../datas.js';
import * as C from '../calculos.js';
import { interpretarEstudo, corrigir, montarSessoes, rotuloHorario } from './frases.js';
import { metas, salvarMetas, registros, excluirRegistro, salvarRegistro, prefs, salvarPrefs, materias, salvarMaterias, acharMateria, nomeMateria, corLivre, MAX_SESSAO_MIN } from '../armazenamento.js';

export const PAGINAS_CHAT = [
  { id: 'dashboard', nome: 'Painel', termos: ['painel', 'inicio', 'dashboard', 'pagina inicial', 'home'] },
  { id: 'registrar', nome: 'Registrar estudo', termos: ['registrar', 'registro', 'formulario', 'historico', 'sessoes'] },
  { id: 'estatisticas', nome: 'Estatísticas', termos: ['estatistica', 'grafico', 'numeros'] },
  { id: 'calendario', nome: 'Calendário', termos: ['calendario'] },
  { id: 'provas', nome: 'Provas e notas', termos: ['prova', 'notas', 'semestre', 'faculdade'] },
  { id: 'metas', nome: 'Metas e matérias', termos: ['meta', 'materia', 'progresso'] },
  { id: 'foco', nome: 'Timer de foco', termos: ['timer', 'foco', 'pomodoro', 'cronometro'] },
  { id: 'perguntas', nome: 'Perguntas (FAQ)', termos: ['faq', 'pergunta', 'duvida'] },
  { id: 'dicas', nome: 'Técnicas de estudo', termos: ['dica', 'tecnica'] },
  { id: 'ajuda', nome: 'Ajuda', termos: ['ajuda', 'tutorial', 'manual'] },
  { id: 'sobre', nome: 'Sobre', termos: ['sobre', 'credito'] },
  { id: 'config', nome: 'Configurações', termos: ['config', 'ajuste', 'preferencia'] },
  { id: 'conta', nome: 'Minha conta', termos: ['conta', 'login', 'entrar', 'cadastro'] },
];

const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50 };
const sem = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** "2h", "1h30", "1 hora e meia", "45 min", "meia hora", "2.5 horas" → minutos (ou null). */
export function lerDuracao(n) {
  let t = ' ' + n.replace(/\b(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|quarenta|cinquenta)\s+(?=(hora|horas|h|minuto|minutos|min)\b)/g, (_, w) => NUM[w] + ' ') + ' ';
  if (/\bmeia hora\b/.test(t) && !/\d\s*(h|hora)/.test(t)) return 30;
  let m = /(\d{1,2}(?:\.\d{1,2})?)\s*(?:h|hr|hrs|hs|hora|horas)\b\s*(?:e\s*)?(meia|\d{1,2})?\s*(?:m|min|mins|minutos?)?/.exec(t);
  if (m) {
    const h = parseFloat(m[1]);
    const extra = m[2] === 'meia' ? 30 : m[2] ? +m[2] : 0;
    if (/e meia/.test(t.slice(m.index, m.index + m[0].length + 8)) && !m[2]) return Math.round(h * 60 + 30);
    return Math.round(h * 60 + extra);
  }
  m = /(\d{1,2})h(\d{2})/.exec(t);
  if (m) return +m[1] * 60 + +m[2];
  m = /(\d{1,4})\s*(?:m|min|mins|minuto|minutos)\b/.exec(t);
  if (m) return +m[1];
  return null;
}

/** hoje / ontem / anteontem / dd/mm(/aaaa). Padrão: hoje. */
export function lerDia(n) {
  const hoje = D.hojeISO();
  if (/\banteontem\b/.test(n)) return D.somarDias(hoje, -2);
  if (/\bontem\b/.test(n)) return D.somarDias(hoje, -1);
  const m = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(n);
  if (m) return D.brParaISO(m[0]);
  return hoje;
}

/** Procura uma matéria cadastrada no texto (a de nome mais longo ganha). */
export function acharMateriaNoTexto(n) {
  const lista = materias().map((m) => ({ ...m, k: sem(m.nome) })).sort((a, b) => b.k.length - a.k.length);
  const pad = ' ' + n + ' ';
  const achou = lista.find((m) => pad.includes(' ' + m.k + ' ') || (m.k.length >= 5 && pad.includes(' ' + m.k.slice(0, -1))));
  if (achou) return achou.nome;
  // nomes de matéria vindos dos registros (ex.: matéria removida da lista)
  const nomes = [...new Set(registros().map((r) => r.materia))].map((nome) => ({ nome, k: sem(nome) })).sort((a, b) => b.k.length - a.k.length);
  return (nomes.find((x) => pad.includes(' ' + x.k + ' ')) || {}).nome || null;
}

const titulo = (t) => t.replace(/(^|\s)(\p{L})/gu, (_, a, c) => a + c.toUpperCase());

/** Matérias que a Lumi conhece: as cadastradas e as que já aparecem nos registros. */
export function nomesMaterias() {
  const vistos = new Set(); const nomes = [];
  const add = (nome) => { const k = sem(nome || ''); if (k && !vistos.has(k)) { vistos.add(k); nomes.push(nome); } };
  materias().forEach((m) => add(m.nome));
  registros().forEach((r) => add(r.materia));
  return nomes;
}
export const opcoesFrase = () => ({ materias: nomesMaterias(), agora: D.agora() });

/** Correção do que a Lumi entendeu ("foram 3h", "era matemática"). */
export function corrigirRegistro(est, texto, pediu = false) {
  const r = corrigir(est, texto, { ...opcoesFrase(), pediu });
  return r ? { tipo: 'registrar', est: r } : null;
}

const quandoTxt = (iso) => {
  const hoje = D.hojeISO();
  const curta = D.fmtDataCurta(iso);
  if (iso === hoje) return `hoje (${curta})`;
  if (iso === D.somarDias(hoje, -1)) return `ontem (${curta})`;
  if (D.diferencaDias(iso, hoje) < 7) return `${D.DIAS_SEMANA[D.diaSemana(iso)]} (${curta})`;
  return D.fmtData(iso);
};
/** Frases que a Lumi entende (aparecem em "O que ela sabe fazer?", na tela vazia e quando ela não entende). */
/* Frases-modelo. [x] = parte que a pessoa troca; [@x] = matéria (vira uma das matérias dela). */
const MODELOS_BASE = [
  'Fiz [@Matemática] em [2h] [hoje]',
  'Estudei [@Matemática] das [17:00] às [20:00] [hoje]',
  'Estudei [1h30] de [@Física] [ontem]',
  'Estudei [@História] [ontem] das [23:00] às [04:00]',
  'Estudei [1h] de [@Inglês] e [30min] de [@Física]',
  'Estudei [45min] de [@Português] em [DATA]',
];
/** Modelos prontos: {texto, partes}. As partes são os trechos que a pessoa troca, na ordem. */
export function modelos() {
  let nomes = [];
  try { nomes = nomesMaterias(); } catch { /* sem armazenamento (testes) */ }
  const data = D.fmtData(D.somarDias(D.hojeISO(), -3));
  return MODELOS_BASE.map((tpl, k) => {
    let n = 0;
    const partes = [];
    const texto = tpl.replace(/\[(@?)([^\]]+)\]/g, (_, mat, x) => {
      let v = x === 'DATA' ? data : x;
      if (mat && nomes.length) v = nomes[(k + n++) % nomes.length];
      partes.push(v);
      return v;
    });
    return { texto, partes };
  });
}
/** Só as frases, para listar como exemplo. */
export const repertorio = () => modelos().map((m) => m.texto);
export const botaoModelo = (m) => ({ rotulo: m.texto, tipo: 'modelo', valor: m });
const EX_REGISTRO = 'Tente assim: "estudei das 17 às 20 hoje matemática" ou "geografia 2h ontem".';
const agoraTxt = () => D.agora().hora;
/** Erro com o que falta e um exemplo que funciona. */
function explicarErro(erro) {
  if (/ainda não chegou/.test(erro)) return { texto: `${erro.replace(' Registre só o que já estudou.', '')} Agora são ${agoraTxt()}. Diga um horário que já passou ou outro dia, ex.: "estudei ontem das 17 às 20 de história".` };
  if (/data|dia \d/i.test(erro)) return { texto: `Não entendi a data. Digite DD/MM/AAAA, ex.: ${D.fmtData(D.somarDias(D.hojeISO(), -1))}, ou escreva "hoje", "ontem" ou "sexta".` };
  if (/16 horas|1 minuto/.test(erro)) return { texto: `${erro} Ex.: "estudei 2h de inglês" ou "das 14h às 16h".` };
  if (/mesmo horário/.test(erro)) return { texto: `${erro} Ex.: "das 14h às 16h".` };
  return { texto: `${erro} ${EX_REGISTRO}` };
}

/** Monta o "É isso?" de um registro (ou a pergunta do que faltou). */
function prepararRegistro(est) {
  if (est.erro) return explicarErro(est.erro);
  const comErro = est.itens.find((i) => i.erro);
  if (comErro) return explicarErro(comErro.erro);
  if (est.faltaMateria) {
    const it = est.itens.find((i) => !i.materia && !i.nova);
    const tempo = it.minutos ? h(it.minutos) : it.opcoes ? rotuloHorario(it.opcoes[0]) : '';
    const opcoes = it.varias && it.varias.length ? it.varias : materias().slice(0, 4).map((m) => m.nome);
    return {
      texto: it.varias ? `Foi ${it.varias.join(' ou ')}? Diga uma matéria por vez, ou separe: "1h de inglês e 1h de matemática".` : `Entendi ${tempo || 'o estudo'}. De qual matéria?`,
      botoes: [...opcoes.map((nome) => ({ rotulo: nome, tipo: 'completar', valor: { texto: nome, est } })), BOTAO_NOVA(est)],
      completar: est,
    };
  }
  if (est.faltaTempo) {
    const it = est.itens.find((i) => !i.minutos && !i.opcoes);
    const mat = it.materia || it.nova;
    return {
      texto: `Beleza, ${mat}${it.nova ? ' (matéria nova, vou adicionar)' : ''}${it.dia && it.dia.explicita ? '' : est.dia.explicita ? ' ' + quandoTxt(est.dia.data).replace(/ \(.*\)$/, '') : ''}. Me fala a hora que você estudou, ou de que hora até que horas. Ex.: "2h", "das 15h às 18h" ou "desde as 15h".`,
      botoes: ['30 min', '1h', '1h30', '2h'].map((x) => ({ rotulo: x, tipo: 'completar', valor: { texto: x, est } })),
      completar: est,
    };
  }
  if (est.faltaData) return perguntaCampo('data', est, `Não entendi qual dia foi "${est.dia.duvida}".`);
  const sessoes = montarSessoes(est, 0);
  const hoje = D.hojeISO();
  if (sessoes.some((x) => !D.dataValida(x.data))) return { texto: `Não entendi a data. ${EX_REGISTRO}` };
  if (sessoes.some((x) => x.data > hoje)) return { texto: 'Essa data ainda não chegou. Registre só o que já estudou.' };
  if (sessoes.some((x) => x.minutos < 1 || x.minutos > MAX_SESSAO_MIN)) return { texto: 'Uma sessão precisa ter entre 1 minuto e 16 horas.' };
  const porDia = new Map();
  sessoes.forEach((x) => porDia.set(x.data, (porDia.get(x.data) || 0) + x.minutos));
  for (const [d, min] of porDia) {
    const ja = C.minutosDoDia(d);
    if (ja + min > 1440) return { texto: `${D.fmtData(d)} já tem ${h(ja)} registrados. Com mais ${h(min)} passaria de 24 horas.` };
  }
  const linhas = ['Entendi assim:'];
  est.itens.forEach((it) => {
    const nome = it.materia || montarSessoes({ ...est, itens: [it] })[0].materia;
    const tempo = it.opcoes
      ? (it.minutosDentro ? `${h(it.minutosDentro)}, começando às ${rotuloHorario(it.opcoes[0]).slice(4, 9)} (você disse ${rotuloHorario(it.opcoes[0])})` : `${h(it.opcoes[0].dur)}, ${rotuloHorario(it.opcoes[0])}`)
      : h(it.minutos);
    const extra = it.nova ? ` (matéria nova: vou adicionar ${nome} às suas matérias)` : it.escrita ? ` (você escreveu "${it.escrita}")` : '';
    const diaItem = est.itens.length > 1 && it.dia && it.dia.data !== est.dia.data ? `, ${quandoTxt(it.dia.data)}` : '';
    linhas.push(`• ${nome}: ${tempo}${diaItem}${extra}`);
  });
  const dias = [...porDia.keys()].sort();
  const ajustado = est.dia.ajustado || est.itens.some((i) => i.dia && i.dia.ajustado);
  const diaAj = [est.dia, ...est.itens.map((i) => i.dia)].find((d) => d && d.ajustado);
  const avisoAj = !ajustado ? '' : diaAj && diaAj.dito && diaAj.dito !== D.hojeISO()
    ? `Esse horário ainda não terminou, então considerei a noite de ${D.fmtDataCurta(diaAj.data)} para ${D.fmtDataCurta(diaAj.dito)}.`
    : 'Esse horário de hoje ainda não chegou, então considerei ontem.';
  if (dias.length === 1) linhas.push(`• Quando: ${quandoTxt(dias[0])}${avisoAj ? '. ' + avisoAj : ''}`);
  else if (est.itens.length === 1) {
    const fimDe = (x) => D.paraHora(D.lerHora(x.inicio || '00:00') + x.minutos).replace(/^00:00$/, '24:00');
    linhas.push(`• O dia vai de 00h a 00h, então vira ${sessoes.length} sessões:`);
    sessoes.forEach((x) => linhas.push(`   ${quandoTxt(x.data)}: ${x.inicio ? `das ${x.inicio} às ${fimDe(x)}` : h(x.minutos)}`));
  }
  if (avisoAj && dias.length > 1) linhas.push(`• ${avisoAj}`);
  const itCurso = est.itens.find((i) => i.emCurso && i.opcoes);
  if (itCurso) {
    const agora = D.deMinutosAbs(itCurso.emCurso.fimAbs);
    const fim = D.deMinutosAbs(itCurso.opcoes[0].fimAbs);
    linhas.push(`• Atenção: agora são ${agora.hora}. O trecho de ${agora.hora} às ${fim.hora}${fim.data !== agora.data ? ' de ' + D.fmtDataCurta(fim.data) : ''} ainda não chegou.`);
  }
  if (est.obs) linhas.push(`• Anotação: "${est.obs}"`);
  linhas.push('É isso?');
  const extras = [];
  const it0 = est.itens.length === 1 ? est.itens[0] : null;
  if (it0 && it0.opcoes && it0.minutosDentro) {
    // "17 às 20 por 2h": foram 2h ou o intervalo inteiro?
    extras.push({ rotulo: `Não, foram ${h(it0.opcoes[0].dur)} (${rotuloHorario(it0.opcoes[0]).replace(/ \(.*\)$/, '')})`, tipo: 'exec', valor: { acao: 'confirmarAlternativa', dados: { est: { ...est, itens: [{ ...it0, minutosDentro: null, opcoes: [it0.opcoes[0]] }] } } } });
  }
  if (it0 && it0.emCurso) {
    const op = it0.opcoes[0];
    const fimAg = it0.emCurso.fimAbs;
    const semCurso = { ...it0, emCurso: null, minutosDentro: null };
    if (fimAg - op.inicioAbs >= 1) {
      const ateAgora = { ...op, fimAbs: fimAg, dur: fimAg - op.inicioAbs };
      extras.push({ rotulo: `Não, parei agora (até ${D.deMinutosAbs(fimAg).hora})`, tipo: 'exec', valor: { acao: 'confirmarAlternativa', dados: { est: { ...est, itens: [{ ...semCurso, opcoes: [ateAgora] }] } } } });
    }
    const ant = it0.opcoes[1];
    if (ant) {
      const a = D.deMinutosAbs(ant.inicioAbs).data, b = D.deMinutosAbs(ant.fimAbs - 1).data;
      const rot = a !== b ? `Não, foi a noite de ${D.fmtDataCurta(a)} para ${D.fmtDataCurta(b)}` : `Não, foi ${quandoTxt(a).replace(/ \(.*\)$/, '')}`;
      extras.push({ rotulo: rot, tipo: 'exec', valor: { acao: 'confirmarAlternativa', dados: { est: { ...est, itens: [{ ...semCurso, opcoes: [ant] }] } } } });
    }
  }
  if (it0 && it0.nova) extras.push({ rotulo: 'Não, era outra matéria', tipo: 'campo', valor: { campo: 'materia', est } });
  const alt = it0 && !it0.emCurso && !it0.minutosDentro && it0.opcoes && it0.opcoes[1];
  if (alt) {
    const sAlt = montarSessoes(est, 1);
    const dAlt = sAlt[0].data !== sessoes[0].data ? ` ${quandoTxt(sAlt[0].data).replace(/ \(.*\)$/, '')}` : '';
    extras.push({ rotulo: `Não, foi ${rotuloHorario(alt).replace(/ \(.*\)$/, '')}${dAlt}`, tipo: 'exec', valor: { acao: 'confirmarAlternativa', dados: { est: { ...est, itens: [{ ...est.itens[0], opcoes: [alt] }] } } } });
  }
  return {
    texto: linhas.join('\n'),
    confirmar: { acao: 'registrar', dados: { sessoes }, est },
    rotuloSim: 'Sim, salvar', rotuloNao: 'Não, corrigir', extras,
  };
}

const BOTAO_NOVA = (est) => ({ rotulo: 'Nenhuma delas (adicionar)', tipo: 'campo', valor: { campo: 'materiaNova', est } });

/** Pergunta só um campo (data, matéria ou tempo) para corrigir o que foi entendido. */
export function perguntaCampo(campo, est, antes = '') {
  const comp = (rotulo, texto) => ({ rotulo, tipo: 'completar', valor: { texto: texto || rotulo, est } });
  const pre = antes ? antes + ' ' : '';
  if (campo === 'data') {
    const hoje = D.hojeISO();
    const dias = [0, -1, -2].map((n) => D.somarDias(hoje, n));
    return {
      texto: `${pre}Qual dia foi? Toque abaixo ou digite no formato DD/MM/AAAA, ex.: ${D.fmtData(D.somarDias(hoje, -3))}.`,
      botoes: dias.map((d, i) => comp(['Hoje', 'Ontem', 'Anteontem'][i] + ` (${D.fmtDataCurta(d)})`, D.fmtData(d))),
      completar: est,
    };
  }
  if (campo === 'materia') {
    const atual = est.itens[0] && (est.itens[0].materia || est.itens[0].nova);
    const nomes = nomesMaterias().filter((n) => sem(n) !== sem(atual || '')).slice(0, 5);
    return { texto: `${pre}Qual matéria? Toque abaixo ou digite o nome.`, botoes: [...nomes.map((n) => comp(n)), BOTAO_NOVA(est)], completar: est };
  }
  if (campo === 'materiaNova') {
    return { texto: `${pre}Qual o nome da matéria nova? Digite abaixo, ex.: "Medicina". Eu crio e mostro antes de salvar.`, botoes: [{ rotulo: 'Cancelar', tipo: 'nao' }], completar: est };
  }
  return {
    texto: `${pre}Me fala a hora que você estudou, ou de que hora até que horas. Ex.: "2h", "das 15h às 18h".`,
    botoes: ['30 min', '1h', '1h30', '2h'].map((x) => comp(x)),
    completar: est,
  };
}

/** Detecta um comando. Retorna null se a mensagem for uma pergunta comum. */
export function detectarComando(n, original) {
  const pergunta = /\?\s*$/.test(original.trim());

  // Registrar estudo em frase livre: "estudei 2h de inglês", "das 14h às 16h de inglês ontem"
  const est = interpretarEstudo(original, opcoesFrase());
  if (est) return { tipo: 'registrar', est };
  if (!pergunta && /\b(registrar|anotar|lancar)\b.*\b(estudo|sessao)\b/.test(n)) return { tipo: 'pedirDados' };

  // Meta de uma matéria: "meta de inglês 40 min", "mudar a meta de tecnologia para 1h"
  const querPorDia = /\b(quero|pretendo|vou|preciso|devo|tenho que)\b.*\bestudar\b.*\b(por dia|todo dia|todos os dias|diariamente)\b/.test(n);
  if (!pergunta && (querPorDia || /\bmeta\b/.test(n)) && /(mudar|mude|muda|alterar|altere|trocar|definir|defina|colocar|coloca|ajustar|quero|para|pra|de)\b/.test(n)) {
    const mat = acharMateriaNoTexto(n);
    const min = lerDuracao(n) ?? (/\b(\d{1,3})\b/.test(n) && mat ? +/\b(\d{1,3})\b/.exec(n)[1] : null);
    if (mat && min !== null) {
      if (min < 0 || min > 720) return { tipo: 'erro', texto: 'A meta de uma matéria vai de 0 a 12 horas por dia.' };
      return { tipo: 'metaMateria', materia: mat, minutos: min };
    }
    if (!mat && min !== null && /(diaria|por dia|meta|geral|total)/.test(n)) {
      if (min < 5 || min > 960) return { tipo: 'erro', texto: 'A meta diária precisa ficar entre 5 minutos e 16 horas.' };
      return { tipo: 'meta', minutos: min };
    }
  }

  // Nova matéria
  const mNova = /(?:adicionar|adiciona|criar|cria|cadastrar|cadastra|nova)\s+(?:a\s+)?(?:materia|disciplina)\s+(?:de\s+|chamada\s+)?([\p{L}0-9 ]{2,40})$/u.exec(n) || /(?:adicionar|adiciona|criar|cria|cadastrar)\s+([\p{L}0-9 ]{2,40}?)\s+(?:como|nas?)\s+materias?/u.exec(n);
  if (mNova && !pergunta) return { tipo: 'novaMateria', nome: titulo(mNova[1].trim()) };

  // Apagar tudo de uma matéria: "apagar tudo de inglês", "excluir a matéria física"
  if (!pergunta && /\b(apagar|apaga|apague|excluir|exclui|exclua|deletar|deleta|delete|limpar|limpa|zerar|zera|remover|remove|remova)\b/.test(n) && !/\bultim/.test(n)) {
    const mat = acharMateriaNoTexto(n);
    if (mat) return { tipo: 'apagarMateria', materia: mat };
    // "apagar tudo de ingles" com uma matéria que não existe mais: nunca vira "apagar tudo"
    const de = /\b(?:tudo|dados|estudos|registros|sessoes|materia|disciplina)\s+(?:de|da|do|em)\s+([a-z][a-z ]{1,30})$/.exec(n);
    if (de && !/^(minha |meu |a |o )?(conta|site|aparelho|celular|computador|tudo|todas?|todos?|materias)\b/.test(de[1])) return { tipo: 'apagarMateria', materia: titulo(de[1].trim()) };
    // "apagar todas as matérias", "apagar matérias", "apagar uma matéria": pergunta se seleciona ou apaga todas
    if (/\b(materias?|disciplinas?)\b/.test(n)) return { tipo: 'escolherApagar' };
  }

  // Apagar todos os dados: "excluir todos os dados", "apagar tudo", "resetar meus dados"
  if (!pergunta && (/\b(apagar|apaga|apague|excluir|exclui|exclua|deletar|deleta|delete|limpar|limpa|zerar|zera|resetar|reseta|resete|resetar)\s+(?:(?:todos|todas|todo|toda|os|as|o|a|meus|minhas|meu|minha)\s+)*(dados|tudo|estudos|registros|sessoes|informacoes)\b/.test(n) || /^(reset|resetar|zerar tudo|comecar do zero)$/.test(n))) return { tipo: 'apagarTudo' };

  // Apagar último registro
  if (/(apagar|apaga|apague|excluir|exclui|exclua|deletar|deleta|remover|remove|remova|desfazer)\s*(?:o |a |meu |minha )?(ultimo registro|ultima sessao|ultimo estudo|ultimo|ultima)/.test(n)) return { tipo: 'apagarUltimo' };

  // Timer
  if (/(iniciar|inicia|inicie|comecar|comeca|comece|ligar|liga|bora|vamos|start|rodar)\s*(?:um |o |a |uma )?(timer|foco|pomodoro|bloco|cronometro|sessao de foco)/.test(n) || /^(foco|pomodoro)( agora)?$/.test(n)) {
    return { tipo: 'timer', materia: acharMateriaNoTexto(n) };
  }
  if (/(pausar|pausa|parar|para|pare)\s*(?:o |a )?(timer|foco|pomodoro|cronometro)/.test(n)) return { tipo: 'pausarTimer' };

  // Planilha
  if (/(exportar|exporta|baixar|baixa|gerar|quero)\s*(?:uma |um |a |o |os |minha |minhas )?(planilha|csv|excel)/.test(n)) return { tipo: 'exportar', planilha: true };
  // Conta: entrar, criar conta, salvar os dados, levar para outro aparelho
  if (/\b(login|logar|entrar na (minha )?conta|fazer login|criar (uma )?conta|cadastrar|cadastro|me cadastrar|minha conta|sair da conta)\b/.test(n)
    || /(salvar|guardar|nao perder|backup|copia|levar|passar|recuperar|restaurar)\b.*\b(dados|estudos|progresso|outro celular|outro computador|outro aparelho|celular novo|computador novo)\b/.test(n)
    || /\b(backup|copia de seguranca)\b/.test(n)) {
    return { tipo: 'ir', pagina: 'conta', texto: 'Com uma conta (grátis e opcional), seus estudos ficam salvos e aparecem em qualquer celular ou computador: é só entrar com o mesmo e-mail. Não precisa baixar cópia nem arquivo. Abrindo a página da conta…' };
  }

  // Tema
  const mTema = /(?:modo|tema|fundo)\s*(escuro|claro|noturno|branco|preto)/.exec(n) || /(escurecer|clarear|escurece|clareia)/.exec(n);
  if (mTema && !pergunta) return { tipo: 'tema', tema: /escur|noturno|preto/.test(mTema[1]) ? 'escuro' : 'claro' };

  // Nome
  const mNome = /(?:me chame de|me chama de|pode me chamar de|meu nome e|meu nome é)\s+([\p{L}][\p{L}'-]{0,29})/iu.exec(original.normalize('NFC'));
  if (mNome) return { tipo: 'nome', nome: mNome[1][0].toUpperCase() + mNome[1].slice(1) };

  // Navegar
  const mIr = /^(?:abrir|abre|abra|ir para|ir pra|ir ao|ir a|vai para|vai pra|va para|va pra|me leva (?:para|pra|ao|a)|mostrar|mostra|mostre|quero ver|ver|acessar|acessa)\s+(?:o |a |os |as |meu |minha |meus |minhas |pagina (?:de |do |da |dos |das )?)?(.+)$/.exec(n);
  if (mIr) {
    const alvo = mIr[1];
    const p = PAGINAS_CHAT.find((pg) => pg.termos.some((t) => alvo.startsWith(t) || alvo.includes(t)));
    if (p) return { tipo: 'ir', pagina: p.id, texto: `Abrindo ${p.nome}…` };
  }

  if (/o que (?:voce|vc) (?:faz|sabe fazer|pode fazer|consegue)|quais (?:sao )?(?:os )?comandos|como (?:voce|vc) (?:funciona|pode me ajudar)|^ajuda$|^menu$|^comandos$/.test(n)) return { tipo: 'capacidades' };
  return null;
}

const h = (min) => D.fmtDur(min);

/** Prepara a mensagem de confirmação (ou executa direto). */
export function prepararComando(cmd) {
  switch (cmd.tipo) {
    case 'erro': return { texto: cmd.texto };
    case 'pedirDados': return {
      texto: 'Claro! Me diga em uma frase, por exemplo: "estudei 2h de inglês", "das 14h às 16h de inglês ontem" ou "1h de matemática e 30 min de física". Ou use o formulário completo.',
      botoes: [{ rotulo: 'Abrir formulário', tipo: 'ir', valor: 'registrar?novo=1' }],
    };
    case 'registrar': return prepararRegistro(cmd.est);
    case 'meta': {
      const atual = metas().diariaMin;
      if (atual === cmd.minutos) return { texto: `Sua meta diária já é de ${h(atual)}.` };
      return { texto: `Vou mudar sua meta diária de ${h(atual)} para ${h(cmd.minutos)}. A meta da semana fica ${h(cmd.minutos * metas().diasPorSemana)}. Confirma?`, confirmar: { acao: 'meta', dados: { minutos: cmd.minutos } }, rotuloSim: 'Mudar meta', rotuloNao: 'Cancelar' };
    }
    case 'metaMateria': {
      const m = acharMateria(cmd.materia);
      const atual = m ? m.metaMin : 0;
      if (m && atual === cmd.minutos) return { texto: `A meta de ${m.nome} já é de ${h(atual)} por dia.` };
      return { texto: `Vou definir a meta de ${cmd.materia} em ${cmd.minutos ? h(cmd.minutos) + ' por dia' : 'zero (sem meta)'}${m && atual ? ` (antes: ${h(atual)})` : ''}. Confirma?`, confirmar: { acao: 'metaMateria', dados: { materia: cmd.materia, minutos: cmd.minutos } }, rotuloSim: 'Salvar meta', rotuloNao: 'Cancelar' };
    }
    case 'novaMateria': {
      const nome = nomeMateria(cmd.nome);
      if (!nome) return { texto: 'Não entendi o nome da matéria.' };
      if (acharMateria(nome)) return { texto: `${nome} já está nas suas matérias.` };
      const l = materias(); l.push({ nome, cor: corLivre(l), metaMin: 0 }); salvarMaterias(l);
      return { texto: `Adicionei ${nome} às suas matérias. Quer definir uma meta diária? Diga, por exemplo: "meta de ${nome} 30 min".`, botoes: [{ rotulo: 'Desfazer', tipo: 'exec', valor: { acao: 'removerMateria', dados: { nome } } }, { rotulo: 'Ver matérias', tipo: 'ir', valor: 'metas' }] };
    }
    case 'apagarUltimo': {
      const lista = registros().slice().sort((a, b) => (a.criadoEm || '').localeCompare(b.criadoEm || '') || a.data.localeCompare(b.data));
      if (!lista.length) return { texto: 'Você ainda não tem sessões registradas, então não há nada para apagar.' };
      const u = lista[lista.length - 1];
      return { texto: `A última sessão registrada é ${h(u.minutos)} de ${u.materia} em ${D.fmtData(u.data)}. Quer mesmo apagar?`, confirmar: { acao: 'apagar', dados: { id: u.id } }, rotuloSim: 'Apagar', rotuloNao: 'Manter' };
    }
    case 'timer': return { texto: '', timer: cmd };
    case 'pausarTimer': return { texto: '', timer: { pausar: true } };
    case 'exportar':
      if (cmd.planilha && !registros().length) return { texto: 'Ainda não há sessões registradas para montar a planilha.' };
      return {
        texto: 'Posso baixar uma planilha com todas as suas sessões (abre no Excel ou no Google Planilhas). Quer baixar agora?',
        confirmar: { acao: 'csv', dados: {} }, rotuloSim: 'Baixar', rotuloNao: 'Agora não',
      };
    case 'tema':
      salvarPrefs({ tema: cmd.tema });
      return { texto: `Pronto, ativei o modo ${cmd.tema}.`, botoes: [{ rotulo: cmd.tema === 'escuro' ? 'Voltar ao claro' : 'Voltar ao escuro', tipo: 'exec', valor: { acao: 'tema', dados: { tema: cmd.tema === 'escuro' ? 'claro' : 'escuro' } } }] };
    case 'nome': {
      const antes = prefs().nome;
      salvarPrefs({ nome: cmd.nome });
      return { texto: `Prazer, ${cmd.nome}! Vou te chamar assim daqui pra frente.`, botoes: antes ? [{ rotulo: 'Desfazer', tipo: 'exec', valor: { acao: 'nome', dados: { nome: antes } } }] : [] };
    }
    case 'ir': return { texto: cmd.texto, navegar: cmd.pagina, ancora: cmd.ancora };
    case 'capacidades': return {
      texto: 'Eu registro seus estudos do jeito que você falar, em qualquer ordem. Sempre mostro o que entendi e pergunto "É isso?" antes de salvar.\nExemplos (pode escrever do seu jeito, até sem acento):\n' + repertorio().map((f) => `• "${f}"`).join('\n') + '\nTambém respondo "estudei bem essa semana?", mudo metas ("meta de inglês 45 min") e inicio o timer ("iniciar foco de inglês").',
      botoes: modelos().slice(0, 4).map(botaoModelo),
    };
    default: return null;
  }
}

/** Executa uma ação confirmada. Retorna {texto, botoes?}. */
export async function executarAcao(acao, dados) {
  switch (acao) {
    case 'registrar': {
      const { salvarSessao } = await import('../registroRapido.js');
      const lista = Array.isArray(dados.sessoes) ? dados.sessoes : [dados];
      const salvas = [];
      for (const sx of lista) {
        const r = salvarSessao({ data: sx.data, materia: sx.materia, minutos: sx.minutos, inicio: sx.inicio || null, foco: sx.foco ?? null, obs: sx.obs || '' });
        if (!r.ok) {
          salvas.forEach((x) => excluirRegistro(x.id)); // tudo ou nada
          return { texto: 'Não salvei: ' + r.erros[0] };
        }
        salvas.push(r.registro);
      }
      const meta = C.metaDia();
      const resumo = salvas.length === 1
        ? `${h(salvas[0].minutos)} de ${salvas[0].materia} em ${D.fmtData(salvas[0].data)}${salvas[0].inicio ? ', às ' + salvas[0].inicio : ''}`
        : salvas.map((x) => `${h(x.minutos)} de ${x.materia} (${D.fmtDataCurta(x.data)})`).join(', ');
      const ultimo = salvas[salvas.length - 1].data;
      const dia = C.minutosDoDia(ultimo);
      const metaTxt = ultimo === D.hojeISO() ? (dia >= meta ? ' Meta de hoje batida!' : ` Faltam ${h(meta - dia)} para a meta de hoje.`) : '';
      return {
        texto: `Salvo! ${resumo}.${metaTxt}`,
        botoes: [{ rotulo: 'Desfazer', tipo: 'exec', valor: { acao: 'apagarVarias', dados: { ids: salvas.map((x) => x.id) } } }, { rotulo: 'Ver no Painel', tipo: 'ir', valor: 'dashboard' }],
      };
    }
    case 'apagarVarias': {
      const ids = (dados.ids || []).filter((id) => registros().some((x) => x.id === id));
      if (!ids.length) return { texto: 'Essas sessões já não existem.' };
      ids.forEach((id) => excluirRegistro(id));
      return { texto: ids.length === 1 ? 'Desfeito. A sessão foi removida.' : `Desfeito. Removi ${ids.length} sessões.` };
    }
    case 'apagar': {
      const reg = registros().find((x) => x.id === dados.id);
      if (!reg) return { texto: 'Essa sessão já não existe.' };
      excluirRegistro(dados.id);
      if (dados.silencioso) return { texto: 'Desfeito. A sessão foi removida.' };
      return { texto: `Apaguei ${h(reg.minutos)} de ${reg.materia} em ${D.fmtData(reg.data)}.`, botoes: [{ rotulo: 'Desfazer', tipo: 'exec', valor: { acao: 'restaurar', dados: reg } }] };
    }
    case 'restaurar': {
      const r = salvarRegistro(dados);
      return { texto: r.ok ? `Pronto, a sessão de ${dados.materia} em ${D.fmtData(dados.data)} voltou.` : 'Não consegui restaurar: ' + r.erros[0] };
    }
    case 'meta': {
      const atual = metas();
      const r = salvarMetas({ ...atual, diariaMin: dados.minutos });
      if (!r.ok) return { texto: r.erro };
      return { texto: `Meta diária atualizada para ${h(dados.minutos)}. Gráficos, calendário e sequências já usam o novo valor.`, botoes: [{ rotulo: 'Desfazer', tipo: 'exec', valor: { acao: 'meta', dados: { minutos: atual.diariaMin } } }] };
    }
    case 'metaMateria': {
      const l = materias();
      const i = l.findIndex((m) => sem(m.nome) === sem(dados.materia));
      const antes = i >= 0 ? l[i].metaMin : null;
      if (i >= 0) l[i].metaMin = dados.minutos; else l.push({ nome: nomeMateria(dados.materia), cor: corLivre(l), metaMin: dados.minutos });
      salvarMaterias(l);
      return { texto: `Meta de ${dados.materia}: ${dados.minutos ? h(dados.minutos) + ' por dia' : 'sem meta'}.`, botoes: antes !== null ? [{ rotulo: 'Desfazer', tipo: 'exec', valor: { acao: 'metaMateria', dados: { materia: dados.materia, minutos: antes } } }] : [] };
    }
    case 'removerMateria': {
      salvarMaterias(materias().filter((m) => sem(m.nome) !== sem(dados.nome)));
      return { texto: `Removi ${dados.nome} da lista de matérias.` };
    }
    case 'csv': {
      const { baixarPlanilha } = await import('../planilha.js');
      return { texto: `Baixei a planilha ${await baixarPlanilha()}.` };
    }
    case 'tema': salvarPrefs({ tema: dados.tema }); return { texto: `Voltei para o modo ${dados.tema}.` };
    case 'nome': salvarPrefs({ nome: dados.nome }); return { texto: `Certo, voltei a te chamar de ${dados.nome}.` };
    default: return { texto: 'Não reconheci essa ação.' };
  }
}
