# Proficiency Study

Site para registrar, acompanhar e entender seus estudos — com painel, estatísticas em gráficos (de uma semana até 30 anos), calendário, metas por matéria, timer de foco, a assistente **Lumi** (uma corujinha que responde com base nos seus dados), técnicas de estudo, FAQ e central de ajuda.

**Acesse:** https://pablogsantoscontato-ops.github.io/Proeficiencia-Estudo/

## Funcionalidades

- **Boas-vindas** — na primeira visita, 2 passos simples: meta diária e matérias.
- **Painel** — "Estudou agora há pouco?" para registrar em 5 segundos, progresso de hoje, semana, mês, sequência, consistência, evolução, total do ano e acumulado, gráfico dos últimos 7 dias por matéria.
- **Registrar estudo** — data, matéria, tempo, horário de início, nível de concentração e anotações de até 5.000 caracteres (com contador e "Ler anotação inteira"). Prévia do total do dia antes de salvar; busca também dentro das anotações completas; histórico com filtros, edição e exclusão com confirmação.
- **Estatísticas** — períodos de 7/30/90 dias, 1 ano, tudo ou personalizado; os gráficos agrupam sozinhos por dia, semana, mês ou ano (nunca passam de 400 barras), então 30 anos de dados abrem sem travar. Tempo com linha da meta, matérias, acumulado, dia da semana, horários e dias em relação à meta.
- **Calendário** — mapa de calor por mês ou ano inteiro (até 30 anos atrás), com as sessões de cada dia.
- **Provas** — "Marcar prova" no calendário ou em Provas e notas: matéria, tipo (P1, P2, Exame final, Trabalho…), dia, horário e o que vai cair. O dia fica marcado em azul, aparece a lista de próximas provas com contagem ("em 5 dias") e o painel avisa as provas dos próximos 30 dias.
- **Faculdade (opcional)** — em Configurações, "Onde você estuda?": escolhendo **Faculdade ou universidade** aparece a página **Provas e notas**: avaliações por semestre e matéria, tipo (P1, P2, Exame final…), nota (vale 10, 100…), peso, média ponderada, média geral e quanto falta tirar para passar. **ADOs** (atividades extras; 4 por semestre, ajustável): marcar e "Marcar entregue". Os pontos de ADO são opcionais: ligando "Contar na média", dá para lançar os pontos quando o professor divulgar e eles somam na média da matéria. Quem escolhe Escola vê só o básico. Nenhum campo é obrigatório além do dia.
- **Lembretes e mensagens** — antes de cada prova/ADO (1 dia antes por padrão; dá para escolher 3, 7 ou qualquer número de dias) e no dia, o site mostra uma mensagem simples com um **som suave**. O volume do aviso e o do timer têm padrão (Médio) e podem ser personalizados em Configurações. O fim do timer também manda mensagem, além do som do timer. Com os avisos do aparelho permitidos, chegam mesmo com o site em segundo plano (desde que esteja aberto em alguma aba: o site não tem servidor).
- **Sem repetições** — a mesma prova (mesmo dia, matéria e tipo) não é marcada duas vezes, uma sessão com todos os campos iguais a outra (ou salva de novo em seguida / no mesmo horário) é recusada, nomes de matéria são comparados sem diferenciar maiúsculas e acentos ("Matematica" = "Matemática") e restaurar uma cópia por cima não duplica nada.
- **Metas e matérias** — meta diária geral, dias por semana e meta por matéria (ex.: Inglês 30 min, Tecnologia 45 min), cores e progresso semanal. Cada matéria tem botões **Editar** (nome e cor; renomear atualiza as sessões e provas antigas) e **Excluir**, e "Selecionar várias" permite marcar todas e excluir de uma vez.
- **Timer de foco** — blocos de foco, pausa curta e pausa longa; ao terminar um bloco, a sessão é registrada sozinha na matéria escolhida. Continua contando se você trocar de página ou recarregar.
- **Lumi, a corujinha** — assistente 100% local: "estudei bem essa semana?", "quanto estudei de inglês no mês?", "o que devo estudar agora?", "compare essa semana com a passada". Também age: registra ("estudei 1h30 de inglês hoje"), muda metas, inicia o timer, baixa seus dados — sempre com confirmação e botão Desfazer. Para dúvidas sobre o site, ela reconhece palavras e frases-chave (aceitando erros de digitação), pergunta **"Sua dúvida é esta?"** e, se não for, mostra uma lista de assuntos para tocar — pensada para quem tem dificuldade com tecnologia.
- **Técnicas de estudo**, **Perguntas (FAQ)** e **Ajuda** — com busca que ignora acentos.
- **Configurações** — tema claro/escuro/sistema, **tamanho do texto** (normal, grande, muito grande), animações, cópia de segurança completa (.json, com anotações inteiras e provas, **sem limite de tamanho**: gravada e lida aos pedaços, uma sessão por linha, com barrinha de andamento) e planilha (.csv) com prévia detalhada antes de importar, validação linha a linha e opção de juntar ou substituir.
- Funciona em **celular e computador**.

## Feito para durar décadas

- As sessões ficam no **IndexedDB**, que aguenta centenas de MB (o localStorage só guarda uns 5 MB). Na memória fica só o começo de cada anotação; o texto inteiro é lido quando você abre a sessão.
- Sessões guardadas por versões antigas do site passam sozinhas para o banco novo na primeira abertura, sem perder nada.
- Testado com 30 anos de estudo diário (10.958 sessões) e **5.000 caracteres de anotação em cada uma**: o site abre em cerca de 0,1 s, salvar leva 5 ms, abrir uma anotação 8 ms e procurar uma palavra em todas as anotações cerca de 0,4 s. A cópia de segurança desses 30 anos tem cerca de 53 MB e é gerada e restaurada em menos de 1 s cada. Também testado com 30 anos de **7 sessões por dia** (76.650 sessões, cópia de 87,6 MB): leitura em ~2 s, gravação em ~5 s, e a cópia exportada de novo volta idêntica, caractere por caractere.
- Testado em celular pequeno (320 px), celular, tablet e computador, nos três tamanhos de texto.

## Privacidade

Todos os dados ficam **somente no seu navegador**: as sessões no banco do navegador (IndexedDB) e o resto no localStorage. Nada é enviado para servidores. Use a cópia de segurança em Configurações para guardar ou transferir tudo para outro aparelho.

## Tecnologias

HTML, CSS e JavaScript puro (módulos ES), sem etapa de build. Gráficos com [Chart.js](https://www.chartjs.org/) e fonte [Inter](https://rsms.me/inter/) (ambos incluídos localmente em `vendor/`).

Feito por Pablo Gonçalves Santos com Claude.
