/* Conteúdo da página Ajuda — como usar cada ferramenta do site.
   Formato: { id, cat, t, intro, passos: [], campos?: [[nome, explicação]], exemplo?, link?: [href, rótulo] }.
   O "id" é usado pelos botões "?" de cada página (#ajuda?topico=id). */
export const CATEGORIAS = [
  { id: 'comecar', nome: 'Primeiros passos', icone: 'brilho' },
  { id: 'registros', nome: 'Registros', icone: 'registrar' },
  { id: 'estatisticas', nome: 'Gráficos e calendário', icone: 'estatisticas' },
  { id: 'metas', nome: 'Metas, matérias e foco', icone: 'alvo' },
  { id: 'assistente', nome: 'Lumi, a corujinha', icone: 'assistente' },
  { id: 'dados', nome: 'Dados e backup', icone: 'dados' },
  { id: 'problemas', nome: 'Problemas comuns', icone: 'alerta' },
];

export const AJUDA = [
  /* ---------- Primeiros passos ---------- */
  { id: 'comecar', cat: 'comecar', t: 'Por onde começar', intro: 'Em três passos o site já começa a mostrar seus números.',
    passos: [
      'Na tela de boas-vindas, toque em "Começar", escolha quanto quer estudar por dia e toque em "Pronto, começar a usar". São só 2 passos (dá para rever em Configurações → Apresentação).',
      'Cadastre suas matérias (ex.: Inglês, Tecnologia) em Metas e matérias — três já vêm prontas como exemplo.',
      'Sempre que estudar, registre: pelo cartão do Painel, pelo timer de foco (registra sozinho) ou dizendo à Lumi "estudei 1h de inglês hoje".',
      'Depois de alguns dias, veja o Painel, as Estatísticas e o Calendário para acompanhar sua evolução.',
    ],
    link: ['#dashboard', 'Ir para o Painel'] },
  { id: 'rapido', cat: 'comecar', t: 'Registro rápido no Painel', intro: 'O cartão "Estudou agora há pouco?" aparece no Painel enquanto a meta do dia não foi batida.',
    passos: [
      'Toque na matéria (ou em "Outra" para escrever uma nova).',
      'Toque no tempo: 15 min, 25 min, 30 min… até 2 horas.',
      'Toque em "Salvar estudo de hoje". O Painel é atualizado na hora.',
      'Para dias anteriores, horário de início ou observações, use "Mais detalhes".',
    ] },

  /* ---------- Registros ---------- */
  { id: 'registrar', cat: 'registros', t: 'Como registrar uma sessão de estudo', intro: 'Cada sessão é um bloco de estudo de uma matéria. Você pode registrar várias sessões no mesmo dia.',
    passos: [
      'Abra "Registrar estudo" (no celular, o botão + no meio da barra de baixo).',
      'Confira o dia, escolha a matéria e o tempo.',
      'Se quiser, informe o horário de início, a concentração e o que estudou.',
      'Toque em "Salvar sessão". A prévia mostra como fica o total do dia antes de salvar.',
    ],
    campos: [
      ['Dia do estudo', 'O dia em que você estudou. Já vem com hoje; pode ser qualquer dia anterior (não aceita datas futuras).'],
      ['Matéria', 'Toque num dos atalhos coloridos ou escreva (até 40 letras). Uma matéria nova entra sozinha na sua lista.'],
      ['Horas e minutos', 'Quanto tempo durou a sessão. Os botões prontos (15 min a 2h) preenchem os dois campos. Uma sessão vai de 1 minuto a 16 horas; o dia todo, no máximo 24 horas.'],
      ['Começou às (opcional)', 'Hora de início. Serve para descobrir em que período do dia você mais estuda.'],
      ['Concentração (opcional)', 'De 1 (muito disperso) a 5 (muito focado). Ajuda a comparar horários e lugares de estudo.'],
      ['O que você estudou? (opcional)', 'Anotações livres de até 5.000 caracteres (umas duas páginas), com contador. No histórico aparece o começo; toque em "Ler anotação inteira" para ver tudo.'],
    ],
    exemplo: 'Dia 10/12, Inglês, 1h30, começou às 19:00, concentração 4, "revisei o present perfect e fiz 20 exercícios".',
    link: ['#registrar?novo=1', 'Registrar agora'] },
  { id: 'editar', cat: 'registros', t: 'Como editar ou excluir uma sessão', intro: 'Todas as sessões podem ser corrigidas a qualquer momento.',
    passos: ['Em Registrar estudo, encontre a sessão no Histórico.', 'Para apagar várias de uma vez, toque em "Selecionar" no topo do Histórico, marque as sessões (ou "Selecionar todas", que respeita os filtros) e toque em Excluir.', 'Esqueceu de ligar ou de parar o timer? Em Timer de foco, a lista "Sessões de hoje" tem o lápis para corrigir o tempo e a lixeira para excluir.', 'Toque no lápis para editar: o formulário é preenchido com os dados dela.', 'Ou toque na lixeira para excluir (o site pede confirmação).', 'No Calendário, toque no dia e depois no lápis da sessão para editar direto.'] },
  { id: 'historico', cat: 'registros', t: 'Como pesquisar sessões antigas', intro: 'O Histórico tem filtros que funcionam juntos.',
    passos: ['Matéria: mostra só as sessões dela, com o total no topo.', 'Dia: escolha uma data específica.', 'Pesquisar: digite uma data (07/12) ou uma palavra das observações ("verbos").', 'Ordem: mais recentes, mais antigos ou mais longos.'] },
  { id: 'limites', cat: 'registros', t: 'Limites para manter o site estável', intro: 'Os limites evitam erros de digitação e mantêm tudo rápido.',
    passos: ['Anotações: até 5.000 caracteres por sessão.', 'Nome de matéria: até 40 caracteres; até 40 matérias.', 'Sessão: de 1 minuto a 16 horas. Dia: no máximo 24 horas somando as sessões.', 'Datas futuras não são aceitas.'] },

  /* ---------- Gráficos e calendário ---------- */
  { id: 'dashboard', cat: 'estatisticas', t: 'Como ler o Painel', intro: 'O Painel é o resumo dos seus estudos em uma tela.',
    passos: [
      'Anel grande: quanto da meta de hoje você já cumpriu, com as matérias do dia.',
      'Esta semana / Este mês: tempo total, com a barra da meta semanal e um mini gráfico dos últimos 30 dias.',
      'Sequência: dias seguidos com estudo (hoje ainda conta até o fim do dia), recorde e dias seguidos batendo a meta.',
      'Consistência: em quantos dos últimos 30 dias você estudou.',
      'Evolução: últimos 7 dias comparados aos 7 anteriores.',
      'Gráfico dos 7 dias: barras empilhadas por matéria, com a linha da meta.',
    ] },
  { id: 'estatisticas', cat: 'estatisticas', t: 'Como usar as Estatísticas (até 30 anos)', intro: 'Os gráficos se ajustam sozinhos ao período para nunca travar.',
    passos: [
      'Escolha o período: 7 dias, 30 dias, 90 dias, 1 ano, Tudo ou Personalizado.',
      'Agrupar: "Automático" usa barras por dia (até ~45 dias), por semana (até 1 ano), por mês (até 8 anos) ou por ano. Você pode forçar outro modo — se ele geraria barras demais, o site sobe para o próximo nível.',
      'Matéria: filtra os gráficos de tempo, acumulado, dia da semana e horário por uma matéria.',
      'Passe o dedo ou o mouse nas barras para ver totais, média diária e dias com estudo.',
      'Com poucos dados, os gráficos ficam menores e aparece um aviso; com muitos, as barras afinam e o eixo mostra menos rótulos.',
    ],
    campos: [
      ['Tempo de estudo', 'Total por dia/semana/mês/ano, com a linha da meta do período.'],
      ['Por matéria', 'Rosca com a divisão do tempo (as 9 maiores + "Outras").'],
      ['Total acumulado', 'Quanto você já somou ao longo do período.'],
      ['Média por dia da semana', 'Seus dias mais fortes e mais fracos.'],
      ['Horários', 'Madrugada, manhã, tarde e noite (usa o "Começou às").'],
      ['Dias em relação à meta', 'Quantos dias bateram a meta, passaram da metade, ficaram abaixo ou sem estudo.'],
    ],
    link: ['#estatisticas', 'Abrir Estatísticas'] },
  { id: 'calendario', cat: 'estatisticas', t: 'Como usar o Calendário', intro: 'Cada dia é um quadrado: quanto mais vermelho, mais perto (ou além) da meta.',
    passos: [
      'Use as setas, deslize para os lados (celular) ou escolha mês e ano nos seletores — até 30 anos atrás.',
      '"Ir para a data" pula direto para qualquer dia. "Hoje" volta ao mês atual.',
      '"Ano inteiro" mostra os 12 meses como um mapa de calor; toque num mês para abri-lo. Embaixo, "Todos os anos" compara o total de cada ano — toque num ano para abri-lo. O cartão "Total do ano" do Painel mostra sempre o ano atual e tem o atalho "Ver outros anos" para cá.',
      'Toque em um dia para ver as sessões, editar ou adicionar outra.',
    ],
    campos: [['Cores', 'Cinza: sem estudo. Vermelho claro: menos da metade da meta. Médio: mais da metade. Forte com ✓: meta batida. Gradiente: 150% da meta ou mais.']] },

  { id: 'provas', cat: 'estatisticas', t: 'Provas, lembretes, notas e ADO (faculdade)', intro: 'Marque provas no Calendário. Quem faz faculdade pode ligar notas por semestre, peso e ADOs.',
    passos: [
      'Toque em "Marcar prova" no Calendário. Só o dia é necessário; matéria, horário, nome e o que vai cair são opcionais.',
      'O site manda uma mensagem antes da prova e no dia, com um som suave. Em Configurações você escolhe com quanto tempo avisar (1 dia antes é o padrão; também 3, 7 ou outro número de dias), o volume do aviso e do timer, e pode permitir os avisos do aparelho para recebê-los com o site em segundo plano.',
      'Faz faculdade? Em Configurações, em "Onde você estuda?", escolha "Faculdade ou universidade". Aparece a página Provas e notas no menu.',
      'Na faculdade, cada prova pode ter tipo (P1, P2, Exame final…), nota e peso, todos opcionais. Quando sair o resultado, toque em "Lançar nota".',
      'ADO é a atividade extra do semestre (normalmente 4). Marque com "Marcar ADO" e toque em "Marcar entregue" quando entregar. Os pontos são opcionais: se na sua faculdade a ADO vale ponto, ligue "Contar na média" em Ajustes e lance os pontos quando o professor divulgar (pode ser só no fim do semestre).',
      'Nada fica repetido: a mesma prova não pode ser marcada duas vezes no mesmo dia, e uma sessão com todos os campos iguais a outra não é salva. Para mudar algo, use o botão Editar.',
    ],
    campos: [['Peso', 'Quanto a prova conta na média. Ex.: P1 peso 1 e P2 peso 2 — a P2 vale o dobro. Sem peso, todas contam igual.'], ['Vale quanto', 'A nota máxima da prova (10, 100, 30…). O site converte tudo para 0 a 10 na média.'], ['Lembretes', 'Funcionam enquanto o site estiver aberto em alguma aba do navegador (o site não tem servidor).']] },

  /* ---------- Metas, matérias e foco ---------- */
  { id: 'metas', cat: 'metas', t: 'Como configurar metas e matérias', intro: 'As metas personalizam todos os cálculos: anel, sequências, calendário e a Lumi.',
    passos: [
      'Meta geral: horas e minutos por dia e quantos dias por semana você pretende estudar (a meta semanal é a multiplicação).',
      'Matérias: clique no nome para renomear, no quadrado colorido para trocar a cor e use − / + para a meta diária (de 5 em 5 minutos). Coloque 0 se não quiser meta.',
      'Adicione matérias em "Adicionar matéria" ou toque numa das sugestões. Remover uma matéria não apaga as sessões dela.',
      'Para apagar várias matérias, toque em "Selecionar", marque as que quiser (ou "Selecionar todas") e toque em Apagar.',
      'O cartão "Matérias hoje" mostra o progresso de cada meta; o gráfico mostra as últimas 12 semanas.',
    ],
    exemplo: 'Meta geral 2h por dia, 5 dias por semana (10h na semana). Inglês 30 min, Tecnologia 45 min.',
    link: ['#metas', 'Abrir Metas e matérias'] },
  { id: 'foco', cat: 'metas', t: 'Como usar o Timer de foco', intro: 'Inspirado na técnica Pomodoro: blocos de foco com pausas curtas e uma pausa longa a cada ciclo.',
    passos: [
      'Escolha a matéria em "Estudando agora".',
      'Toque em COMEÇAR (ou aperte a barra de espaço no computador). O anel mostra o tempo restante.',
      'Ao fim do bloco de foco, a sessão é registrada sozinha e começa a pausa. Toque em COMEÇAR de novo para iniciar a pausa.',
      'O botão ⏭ encerra o bloco agora (registra o tempo já estudado, se for 1 minuto ou mais). O botão ↺ reinicia o bloco.',
      'O timer continua funcionando se você trocar de página (aparece um relógio no topo) ou recarregar o site.',
    ],
    campos: [
      ['Foco / Pausa curta / Pausa longa', 'Duração de cada tipo de bloco, em minutos (padrão 25 / 5 / 15).'],
      ['Pausa longa a cada', 'Quantos blocos de foco antes da pausa longa (padrão 4).'],
      ['Registrar automaticamente', 'Liga/desliga o registro da sessão no fim do foco.'],
      ['Som ao terminar', 'Um aviso curto. No celular, o som só funciona depois de tocar em COMEÇAR uma vez.'],
      ['Tipo de som', 'Escolha entre Sino (badalada suave), Digital (bipes curtos) e Marimba (melodia que sobe). Ao tocar numa opção você ouve uma prévia.'],
      ['Aviso do navegador', 'Notificação quando a aba está em segundo plano (o navegador pede permissão).'],
    ],
    link: ['#foco', 'Abrir o timer'] },
  { id: 'dicas', cat: 'metas', t: 'Como usar as Técnicas de estudo', intro: 'Métodos simples para aprender mais com o mesmo tempo.',
    passos: ['Filtre por categoria ou pesquise.', 'Toque em "Vou praticar" nas técnicas que quer testar.', 'Use "Só as minhas" para ver sua lista de prática.'] },

  /* ---------- Lumi ---------- */
  { id: 'assistente', cat: 'assistente', t: 'Como conversar com a Lumi', intro: 'A Lumi lê seus registros e responde na hora, direto com os seus números. Funciona no seu navegador, sem internet e sem IA externa.',
    passos: [
      'Dúvidas sobre o site: escreva do seu jeito ("a letra está pequena", "como passo meus dados pro celular novo?"). A Lumi reconhece as palavras-chave e pergunta "Sua dúvida é esta?". Toque em "Sim, é isso" ou em "Não, é outra dúvida" para escolher numa lista de assuntos. Escrever "tenho uma dúvida" também mostra a lista.',
      'Perguntas: "estudei bem essa semana?", "quanto estudei de inglês no mês?", "qual matéria eu mais estudei?", "como está minha sequência?", "estou sendo consistente?", "o que devo estudar agora?", "qual foi meu melhor dia?", "em que horário eu mais estudo?".',
      'Registrar: "estudei 1h30 de inglês hoje", "fiz 45 min de matemática ontem sobre frações".',
      'Metas: "mudar minha meta para 2h", "meta de tecnologia 45 min". Matérias: "adicionar matéria física".',
      'Timer: "iniciar foco de inglês", "pausar timer".',
      'Dados e tela: "baixar cópia dos meus dados", "apagar a última sessão", "modo claro", "me chame de Ana".',
      'Ela sempre pede confirmação antes de mudar seus dados e oferece "Desfazer" depois.',
    ],
    link: ['#assistente', 'Conversar com a Lumi'] },
  { id: 'mascote', cat: 'assistente', t: 'A Lumi flutuante, a tela cheia e o menu ⋯', intro: 'A corujinha no canto da tela abre um chat rápido em qualquer página.',
    passos: ['Toque na corujinha para abrir ou fechar.', 'O ícone de expandir abre o chat em tela cheia.', 'No menu ⋯: abrir na página da Lumi, limpar a conversa ou ocultar a corujinha.', 'Para mostrar de novo, use Configurações → Lumi flutuante.'] },
  { id: 'chat-limpar', cat: 'assistente', t: 'Limpar o chat e limites de mensagens', intro: 'A conversa fica salva neste navegador.',
    passos: ['Mensagens de até 300 caracteres.', 'Até 20 mensagens por minuto, com 1 segundo entre elas.', 'As 100 mensagens mais recentes ficam guardadas.', '"Limpar chat" apaga a conversa (com confirmação).'] },

  /* ---------- Dados ---------- */
  { id: 'backup', cat: 'dados', t: 'Como salvar e restaurar uma cópia dos dados', intro: 'Seus dados ficam só neste navegador. A cópia de segurança é a forma de guardar e levar para outro aparelho.',
    passos: [
      'Em Configurações → Cópia de segurança, toque em "Baixar cópia dos meus dados" (arquivo .json com tudo).',
      'A planilha (.csv) abre no Excel ou Google Planilhas e também pode ser importada de volta.',
      'Para restaurar, arraste o arquivo na área "Restaurar uma cópia" ou toque para escolher. Cópias de qualquer tamanho são lidas aos pedaços, com uma barrinha de andamento; espere chegar a 100% e não feche a página.',
      'Antes de mudar algo, o site mostra: quantas sessões, período, tempo total, quantas são novas, iguais ou editadas, e linhas com problema.',
      'Escolha "Juntar com meus dados" (não duplica sessões iguais) ou "Substituir tudo" (pede confirmação).',
    ],
    campos: [['Segurança', 'Cada linha do arquivo é validada (datas, tempos, tamanho do texto). Itens inválidos são ignorados e listados; o resto é importado. Arquivos de outros apps são recusados.']],
    link: ['#config', 'Abrir Configurações'] },
  { id: 'apagar', cat: 'dados', t: 'Como apagar os dados', intro: 'Você pode remover tudo a qualquer momento.',
    passos: ['Configurações → Limpeza dos dados → "Apagar todos os dados".', 'O site pede duas confirmações.', 'Baixe uma cópia antes, se quiser guardar.'] },
  { id: 'demo', cat: 'dados', t: 'Dados de demonstração', intro: 'Para conhecer o site cheio de dados antes de começar.',
    passos: ['Em Configurações → Registros, escolha 60 dias, 1 ano ou 30 anos (teste de desempenho).', 'As sessões ficam marcadas como "demo".', 'Remova tudo com "Remover dados de demonstração" — suas sessões reais continuam.'] },

  /* ---------- Problemas ---------- */
  { id: 'sumiram', cat: 'problemas', t: 'Meus dados sumiram', intro: 'Os dados ficam salvos apenas neste navegador e neste aparelho.',
    passos: ['Confira se está no mesmo navegador e aparelho de antes.', 'Modo anônimo apaga tudo ao fechar a janela.', 'Limpar os dados de navegação também apaga o site.', 'Restaure a última cópia de segurança em Configurações.'] },
  { id: 'grafico-vazio', cat: 'problemas', t: 'O gráfico está vazio ou pequeno', intro: 'Gráficos mostram apenas o período e a matéria escolhidos.',
    passos: ['Confira o período (ex.: "7 dias" só mostra a última semana) e o filtro de matéria.', 'Com até 3 dias de dados, o gráfico fica menor de propósito.', 'O gráfico de horários precisa do "Começou às" nas sessões.'] },
  { id: 'importar-erro', cat: 'problemas', t: 'O arquivo não foi aceito na restauração', intro: 'O site só aceita arquivos do próprio Proficiency Study.',
    passos: ['Use o .json de "Baixar cópia dos meus dados" ou o .csv de "Baixar planilha".', 'Se editou a planilha, mantenha as colunas Data, Matéria e Minutos e as datas no formato dd/mm/aaaa.', 'Não há limite de tamanho para a cópia .json (muitos anos de estudo cabem): arquivos grandes só demoram mais, e uma barrinha mostra o andamento. A planilha .csv vai até 300 MB.', 'Se o arquivo chegou cortado (download interrompido), o site avisa: baixe a cópia de novo no aparelho de origem.'] },
  { id: 'timer-parou', cat: 'problemas', t: 'O timer não tocou ou não registrou', intro: 'Alguns celulares economizam bateria e pausam a página.',
    passos: ['O tempo é calculado pelo relógio: ao voltar para o site, o bloco é concluído e registrado na hora.', 'Confira se "Registrar automaticamente" está ligado e se escolheu a matéria.', 'O som precisa de um toque em COMEÇAR para ser liberado no celular.'] },
  { id: 'atalhos', cat: 'problemas', t: 'Atalhos de teclado (computador)', intro: 'Navegue mais rápido pelo teclado.',
    passos: ['N: registrar estudo.', '/: ir para a pesquisa da página.', 'Espaço (no Timer): começar/pausar.', 'Setas: mudar o dia selecionado no Calendário.', 'Esc: fechar janelas e o menu.'] },
];
