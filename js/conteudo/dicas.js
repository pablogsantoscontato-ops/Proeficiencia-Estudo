/* Conteúdo da página Técnicas de estudo.
   Para adicionar: inclua um objeto { id, cat, t, d, passo }. */
export const CATEGORIAS = [
  { id: 'organizacao', nome: 'Organização', icone: 'calendario' },
  { id: 'ambiente', nome: 'Ambiente', icone: 'quarto' },
  { id: 'foco', nome: 'Foco', icone: 'alvo' },
  { id: 'memoria', nome: 'Memória', icone: 'livro' },
  { id: 'corpo', nome: 'Corpo e energia', icone: 'coracao' },
  { id: 'motivacao', nome: 'Motivação', icone: 'chama' },
];

export const DICAS = [
  { id: 'e11', cat: 'organizacao', t: 'Planeje a semana', d: 'Saber o que estudar em cada dia elimina a dúvida na hora de começar.', passo: 'No domingo, distribua as matérias pelos dias da semana e reserve um dia para revisão.' },
  { id: 'e10', cat: 'organizacao', t: 'Meta diária por matéria', d: 'Metas pequenas e claras são mais fáceis de cumprir todos os dias.', passo: 'Em Metas e matérias, defina minutos por dia para cada matéria (ex.: Inglês 30 min).' },
  { id: 'e12', cat: 'organizacao', t: 'Registre o que estudou', d: 'Anotar o conteúdo ajuda a revisar e a ver seu progresso.', passo: 'Ao registrar a sessão, escreva nas observações o tópico e o que ficou difícil.' },
  { id: 'e13', cat: 'ambiente', t: 'Lugar fixo de estudo', d: 'O cérebro associa o lugar à atividade e entra no modo foco mais rápido.', passo: 'Escolha um cantinho só para estudar, com o material à mão.' },
  { id: 'e14', cat: 'ambiente', t: 'Mesa organizada', d: 'Menos coisas à vista, menos distrações.', passo: 'Deixe na mesa apenas o que vai usar na sessão.' },
  { id: 'e15', cat: 'ambiente', t: 'Boa iluminação', d: 'Luz fraca cansa os olhos e dá sono.', passo: 'Prefira luz natural ou uma luminária clara vinda do lado oposto à mão que escreve.' },
  { id: 'e2', cat: 'foco', t: 'Celular fora de alcance', d: 'Só ter o celular à vista já diminui a atenção, mesmo sem mexer nele.', passo: 'Durante o bloco, deixe o celular em outro cômodo ou numa gaveta, no silencioso.' },
  { id: 'e3', cat: 'foco', t: 'Um objetivo por sessão', d: 'Saber exatamente o que fazer evita ficar "só olhando" o material.', passo: 'Antes de começar, escreva a meta da sessão: "fazer 20 exercícios de frações".' },
  { id: 'e4', cat: 'foco', t: 'O mais difícil primeiro', d: 'Sua energia é maior no começo da sessão.', passo: 'Comece pela matéria ou tarefa mais pesada e deixe revisões leves para o fim.' },
  { id: 'e1', cat: 'foco', t: 'Blocos de foco com pausas', d: 'Estudar com um tempo definido facilita começar e evita o cansaço de sessões longas.', passo: 'Use o timer de foco: 25 min estudando, 5 min de pausa; a cada 4 blocos, uma pausa longa.' },
  { id: 'e5', cat: 'memoria', t: 'Recordação ativa', d: 'Tentar lembrar sem olhar fixa muito mais do que reler.', passo: 'Ao terminar um tópico, feche o material e explique em voz alta ou escreva o que lembra.' },
  { id: 'e6', cat: 'memoria', t: 'Revisão espaçada', d: 'Revisar em intervalos crescentes combate o esquecimento.', passo: 'Revise o conteúdo 1 dia, 3 dias, 1 semana e 1 mês depois de estudar.' },
  { id: 'e7', cat: 'memoria', t: 'Flashcards', d: 'Pergunta de um lado, resposta do outro: ótimo para vocabulário e fórmulas.', passo: 'Crie 10 cartões por sessão e revise todos os dias, separando os que você errou.' },
  { id: 'e9', cat: 'memoria', t: 'Exercícios intercalados', d: 'Misturar tipos de questão treina o cérebro a escolher o método certo.', passo: 'Em vez de 20 questões do mesmo tipo, faça blocos misturados de assuntos diferentes.' },
  { id: 'e8', cat: 'memoria', t: 'Ensine para alguém', d: 'Explicar para outra pessoa mostra onde estão suas dúvidas.', passo: 'Explique o tema como se fosse para um amigo de 12 anos (pode ser imaginário).' },
  { id: 'e17', cat: 'corpo', t: 'Água e pausas ativas', d: 'Desidratação e muito tempo parado reduzem a concentração.', passo: 'Deixe uma garrafa de água por perto e levante para se alongar nas pausas.' },
  { id: 'e18', cat: 'corpo', t: 'Exercício físico', d: 'Atividade física melhora a atenção e o humor.', passo: 'Uma caminhada de 20 minutos antes de estudar já faz diferença.' },
  { id: 'e16', cat: 'corpo', t: 'Durma bem', d: 'É durante o sono que o cérebro consolida o que você aprendeu.', passo: 'Evite trocar horas de sono por estudo na véspera de provas.' },
  { id: 'e19', cat: 'motivacao', t: 'Regra dos 10 minutos', d: 'Começar é a parte mais difícil; depois, continuar é natural.', passo: 'Prometa a si mesmo estudar só 10 minutos. Se quiser parar depois, tudo bem.' },
  { id: 'e20', cat: 'motivacao', t: 'Acompanhe sua sequência', d: 'Ver os dias seguidos crescendo é um incentivo diário.', passo: 'Confira a sequência no Painel e tente não deixar passar dois dias sem estudar.' },
  { id: 'e21', cat: 'motivacao', t: 'Comemore pequenas vitórias', d: 'Reconhecer o progresso mantém a motivação a longo prazo.', passo: 'Ao bater a meta da semana, faça algo de que goste. Pergunte à Lumi "estudei bem essa semana?".' },
];
