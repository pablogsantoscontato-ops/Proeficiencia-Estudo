/* ==========================================================
   Ações da Lumi: além de responder, ela faz coisas.
   Ações que mudam dados pedem confirmação e oferecem "Desfazer";
   as que só mudam a tela (navegar, tema, nome, timer) são feitas na hora.
   ========================================================== */
import * as D from '../datas.js';
import * as C from '../calculos.js';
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
  { id: 'config', nome: 'Configurações', termos: ['config', 'ajuste', 'preferencia', 'backup', 'copia'] },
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

/** Recupera do texto original a grafia com acentos ("fisica" → "física"). */
function comAcentos(alvo, original) {
  const orig = String(original).split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  const ps = alvo.split(' ');
  for (let i = 0; i + ps.length <= orig.length; i++) {
    if (ps.every((w, j) => sem(orig[i + j]) === w)) return orig.slice(i, i + ps.length).join(' ').toLowerCase();
  }
  return alvo;
}

const titulo = (t) => t.replace(/(^|\s)(\p{L})/gu, (_, a, c) => a + c.toUpperCase());

/** Detecta um comando. Retorna null se a mensagem for uma pergunta comum. */
export function detectarComando(n, original) {
  const pergunta = /\?\s*$/.test(original.trim());

  // Registrar estudo: "estudei 2h de inglês ontem", "fiz 45 min de matemática", "registrar 1h30 de tecnologia"
  if (!pergunta && /\b(estudei|estudamos|fiz|pratiquei|revisei|li|treinei|registrar|registra|registre|anotar|anota|anote|lancar|adicionar|adiciona|salvar|salva)\b/.test(n)) {
    const min = lerDuracao(n);
    if (min !== null) {
      let materia = acharMateriaNoTexto(n);
      let nova = false;
      if (!materia) {
        const m = /\b(?:de|em|sobre)\s+([a-z][a-z0-9 ]{1,38}?)(?=\s+(?:hoje|ontem|anteontem|no dia|dia|as|agora|e|sobre|com|pela|pelo)\b|\s*$)/.exec(n.replace(/\d{1,2}(\.\d+)?\s*(h|hr|hrs|hora|horas|min|minutos?)\b/g, ' ').replace(/\s+/g, ' ').trim());
        if (m && !/^(estudo|estudar|hoje|ontem|tempo|foco)$/.test(m[1].trim())) { materia = titulo(comAcentos(m[1].trim(), original)); nova = true; }
      }
      const obsM = /(?:sobre|:)\s+(.{3,})$/.exec(original.trim());
      return { tipo: 'registrar', minutos: min, materia, nova, data: lerDia(n), obs: obsM && materia ? obsM[1].slice(0, 300) : '' };
    }
    if (/\b(registrar|anotar|lancar)\b.*\b(estudo|sessao)\b/.test(n)) return { tipo: 'pedirDados' };
  }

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

  // Apagar último registro
  if (/(apagar|apaga|apague|excluir|exclui|exclua|deletar|deleta|remover|remove|remova|desfazer)\s*(?:o |a |meu |minha )?(ultimo registro|ultima sessao|ultimo estudo|ultimo|ultima)/.test(n)) return { tipo: 'apagarUltimo' };

  // Timer
  if (/(iniciar|inicia|inicie|comecar|comeca|comece|ligar|liga|bora|vamos|start|rodar)\s*(?:um |o |a |uma )?(timer|foco|pomodoro|bloco|cronometro|sessao de foco)/.test(n) || /^(foco|pomodoro)( agora)?$/.test(n)) {
    return { tipo: 'timer', materia: acharMateriaNoTexto(n) };
  }
  if (/(pausar|pausa|parar|para|pare)\s*(?:o |a )?(timer|foco|pomodoro|cronometro)/.test(n)) return { tipo: 'pausarTimer' };

  // Backup / planilha
  if (/(exportar|exporta|baixar|baixa|salvar|gerar|fazer|faz|quero)\s*(?:uma |um |a |o |os |meus |minha |minhas )?(copia|backup|planilha|csv|excel|dados|meus dados|registros)/.test(n) && !/importar|restaurar/.test(n)) {
    return { tipo: 'exportar', planilha: /planilha|csv|excel/.test(n) };
  }
  if (/(importar|restaurar|recuperar)\s*(?:uma |um |a |o |meus )?(copia|backup|dados|planilha)/.test(n)) return { tipo: 'ir', pagina: 'config', ancora: 'sec-backup', texto: 'Para restaurar, abra Configurações → "Cópia de segurança" e escolha o arquivo .json ou .csv. Antes de mudar qualquer coisa, o site mostra o que tem no arquivo. Abrindo…' };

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
      texto: 'Claro! Me diga em uma frase, por exemplo: "estudei 1h30 de inglês hoje" ou "fiz 45 min de matemática ontem sobre frações". Ou use o formulário completo.',
      botoes: [{ rotulo: 'Abrir formulário', tipo: 'ir', valor: 'registrar?novo=1' }],
    };
    case 'registrar': {
      if (!cmd.materia) return { texto: `Entendi ${h(cmd.minutos)} de estudo, mas de qual matéria? Tente: "estudei ${D.fmtDur(cmd.minutos)} de inglês".`, botoes: materias().slice(0, 4).map((m) => ({ rotulo: `${h(cmd.minutos)} de ${m.nome}`, tipo: 'sugestao', valor: `estudei ${cmd.minutos} min de ${m.nome}${cmd.data !== D.hojeISO() ? ' em ' + D.fmtData(cmd.data) : ''}` })) };
      if (!cmd.data || !D.dataValida(cmd.data)) return { texto: 'Não entendi a data. Use "hoje", "ontem" ou o formato dd/mm (ex.: 05/12).' };
      if (cmd.data > D.hojeISO()) return { texto: 'Essa data ainda não chegou. Registre estudos de hoje ou de dias anteriores.' };
      if (cmd.minutos < 1 || cmd.minutos > MAX_SESSAO_MIN) return { texto: 'Uma sessão precisa ter entre 1 minuto e 16 horas.' };
      const dia = C.minutosDoDia(cmd.data);
      if (dia + cmd.minutos > 1440) return { texto: `Esse dia já tem ${h(dia)} registrados; com mais ${h(cmd.minutos)} passaria de 24 horas.` };
      const quando = cmd.data === D.hojeISO() ? 'hoje' : cmd.data === D.somarDias(D.hojeISO(), -1) ? 'ontem' : 'em ' + D.fmtData(cmd.data);
      const meta = C.metaDia(), total = dia + cmd.minutos;
      const txt = `Vou registrar ${h(cmd.minutos)} de ${cmd.materia}${cmd.nova ? ' (matéria nova)' : ''} ${quando}${cmd.obs ? ` — "${cmd.obs}"` : ''}. Com isso, o dia fica com ${h(total)} (${total >= meta ? 'meta batida!' : `faltam ${h(meta - total)} para a meta`}). Posso salvar?`;
      return { texto: txt, confirmar: { acao: 'registrar', dados: { data: cmd.data, materia: cmd.materia, minutos: cmd.minutos, inicio: null, foco: null, obs: cmd.obs } }, rotuloSim: 'Salvar', rotuloNao: 'Cancelar' };
    }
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
        texto: cmd.planilha ? 'Posso baixar uma planilha com todas as suas sessões (abre no Excel ou no Google Planilhas).' : 'Posso baixar uma cópia de segurança com todos os seus dados (sessões, matérias, metas, preferências e esta conversa). Quer baixar agora?',
        confirmar: { acao: cmd.planilha ? 'csv' : 'backup', dados: {} }, rotuloSim: 'Baixar', rotuloNao: 'Agora não',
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
      texto: 'Eu analiso seus estudos e também faço coisas por você:\n• Responder: "estudei bem essa semana?", "quanto estudei de inglês no mês?", "qual matéria mais estudei?", "como está minha sequência?", "o que estudar agora?"\n• Registrar: "estudei 1h30 de inglês hoje"\n• Metas: "mudar minha meta para 2h", "meta de tecnologia 45 min"\n• Timer: "iniciar foco de inglês"\n• Dados: baixar cópia ou planilha, apagar a última sessão, mudar o tema.\nSempre peço confirmação antes de mudar seus dados.',
      botoes: [
        { rotulo: 'Estudei bem essa semana?', tipo: 'sugestao', valor: 'Estudei bem essa semana?' },
        { rotulo: 'O que estudar agora?', tipo: 'sugestao', valor: 'O que devo estudar agora?' },
        { rotulo: 'Iniciar foco', tipo: 'sugestao', valor: 'Iniciar foco' },
      ],
    };
    default: return null;
  }
}

/** Executa uma ação confirmada. Retorna {texto, botoes?}. */
export async function executarAcao(acao, dados) {
  switch (acao) {
    case 'registrar': {
      const { salvarSessao } = await import('../registroRapido.js');
      const r = salvarSessao(dados);
      if (!r.ok) return { texto: 'Não consegui salvar: ' + r.erros[0] };
      const meta = C.metaDia(), dia = C.minutosDoDia(r.registro.data);
      return {
        texto: `Salvo! ${h(r.registro.minutos)} de ${r.registro.materia} em ${D.fmtData(r.registro.data)}. O dia está com ${h(dia)} ${dia >= meta ? '— meta batida!' : `(faltam ${h(meta - dia)} para a meta).`}`,
        botoes: [{ rotulo: 'Desfazer', tipo: 'exec', valor: { acao: 'apagar', dados: { id: r.registro.id, silencioso: true } } }, { rotulo: 'Ver no Painel', tipo: 'ir', valor: 'dashboard' }],
      };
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
    case 'backup': {
      const { baixarBackup } = await import('../backup.js');
      return { texto: `Baixei o arquivo ${await baixarBackup()}. Para restaurar, vá em Configurações → Cópia de segurança.` };
    }
    case 'csv': {
      const { baixarCSV } = await import('../backup.js');
      return { texto: `Baixei a planilha ${await baixarCSV()}.` };
    }
    case 'tema': salvarPrefs({ tema: dados.tema }); return { texto: `Voltei para o modo ${dados.tema}.` };
    case 'nome': salvarPrefs({ nome: dados.nome }); return { texto: `Certo, voltei a te chamar de ${dados.nome}.` };
    default: return { texto: 'Não reconheci essa ação.' };
  }
}
