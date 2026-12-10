/* Conteúdo da página Perguntas (FAQ) — dúvidas sobre estudar melhor.
   Para adicionar: inclua um objeto { id, cat, p, r }. */
export const CATEGORIAS = [
  { id: 'tempo', nome: 'Quanto estudar', icone: 'relogio' },
  { id: 'foco', nome: 'Foco e concentração', icone: 'alvo' },
  { id: 'memoria', nome: 'Memória e revisão', icone: 'livro' },
  { id: 'rotina', nome: 'Rotina e constância', icone: 'calendario' },
  { id: 'motivacao', nome: 'Motivação', icone: 'chama' },
  { id: 'idiomas', nome: 'Idiomas e tecnologia', icone: 'capelo' },
];

export const PERGUNTAS = [
  { id: 'p1', cat: 'tempo', p: 'Quantas horas por dia devo estudar?', r: 'Depende do objetivo e da rotina. Para quem trabalha ou estuda em outro lugar, 1 a 2 horas de estudo focado por dia já trazem um resultado enorme ao longo dos meses. Mais importante que muitas horas é estudar quase todos os dias, com atenção total. Comece com uma meta que você consegue cumprir e aumente aos poucos.' },
  { id: 'p2', cat: 'tempo', p: 'É melhor estudar muito em um dia ou um pouco todo dia?', r: 'Um pouco todo dia. Sessões espalhadas ao longo da semana fixam melhor o conteúdo do que uma maratona, porque o cérebro consolida o que aprendeu entre uma sessão e outra (especialmente durante o sono).' },
  { id: 'p3', cat: 'tempo', p: 'Quanto tempo deve durar cada sessão?', r: 'Blocos de 25 a 50 minutos com pausas de 5 a 10 minutos funcionam bem para a maioria das pessoas. Depois de 3 ou 4 blocos, faça uma pausa maior (15 a 30 minutos). O timer de foco do site já faz isso para você.' },
  { id: 'p4', cat: 'tempo', p: 'Tempo de aula conta como estudo?', r: 'Você decide, mas uma boa regra é registrar só o tempo em que você estava realmente estudando: assistindo com atenção, anotando, fazendo exercícios. Assim seus números mostram o esforço real.' },
  { id: 'p5', cat: 'foco', p: 'Como parar de me distrair com o celular?', r: 'Deixe o celular em outro cômodo ou dentro de uma gaveta durante o bloco de foco, com notificações silenciadas. Só olhar a tela bloqueada já tira sua atenção. Nas pausas, você pode usar à vontade.' },
  { id: 'p6', cat: 'foco', p: 'O que é a técnica Pomodoro?', r: 'É estudar em blocos curtos e cronometrados (tradicionalmente 25 minutos) separados por pausas curtas, com uma pausa longa a cada 4 blocos. O limite de tempo ajuda a começar e a manter o foco. O timer de foco do site segue essa ideia e ainda registra a sessão sozinho.' },
  { id: 'p7', cat: 'foco', p: 'Estudar com música atrapalha?', r: 'Para tarefas de leitura e memorização, músicas com letra costumam atrapalhar. Sons constantes (chuva, ruído branco) ou música instrumental baixa incomodam menos. Teste e observe sua concentração — o campo "Como foi sua concentração?" ajuda a comparar.' },
  { id: 'p8', cat: 'foco', p: 'Por que fico cansado rápido quando estudo?', r: 'Sono ruim, fome, pouca água, ambiente abafado e sessões longas sem pausa são causas comuns. Faça pausas de verdade (levante, se mexa), durma bem e alterne matérias difíceis com mais leves. Se o cansaço for constante, vale conversar com um profissional de saúde.' },
  { id: 'p9', cat: 'memoria', p: 'Por que esqueço o que estudei?', r: 'Esquecer é natural: sem revisão, boa parte do conteúdo some em poucos dias. A solução é revisar em intervalos crescentes (1 dia, 3 dias, 1 semana, 1 mês) e testar a memória em vez de só reler.' },
  { id: 'p10', cat: 'memoria', p: 'O que é recordação ativa?', r: 'É tentar lembrar sem olhar: fechar o livro e explicar o conteúdo, responder perguntas, fazer flashcards ou exercícios. Dá mais trabalho que reler, e é justamente por isso que fixa muito mais.' },
  { id: 'p11', cat: 'memoria', p: 'Resumos e grifos funcionam?', r: 'Grifar muito tem pouco efeito. Resumos ajudam quando você escreve com suas palavras, sem copiar. Melhor ainda: transformar o resumo em perguntas para responder depois.' },
  { id: 'p12', cat: 'rotina', p: 'Qual o melhor horário para estudar?', r: 'O horário em que você rende mais e consegue repetir quase todo dia. Registre o horário de início das sessões (ou use o timer) e pergunte à Lumi "em que horário eu mais estudo?" para descobrir o seu padrão.' },
  { id: 'p13', cat: 'rotina', p: 'O que é consistência no site?', r: 'É a porcentagem de dias em que você estudou dentro de um período. Ex.: estudou em 21 dos últimos 30 dias = 70%. Consistência alta costuma valer mais do que dias isolados com muitas horas.' },
  { id: 'p14', cat: 'rotina', p: 'Perdi minha sequência. E agora?', r: 'Normal! A sequência é um incentivo, não uma obrigação. Comece de novo hoje com um bloco pequeno. Veja também a consistência dos últimos 30 dias — ela mostra seu hábito de forma mais justa.' },
  { id: 'p15', cat: 'rotina', p: 'Como dividir o tempo entre várias matérias?', r: 'Defina uma meta diária para cada matéria em Metas e matérias (ex.: Inglês 30 min, Tecnologia 45 min). Comece pela mais difícil ou mais atrasada — a Lumi responde "o que devo estudar agora?" olhando suas metas.' },
  { id: 'p16', cat: 'motivacao', p: 'Como vencer a procrastinação?', r: 'Diminua a barreira de entrada: prometa só 10 minutos, deixe o material pronto e use o timer. Depois que começa, continuar é bem mais fácil. Registrar e ver o progresso no gráfico também motiva.' },
  { id: 'p17', cat: 'motivacao', p: 'E quando não tenho vontade nenhuma?', r: 'Faça uma versão mínima do estudo (revisar flashcards, ler 2 páginas) só para não quebrar o hábito. Dias fracos fazem parte; o que importa é a média ao longo das semanas.' },
  { id: 'p18', cat: 'motivacao', p: 'Vale a pena estudar nas férias ou no fim de semana?', r: 'Um pouco, sim, para manter o ritmo — mas descanso também é parte do aprendizado. Você pode definir quantos dias por semana pretende estudar e o site calcula a meta semanal com base nisso.' },
  { id: 'p19', cat: 'idiomas', p: 'Como estudar inglês todos os dias sem cansar?', r: 'Varie o formato: um dia gramática e exercícios, outro dia séries ou podcasts com legenda, outro leitura ou conversa. Registre tudo como "Inglês" e descreva nas observações o que fez, para lembrar depois.' },
  { id: 'p20', cat: 'idiomas', p: 'Como estudar programação/tecnologia?', r: 'Aprenda fazendo: depois de cada aula, escreva o código você mesmo e faça pequenos projetos. Anotar nas observações o que construiu ajuda a ver sua evolução ao longo dos meses.' },
];
