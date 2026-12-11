/* ==========================================================
   Dúvidas sobre como usar o site (para a Lumi).
   A pessoa escreve do jeito dela; a Lumi procura palavras e frases-chave,
   aceita pequenos erros de digitação e PERGUNTA se é aquela a dúvida
   antes de responder ("Sua dúvida é: ...? É isso?").
   Para acrescentar uma dúvida: copie um item da lista e mude os textos.
   ========================================================== */

export const CATEGORIAS_DUVIDA = [
  { id: 'registrar', nome: 'Registrar meus estudos' },
  { id: 'provas', nome: 'Provas, notas e ADO' },
  { id: 'metas', nome: 'Metas, matérias e timer' },
  { id: 'dados', nome: 'Conta e dados' },
  { id: 'tela', nome: 'Letra, tela e avisos' },
];

/* p: a dúvida, escrita do jeito que a pessoa perguntaria.
   frases: pedaços de frase que indicam essa dúvida (sem acento, minúsculas).
   palavras: palavras soltas que ajudam a reconhecer.
   r: resposta curta, em passos.  ir: [página, rótulo do botão].  ajuda: tópico da página Ajuda. */
export const DUVIDAS = [
  /* ---------- Registrar ---------- */
  { id: 'registrar', cat: 'registrar', p: 'Como eu registro (anoto) um estudo?',
    frases: ['como registro', 'como registrar', 'como anoto', 'como anotar', 'como marco que estudei', 'como coloco que estudei', 'onde registro', 'onde anoto', 'salvar estudo', 'registrar estudo', 'colocar o que estudei', 'lancar estudo', 'adicionar estudo', 'nova sessao', 'marcar estudo'],
    palavras: ['registrar', 'registro', 'anotar', 'anoto', 'sessao', 'lancar', 'adicionar'],
    r: 'É fácil:\n1) Toque no botão + (no celular, no meio da barra de baixo) ou abra "Registrar estudo".\n2) Escolha a matéria e o tempo.\n3) Toque em "Salvar sessão".\nOu me diga aqui mesmo: "estudei 1 hora de inglês hoje" que eu anoto para você.',
    ir: ['registrar?novo=1', 'Registrar agora'], ajuda: 'registrar' },
  { id: 'outro-dia', cat: 'registrar', p: 'Como registro um estudo de ontem ou de outro dia?',
    frases: ['de ontem', 'outro dia', 'dia anterior', 'dia que passou', 'esqueci de registrar', 'esqueci de anotar', 'esqueci de marcar', 'semana passada', 'data errada', 'mudar a data', 'trocar a data'],
    palavras: ['ontem', 'esqueci', 'data', 'anteontem'],
    r: 'Pode sim:\n1) Abra "Registrar estudo".\n2) No campo "Dia do estudo", escolha o dia (só não aceita dias que ainda não chegaram).\n3) Escolha a matéria e o tempo e toque em "Salvar sessão".\nOu me diga: "estudei 40 minutos de matemática ontem".',
    ir: ['registrar?novo=1', 'Registrar agora'], ajuda: 'registrar' },
  { id: 'editar', cat: 'registrar', p: 'Como corrijo ou apago um estudo que anotei?',
    frases: ['como corrijo', 'como corrigir', 'como edito', 'como editar', 'como apago uma', 'como apagar uma', 'como excluir', 'como excluo', 'anotei errado', 'registrei errado', 'coloquei errado', 'tempo errado', 'materia errada', 'apagar sessao', 'excluir sessao', 'mudar uma sessao'],
    palavras: ['corrigir', 'corrijo', 'editar', 'edito', 'excluir', 'excluo', 'errado', 'errada', 'consertar'],
    r: '1) Abra "Registrar estudo" e desça até o "Histórico".\n2) Ache a sessão (dá para filtrar por matéria ou dia).\n3) Toque no lápis para corrigir ou na lixeira para apagar.\nPara apagar várias, toque em "Selecionar", marque e toque em Excluir.',
    ir: ['registrar', 'Abrir o Histórico'], ajuda: 'editar' },
  { id: 'nao-salvou', cat: 'registrar', p: 'Por que o site não salvou meu estudo?',
    frases: ['nao salvou', 'nao salva', 'nao deixa salvar', 'nao consigo salvar', 'nao aceita', 'deu erro', 'aparece erro', 'sessao igual', 'ja existe', 'repetida', 'duplicada', 'nao deixou'],
    palavras: ['erro', 'repetida', 'repetido', 'duplicada', 'duplicado', 'igual', 'bloqueou'],
    r: 'Os motivos mais comuns:\n• Já existe uma sessão com tudo igual (mesmo dia, matéria, tempo, horário e anotação). O site não salva duas iguais para não repetir. Mude algum campo se for outra sessão.\n• O dia passaria de 24 horas somando as sessões.\n• A data é de um dia que ainda não chegou.\nA mensagem em vermelho embaixo do campo diz qual foi.',
    ir: ['registrar', 'Abrir Registrar'], ajuda: 'limites' },

  /* ---------- Provas ---------- */
  { id: 'marcar-prova', cat: 'provas', p: 'Como marco uma prova?',
    frases: ['marcar prova', 'marco uma prova', 'marco a prova', 'colocar prova', 'adicionar prova', 'anotar prova', 'cadastrar prova', 'data da prova', 'dia da prova', 'tenho prova', 'vou ter prova'],
    palavras: ['prova', 'provas', 'exame', 'avaliacao', 'teste'],
    r: '1) Abra o "Calendário".\n2) Toque em "Marcar prova".\n3) Escolha o dia. A matéria, o horário e o que vai cair são opcionais.\n4) Toque em Salvar. O site avisa antes do dia da prova.',
    ir: ['calendario', 'Abrir o Calendário'], ajuda: 'provas' },
  { id: 'notas', cat: 'provas', p: 'Como lanço minhas notas da faculdade?',
    frases: ['lancar nota', 'lanco a nota', 'colocar nota', 'minhas notas', 'minha nota', 'minha media', 'calcular media', 'peso da prova', 'nota da prova', 'quanto preciso tirar'],
    palavras: ['nota', 'notas', 'media', 'peso', 'semestre', 'faculdade'],
    r: '1) Em Configurações, em "Onde você estuda?", escolha "Faculdade ou universidade".\n2) Abra "Provas e notas" no menu.\n3) Quando sair o resultado, toque em "Lançar nota" na prova.\nO peso e o "vale quanto" são opcionais; o site calcula a média sozinho.',
    ir: ['provas', 'Abrir Provas e notas'], ajuda: 'provas' },
  { id: 'ado', cat: 'provas', p: 'O que é ADO e como marco que entreguei?',
    frases: ['o que e ado', 'marcar ado', 'entreguei a ado', 'entregar ado', 'marcar entregue', 'atividade extra'],
    palavras: ['ado', 'ados', 'entregue', 'entreguei', 'atividade'],
    r: 'ADO é a atividade extra do semestre (normalmente 4).\n1) Abra "Provas e notas" e toque em "Marcar ADO".\n2) Quando entregar, toque em "Marcar entregue".\nOs pontos da ADO são opcionais: só contam na média se você ligar isso em Ajustes.',
    ir: ['provas', 'Abrir Provas e notas'], ajuda: 'provas' },
  { id: 'ado-pontos', cat: 'provas', p: 'Como faço os pontos da ADO contarem na média?',
    frases: ['ponto da ado', 'pontos da ado', 'pontos de ado', 'ado vale ponto', 'ado conta', 'ado na media', 'ponto extra', 'pontos extras', 'lancar pontos'],
    palavras: ['pontos', 'ponto', 'extra', 'bonus'],
    r: '1) Abra "Provas e notas".\n2) Toque em "Ajustes".\n3) Em "As ADOs dão pontos na média?", escolha "Contar na média".\n4) Quando o professor divulgar (às vezes só no fim do semestre), toque em "Lançar pontos" na ADO.\nSe escolher "Não usar", os pontos já lançados ficam guardados.',
    ir: ['provas', 'Abrir Provas e notas'], ajuda: 'provas' },
  { id: 'aviso-prova', cat: 'provas', p: 'Como funciona o aviso de prova? Posso ser avisado antes?',
    frases: ['aviso da prova', 'aviso de prova', 'lembrete da prova', 'lembrete de prova', 'me avisar', 'me avisa', 'avisar antes', 'dias antes', 'semana antes', 'lembrar da prova', 'nao avisou'],
    palavras: ['aviso', 'avisos', 'avisar', 'lembrete', 'lembretes', 'lembrar', 'antecedencia'],
    r: 'O site avisa 1 dia antes e no dia da prova, com um som suave.\nPara ser avisado mais cedo:\n1) Abra Configurações.\n2) Em "Avisar com quanto tempo antes", escolha 3 dias, 7 dias ou "Outro".\nO aviso aparece quando o site está aberto em alguma aba.',
    ir: ['config', 'Abrir Configurações'], ajuda: 'provas' },

  /* ---------- Metas, matérias, timer ---------- */
  { id: 'meta', cat: 'metas', p: 'Como mudo minha meta de estudo?',
    frases: ['mudar a meta', 'mudar minha meta', 'trocar a meta', 'diminuir a meta', 'aumentar a meta', 'meta diaria', 'meta por dia', 'quanto quero estudar'],
    palavras: ['meta', 'metas', 'objetivo'],
    r: '1) Abra "Metas e matérias".\n2) Em "Meta geral", ajuste as horas por dia e os dias por semana.\nOu me diga: "mudar minha meta para 2 horas".',
    ir: ['metas', 'Abrir Metas'], ajuda: 'metas' },
  { id: 'materia', cat: 'metas', p: 'Como coloco ou tiro uma matéria?',
    frases: ['nova materia', 'adicionar materia', 'colocar materia', 'cadastrar materia', 'criar materia', 'tirar materia', 'apagar materia', 'remover materia', 'mudar o nome', 'cor da materia'],
    palavras: ['materia', 'materias', 'disciplina', 'disciplinas'],
    r: '1) Abra "Metas e matérias".\n2) Toque em "Adicionar matéria" (ou numa sugestão).\n3) Para renomear, toque no nome; para trocar a cor, no quadradinho colorido.\nRemover uma matéria não apaga os estudos dela.',
    ir: ['metas', 'Abrir Metas e matérias'], ajuda: 'metas' },
  { id: 'timer', cat: 'metas', p: 'Como uso o timer (relógio de foco)?',
    frases: ['como uso o timer', 'usar o timer', 'ligar o timer', 'iniciar o timer', 'o relogio', 'cronometro', 'pomodoro', 'contar o tempo', 'marcar o tempo'],
    palavras: ['timer', 'cronometro', 'relogio', 'pomodoro', 'foco'],
    r: '1) Abra "Timer de foco".\n2) Escolha a matéria em "Estudando agora".\n3) Toque em COMEÇAR.\nNo fim, o estudo é anotado sozinho e começa uma pausa. Ou me diga: "iniciar foco de inglês".',
    ir: ['foco', 'Abrir o timer'], ajuda: 'foco' },
  { id: 'volume', cat: 'metas', p: 'Como mudo o volume do som?',
    frases: ['volume', 'som alto', 'som baixo', 'som muito', 'tirar o som', 'desligar o som', 'nao ouvi', 'nao tocou', 'mais alto', 'mais baixo'],
    palavras: ['volume', 'som', 'barulho', 'alto', 'baixo', 'mudo'],
    r: '1) Abra Configurações.\n2) No cartão "Escola ou faculdade, lembretes e sons", escolha o volume do aviso de prova e o do timer: Baixo, Médio, Alto ou Personalizar.\n3) Toque em "Ouvir" para testar.\nNo celular, o som só toca depois de você tocar em algum botão do site.',
    ir: ['config', 'Abrir Configurações'], ajuda: 'foco' },

  /* ---------- Dados ---------- */
  { id: 'conta', cat: 'dados', p: 'Como salvo meus estudos para não perder?',
    frases: ['criar conta', 'criar uma conta', 'fazer conta', 'fazer cadastro', 'me cadastrar', 'salvar meus dados', 'salvar meus estudos', 'guardar meus dados', 'nao perder', 'fazer backup', 'salvar copia', 'salvar progresso', 'como cadastro'],
    palavras: ['conta', 'cadastro', 'cadastrar', 'backup', 'copia', 'salvar', 'guardar', 'progresso'],
    r: 'Crie uma conta (é grátis e opcional):\n1) Toque em "Entrar" no alto da tela.\n2) Toque em "Criar conta", escreva seu e-mail e uma senha.\n3) Abra o e-mail que chegar e toque no link.\nPronto: tudo fica salvo sozinho na sua conta, sem precisar baixar arquivo.',
    ir: ['conta?modo=criar', 'Criar conta'], ajuda: 'conta' },
  { id: 'outro-aparelho', cat: 'dados', p: 'Como vejo meus estudos em outro celular ou computador?',
    frases: ['outro celular', 'outro computador', 'outro aparelho', 'celular novo', 'computador novo', 'trocar de celular', 'restaurar', 'importar', 'passar os dados', 'levar os dados', 'recuperar meus dados', 'nos dois', 'no celular e no computador'],
    palavras: ['restaurar', 'importar', 'recuperar', 'transferir', 'sincronizar', 'aparelho'],
    r: '1) Neste aparelho, entre na sua conta (botão "Entrar" no alto da tela). Os estudos daqui vão para a conta.\n2) No outro celular ou computador, abra o site e entre com o mesmo e-mail.\nPronto: os estudos aparecem lá, e tudo o que mudar num aparece no outro.',
    ir: ['conta', 'Abrir minha conta'], ajuda: 'conta' },
  { id: 'entrar', cat: 'dados', p: 'Como entro na minha conta? Esqueci a senha.',
    frases: ['fazer login', 'entrar na conta', 'entrar na minha conta', 'nao consigo entrar', 'senha errada', 'trocar a senha', 'mudar a senha', 'como entro', 'como entrar', 'sair da conta', 'entrar com o google', 'login com google'],
    palavras: ['login', 'logar', 'entrar', 'google', 'email'],
    r: '1) Toque em "Entrar" no alto da tela.\n2) Escreva o e-mail e a senha e toque em "Entrar" (ou use "Continuar com o Google", se aparecer).\nEsqueceu a senha? Toque em "Esqueci minha senha", embaixo do botão Entrar.\nAinda não confirmou o e-mail? Abra a mensagem que enviamos (veja o spam).',
    ir: ['conta', 'Abrir a tela de entrar'], ajuda: 'entrar-erro' },
  { id: 'esqueci', cat: 'dados', p: 'Esqueci minha senha. Como crio outra?',
    frases: ['esqueci a senha', 'esqueci minha senha', 'perdi a senha', 'nao lembro a senha', 'recuperar senha', 'recuperar a senha', 'redefinir senha', 'senha nova', 'nova senha'],
    palavras: ['esqueci', 'senha', 'recuperar', 'redefinir'],
    r: '1) Toque em "Entrar" no alto da tela e depois em "Esqueci minha senha".\n2) Escreva o e-mail da sua conta e toque em "Enviar link".\n3) Abra o e-mail que chegar (veja o spam) e toque no link.\n4) Escolha a senha nova. Seus estudos continuam salvos.',
    ir: ['esqueci-senha', 'Abrir Esqueci minha senha'], ajuda: 'esqueci-senha' },
  { id: 'perfil', cat: 'dados', p: 'Como mudo minha idade ou onde estudo (escola ou faculdade)?',
    frases: ['mudar idade', 'mudar minha idade', 'trocar idade', 'idade errada', 'meu perfil', 'editar perfil', 'mudar perfil', 'faco faculdade', 'mudei de escola', 'entrei na faculdade', 'mudar para faculdade', 'mudar para escola', 'onde estudo'],
    palavras: ['perfil', 'idade', 'anos', 'faculdade', 'escola', 'cursinho', 'universidade'],
    r: 'Com conta: abra "Meu perfil" no menu, mude a idade ou onde estuda e toque em Salvar. Idade e onde estuda só podem mudar uma vez por dia, então confira antes de salvar.\nSem conta: vá em Configurações → "Onde você estuda?".',
    ir: ['perfil', 'Abrir Meu perfil'], ajuda: 'perfil' },
  { id: 'sumiu', cat: 'dados', p: 'Meus dados sumiram. E agora?',
    frases: ['sumiu', 'sumiram', 'desapareceu', 'desapareceram', 'perdi meus', 'perdi tudo', 'apagou tudo', 'nao aparece mais', 'cade meus'],
    palavras: ['sumiu', 'sumiram', 'perdi', 'desapareceu', 'cade'],
    r: 'Calma:\n• Tem conta? Toque em "Entrar" no alto da tela e entre com o mesmo e-mail: tudo volta.\n• Sem conta, os estudos ficam só no aparelho, e janela anônima ou "limpar dados de navegação" apagam o que estava nele.\nPara não perder mais nada, crie uma conta (é grátis).',
    ir: ['conta', 'Entrar'], ajuda: 'sumiram' },
  { id: 'apagar-tudo', cat: 'dados', p: 'Como apago todos os meus dados?',
    frases: ['apagar tudo', 'apagar todos', 'zerar', 'comecar do zero', 'limpar tudo', 'resetar'],
    palavras: ['zerar', 'resetar', 'limpar'],
    r: '1) Abra Configurações → "Limpeza dos dados".\n2) Toque em "Apagar todos os dados". O site pede duas confirmações.\nSe você entrou numa conta, os estudos são apagados da conta também. Para apagar a conta inteira: Minha conta → "Excluir minha conta".',
    ir: ['config', 'Abrir Configurações'], ajuda: 'apagar' },

  /* ---------- Tela ---------- */
  { id: 'letra', cat: 'tela', p: 'Como aumento o tamanho da letra?',
    frases: ['letra grande', 'letra maior', 'letra pequena', 'letra miuda', 'aumentar a letra', 'aumentar letra', 'nao consigo ler', 'nao enxergo', 'texto maior', 'tamanho da letra', 'tamanho do texto', 'botoes maiores'],
    palavras: ['letra', 'letras', 'enxergar', 'enxergo', 'pequeno', 'pequena', 'zoom', 'ler'],
    r: '1) Abra Configurações.\n2) Em "Tamanho do texto", escolha "Grande" ou "Enorme".\nTodo o site fica com letras e botões maiores.',
    ir: ['config', 'Abrir Configurações'], ajuda: 'comecar' },
  { id: 'tema', cat: 'tela', p: 'Como deixo a tela clara ou escura?',
    frases: ['tela escura', 'tela clara', 'fundo branco', 'fundo preto', 'modo escuro', 'modo claro', 'muito escuro', 'muito claro', 'mudar a cor'],
    palavras: ['escuro', 'escura', 'clara', 'claro', 'tema', 'cor'],
    r: 'Toque no botão de sol/lua no alto da tela.\nOu abra Configurações → "Tema" e escolha Escuro, Claro ou Sistema.',
    ir: ['config', 'Abrir Configurações'], ajuda: 'comecar' },
  { id: 'avisos-celular', cat: 'tela', p: 'Como recebo os avisos no celular?',
    frases: ['aviso no celular', 'avisos no celular', 'notificacao', 'notificacoes', 'permitir avisos', 'receber aviso', 'receber avisos'],
    palavras: ['notificacao', 'notificacoes', 'celular', 'permitir'],
    r: '1) Abra Configurações.\n2) Em "Avisos no celular ou computador", toque em "Permitir avisos" e aceite no navegador.\nOs avisos chegam enquanto o site estiver aberto em alguma aba (pode ficar em segundo plano).',
    ir: ['config', 'Abrir Configurações'], ajuda: 'provas' },
];

/* ---------- Reconhecimento ---------- */
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Aceita 1 letra errada, faltando ou sobrando em palavras de 5 letras ou mais (erros de digitação). */
function quaseIgual(a, b) {
  if (a === b) return true;
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, dif = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++dif > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return dif + (a.length - i) + (b.length - j) <= 1;
}
const temPalavra = (tokens, w) => tokens.some((t) => t === w || (w.length >= 6 && t.startsWith(w)) || quaseIgual(t, w));
// "como EU registro", "como faço PRA registrar": essas palavras não mudam a dúvida.
const ENCHIMENTO = new Set(['eu', 'a', 'o', 'os', 'as', 'um', 'uma', 'pra', 'pro', 'para', 'por', 'favor', 'faco', 'fazer', 'faz', 'ai', 'entao', 'agora', 'aqui', 'isso', 'esse', 'essa', 'meu', 'minha', 'meus', 'minhas', 'ta', 'esta', 'e', 'que', 'q', 'vc', 'voce', 'lumi', 'oi', 'ola', 'gostaria', 'queria', 'quero', 'saber', 'de', 'do', 'da', 'no', 'na', 'se']);
const semEnchimento = (t) => t.split(' ').filter((w) => w && !ENCHIMENTO.has(w)).join(' ');
const PEQUENAS = new Set(['a', 'o', 'e', 'de', 'da', 'do', 'um', 'uma', 'que', 'eu', 'me', 'minha', 'meu', 'no', 'na', 'em', 'como']);

/** Procura dúvidas parecidas com o texto. Retorna [{id, pontos}] da mais provável para a menos. */
export function acharDuvidas(texto) {
  const n = semAcento(texto).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n) return [];
  const tokens = n.split(' ');
  const enxuto = ' ' + semEnchimento(n) + ' ';
  return DUVIDAS.map((d) => {
    let p = 0;
    d.frases.forEach((f) => {
      if (n.includes(f) || enxuto.includes(' ' + semEnchimento(f) + ' ')) p += 4 + f.split(' ').length * 0.3;
      else {
        // frase com as palavras em outra ordem ou com erro de digitação
        const ws = f.split(' ').filter((w) => !PEQUENAS.has(w));
        if (ws.length >= 2 && ws.every((w) => temPalavra(tokens, w))) p += 2.5;
      }
    });
    d.palavras.forEach((w) => { if (temPalavra(tokens, w)) p += 1.2; });
    return { id: d.id, pontos: p };
  }).filter((x) => x.pontos >= 1.2).sort((a, b) => b.pontos - a.pontos);
}

export const duvida = (id) => DUVIDAS.find((d) => d.id === id);
export const duvidasDaCategoria = (cat) => DUVIDAS.filter((d) => d.cat === cat);

/** A mensagem parece um pedido de ajuda para usar o site ("como faço", "não consigo"...). */
export const pareceDuvida = (n) => /\b(como|onde|cade|nao consigo|nao sei|nao acho|nao aparece|nao entendi|duvida|ajuda|socorro|tem como|da pra|da para|consigo|posso|por que|porque|pq|o que e|oque e)\b/.test(n);
