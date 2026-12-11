/* Painel principal */
import * as D from '../datas.js';
import * as C from '../calculos.js';
import { registros, prefs, salvarPrefs, temDemonstracao, corMateria, armazenamentoDisponivel, proximasProvas, nomeProva, ehFaculdade } from '../armazenamento.js';
import { baixarBackup } from '../backup.js';
import { quandoProva } from '../componentes/formProva.js';
import { icone } from '../icones.js';
import { aviso, esc, anel, animarProgresso, contar, sparkline, $, $$, botaoAjuda, vazio } from '../ui.js';
import { cardRegistroRapido } from '../registroRapido.js';
import { graficoSobDemanda, cores, htmlVazio, hexAlpha } from '../graficos.js';

/** Faixa com as provas dos próximos 30 dias (some sozinha quando não há). */
function faixaProvas() {
  const hoje = D.hojeISO();
  const l = proximasProvas(3).filter((p) => D.diferencaDias(hoje, p.data) <= 30);
  if (!l.length) return '';
  const q = (iso) => { const t = quandoProva(iso); return t.startsWith('em ') ? `em <b>${t.slice(3)}</b>` : `<b>${t}</b>`; };
  return `<a class="faixa-provas entra" href="${ehFaculdade() ? '#provas' : `#calendario?data=${l[0].data}`}">
    <span class="fp-ic" aria-hidden="true">${icone('alvo')}</span>
    <span class="fp-txt">${l.map((p) => `<span>${esc(nomeProva(p))} ${q(p.data)} <small>(${D.fmtData(p.data)}${p.hora ? ' às ' + p.hora : ''})</small></span>`).join('')}</span>
    <span class="fp-ver">Ver provas</span></a>`;
}

/** Aviso para guardar uma cópia: navegadores podem apagar dados de sites pouco usados. */
function faixaBackup() {
  if (!armazenamentoDisponivel()) return `<div class="faixa-demo faixa-alerta entra">${icone('alerta')} <b>Este navegador não está deixando o site guardar dados</b> (modo anônimo ou bloqueio de cookies). O que você registrar pode sumir ao fechar.</div>`;
  const reais = registros().filter((r) => !r.demo);
  if (reais.length < 10) return '';
  const p = prefs(); const agora = Date.now();
  if (p.lembreteBackupAte && Date.parse(p.lembreteBackupAte) > agora) return '';
  const ult = p.ultimoBackup ? Date.parse(p.ultimoBackup) : NaN;
  const dias = Number.isFinite(ult) ? Math.floor((agora - ult) / 864e5) : null;
  if (dias !== null && dias < 30) return '';
  const quando = dias === null ? 'Você ainda não baixou nenhuma cópia dos seus dados.' : `Faz ${dias} dias que você não baixa uma cópia dos seus dados.`;
  return `<div class="faixa-demo faixa-backup entra" id="faixa-backup">${icone('dados')}<span>${quando} Os dados ficam só neste navegador, e ele pode apagá-los se ficar muito tempo sem uso. Guarde uma cópia em lugar seguro (ex.: Google Drive).</span>
    <span class="fb-botoes"><button type="button" class="btn btn-primario btn-peq" id="fb-baixar">Baixar cópia</button><button type="button" class="btn btn-fantasma btn-peq" id="fb-depois">Depois</button></span></div>`;
}

function saudacao() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { txt: 'Bom dia', ic: 'sol' };
  if (h >= 12 && h < 18) return { txt: 'Boa tarde', ic: 'sol' };
  return { txt: 'Boa noite', ic: 'lua' };
}

function mensagemDinamica(ind) {
  if (!registros().length) return 'Registre seu primeiro estudo para ver seus indicadores aqui.';
  const falta = ind.metaDia - ind.hojeMin;
  if (falta <= 0) return `Meta de hoje batida com ${D.fmtDur(ind.hojeMin)} de estudo. Excelente!`;
  if (ind.sequencia.atual >= 3 && !ind.sequencia.estudouHoje) return `Você está há ${ind.sequencia.atual} dias seguidos estudando. Estude hoje para não perder a sequência!`;
  if (ind.hojeMin) return `Faltam ${D.fmtDur(falta)} para a meta de hoje. Você consegue!`;
  if (ind.evolucao !== null && ind.evolucao > 30) return `Nos últimos 7 dias você estudou ${D.fmtDur(ind.evolucao)} a mais que nos 7 anteriores.`;
  return `Sua meta de hoje é ${D.fmtDur(ind.metaDia)}. Que tal começar com um bloco de foco?`;
}

function tile({ ic, titulo, valor, unidade = '', desc, spark = '', extra = '', barra = null }) {
  return `<article class="tile card-ind entra">
    <div class="tile-cab"><span class="tile-ic">${icone(ic)}</span><span>${titulo}</span>${extra}</div>
    <div class="tile-valor">${valor}${unidade ? `<small>${unidade}</small>` : ''}</div>
    ${barra !== null ? `<div class="barra"><div class="barra-valor" data-alvo="${Math.min(100, barra)}"></div></div>` : ''}
    <div class="tile-desc">${desc}</div>${spark}</article>`;
}

export function montar(el) {
  const ind = C.indicadores();
  const s = saudacao();
  const nome = prefs().nome;
  const hoje = ind.hoje;
  const idx = C.porDia();
  const dias7 = Array.from({ length: 7 }, (_, i) => D.somarDias(hoje, i - 6));
  const serie7 = dias7.map((d) => idx.get(d)?.total || 0);
  const serie30 = Array.from({ length: 30 }, (_, i) => idx.get(D.somarDias(hoje, i - 29))?.total || 0);
  const hojeInfo = idx.get(hoje);
  const sem = ind.semana, mes = ind.mes, seq = ind.sequencia, cons = ind.consistencia;
  const ev = ind.evolucao;
  const matsHoje = hojeInfo ? [...hojeInfo.materias.entries()].sort((a, b) => b[1] - a[1]) : [];

  el.innerHTML = `
  <section class="ola entra">
    <div class="ola-txt">
      <p class="ola-data">${icone(s.ic)} <span>${esc(D.fmtDataLonga(hoje))}</span></p>
      <h1>${s.txt}${nome ? ', ' + esc(nome) : ''}!</h1>
      <p class="ola-msg">${esc(mensagemDinamica(ind))}</p>
    </div>
    <div class="ola-acoes">
      <a class="btn btn-primario" href="#registrar?novo=1">${icone('plus')} Registrar estudo</a>
      <a class="btn btn-sec" href="#foco">${icone('timer')} Iniciar foco</a>
      ${botaoAjuda('dashboard')}
    </div>
  </section>
  ${temDemonstracao() ? `<div class="faixa-demo entra">${icone('sobre')} Você está vendo <b>dados de demonstração</b>. <a href="#config">Remover em Configurações</a></div>` : ''}
  ${faixaProvas()}
  ${faixaBackup()}
  <div id="rapido-slot"></div>

  <section class="heroi card entra">
    <div class="heroi-anel">
      ${anel({ pct: ind.pctHoje, tam: 168, esp: 14, cls: 'anel-heroi', conteudo: `<b class="anel-num" data-n="${ind.pctHoje}">0</b><span class="anel-pct">%</span><small>meta de hoje</small>` })}
    </div>
    <div class="heroi-info">
      <span class="heroi-rot">Hoje · meta de ${D.fmtDur(ind.metaDia)}</span>
      ${hojeInfo ? `<div class="heroi-nums">
          <div><b class="grande">${D.fmtDur(ind.hojeMin)}</b><span>estudados em ${hojeInfo.sessoes} ${hojeInfo.sessoes === 1 ? 'sessão' : 'sessões'}</span></div>
          <div><b class="grande sec">${ind.hojeMin > ind.metaDia ? '+' + D.fmtDur(ind.hojeMin - ind.metaDia) : ind.hojeMin === ind.metaDia ? '✓' : D.fmtDur(ind.metaDia - ind.hojeMin)}</b><span>${ind.hojeMin > ind.metaDia ? 'acima da meta' : ind.hojeMin === ind.metaDia ? 'meta batida em cheio' : 'para bater a meta'}</span></div>
        </div>
        <div class="mat-chips">${matsHoje.map(([n, m]) => `<span class="mat-chip"><i class="ponto" style="background:${corMateria(n)}"></i>${esc(n)} <b>${D.fmtDur(m, true)}</b></span>`).join('')}</div>`
    : vazio({ icone: 'livro', titulo: registros().length ? 'Nada registrado hoje ainda' : 'Nenhum estudo registrado ainda', texto: 'Use o cartão acima, o timer de foco ou o botão "Registrar estudo".', acao: '<a class="btn btn-primario" href="#foco">Começar um bloco de foco</a>' })}
    </div>
  </section>

  <section class="grade grade-ind">
    ${tile({ ic: 'calendario', titulo: 'Esta semana', valor: D.fmtDur(sem.total, true), desc: `Meta semanal ${D.fmtDur(ind.metaSemana, true)} · ${ind.pctSemana}%`, barra: ind.pctSemana })}
    ${tile({ ic: 'estatisticas', titulo: 'Este mês', valor: D.fmtDur(mes.total, true), desc: mes.dias ? `${mes.dias} ${mes.dias === 1 ? 'dia' : 'dias'} com estudo · média ${D.fmtDur(mes.mediaDiaria, true)}/dia` : 'Sem estudo neste mês', spark: sparkline(serie30) })}
    ${tile({ ic: 'chama', titulo: 'Sequência', valor: `<span class="conta" data-n="${seq.atual}">${seq.atual}</span>`, unidade: seq.atual === 1 ? ' dia' : ' dias', desc: `Recorde: ${seq.recorde} ${seq.recorde === 1 ? 'dia' : 'dias'} · na meta: ${seq.meta}`, extra: seq.estudouHoje ? '<span class="pilula verde" style="margin-left:auto">hoje ok</span>' : '' })}
    ${tile({ ic: 'alvo', titulo: 'Consistência', valor: cons.pct === null ? '—' : `<span class="conta" data-n="${cons.pct}">${cons.pct}</span>`, unidade: cons.pct === null ? '' : '%', desc: cons.pct === null ? 'Registre estudos para calcular' : `${cons.dias} de ${cons.periodo} dias com estudo`, barra: cons.pct ?? 0 })}
    ${tile({ ic: 'relogio', titulo: 'Média diária (7 dias)', valor: D.fmtDur(ind.ult7.mediaDiaria, true), desc: `Meta: ${D.fmtDur(ind.metaDia, true)} por dia`, spark: sparkline(serie7, { cor: 'var(--acento)' }) })}
    ${tile({ ic: ev !== null && ev < 0 ? 'descer' : 'subir', titulo: 'Evolução', valor: ev === null ? '—' : (ev >= 0 ? '+' : '−') + D.fmtDur(Math.abs(ev), true), desc: ev === null ? 'Dados insuficientes para comparar' : 'últimos 7 dias vs. 7 anteriores', extra: ev !== null ? `<span class="pilula ${ev >= 0 ? 'verde' : 'amarelo'}" style="margin-left:auto">${ev >= 0 ? 'subiu' : 'caiu'}</span>` : '' })}
    ${tile({ ic: 'trofeu', titulo: `Total de ${D.lerData(hoje).a}`, valor: D.fmtDur(ind.ano.total, true),
      desc: `${ind.ano.dias ? `${ind.ano.dias} ${ind.ano.dias === 1 ? 'dia estudado' : 'dias estudados'}` : 'Sem estudo neste ano'}<a class="tile-anos" href="#calendario?ano=${D.lerData(hoje).a}">Ver outros anos</a>`,
      extra: `<a class="tile-link" href="#calendario?ano=${D.lerData(hoje).a}" aria-label="Ver o total de outros anos" title="Ver outros anos">${icone('dir')}</a>` })}
    ${tile({ ic: 'capelo', titulo: 'Total acumulado', valor: D.fmtDur(ind.total, true), desc: `${registros().length} ${registros().length === 1 ? 'sessão registrada' : 'sessões registradas'}` })}
  </section>

  <section class="grade grade-dash">
    <article class="card entra">
      <div class="card-cab"><h2>${icone('estatisticas')} Últimos 7 dias</h2><span class="mini">por matéria · linha = meta</span></div>
      <div class="grafico-caixa alto" id="g-semana"></div>
    </article>
    <article class="card entra">
      <div class="card-cab"><h2>${icone('tag')} Matérias nesta semana</h2><a class="btn btn-fantasma btn-peq" href="#metas">Metas</a></div>
      <div id="mat-sem"></div>
    </article>
  </section>
  <section class="card entra">
    <div class="card-cab"><h2>${icone('livro')} Sessões recentes</h2><a class="btn btn-fantasma btn-peq" href="#registrar">Ver todas</a></div>
    <div id="recentes"></div>
  </section>`;

  $('#fb-baixar', el)?.addEventListener('click', async () => { const n = await baixarBackup(); aviso(`Cópia baixada: ${n}. Guarde em lugar seguro.`); $('#faixa-backup', el)?.remove(); });
  $('#fb-depois', el)?.addEventListener('click', () => { salvarPrefs({ lembreteBackupAte: new Date(Date.now() + 14 * 864e5).toISOString() }); $('#faixa-backup', el)?.remove(); });
  if (ind.hojeMin < ind.metaDia) $('#rapido-slot', el).replaceWith(cardRegistroRapido(() => window.dispatchEvent(new HashChangeEvent('hashchange'))));

  // Matérias da semana
  const prog = C.progressoMaterias();
  const semMat = new Map(sem.porMateria.map((m) => [m.nome, m.min]));
  const linhas = prog.map((m) => ({ ...m, semana: semMat.get(m.nome) || 0 }));
  sem.porMateria.forEach((m) => { if (!linhas.some((x) => x.nome === m.nome)) linhas.push({ nome: m.nome, cor: corMateria(m.nome), metaMin: 0, metaSem: 0, semana: m.min }); });
  linhas.sort((a, b) => b.semana - a.semana);
  $('#mat-sem', el).innerHTML = linhas.length ? `<ul class="lista-mat">${linhas.slice(0, 8).map((m) => {
    const pct = m.metaSem ? Math.round((m.semana / m.metaSem) * 100) : null;
    return `<li><div class="lm-topo"><span><i class="ponto" style="background:${m.cor}"></i>${esc(m.nome)}</span><b>${D.fmtDur(m.semana, true)}${m.metaSem ? `<small> / ${D.fmtDur(m.metaSem, true)}</small>` : ''}</b></div>
      <div class="barra fina"><div class="barra-valor" style="background:${m.cor}" data-alvo="${pct === null ? (sem.total ? Math.round((m.semana / sem.total) * 100) : 0) : Math.min(100, pct)}"></div></div></li>`;
  }).join('')}</ul>` : '<p class="mini">Cadastre matérias em Metas e matérias.</p>';

  // Sessões recentes
  const recentes = registros().slice(-6).reverse();
  $('#recentes', el).innerHTML = recentes.length ? `<ul class="lista-rec">${recentes.map((r) => {
    const x = D.lerData(r.data);
    return `<li><a href="#registrar?id=${r.id}" class="rec-item">
      <span class="rec-dia"><b>${x.d}</b><small>${D.MESES_CURTOS[x.m - 1]}</small></span>
      <span class="rec-info"><b><i class="ponto" style="background:${corMateria(r.materia)}"></i> ${esc(r.materia)}</b><small>${r.inicio ? r.inicio + ' · ' : ''}${r.obs ? esc(r.obs.slice(0, 70)) + (r.obs.length > 70 ? '…' : '') : 'sem observações'}${r.demo ? ' · demo' : ''}</small></span>
      <span class="pilula">${D.fmtDur(r.minutos)}</span></a></li>`;
  }).join('')}</ul>` : '<p class="mini">Nenhuma sessão ainda.</p>';

  // Gráfico: barras empilhadas por matéria
  graficoSobDemanda($('#g-semana', el), () => {
    if (!serie7.some((v) => v)) return { vazio: htmlVazio('Sem estudo nos últimos 7 dias.') };
    const c = cores();
    const nomes = [...new Set(dias7.flatMap((d) => [...(idx.get(d)?.materias.keys() || [])]))];
    const hrs = (m) => +(m / 60).toFixed(2);
    return {
      tipo: 'bar', pontos: 7, registros: serie7.filter(Boolean).length,
      dados: {
        labels: dias7.map((d) => `${D.DIAS_CURTOS[D.diaSemana(d)]} ${D.fmtDataCurta(d)}`),
        datasets: [
          ...nomes.map((n) => ({ type: 'bar', label: n, data: dias7.map((d) => hrs(idx.get(d)?.materias.get(n) || 0)), backgroundColor: hexAlpha(corMateria(n), 0.88), borderRadius: 4, maxBarThickness: 38, stack: 's' })),
          { type: 'line', label: 'Meta', stack: 'meta', data: dias7.map(() => hrs(ind.metaDia)), borderColor: c.texto, borderDash: [5, 5], borderWidth: 1.5, pointRadius: 0 },
        ],
      },
      opcoes: {
        plugins: { legend: { display: nomes.length > 1, position: 'bottom' }, tooltip: { callbacks: { label: (ctx) => ctx.dataset.label === 'Meta' ? `Meta: ${D.fmtDur(ind.metaDia)}` : `${ctx.dataset.label}: ${D.fmtDur(Math.round(ctx.raw * 60))}`, footer: (it) => `Total: ${D.fmtDur(serie7[it[0].dataIndex])}` } } },
        scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { callback: (v) => v + 'h' } } },
      },
      fallback: { colunas: ['Dia', 'Tempo'], linhas: dias7.map((d, i) => [D.fmtData(d), D.fmtDur(serie7[i])]) },
    };
  });

  const num = $('.anel-num', el);
  if (num) contar(num, +num.dataset.n);
  $$('.conta', el).forEach((c) => { if (c.dataset.n !== '') contar(c, +c.dataset.n); });
  animarProgresso(el);
}
