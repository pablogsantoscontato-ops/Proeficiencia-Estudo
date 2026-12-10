# Proficiency Study

Site para registrar, acompanhar e entender seus estudos — com painel, estatísticas em gráficos (de uma semana até 30 anos), calendário, metas por matéria, timer de foco, a assistente **Lumi** (uma corujinha que responde com base nos seus dados), técnicas de estudo, FAQ e central de ajuda.

**Acesse:** https://pablogsantoscontato-ops.github.io/Proeficiencia-Estudo/

## Funcionalidades

- **Boas-vindas** — na primeira visita, 2 passos simples: meta diária e matérias.
- **Painel** — "Estudou agora há pouco?" para registrar em 5 segundos, progresso de hoje, semana, mês, sequência, consistência, evolução, total do ano e acumulado, gráfico dos últimos 7 dias por matéria.
- **Registrar estudo** — data, matéria, tempo, horário de início, nível de concentração e observações (até 1.000 caracteres, com contador). Prévia do total do dia antes de salvar; histórico com filtros, edição e exclusão com confirmação.
- **Estatísticas** — períodos de 7/30/90 dias, 1 ano, tudo ou personalizado; os gráficos agrupam sozinhos por dia, semana, mês ou ano (nunca passam de 400 barras), então 30 anos de dados abrem sem travar. Tempo com linha da meta, matérias, acumulado, dia da semana, horários e dias em relação à meta.
- **Calendário** — mapa de calor por mês ou ano inteiro (até 30 anos atrás), com as sessões de cada dia.
- **Metas e matérias** — meta diária geral, dias por semana e meta por matéria (ex.: Inglês 30 min, Tecnologia 45 min), cores e progresso semanal.
- **Timer de foco** — blocos de foco, pausa curta e pausa longa; ao terminar um bloco, a sessão é registrada sozinha na matéria escolhida. Continua contando se você trocar de página ou recarregar.
- **Lumi, a corujinha** — assistente 100% local: "estudei bem essa semana?", "quanto estudei de inglês no mês?", "o que devo estudar agora?", "compare essa semana com a passada". Também age: registra ("estudei 1h30 de inglês hoje"), muda metas, inicia o timer, baixa seus dados — sempre com confirmação e botão Desfazer.
- **Técnicas de estudo**, **Perguntas (FAQ)** e **Ajuda** — com busca que ignora acentos.
- **Configurações** — tema claro/escuro/sistema, animações, cópia de segurança completa (.json) e planilha (.csv) com prévia detalhada antes de importar, validação linha a linha e opção de juntar ou substituir.
- Funciona em **celular e computador**.

## Privacidade

Todos os dados ficam **somente no seu navegador** (localStorage). Nada é enviado para servidores. Use a cópia de segurança em Configurações para guardar ou transferir tudo para outro aparelho.

## Tecnologias

HTML, CSS e JavaScript puro (módulos ES), sem etapa de build. Gráficos com [Chart.js](https://www.chartjs.org/) e fonte [Inter](https://rsms.me/inter/) (ambos incluídos localmente em `vendor/`).

Feito por Pablo Gonçalves Santos com Claude.
