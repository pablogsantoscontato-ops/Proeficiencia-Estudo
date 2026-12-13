/* ==========================================================
   Lumi, a corujinha dos estudos — motor local (sem APIs, sem servidores de IA).
   Entende a pergunta por palavras-chave + pontuação, extrai período e matéria,
   e responde DIRETO com os números reais. Só pergunta "qual delas?" quando há
   dúvida de verdade, e sempre confirma antes de mudar dados.
   ========================================================== */
import * as D from '../datas.js';
import * as C from '../calculos.js';
import { metas, registros, materias, lerBruto, gravarBruto, removerBruto, prefs } from '../armazenamento.js';
import { detectarComando, prepararComando, executarAcao, acharMateriaNoTexto, corrigirRegistro, opcoesFrase, perguntaCampo, repertorio, modelos, botaoModelo } from './acoes.js';
import { interpretarEstudo } from './frases.js';
import { acharDuvidas, duvida, duvidasDaCategoria, CATEGORIAS_DUVIDA, pareceDuvida } from './duvidas.js';

/* ---------- Limites (fáceis de ajustar) ---------- */
export const LIMITES = {
  MAX_CARACTERES: 300,
  INTERVALO_MIN_MS: 1000,
  MAX_POR_MINUTO: 20,
  MAX_HISTORICO: 100,
  MAX_NA_TELA: 50,
  MAX_BYTES_HISTORICO: 200 * 1024,
  MAX_RESPOSTA: 1100,
  ATRASO_DIGITANDO_MS: 550,
};
const CHAVE = 'chat';
export const AVISO_MEDICO = 'A Lumi funciona dentro do próprio site: lê seus registros e não manda sua conversa para nenhuma inteligência artificial externa.';

/* ---------- Estado compartilhado (página e mascote usam o mesmo) ---------- */
const estado = { mensagens: [], pendente: null, respondendo: false, envios: [] };
const assinantes = new Set();
export const getEstado = () => estado;
export function assinar(fn) { assinantes.add(fn); return () => assinantes.delete(fn); }
const avisar = (evento) => assinantes.forEach((fn) => { try { fn(evento); } catch (e) { console.error(e); } });

function carregar() {
  estado.mensagens = []; estado.pendente = null;
  try {
    const bruto = lerBruto(CHAVE);
    if (!bruto) return;
    const o = JSON.parse(bruto);
    if (Array.isArray(o.mensagens)) estado.mensagens = o.mensagens.filter((m) => m && typeof m.texto === 'string' && (m.de === 'user' || m.de === 'bot')).slice(-LIMITES.MAX_HISTORICO);
    if (o.pendente && typeof o.pendente === 'object' && ['acao', 'escolher', 'completar'].includes(o.pendente.tipo)) estado.pendente = o.pendente;
  } catch { estado.mensagens = []; }
}
carregar();
/** Relê o histórico salvo. */
export function recarregarHistorico() { carregar(); avisar('limpo'); }

/* ---------- Normalização ---------- */
export function normalizarMensagem(txt) {
  return String(txt || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/(\d)[.,](\d)/g, '$1.$2')
    .replace(/[^a-z0-9:/.\s]/g, ' ').replace(/\.(?!\d)|(?<!\d)\./g, ' ')
    .replace(/\s+/g, ' ').trim();
}

/* ---------- Catálogo de intenções ---------- */
const INTENCOES = [
  { id: 'avaliar', nome: 'Avaliar meus estudos', exemplo: 'Estudei bem essa semana?',
    frases: ['estudei bem', 'estou estudando bem', 'fui bem', 'estou indo bem', 'to indo bem', 'como estou', 'como to', 'como foi minha semana', 'como foi meu mes', 'como foi o mes', 'como foi a semana', 'estudei o suficiente', 'estudei pouco', 'estudei muito', 'avalia', 'me avalie', 'meu desempenho', 'como estao meus estudos', 'balanco', 'resumo da semana', 'resumo do mes', 'resumo'],
    palavras: ['avaliar', 'avaliacao', 'desempenho', 'rendimento', 'bem', 'suficiente', 'balanco', 'resumo'] },
  { id: 'total', nome: 'Tempo estudado', exemplo: 'Quanto estudei este mês?',
    frases: ['quanto estudei', 'quantas horas', 'quanto tempo', 'tempo de estudo', 'horas de estudo', 'total de horas', 'total estudado', 'quanto eu estudei', 'estudei quanto', 'horas estudei', 'minutos estudei'],
    palavras: ['quanto', 'horas', 'total', 'tempo', 'minutos'] },
  { id: 'materias', nome: 'Matérias', exemplo: 'Qual matéria eu mais estudei?',
    frases: ['qual materia', 'quais materias', 'materia mais', 'materia menos', 'mais estudei', 'menos estudei', 'mais estudada', 'menos estudada', 'por materia', 'cada materia', 'divisao', 'distribuicao'],
    palavras: ['materia', 'materias', 'disciplina', 'disciplinas', 'distribuicao'] },
  { id: 'sequencia', nome: 'Sequência', exemplo: 'Como está minha sequência?',
    frases: ['minha sequencia', 'dias seguidos', 'dias sem parar', 'quantos dias seguidos', 'streak', 'ofensiva', 'nao perder a sequencia'],
    palavras: ['sequencia', 'streak', 'seguidos', 'ofensiva', 'recorde'] },
  { id: 'consistencia', nome: 'Consistência', exemplo: 'Estou sendo consistente?',
    frases: ['estou sendo consistente', 'sou consistente', 'minha consistencia', 'quantos dias estudei', 'dias que estudei', 'com que frequencia', 'frequencia de estudo', 'constancia'],
    palavras: ['consistencia', 'consistente', 'constancia', 'frequencia', 'regularidade', 'regular'] },
  { id: 'meta', nome: 'Metas', exemplo: 'Quanto falta para a meta de hoje?',
    frases: ['minha meta', 'bati a meta', 'bater a meta', 'quanto falta', 'falta quanto', 'meta de hoje', 'meta da semana', 'cumpri a meta', 'atingi a meta', 'metas das materias'],
    palavras: ['meta', 'metas', 'objetivo', 'falta', 'faltam'] },
  { id: 'comparar', nome: 'Evolução', exemplo: 'Melhorei em relação à semana passada?',
    frases: ['melhorei', 'piorei', 'comparar', 'compare', 'compara', 'comparado', 'com a passada', 'com o passado', 'com a anterior', 'em relacao a', 'semana passada', 'mes passado', 'minha evolucao', 'evolui', 'estou evoluindo', 'tendencia'],
    palavras: ['evolucao', 'comparar', 'compare', 'compara', 'comparacao', 'versus', 'vs', 'melhorei', 'piorei', 'tendencia', 'progresso', 'evolui'] },
  { id: 'agora', nome: 'O que estudar agora', exemplo: 'O que devo estudar agora?',
    frases: ['o que estudar', 'o que devo estudar', 'o que eu estudo', 'qual estudar', 'por onde comeco', 'por onde comecar', 'proxima materia', 'qual a proxima', 'me sugere', 'sugestao de estudo', 'o que falta estudar'],
    palavras: ['sugere', 'sugestao', 'recomenda', 'recomendacao', 'proxima'] },
  { id: 'horario', nome: 'Melhor horário', exemplo: 'Em que horário eu mais estudo?',
    frases: ['melhor horario', 'que horas estudo', 'que horario', 'horario que mais', 'rendo mais', 'estudo mais de manha', 'estudo mais a noite', 'periodo do dia', 'qual horario'],
    palavras: ['horario', 'horarios', 'manha', 'tarde', 'noite', 'madrugada'] },
  { id: 'recordes', nome: 'Recordes', exemplo: 'Qual foi meu melhor dia?',
    frases: ['melhor dia', 'dia que mais estudei', 'maior sessao', 'meu recorde', 'melhor semana', 'melhor mes', 'mais produtivo'],
    palavras: ['recorde', 'recordes', 'melhor', 'produtivo', 'maior'] },
  { id: 'dicas', nome: 'Dicas de estudo', exemplo: 'Como me concentrar melhor?',
    frases: ['como estudar', 'estudar melhor', 'me concentrar', 'concentracao', 'perco o foco', 'nao consigo focar', 'procrastin', 'preguica', 'memorizar', 'decorar', 'tecnica de estudo', 'metodo de estudo', 'me de dicas', 'alguma dica', 'como focar', 'pomodoro', 'desanimado', 'sem vontade', 'motivacao'],
    palavras: ['dica', 'dicas', 'foco', 'focar', 'concentrar', 'procrastinar', 'procrastinacao', 'memorizar', 'tecnica', 'metodo', 'motivacao', 'desanimo', 'cansado', 'revisar', 'revisao'] },
  { id: 'site', nome: 'Como usar o site', exemplo: 'Como registro um estudo de ontem?',
    frases: ['como registro', 'como registrar', 'como usar', 'como funciona', 'como importo', 'como exporto', 'onde ficam meus dados', 'como edito', 'como excluo', 'como apago', 'como mudo a meta', 'como adiciono materia', 'meus dados estao seguros', 'outro celular'],
    palavras: ['registrar', 'editar', 'excluir', 'conta', 'login', 'site', 'calendario', 'configuracoes', 'celular'] },
];
const SAUDACOES = ['oi', 'ola', 'bom dia', 'boa tarde', 'boa noite', 'tudo bem', 'e ai', 'hey', 'opa', 'eai', 'salve', 'lumi', 'oi lumi', 'ola lumi'];
const AGRADECIMENTOS = ['obrigado', 'obrigada', 'valeu', 'agradeco', 'brigado', 'obg', 'vlw', 'muito obrigado', 'show', 'top', 'perfeito'];
const SIM = ['sim', 's', 'isso', 'isso mesmo', 'exato', 'claro', 'correto', 'certo', 'pode ser', 'ss', 'aham', 'yes', 'positivo', 'isso ai', 'sim sim', 'com certeza', 'ok', 'beleza', 'bora'];
const NAO = ['nao', 'n', 'nao e isso', 'outra coisa', 'errado', 'negativo', 'nope', 'na', 'nao nao', 'nada disso', 'nao era isso'];

/* ---------- Período e matéria ---------- */
export function extrairPeriodo(n, padrao = 'semana') {
  const hoje = D.hojeISO();
  const x = D.lerData(hoje);
  const semIni = C.inicioSemana(hoje);
  const mUlt = /ultim[oa]s?\s+(\d{1,4})\s+(dias|semanas|meses|anos)/.exec(n);
  if (mUlt) {
    const q = Math.max(1, Math.min(+mUlt[1], 40 * 366));
    const dias = mUlt[2] === 'dias' ? q : mUlt[2] === 'semanas' ? q * 7 : mUlt[2] === 'meses' ? Math.round(q * 30.44) : Math.round(q * 365.25);
    return { ini: D.somarDias(hoje, -(Math.min(dias, 40 * 366) - 1)), fim: hoje, nome: `nos últimos ${q} ${mUlt[2]}`, tipo: 'ult' };
  }
  if (/\bhoje\b/.test(n)) return { ini: hoje, fim: hoje, nome: 'hoje', tipo: 'hoje' };
  if (/\banteontem\b/.test(n)) { const d = D.somarDias(hoje, -2); return { ini: d, fim: d, nome: 'anteontem', tipo: 'dia' }; }
  if (/\bontem\b/.test(n)) { const d = D.somarDias(hoje, -1); return { ini: d, fim: d, nome: 'ontem', tipo: 'dia' }; }
  if (/semana passada|ultima semana|semana anterior/.test(n)) return { ini: D.somarDias(semIni, -7), fim: D.somarDias(semIni, -1), nome: 'na semana passada', tipo: 'semanaPassada' };
  if (/mes passado|ultimo mes|mes anterior/.test(n)) { const ini = D.inicioMes(D.somarDias(D.inicioMes(hoje), -1)); return { ini, fim: D.fimMes(ini), nome: `em ${D.fmtMesAno(D.lerData(ini).a, D.lerData(ini).m)}`, tipo: 'mesPassado' }; }
  if (/ano passado/.test(n)) return { ini: D.paraISO(x.a - 1, 1, 1), fim: D.paraISO(x.a - 1, 12, 31), nome: `em ${x.a - 1}`, tipo: 'anoPassado' };
  if (/\b(mes|mensal)\b/.test(n)) return { ini: D.inicioMes(hoje), fim: hoje, nome: 'neste mês', tipo: 'mes' };
  if (/\b(ano|anual)\b/.test(n)) return { ini: D.paraISO(x.a, 1, 1), fim: hoje, nome: `em ${x.a}`, tipo: 'ano' };
  if (/\b(semana|semanal)\b/.test(n)) return { ini: semIni, fim: hoje, nome: 'nesta semana', tipo: 'semana' };
  if (/\b(tudo|sempre|desde o inicio|total geral|todo o periodo|ate hoje|no total)\b/.test(n)) { const p = C.primeiraData() || hoje; return { ini: p < hoje ? p : hoje, fim: hoje, nome: 'desde o primeiro registro', tipo: 'tudo' }; }
  if (padrao === 'semana') return { ini: semIni, fim: hoje, nome: 'nesta semana', tipo: 'semana' };
  if (padrao === '30') return { ini: D.somarDias(hoje, -29), fim: hoje, nome: 'nos últimos 30 dias', tipo: 'ult' };
  const p = C.primeiraData() || hoje; return { ini: p < hoje ? p : hoje, fim: hoje, nome: 'desde o primeiro registro', tipo: 'tudo' };
}

/** Período anterior do mesmo tipo, para comparação justa. */
function periodoAnterior(p) {
  const dias = D.diferencaDias(p.ini, p.fim) + 1;
  if (p.tipo === 'semana') return { ini: D.somarDias(p.ini, -7), fim: D.somarDias(p.fim, -7), nome: 'no mesmo ponto da semana passada' };
  if (p.tipo === 'mes') { const ini = D.inicioMes(D.somarDias(p.ini, -1)); const fimTeorico = D.somarDias(ini, dias - 1); const fim = fimTeorico > D.fimMes(ini) ? D.fimMes(ini) : fimTeorico; return { ini, fim, nome: 'no mesmo ponto do mês passado' }; }
  return { ini: D.somarDias(p.ini, -dias), fim: D.somarDias(p.ini, -1), nome: 'no período anterior' };
}

/* ---------- Identificação da intenção ---------- */
export function identificarIntencao(texto) {
  const n = normalizarMensagem(texto);
  const tokens = n.split(' ');
  const temTermo = (lista) => lista.some((t) => (t.includes(' ') ? n.includes(t) : tokens.includes(t)));
  const ranking = INTENCOES.map((it) => {
    let p = 0;
    it.frases.forEach((f) => { if (n.includes(f)) p += 3 + f.split(' ').length * 0.25; });
    it.palavras.forEach((w) => { if (tokens.some((t) => t === w || (w.length >= 6 && t.startsWith(w)))) p += 1.2; });
    return { id: it.id, pontos: p };
  }).filter((x) => x.pontos > 0).sort((a, b) => b.pontos - a.pontos);
  // ajustes de contexto
  const materia = acharMateriaNoTexto(n);
  const bump = (id, v) => { const r = ranking.find((x) => x.id === id); if (r) r.pontos += v; else ranking.push({ id, pontos: v }); };
  if (/\?|^(como|quanto|quantas|qual|quais|estou|estudei|eu)\b/.test(n) && materia && !ranking.length) bump('total', 2);
  if (/(bem|mal|suficiente|pouco)\b/.test(n) && /estud/.test(n)) bump('avaliar', 2);
  if (/(seguid|sequencia)/.test(n)) bump('sequencia', 1.5);
  ranking.sort((a, b) => b.pontos - a.pontos);
  return { normalizado: n, ranking, materia, ehSaudacao: temTermo(SAUDACOES), ehAgradecimento: temTermo(AGRADECIMENTOS) };
}

/* ---------- Respostas ---------- */
const h = (min) => D.fmtDur(min);
const pctTxt = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const SEM_DADOS = 'Ainda não encontrei estudos registrados. Me conte assim: "estudei 1h de inglês hoje", ou use o timer de foco, e eu passo a responder com os seus números.';
const sug = (...txts) => txts.map((t) => ({ rotulo: t, tipo: 'sugestao', valor: t }));

function minutosMateria(nome, ini, fim) {
  let t = 0, dias = 0; C.porDia().forEach((v, d) => { if (d >= ini && d <= fim) { const m = v.materias.get(nome); if (m) { t += m; dias++; } } });
  return { total: t, dias };
}

const RESPOSTAS = {
  avaliar(ctx) {
    if (!registros().length) return { texto: SEM_DADOS };
    const p = extrairPeriodo(ctx.n, 'semana');
    const r = C.resumo(p.ini, p.fim);
    const m = metas();
    const dias = r.diasPeriodo;
    // meta proporcional ao período: dias de estudo esperados = diasPorSemana/7 de cada dia
    const diasEsperados = Math.max(1, Math.round((dias * m.diasPorSemana) / 7));
    const metaPeriodo = m.diariaMin * diasEsperados;
    const pct = pctTxt(r.total, metaPeriodo);
    const ant = periodoAnterior(p); const ra = C.resumo(ant.ini, ant.fim);
    const nota = pct >= 100 && r.dias >= diasEsperados ? 'Sim, você estudou muito bem' : pct >= 75 ? 'Sim, foi bem' : pct >= 40 ? 'Mais ou menos' : r.total ? 'Ficou abaixo do que você planejou' : 'Você ainda não estudou';
    const linhas = [`${nota} ${p.nome}! ${r.total ? `Foram ${h(r.total)} em ${pl(r.dias, 'dia', 'dias')} de estudo (${pl(r.sessoes, 'sessão', 'sessões')}).` : ''}`.replace('! .', '.').trim()];
    linhas.push(`• Meta do período: ${h(metaPeriodo)} (${h(m.diariaMin)} × ${pl(diasEsperados, 'dia', 'dias')}) → você fez ${pct}%.`);
    if (r.total) {
      linhas.push(`• Consistência: estudou em ${r.dias} de ${dias} dias (${r.consistencia}%)${r.diasMeta ? `, batendo a meta em ${pl(r.diasMeta, 'dia', 'dias')}` : ''}.`);
      if (r.porMateria.length) linhas.push(`• Mais estudada: ${r.porMateria[0].nome} (${h(r.porMateria[0].min)})${r.porMateria.length > 1 ? `; menos: ${r.porMateria[r.porMateria.length - 1].nome} (${h(r.porMateria[r.porMateria.length - 1].min)})` : ''}.`);
    }
    if (ra.total || r.total) { const dif = r.total - ra.total; linhas.push(`• Comparação: ${dif >= 0 ? '+' : '−'}${h(Math.abs(dif))} ${ant.nome} (${h(ra.total)}).`); }
    const atrasadas = materias().filter((x) => x.metaMin > 0).map((x) => ({ ...x, f: minutosMateria(x.nome, p.ini, p.fim).total, alvo: x.metaMin * diasEsperados })).filter((x) => x.f < x.alvo * 0.6);
    if (atrasadas.length) linhas.push(`• Atenção: ${atrasadas.slice(0, 3).map((x) => `${x.nome} (${h(x.f)} de ${h(x.alvo)})`).join(', ')} ${atrasadas.length === 1 ? 'ficou' : 'ficaram'} para trás.`);
    const seq = C.sequencia();
    if (seq.atual >= 2) linhas.push(`• Sequência atual: ${seq.atual} dias seguidos. ${seq.estudouHoje ? 'Hoje já conta!' : 'Estude hoje para manter!'}`);
    linhas.push(pct >= 100 ? 'Continue assim — consistência vale mais que maratonas.' : r.dias < diasEsperados ? 'Dica: tente estudar um pouco em mais dias, mesmo que sejam 25 minutos.' : 'Dica: alongue um pouco cada sessão ou faça um bloco extra de foco.');
    return { texto: linhas.join('\n'), botoes: sug('O que devo estudar agora?', 'Qual matéria eu mais estudei?', 'Como está minha sequência?') };
  },
  total(ctx) {
    if (!registros().length) return { texto: SEM_DADOS };
    const p = extrairPeriodo(ctx.n, 'semana');
    if (ctx.materia) {
      const t = minutosMateria(ctx.materia, p.ini, p.fim);
      const m = materias().find((x) => x.nome === ctx.materia);
      return { texto: t.total ? `Você estudou ${h(t.total)} de ${ctx.materia} ${p.nome}, em ${pl(t.dias, 'dia', 'dias')}.${m && m.metaMin ? ` A meta dela é ${h(m.metaMin)} por dia.` : ''}` : `Não encontrei estudo de ${ctx.materia} ${p.nome}.`, botoes: sug(`Quanto estudei de ${ctx.materia} no mês?`, `Iniciar foco de ${ctx.materia}`) };
    }
    const r = C.resumo(p.ini, p.fim);
    if (!r.total) return { texto: `Não há estudo registrado ${p.nome} (${D.fmtData(p.ini)}${p.ini !== p.fim ? ' a ' + D.fmtData(p.fim) : ''}).`, botoes: sug('Quanto estudei este mês?', 'Iniciar foco') };
    const top = r.porMateria.slice(0, 4).map((x) => `${x.nome} ${h(x.min)}`).join(', ');
    let txt = `${p.nome[0].toUpperCase() + p.nome.slice(1)} você estudou ${h(r.total)}`;
    txt += r.diasPeriodo > 1 ? ` em ${pl(r.dias, 'dia', 'dias')} (${pl(r.sessoes, 'sessão', 'sessões')}), média de ${h(r.mediaDiaria)} por dia.` : ` em ${pl(r.sessoes, 'sessão', 'sessões')}.`;
    if (top) txt += `\nPor matéria: ${top}${r.porMateria.length > 4 ? '…' : ''}.`;
    if (p.tipo === 'hoje') { const meta = C.metaDia(); txt += r.total >= meta ? ' Meta de hoje batida!' : ` Faltam ${h(meta - r.total)} para a meta de hoje.`; }
    return { texto: txt, botoes: sug('Estudei bem essa semana?', 'Melhorei em relação à semana passada?') };
  },
  materias(ctx) {
    if (!registros().length) return { texto: SEM_DADOS };
    const p = extrairPeriodo(ctx.n, /semana|mes|ano|hoje|ontem|ultim/.test(ctx.n) ? 'semana' : '30');
    const r = C.resumo(p.ini, p.fim);
    if (!r.porMateria.length) return { texto: `Não há estudo registrado ${p.nome}.` };
    const linhas = r.porMateria.slice(0, 8).map((x, i) => `${i + 1}. ${x.nome}: ${h(x.min)} (${pctTxt(x.min, r.total)}%)`);
    const semEstudo = materias().filter((m) => !r.porMateria.some((x) => x.nome === m.nome)).map((m) => m.nome);
    const menos = /menos/.test(ctx.n);
    let txt = `${menos ? 'A matéria que você menos estudou' : 'A matéria que você mais estudou'} ${p.nome} foi ${menos ? r.porMateria[r.porMateria.length - 1].nome : r.porMateria[0].nome}.\n${linhas.join('\n')}`;
    if (semEstudo.length) txt += `\nSem nenhum estudo ${p.nome}: ${semEstudo.slice(0, 5).join(', ')}.`;
    return { texto: txt, botoes: sug('O que devo estudar agora?', 'Estudei bem essa semana?') };
  },
  sequencia() {
    if (!registros().length) return { texto: SEM_DADOS };
    const s = C.sequencia();
    let txt = s.atual ? `Você está há ${pl(s.atual, 'dia', 'dias')} seguidos estudando${s.estudouHoje ? ' (hoje incluído)' : ' — falta estudar hoje para não perder a sequência'}.` : 'Sua sequência está zerada. Um bloco de 25 minutos hoje já recomeça a contagem!';
    txt += ` Seu recorde é de ${pl(s.recorde, 'dia', 'dias')}.`;
    if (s.meta) txt += s.meta === 1 ? ' Batendo a meta, é o 1º dia da sequência.' : ` Batendo a meta, são ${s.meta} dias seguidos.`;
    if (s.atual && s.atual >= s.recorde) txt += ' Você está no seu recorde!';
    return { texto: txt, botoes: sug(s.estudouHoje ? 'Estudei bem essa semana?' : 'Iniciar foco', 'Estou sendo consistente?') };
  },
  consistencia(ctx) {
    if (!registros().length) return { texto: SEM_DADOS };
    const p = extrairPeriodo(ctx.n, '30');
    const r = C.resumo(p.ini, p.fim);
    const dows = C.porDiaDaSemana(p.ini, p.fim); const nomes = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
    const fraco = dows.indexOf(Math.min(...dows)), forte = dows.indexOf(Math.max(...dows));
    const nivel = r.consistencia >= 85 ? 'excelente' : r.consistencia >= 65 ? 'boa' : r.consistencia >= 40 ? 'razoável' : 'baixa';
    return { texto: `Sua consistência ${p.nome} é ${nivel}: você estudou em ${r.dias} de ${r.diasPeriodo} dias (${r.consistencia}%).${r.dias ? `\nSeu dia mais forte é ${nomes[forte]} (média ${h(dows[forte])}) e o mais fraco é ${nomes[fraco]} (média ${h(dows[fraco])}).` : ''}\n${r.consistencia >= 65 ? 'Ótimo ritmo!' : 'Dica: combine um horário fixo e comece pequeno — 20 minutos por dia já constroem o hábito.'}`, botoes: sug('Como está minha sequência?', 'Em que horário eu mais estudo?') };
  },
  meta(ctx) {
    const ind = C.indicadores();
    const m = metas();
    const linhas = [`Sua meta diária é ${h(m.diariaMin)} (${pl(m.diasPorSemana, 'dia', 'dias')} por semana = ${h(ind.metaSemana)} na semana).`];
    linhas.push(ind.hojeMin >= ind.metaDia ? `Hoje: ${h(ind.hojeMin)} — meta batida!` : `Hoje: ${h(ind.hojeMin)} — faltam ${h(ind.metaDia - ind.hojeMin)}.`);
    linhas.push(`Semana: ${h(ind.semana.total)} de ${h(ind.metaSemana)} (${ind.pctSemana}%).`);
    const pm = C.progressoMaterias().filter((x) => x.metaMin > 0);
    if (ctx.materia) { const x = pm.find((y) => y.nome === ctx.materia); if (x) linhas.push(`${x.nome}: hoje ${h(x.hoje)} de ${h(x.metaMin)}, semana ${h(x.semana)} de ${h(x.metaSem)}.`); }
    else if (pm.length) linhas.push('Por matéria hoje: ' + pm.map((x) => `${x.nome} ${h(x.hoje)}/${h(x.metaMin)}${x.hoje >= x.metaMin ? ' ✓' : ''}`).join(', ') + '.');
    linhas.push('Para mudar, diga "mudar minha meta para 2h" ou "meta de inglês 40 min".');
    return { texto: linhas.join('\n'), botoes: sug('O que devo estudar agora?', 'Iniciar foco') };
  },
  comparar(ctx) {
    if (!registros().length) return { texto: SEM_DADOS };
    const mes = /\bmes\b/.test(ctx.n);
    const hoje = D.hojeISO();
    let a, b, nomeA, nomeB;
    if (mes) { a = { ini: D.inicioMes(hoje), fim: hoje }; const ini = D.inicioMes(D.somarDias(a.ini, -1)); b = { ini, fim: D.fimMes(ini) }; nomeA = 'este mês (até hoje)'; nomeB = 'o mês passado inteiro'; }
    else { a = { ini: D.somarDias(hoje, -6), fim: hoje }; b = { ini: D.somarDias(hoje, -13), fim: D.somarDias(hoje, -7) }; nomeA = 'os últimos 7 dias'; nomeB = 'os 7 dias anteriores'; }
    const ra = C.resumo(a.ini, a.fim), rb = C.resumo(b.ini, b.fim);
    const dif = ra.total - rb.total;
    const em = (x) => (/^(os|as|o|a) /.test(x) ? 'n' + x : /^em /.test(x) ? x : 'em ' + x);
    const emA = em(nomeA);
    let txt = `${emA[0].toUpperCase() + emA.slice(1)} você estudou ${h(ra.total)} em ${pl(ra.dias, 'dia', 'dias')}; ${em(nomeB)}, ${h(rb.total)} em ${pl(rb.dias, 'dia', 'dias')}. `;
    txt += !rb.total && !ra.total ? 'Sem estudo nos dois períodos.' : dif > 0 ? `Você melhorou: +${h(dif)}${rb.total ? ` (${pctTxt(dif, rb.total)}% a mais)` : ''}!` : dif < 0 ? `Caiu ${h(-dif)}${rb.total ? ` (${pctTxt(-dif, rb.total)}% a menos)` : ''}. Sem culpa: um bloco de foco hoje já ajuda a virar o jogo.` : 'Ficou igual.';
    const subiu = ra.porMateria.map((x) => ({ ...x, d: x.min - (rb.porMateria.find((y) => y.nome === x.nome)?.min || 0) })).sort((x, y) => y.d - x.d)[0];
    if (subiu && subiu.d > 0) txt += `\nO maior avanço foi em ${subiu.nome} (+${h(subiu.d)}).`;
    return { texto: txt, botoes: sug('Estudei bem essa semana?', 'Como está minha sequência?') };
  },
  agora() {
    const s = C.sugestaoAgora();
    const hojeMin = C.minutosDoDia(D.hojeISO()), meta = C.metaDia();
    if (s) {
      const falta = s.metaMin - s.hoje;
      return { texto: `Sugiro ${s.nome}: hoje você fez ${h(s.hoje)} de ${h(s.metaMin)} — faltam ${h(falta)}. ${falta <= 30 ? 'Um bloco de foco resolve!' : `Que tal ${Math.ceil(falta / 25)} blocos de 25 minutos?`}${hojeMin >= meta ? '' : `\nNo total do dia faltam ${h(meta - hojeMin)} para a meta.`}`, botoes: [{ rotulo: `Iniciar foco de ${s.nome}`, tipo: 'sugestao', valor: `Iniciar foco de ${s.nome}` }, ...sug('Quanto falta para a meta de hoje?')] };
    }
    // sem metas por matéria: a matéria menos estudada nos últimos 7 dias
    const mats = materias();
    if (!mats.length) return { texto: 'Cadastre suas matérias em Metas e matérias (ex.: Inglês 30 min/dia) e eu passo a sugerir o que estudar.', botoes: [{ rotulo: 'Abrir Metas e matérias', tipo: 'ir', valor: 'metas' }] };
    const hoje = D.hojeISO(); const ini = D.somarDias(hoje, -6);
    const lista = mats.map((m) => ({ nome: m.nome, t: minutosMateria(m.nome, ini, hoje).total })).sort((a, b) => a.t - b.t);
    const esc = lista[0];
    return { texto: `${hojeMin >= meta ? 'Meta de hoje já batida! Se quiser ir além, ' : ''}sugiro ${esc.nome}: foi a matéria menos estudada nos últimos 7 dias (${h(esc.t)}). Equilibrar as matérias ajuda a não esquecer conteúdo.`, botoes: [{ rotulo: `Iniciar foco de ${esc.nome}`, tipo: 'sugestao', valor: `Iniciar foco de ${esc.nome}` }] };
  },
  horario(ctx) {
    const p = extrairPeriodo(ctx.n, 'tudo');
    const { faixas, n } = C.porHorario(p.ini, p.fim);
    if (!n) return { texto: 'Ainda não sei seus horários: informe "Começou às" ao registrar, ou use o timer de foco (ele anota o horário sozinho).', botoes: [{ rotulo: 'Abrir timer', tipo: 'ir', valor: 'foco' }] };
    const blocos = [['madrugada', 0, 5], ['manhã', 6, 11], ['tarde', 12, 17], ['noite', 18, 23]].map(([nome, a, b]) => ({ nome, t: faixas.slice(a, b + 1).reduce((s, x) => s + x, 0) })).sort((a, b) => b.t - a.t);
    const pico = faixas.indexOf(Math.max(...faixas));
    const total = blocos.reduce((s, x) => s + x.t, 0);
    const lista = registros().filter((r) => r.inicio && r.foco);
    let focoTxt = '';
    if (lista.length >= 5) {
      const porB = {}; lista.forEach((r) => { const hh = +r.inicio.slice(0, 2); const k = hh < 6 ? 'madrugada' : hh < 12 ? 'manhã' : hh < 18 ? 'tarde' : 'noite'; (porB[k] ||= []).push(r.foco); });
      const melhor = Object.entries(porB).filter(([, v]) => v.length >= 2).map(([k, v]) => [k, v.reduce((s, x) => s + x, 0) / v.length]).sort((a, b) => b[1] - a[1])[0];
      if (melhor) focoTxt = `\nSua concentração média é maior de ${melhor[0]} (${melhor[1].toFixed(1).replace('.', ',')}/5).`;
    }
    return { texto: `Você estuda mais de ${blocos[0].nome} (${pctTxt(blocos[0].t, total)}% do tempo), e o horário que mais aparece é por volta das ${String(pico).padStart(2, '0')}h.${focoTxt}\nAproveite esse período para as matérias mais difíceis.`, botoes: sug('Estou sendo consistente?') };
  },
  recordes() {
    if (!registros().length) return { texto: SEM_DADOS };
    const idx = C.porDia();
    let melhor = null; idx.forEach((v, d) => { if (!melhor || v.total > melhor.t) melhor = { d, t: v.total }; });
    const maior = registros().reduce((a, r) => (!a || r.minutos > a.minutos ? r : a), null);
    // melhor semana (seg-dom) e melhor mês
    const sems = new Map(), meses = new Map();
    idx.forEach((v, d) => { const s = C.inicioSemana(d); sems.set(s, (sems.get(s) || 0) + v.total); const m = d.slice(0, 7); meses.set(m, (meses.get(m) || 0) + v.total); });
    const ms = [...sems.entries()].sort((a, b) => b[1] - a[1])[0];
    const mm = [...meses.entries()].sort((a, b) => b[1] - a[1])[0];
    const [ma, mmes] = mm[0].split('-').map(Number);
    return { texto: `Seus recordes:\n• Melhor dia: ${D.fmtData(melhor.d)}, com ${h(melhor.t)}.\n• Maior sessão: ${h(maior.minutos)} de ${maior.materia} em ${D.fmtData(maior.data)}.\n• Melhor semana: a de ${D.fmtData(ms[0])}, com ${h(ms[1])}.\n• Melhor mês: ${D.fmtMesAno(ma, mmes)}, com ${h(mm[1])}.\n• Maior sequência: ${pl(C.sequencia().recorde, 'dia', 'dias')} seguidos.`, botoes: sug('Estudei bem essa semana?') };
  },
  dicas(ctx) {
    const n = ctx.n;
    if (/procrastin|preguica|sem vontade|desanim|motivac/.test(n)) return { texto: 'Para vencer a procrastinação:\n1) Comece ridiculamente pequeno: só 10 minutos. Começar é a parte mais difícil.\n2) Deixe o material aberto antes, e o celular em outro cômodo.\n3) Use o timer de foco: 25 min de estudo, 5 de pausa.\n4) Marque a sessão aqui — ver a sequência crescer motiva.\nQuer começar um bloco agora?', botoes: sug('Iniciar foco') };
    if (/memoriz|decorar|esquec|revis/.test(n)) return { texto: 'Para memorizar de verdade:\n1) Recordação ativa: feche o material e tente explicar/escrever o que lembra.\n2) Repetição espaçada: revise depois de 1 dia, 3 dias, 1 semana e 1 mês.\n3) Faça exercícios em vez de só reler.\n4) Misture matérias e tipos de questão (prática intercalada).', botoes: [{ rotulo: 'Ver técnicas de estudo', tipo: 'ir', valor: 'dicas' }] };
    return { texto: 'Para focar melhor:\n1) Um objetivo claro por sessão ("fazer 20 exercícios de frações").\n2) Blocos de 25–50 min com pausas curtas (use o timer de foco).\n3) Celular longe e notificações desligadas.\n4) Ambiente fixo e organizado; água por perto.\n5) Estude o mais difícil no horário em que você rende mais.\n6) Durma bem: o sono consolida a memória.', botoes: [{ rotulo: 'Iniciar foco', tipo: 'sugestao', valor: 'Iniciar foco' }, { rotulo: 'Ver técnicas de estudo', tipo: 'ir', valor: 'dicas' }] };
  },
  site(ctx) {
    const n = ctx.n;
    if (/import|restaur|outro celular|outro computador|backup|copia|conta|login|cadastr/.test(n)) return { texto: 'Crie uma conta (grátis e opcional) no botão "Entrar", no alto da tela. Seus estudos ficam salvos nela e aparecem em qualquer celular ou computador em que você entrar com o mesmo e-mail.', botoes: [{ rotulo: 'Entrar ou criar conta', tipo: 'ir', valor: 'conta' }] };
    if (/seguro|privacidade|onde ficam/.test(n)) return { texto: 'Sem conta, seus estudos ficam só neste aparelho. Com conta, ficam salvos nela, e só você tem acesso: cada conta vê apenas os próprios dados.', botoes: [{ rotulo: 'Minha conta', tipo: 'ir', valor: 'conta' }] };
    if (/meta/.test(n)) return { texto: 'Diga "mudar minha meta para 2h" ou "meta de inglês 30 min". Ou abra Metas e matérias para ajustar tudo, inclusive cores das matérias.', botoes: [{ rotulo: 'Abrir Metas', tipo: 'ir', valor: 'metas' }] };
    return { texto: 'O jeito mais rápido de registrar é me dizer: "estudei 2h de inglês" ou "das 14h às 16h de inglês ontem" (vale "ontem", "sexta" ou "05/12"). Também dá para usar o cartão do Painel, o botão + no celular, ou o timer de foco, que registra sozinho no fim do bloco. Para editar ou excluir, abra Registrar estudo → Histórico.', botoes: [{ rotulo: 'Abrir Registrar', tipo: 'ir', valor: 'registrar' }] };
  },
};

export function gerarResposta(intencaoId, ctx) {
  const fn = RESPOSTAS[intencaoId];
  let r = fn ? fn(ctx || {}) : { texto: 'Não entendi muito bem.' };
  if (typeof r === 'string') r = { texto: r };
  if (r.texto.length > LIMITES.MAX_RESPOSTA) r.texto = r.texto.slice(0, LIMITES.MAX_RESPOSTA - 1) + '…';
  return r;
}

/* ---------- Histórico ---------- */
export function salvarHistorico() {
  if (estado.mensagens.length > LIMITES.MAX_HISTORICO) estado.mensagens = estado.mensagens.slice(-LIMITES.MAX_HISTORICO);
  let json = JSON.stringify({ mensagens: estado.mensagens, pendente: estado.pendente });
  while (json.length * 2 > LIMITES.MAX_BYTES_HISTORICO && estado.mensagens.length > 4) {
    estado.mensagens = estado.mensagens.slice(Math.ceil(estado.mensagens.length / 4));
    json = JSON.stringify({ mensagens: estado.mensagens, pendente: estado.pendente });
  }
  for (let tent = 0; tent < 4; tent++) {
    try { gravarBruto(CHAVE, json); return true; }
    catch {
      estado.mensagens = estado.mensagens.slice(Math.floor(estado.mensagens.length / 2));
      json = JSON.stringify({ mensagens: estado.mensagens, pendente: estado.pendente });
    }
  }
  return false;
}
export function limparHistorico() {
  estado.mensagens = []; estado.pendente = null; estado.respondendo = false;
  removerBruto(CHAVE);
  avisar('limpo');
}
let seq = 0;
function adicionar(de, texto, botoes, extra) {
  const m = { id: 'm' + Date.now().toString(36) + (seq++), de, texto: String(texto), t: Date.now(), ...(extra || {}) };
  if (botoes && botoes.length) { m.botoes = botoes.slice(0, 6); m.usado = false; }
  estado.mensagens.push(m);
  salvarHistorico();
  avisar('mensagem');
  return m;
}
const nomeIntencao = (id) => (INTENCOES.find((i) => i.id === id) || {}).nome || id;
function responder(id, ctx) { const r = gerarResposta(id, ctx); adicionar('bot', r.texto, r.botoes); }

/* ---------- "É isso?": a Lumi confirma o que entendeu antes de responder ---------- */
const NAO_E_ISSO = { rotulo: 'Não, é outra coisa', tipo: 'nao' };
function perguntarQual(ids, ctx) {
  const [a, ...outras] = ids;
  const ex = (INTENCOES.find((i) => i.id === a) || {}).exemplo;
  const m = adicionar('bot', `Entendi que você quer saber: ${nomeIntencao(a)}${ex ? ` (por exemplo: "${ex}")` : ''}. É isso?`,
    [{ rotulo: 'Sim, é isso', tipo: 'sim' }, ...outras.slice(0, 2).map((id) => ({ rotulo: `Não, é: ${nomeIntencao(id)}`, tipo: 'intencao', valor: id })), NAO_E_ISSO]);
  estado.pendente = { tipo: 'escolher', ctx, alternativas: ids, msg: m.id };
  salvarHistorico();
}
/** Dúvida de como usar o site: mostra a mais provável e pergunta se é ela. */
function perguntarDuvida(ids) {
  const [a, ...outras] = ids;
  const m = adicionar('bot', `Sua dúvida é esta?
"${duvida(a).p}"`,
    [{ rotulo: 'Sim, é isso', tipo: 'sim' }, ...outras.slice(0, 2).map((id) => ({ rotulo: duvida(id).p, tipo: 'duvida', valor: id })), { rotulo: 'Não, é outra dúvida', tipo: 'nao' }]);
  estado.pendente = { tipo: 'escolher', duvidas: true, alternativas: ids, msg: m.id };
  salvarHistorico();
}
function responderDuvida(id) {
  const d = duvida(id);
  if (!d) return mostrarCategorias();
  const botoes = [];
  if (d.ir) botoes.push({ rotulo: d.ir[1], tipo: 'ir', valor: d.ir[0] });
  if (d.ajuda) botoes.push({ rotulo: 'Ver explicação completa', tipo: 'ir', valor: `ajuda?topico=${d.ajuda}` });
  botoes.push({ rotulo: 'Tenho outra dúvida', tipo: 'categorias' });
  adicionar('bot', `${d.p}

${d.r}`, botoes);
}
function mostrarCategorias(texto = 'Claro! Sobre o que é a sua dúvida? Toque em um assunto:') {
  estado.pendente = null;
  adicionar('bot', texto, CATEGORIAS_DUVIDA.map((c) => ({ rotulo: c.nome, tipo: 'categoria', valor: c.id })));
}
function mostrarCategoria(cat) {
  const c = CATEGORIAS_DUVIDA.find((x) => x.id === cat);
  const lista = duvidasDaCategoria(cat);
  if (!c || !lista.length) return mostrarCategorias();
  adicionar('bot', `${c.nome}. Qual é a sua dúvida?`, lista.slice(0, 5).map((d) => ({ rotulo: d.p, tipo: 'duvida', valor: d.id })).concat([{ rotulo: 'Outro assunto', tipo: 'categorias' }]));
}
function exemplos() {
  return sug('Tenho uma dúvida', 'Estudei bem essa semana?', 'Estudei 2h de inglês hoje', 'O que devo estudar agora?', 'O que você sabe fazer?');
}
function naoEntendi() {
  estado.pendente = null;
  adicionar('bot', 'Hmm, não entendi essa. 🦉 Para registrar, diga matéria e horário (ou tempo), em qualquer ordem. Exemplos:\n' + repertorio().slice(0, 4).map((f) => `• "${f}"`).join('\n') + '\nToque num exemplo para editar e enviar. Se é uma dúvida sobre o site, toque em "Escolher minha dúvida".',
    [{ rotulo: 'Escolher minha dúvida', tipo: 'categorias' }, ...modelos().slice(0, 2).map(botaoModelo), ...sug('O que você sabe fazer?')]);
}
function marcarUsado(msgId, forcar = false) {
  const m = estado.mensagens.find((x) => x.id === msgId);
  if (!m) return;
  // Confirmações de registro e botões de completar seguem clicáveis: cada botão leva junto o que já foi entendido.
  if (!forcar && (m.persistente || (m.botoes && m.botoes.length && m.botoes.every((b) => b.tipo === 'completar')))) return;
  m.usado = true;
}

/** Trata Sim/Não (botão ou digitado). Resolve true se a mensagem foi uma resposta. */
export async function tratarRespostaConfirmacao(n, viaBotao) {
  const p = estado.pendente;
  if (!p) return false;
  const ehSim = SIM.includes(n) || /^(salvar|salva|pode salvar|confirmo|confirmar|pode|manda|baixar|apagar|apaga|mudar|substituir|salvar meta|mudar meta)$/.test(n);
  const ehNao = NAO.includes(n) || /^(cancelar|cancela|deixa|deixa pra la|agora nao|manter|nenhuma|nenhuma delas|nao e|nao e essa|e outra|outra|outra duvida|e outra duvida|nao e outra|nao e outra coisa|nao e outra duvida)$/.test(n);
  if (!viaBotao && !ehSim && !ehNao) return false;
  if (p.tipo === 'apagarTudo') {
    if (!ehNao) return false;
    marcarUsado(p.msg, true); estado.pendente = null;
    adicionar('bot', 'Ok, não apaguei nada.');
    salvarHistorico();
    return true;
  }
  if (p.tipo === 'completar') {
    const perguntou = estado.mensagens.find((x) => x.id === p.msg);
    if (/^nenhuma( delas)?$/.test(n) && p.est && perguntou && (perguntou.botoes || []).some((b) => b.valor && b.valor.campo === 'materiaNova')) {
      // "nenhuma delas" na pergunta da matéria = matéria nova
      marcarUsado(p.msg); estado.pendente = null;
      const q = perguntaCampo('materiaNova', p.est);
      const mm = adicionar('bot', q.texto, q.botoes);
      estado.pendente = { tipo: 'completar', est: p.est, msg: mm.id };
      salvarHistorico();
      return true;
    }
    if (!ehNao) return false;
    marcarUsado(p.msg); estado.pendente = null;
    adicionar('bot', 'Ok, não salvei nada.');
    return true;
  }
  marcarUsado(p.msg, p.tipo === 'acao');
  estado.pendente = null;
  if (p.tipo === 'acao') {
    if (ehSim) { const r = await executarAcao(p.acao, p.dados); adicionar('bot', r.texto, r.botoes); }
    else if (p.est) opcoesCorrecao(p.est);
    else adicionar('bot', 'Tudo bem, não mudei nada.');
    return true;
  }
  if (ehNao) { mostrarCategorias('Sem problemas! Escreva de outro jeito, ou toque no assunto da sua dúvida:'); return true; }
  if (p.tipo === 'escolher' && ehSim && p.alternativas && p.alternativas[0]) {
    if (p.duvidas) responderDuvida(p.alternativas[0]); else responder(p.alternativas[0], p.ctx);
    return true;
  }
  return true;
}

/** Registro recusado: mostra o que dá para corrigir e espera a correção. */
function opcoesCorrecao(est) {
  const campo = (rotulo, c) => ({ rotulo, tipo: 'campo', valor: { campo: c, est } });
  const m = adicionar('bot', 'Ok, não salvei. O que está errado? Toque abaixo ou escreva a correção, ex.: "foram 3h", "era matemática", "10/12/2026" ou "das 15h às 17h".',
    [campo('A data', 'data'), campo('A matéria', 'materia'), campo('O horário ou tempo', 'tempo'), { rotulo: 'Cancelar', tipo: 'nao' }]);
  estado.pendente = { tipo: 'completar', est, msg: m.id };
  salvarHistorico();
}

/* ---------- Limites de envio ---------- */
export function aplicarLimites(texto) {
  const t = String(texto || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!t) return { ok: false, silencioso: true };
  if (estado.respondendo) return { ok: false, motivo: 'Aguarde eu terminar de responder.' };
  if (t.length > LIMITES.MAX_CARACTERES) return { ok: false, motivo: `Sua mensagem tem ${t.length} caracteres. O limite é ${LIMITES.MAX_CARACTERES} — tente resumir um pouco.` };
  const agora = Date.now();
  estado.envios = estado.envios.filter((x) => agora - x < 60000);
  const ultimo = estado.envios[estado.envios.length - 1];
  if (ultimo && agora - ultimo < LIMITES.INTERVALO_MIN_MS) return { ok: false, motivo: 'Calma! Espere um segundinho entre as mensagens.' };
  if (estado.envios.length >= LIMITES.MAX_POR_MINUTO) return { ok: false, motivo: 'Você enviou muitas mensagens em pouco tempo. Aguarde um minuto, por favor.' };
  estado.envios.push(agora);
  return { ok: true, texto: t };
}

/* ---------- Comandos (ações) ---------- */
export const FRASE_APAGAR = 'EU CONFIRMO';
function pedirApagarTudo() {
  const lista = registros().length, mats = materias().length;
  const m = adicionar('bot', `Posso apagar todos os seus dados. Vai sumir: ${lista} ${lista === 1 ? 'sessão' : 'sessões'}, ${mats} ${mats === 1 ? 'matéria' : 'matérias'}, metas, provas e preferências. Isso não tem volta.\nSe quer mesmo, digite "${FRASE_APAGAR}" abaixo. Para desistir, toque em Cancelar.`, [{ rotulo: 'Cancelar', tipo: 'nao' }]);
  estado.pendente = { tipo: 'apagarTudo', msg: m.id };
  salvarHistorico();
}
/** "Inglês: 2 sessões (3h), meta de 45min por dia, 1 prova" */
function linhaMateria(r) {
  const p = [`${r.sessoes} ${r.sessoes === 1 ? 'sessão' : 'sessões'}${r.minutos ? ` (${h(r.minutos)})` : ''}`];
  p.push(r.meta ? `meta de ${h(r.meta)} por dia` : 'sem meta');
  p.push(r.provas ? `${r.provas} ${r.provas === 1 ? 'prova' : 'provas'}` : 'sem provas');
  return `${r.nome}: ${p.join(', ')}`;
}
async function pedirApagarMateria(materia) { return pedirApagarMaterias([materia]); }
/** Confirma o que some de cada matéria e pede a frase. */
async function pedirApagarMaterias(nomes) {
  const AP = await import('../apagar-dados.js');
  const rs = nomes.map((n) => AP.resumoMateria(n)).filter((r) => r.sessoes || r.provas || r.naLista);
  if (!rs.length) { adicionar('bot', `Não achei nada de ${nomes.join(', ')} para apagar.`); salvarHistorico(); return; }
  const titulo = rs.length === 1 ? `Posso apagar tudo de ${rs[0].nome}.` : `Posso apagar tudo de ${rs.length} matérias.`;
  const sobra = AP.materiasParaApagar().length > rs.length ? ' As outras matérias continuam.' : '';
  const m = adicionar('bot', `${titulo} Vai sumir:\n${rs.map((r) => '• ' + linhaMateria(r)).join('\n')}\n${rs.length === 1 ? 'A matéria sai' : 'As matérias saem'} da sua lista.${sobra} Isso não tem volta.\nSe quer mesmo, digite "${FRASE_APAGAR}" abaixo. Para desistir, toque em Cancelar.`, [{ rotulo: 'Cancelar', tipo: 'nao' }]);
  estado.pendente = { tipo: 'apagarTudo', materias: rs.map((r) => r.nome), msg: m.id };
  salvarHistorico();
}
/** "Quer selecionar matérias para apagar ou apagar todas?" */
async function escolherApagar() {
  const AP = await import('../apagar-dados.js');
  const nomes = AP.materiasParaApagar();
  if (!nomes.length) { adicionar('bot', 'Você não tem matérias para apagar.'); salvarHistorico(); return; }
  adicionar('bot', 'Quer selecionar matérias para apagar ou apagar todas?', [
    { rotulo: 'Selecionar matérias', tipo: 'apagarEscolha', valor: 'selecionar' },
    { rotulo: `Apagar todas (${nomes.length})`, tipo: 'apagarEscolha', valor: 'todas' },
    { rotulo: 'Cancelar', tipo: 'apagarEscolha', valor: 'cancelar' },
  ]);
  salvarHistorico();
}
async function mostrarSelecaoApagar() {
  const AP = await import('../apagar-dados.js');
  const opcoes = AP.materiasParaApagar().map((n) => { const r = AP.resumoMateria(n); return { nome: r.nome, info: `${r.sessoes} ${r.sessoes === 1 ? 'sessão' : 'sessões'}${r.minutos ? ` · ${h(r.minutos)}` : ''}` }; });
  adicionar('bot', 'Marque as matérias que quer apagar e toque em Enviar.', [{ rotulo: 'Enviar', tipo: 'enviarSelecao', estilo: 'sim' }, { rotulo: 'Cancelar', tipo: 'apagarEscolha', valor: 'cancelar' }], { selecao: { opcoes } });
}
/** Botão Enviar da seleção: chega com as matérias marcadas. */
export function enviarSelecao(msgId, nomes) {
  const m = estado.mensagens.find((x) => x.id === msgId);
  if (!m || m.usado || estado.respondendo || !nomes.length) return;
  m.usado = true; m.marcadas = nomes;
  adicionar('user', `Apagar: ${nomes.join(', ')}`);
  comDigitando(() => pedirApagarMaterias(nomes));
}
async function confirmarApagarTudo(texto) {
  const lista = estado.pendente.materias || (estado.pendente.materia ? [estado.pendente.materia] : null);
  const msg = estado.pendente.msg;
  marcarUsado(msg, true); estado.pendente = null;
  const digitou = String(texto).trim().replace(/^["'“”‘’«»]+|["'“”‘’«».!]+$/g, '').trim().replace(/\s+/g, ' ').toUpperCase();
  if (digitou !== FRASE_APAGAR) {
    adicionar('bot', `Não apaguei nada. Para apagar, peça de novo e digite exatamente "${FRASE_APAGAR}".`);
    salvarHistorico();
    return /confirm/i.test(digitou) ? true : false; // outro pedido: segue normalmente
  }
  const AP = await import('../apagar-dados.js');
  if (lista) {
    const falhou = lista.map((n) => [n, AP.apagarMateriaToda(n)]).filter(([, r]) => !r.ok);
    adicionar('bot', falhou.length ? `Não consegui apagar ${falhou.map(([n]) => n).join(', ')}. Tente de novo.` : `Pronto, apaguei tudo de ${lista.join(', ')}.`);
    salvarHistorico();
    return;
  }
  const r = await AP.apagarTodosOsDados();
  if (!r.ok) { adicionar('bot', `Não consegui apagar: ${r.erro || 'erro na conexão'}. Nada foi apagado neste aparelho. Tente de novo.`); salvarHistorico(); return; }
  limparHistorico();
  adicionar('bot', 'Pronto, apaguei todos os seus dados. O site está zerado. 🦉');
  salvarHistorico();
}

async function aplicarComando(cmd) {
  if (cmd.tipo === 'apagarTudo') { pedirApagarTudo(); return true; }
  if (cmd.tipo === 'apagarMateria') { await pedirApagarMateria(cmd.materia); return true; }
  if (cmd.tipo === 'escolherApagar') { await escolherApagar(); return true; }
  const p = prepararComando(cmd);
  if (!p) return false;
  if (p.timer) { await comandoTimer(p.timer); return true; }
  if (p.confirmar && p.confirmar.acao === 'registrar') {
    // Botões que valem a qualquer momento: "Sim" já leva as sessões, "Não" leva o que foi entendido.
    const m = adicionar('bot', p.texto, [{ rotulo: p.rotuloSim || 'Sim', tipo: 'exec', estilo: 'sim', valor: { acao: 'registrar', dados: p.confirmar.dados } }, ...(p.extras || []), { rotulo: p.rotuloNao || 'Não', tipo: 'corrigirReg', estilo: 'nao', valor: { est: p.confirmar.est } }]);
    m.persistente = true;
    estado.pendente = { tipo: 'acao', acao: 'registrar', dados: p.confirmar.dados, msg: m.id, est: p.confirmar.est };
    salvarHistorico();
  } else if (p.confirmar) {
    const m = adicionar('bot', p.texto, [{ rotulo: p.rotuloSim || 'Sim', tipo: 'sim' }, ...(p.extras || []), { rotulo: p.rotuloNao || 'Não', tipo: 'nao' }]);
    estado.pendente = { tipo: 'acao', acao: p.confirmar.acao, dados: p.confirmar.dados, msg: m.id };
    if (p.confirmar.est) estado.pendente.est = p.confirmar.est;
    salvarHistorico();
  } else if (p.completar) {
    const m = adicionar('bot', p.texto, p.botoes);
    estado.pendente = { tipo: 'completar', est: p.completar, msg: m.id };
    salvarHistorico();
  } else {
    adicionar('bot', p.texto, p.botoes);
    if (p.navegar) irPara(p.navegar, p.ancora);
  }
  return true;
}
async function comandoTimer(t) {
  const T = await import('../timer.js');
  if (t.pausar) { const e = T.obter(); if (!e.rodando) { adicionar('bot', 'O timer já está parado.'); return; } T.pausar(); adicionar('bot', `Pausei o timer em ${T.fmtRelogio(T.obter().restanteMs)}.`, [{ rotulo: 'Abrir timer', tipo: 'ir', valor: 'foco' }]); return; }
  const e = T.obter();
  if (e.rodando) { adicionar('bot', `O timer já está rodando: ${T.fmtRelogio(e.restanteMs)} de ${e.modo === 'foco' ? 'foco em ' + (e.materia || 'estudo') : T.MODOS[e.modo].toLowerCase()}.`, [{ rotulo: 'Abrir timer', tipo: 'ir', valor: 'foco' }]); return; }
  const materia = t.materia || e.materia || materias()[0]?.nome;
  if (!materia) { adicionar('bot', 'Antes, me diga a matéria: "iniciar foco de inglês". Ou cadastre matérias em Metas e matérias.'); return; }
  T.definirMateria(materia);
  if (e.modo !== 'foco') T.trocarModo('foco');
  T.iniciar();
  adicionar('bot', `Bora! Iniciei ${configMin(T)} minutos de foco em ${materia}. Quando terminar, eu registro a sessão para você. Bom estudo! 🦉`, [{ rotulo: 'Abrir timer', tipo: 'ir', valor: 'foco' }, { rotulo: 'Pausar timer', tipo: 'sugestao', valor: 'Pausar timer' }]);
}
const configMin = (T) => Math.round(T.obter().totalMs / 60000);

function irPara(destino, ancora) {
  setTimeout(() => {
    location.hash = destino;
    if (ancora) setTimeout(() => document.getElementById(ancora)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 500);
  }, 450);
}

/* ---------- Processamento ---------- */
async function processar(texto) {
  const id = identificarIntencao(texto);
  const n = id.normalizado;
  if (await tratarRespostaConfirmacao(n, false)) return;
  if (estado.pendente && estado.pendente.tipo === 'apagarTudo' && (await confirmarApagarTudo(texto)) !== false) return;
  // Registro em andamento: a mensagem pode completar ou corrigir ("2h", "era matemática", "ontem")
  const pend = estado.pendente;
  if (pend && pend.est) {
    const nova = interpretarEstudo(texto, opcoesFrase());
    const completa = nova && !nova.erro && !nova.faltaTempo && !nova.faltaMateria && !nova.faltaData;
    // frase nova e inteira (mesmo com erro, ex.: horário futuro) é um pedido novo, não uma correção
    const fraseNova = nova && (completa || (nova.erro && /\b(estudei|fiz|treinei|revisei|pratiquei|li)\b/i.test(texto)));
    if (!fraseNova) {
      const cmd = corrigirRegistro(pend.est, texto, pend.tipo === 'completar');
      if (cmd && cmd.est && cmd.est.erro) {
        // erro na correção (ex.: data que não existe): avisa e continua esperando a correção
        const m = adicionar('bot', `${cmd.est.erro} Tente de novo.`, [{ rotulo: 'Cancelar', tipo: 'nao' }]);
        marcarUsado(pend.msg);
        estado.pendente = { tipo: 'completar', est: pend.est, msg: m.id };
        salvarHistorico();
        return;
      }
      if (cmd) { marcarUsado(pend.msg); estado.pendente = null; await aplicarComando(cmd); return; }
    }
  }
  if (estado.pendente) marcarUsado(estado.pendente.msg);
  estado.pendente = null;
  // Pedido de ajuda sem dizer qual: mostra os assuntos.
  if (/^(tenho uma duvida|tenho duvida|uma duvida|duvida|duvidas|ajuda|me ajuda|me ajude|socorro|preciso de ajuda|nao sei usar|nao sei mexer|como usa|como usar|como usar o site|como funciona|como funciona o site)$/.test(n)) return mostrarCategorias();
  const duvidas = acharDuvidas(n);
  // "Como ligar o timer?" é uma dúvida, não uma ordem: perguntas começando assim não viram comando.
  const perguntaComo = /^(como|onde|cade|nao consigo|nao sei|nao acho|por que|porque|pq|o que e|oque e)\b/.test(n);
  if (!(perguntaComo && duvidas.length)) {
    const cmd = detectarComando(n, texto);
    if (cmd && (await aplicarComando(cmd))) return;
  }
  const r = id.ranking;
  const ctx = { n, materia: id.materia };
  // Dúvida sobre como usar o site: confirma qual é antes de responder.
  if (duvidas.length) {
    const topo = r.length ? r[0] : null;
    const ehDuvida = !topo || topo.id === 'site' || (pareceDuvida(n) && duvidas[0].pontos >= topo.pontos - 1) || duvidas[0].pontos > topo.pontos + 1.5;
    if (ehDuvida) return perguntarDuvida(duvidas.filter((x) => x.pontos >= Math.max(1.2, duvidas[0].pontos * 0.45)).slice(0, 3).map((x) => x.id));
  }
  if (!r.length) {
    if (id.ehAgradecimento) return void adicionar('bot', 'Por nada! Bons estudos — estou aqui quando precisar. 🦉');
    if (id.ehSaudacao) {
      const hh = new Date().getHours();
      const s = hh < 12 ? 'Bom dia' : hh < 18 ? 'Boa tarde' : 'Boa noite';
      const nome = prefs().nome;
      const hoje = C.minutosDoDia(D.hojeISO()), meta = C.metaDia();
      return void adicionar('bot', `${s}${nome ? ', ' + nome : ''}! Eu sou a Lumi, sua corujinha dos estudos. 🦉 ${registros().length ? (hoje >= meta ? `Hoje você já estudou ${h(hoje)} e bateu a meta!` : `Hoje você estudou ${h(hoje)}; faltam ${h(meta - hoje)} para a meta.`) : 'Posso registrar seus estudos, analisar sua semana e iniciar o timer de foco.'} Como posso ajudar?`, exemplos());
    }
    return naoEntendi();
  }
  // Pergunta clara (frase reconhecida) → responde direto. Só palavras soltas ou empate → pergunta "É isso?".
  const claro = r[0].pontos >= 3.5 && (r.length === 1 || r[0].pontos - r[1].pontos >= 0.6);
  if (!claro) return perguntarQual(r.slice(0, 3).map((x) => x.id), ctx);
  responder(r[0].id, ctx);
}

function comDigitando(fn) {
  estado.respondendo = true; avisar('digitando');
  setTimeout(async () => {
    try { await fn(); }
    catch (e) { console.error(e); estado.pendente = null; adicionar('bot', 'Ops, algo deu errado ao processar sua mensagem. Pode tentar de novo?'); }
    finally { estado.respondendo = false; avisar('pronto'); }
  }, LIMITES.ATRASO_DIGITANDO_MS);
}

/** Envio pelo campo de texto. Retorna {ok, motivo}. */
export function enviar(texto) {
  const lim = aplicarLimites(texto);
  if (!lim.ok) return lim;
  adicionar('user', lim.texto);
  comDigitando(() => processar(lim.texto));
  return { ok: true };
}

/** Clique em um botão de uma mensagem da Lumi. */
export function clicarBotao(msgId, indice) {
  const m = estado.mensagens.find((x) => x.id === msgId);
  if (!m || m.usado || estado.respondendo || !m.botoes || !m.botoes[indice]) return;
  const b = m.botoes[indice];
  m.usado = true;
  adicionar('user', b.rotulo);
  comDigitando(async () => {
    if (b.tipo === 'sim') await tratarRespostaConfirmacao('sim', true);
    else if (b.tipo === 'nao') await tratarRespostaConfirmacao('nao', true);
    else if (b.tipo === 'campo' && b.valor) {
      if (estado.pendente) { marcarUsado(estado.pendente.msg); estado.pendente = null; }
      const q = perguntaCampo(b.valor.campo, b.valor.est);
      const mm = adicionar('bot', q.texto, q.botoes);
      estado.pendente = { tipo: 'completar', est: b.valor.est, msg: mm.id };
      salvarHistorico();
    } else if (b.tipo === 'completar') {
      const v = b.valor || '';
      if (v && typeof v === 'object' && v.est) {
        if (estado.pendente && estado.pendente.msg !== m.id) marcarUsado(estado.pendente.msg);
        estado.pendente = { tipo: 'completar', est: v.est, msg: m.id };
      }
      await processar(String(typeof v === 'object' ? v.texto : v));
    }
    else if (b.tipo === 'exec' && b.valor && b.valor.acao === 'confirmarAlternativa') {
      if (estado.pendente) { marcarUsado(estado.pendente.msg); estado.pendente = null; }
      await aplicarComando({ tipo: 'registrar', est: b.valor.dados.est });
    } else if (b.tipo === 'corrigirReg' && b.valor) {
      if (estado.pendente) { marcarUsado(estado.pendente.msg); estado.pendente = null; }
      opcoesCorrecao(b.valor.est);
    } else if (b.tipo === 'exec' && b.valor) {
      // a confirmação clicada deixa de valer; outra pergunta em aberto continua valendo
      if (estado.pendente && (estado.pendente.msg === m.id || !estado.pendente.est)) { marcarUsado(estado.pendente.msg); estado.pendente = null; }
      const r = await executarAcao(b.valor.acao, b.valor.dados);
      adicionar('bot', r.texto, r.botoes);
    } else if (b.tipo === 'ir') {
      adicionar('bot', 'Abrindo…');
      irPara(String(b.valor || 'dashboard'));
    } else if (b.tipo === 'duvida') {
      if (estado.pendente) { marcarUsado(estado.pendente.msg); estado.pendente = null; }
      responderDuvida(b.valor);
    } else if (b.tipo === 'categoria') {
      if (estado.pendente) { marcarUsado(estado.pendente.msg); estado.pendente = null; }
      mostrarCategoria(b.valor);
    } else if (b.tipo === 'categorias') {
      if (estado.pendente) { marcarUsado(estado.pendente.msg); estado.pendente = null; }
      mostrarCategorias();
    } else if (b.tipo === 'intencao') {
      const ctx = estado.pendente ? estado.pendente.ctx : {};
      estado.pendente = null;
      responder(b.valor, ctx || {});
    } else if (b.tipo === 'apagarEscolha') {
      if (estado.pendente) { marcarUsado(estado.pendente.msg); estado.pendente = null; }
      if (b.valor === 'selecionar') await mostrarSelecaoApagar();
      else if (b.valor === 'todas') { const AP = await import('../apagar-dados.js'); await pedirApagarMaterias(AP.materiasParaApagar()); }
      else { adicionar('bot', 'Ok, não apaguei nada.'); salvarHistorico(); }
    } else if (b.tipo === 'sugestao') {
      if (estado.pendente) { marcarUsado(estado.pendente.msg); estado.pendente = null; }
      await processar(b.valor);
    }
  });
}

/** Sugestões organizadas por tópico (o tópico "registrar" usa as frases-modelo editáveis). */
export const TOPICOS = [
  { id: 'registrar', nome: 'Registrar estudo', icone: 'registrar', itens: null },
  { id: 'progresso', nome: 'Meu progresso', icone: 'estatisticas', itens: ['Estudei bem essa semana?', 'Quanto estudei hoje?', 'Quanto estudei este mês?', 'Qual matéria eu mais estudei?', 'Como está minha sequência?', 'Quanto falta para a meta de hoje?'] },
  { id: 'metas', nome: 'Metas e foco', icone: 'alvo', itens: ['O que devo estudar agora?', 'Meta de inglês 45 min', 'Mudar meta diária para 3h', 'Iniciar foco', 'Pausar timer'] },
  { id: 'site', nome: 'Conta e dados', icone: 'ajuda', itens: ['Tenho uma dúvida', 'Como apago um estudo?', 'Como salvo meus dados na conta?', 'Exportar planilha', 'Apagar tudo de {materia}', 'Apagar matérias', 'Apagar todos os dados', 'O que você sabe fazer?'] },
];
