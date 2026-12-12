/* Configurações: conta, metas, preferências, registros e limpeza. */
import * as D from '../datas.js';
import * as A from '../armazenamento.js';
import { icone } from '../icones.js';
import { $, esc, aviso, confirmar, botaoAjuda } from '../ui.js';
import { formMetasHTML, ligarFormMetas } from './metas.js';
import * as N from '../nuvem.js';
import { baixarPlanilha } from '../planilha.js';
import * as AV from '../avisos.js';
import * as DM from '../demo.js';

const NIVEIS_VOLUME = [['25', 'Baixo'], ['50', 'Médio (padrão)'], ['85', 'Alto'], ['pers', 'Personalizar']];
const nivelVolume = (v) => (['25', '50', '85'].includes(String(v)) ? String(v) : 'pers');
function segmento(id, ops, atual) {
  return `<div class="segmentos" id="${id}">${ops.map(([v, rot]) => `<button type="button" data-v="${v}" aria-pressed="${atual === v}" class="${atual === v ? 'ativo' : ''}">${rot}</button>`).join('')}</div>`;
}
/** Linha de volume: Baixo / Médio (padrão) / Alto / Personalizar (barrinha de 0 a 100%). */
function linhaVolume(tipo, titulo, valor) {
  const v = Number.isInteger(+valor) ? +valor : 50;
  return `<div class="alternar"><div><b>${titulo}</b><small>${tipo === 'timer' ? 'O som do fim do bloco de foco' : 'O som da mensagem que avisa da prova'}</small></div>
      <div class="c-som-linha">${segmento('c-vol-' + tipo, NIVEIS_VOLUME, nivelVolume(v))}<button type="button" class="btn btn-fantasma btn-peq" data-ouvir="${tipo}">${icone('play')} Ouvir</button></div></div>
    <div class="c-extra" id="c-vol-${tipo}-extra" ${nivelVolume(v) === 'pers' ? '' : 'hidden'}><label for="c-vol-${tipo}-faixa">Volume</label><input type="range" id="c-vol-${tipo}-faixa" min="0" max="100" step="5" value="${v}"><b class="c-vol-num" id="c-vol-${tipo}-num">${v}%</b></div>`;
}

export function montar(el) {
  const p = A.prefs();
  const render = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const regs = A.registros();
  const conta = N.getEstadoNuvem();
  const diasLembrete = Number(p.lembreteConta) || 0;
  const pl = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

  el.innerHTML = `
  <div class="cab-pagina entra">
    <div><div class="cab-titulo"><h1>Configurações</h1>${botaoAjuda('conta')}</div>
    <p class="sub">Sua conta, meta, preferências e seus estudos.</p></div>
  </div>
  <div class="grade grade-config">
    <section class="card entra c-conta" id="sec-conta">
      <div class="card-cab"><h2>${icone('usuario')} Sua conta</h2>${conta.usuario ? '<span class="pilula pilula-ok">Conectada</span>' : ''}</div>
      ${conta.usuario
        ? `<p class="mini">Você entrou como <b>${esc(conta.usuario.email || '')}</b>. Seus estudos ficam salvos na sua conta e aparecem em qualquer celular ou computador em que você entrar.</p>
           <div class="botoes-col"><a class="btn btn-sec" href="#conta">${icone('usuario')} Abrir minha conta</a></div>`
        : `<p class="mini">Entrar é opcional. Com uma conta (grátis), seus estudos ficam salvos e você vê tudo em qualquer celular ou computador. Sem conta, eles ficam só neste aparelho.</p>
           <div class="botoes-col"><a class="btn btn-primario" href="#conta">${icone('usuario')} Entrar ou criar conta</a></div>
           <div class="alternar"><div><b>Lembrar de criar conta</b><small>De quanto em quanto tempo o site sugere entrar</small></div>
             ${segmento('c-lembrete-conta', [...N.DIAS_LEMBRETE.map((d) => [String(d), `${d} dias${d === 7 ? ' (padrão)' : ''}`]), ['0', 'Não lembrar']], String(diasLembrete))}</div>`}
    </section>

    <section class="card entra">
      <div class="card-cab"><h2>${icone('alvo')} Meta diária</h2><a class="btn btn-fantasma btn-peq" href="#metas">Metas por matéria</a></div>
      ${formMetasHTML(A.metas())}
    </section>

    <section class="card entra">
      <div class="card-cab"><h2>${icone('usuario')} Preferências</h2></div>
      <div class="campo"><label for="c-nome">Seu nome (opcional, usado na saudação)</label><input id="c-nome" maxlength="40" value="${esc(p.nome)}" placeholder="Como quer ser chamado(a)?" autocomplete="given-name"></div>
      <div class="alternar"><div><b>Tema</b><small>Escuro, claro ou igual ao sistema</small></div>
        <div class="segmentos" id="c-tema">${[['escuro', 'Escuro'], ['claro', 'Claro'], ['sistema', 'Sistema']].map(([v, r]) => `<button type="button" data-v="${v}" aria-pressed="${p.tema === v}" class="${p.tema === v ? 'ativo' : ''}">${r}</button>`).join('')}</div></div>
      <div class="alternar"><div><b>Tamanho do texto</b><small>Deixa letras e botões maiores em todo o site</small></div>
        <div class="segmentos" id="c-texto">${Object.entries(A.TAMANHOS_TEXTO).map(([v, r]) => `<button type="button" data-v="${v}" aria-pressed="${p.texto === v}" class="${p.texto === v ? 'ativo' : ''}">${r}</button>`).join('')}</div></div>
      <div class="alternar"><div><b>Animações</b><small>Reduza ou desative os movimentos do site</small></div>
        <div class="segmentos" id="c-anim">${[['normais', 'Normais'], ['reduzidas', 'Reduzidas'], ['desligadas', 'Desligadas']].map(([v, r]) => `<button type="button" data-v="${v}" aria-pressed="${p.animacoes === v}" class="${p.animacoes === v ? 'ativo' : ''}">${r}</button>`).join('')}</div></div>
      <div class="alternar"><div><b>Lumi flutuante</b><small>Mostra a corujinha no canto das páginas</small></div>
        <label class="interruptor"><input type="checkbox" id="c-mascote" ${p.mascote ? 'checked' : ''} aria-label="Mostrar a Lumi flutuante"><span></span></label></div>
      <div class="alternar"><div><b>Apresentação</b><small>Rever a tela de boas-vindas e ajustar a meta</small></div>
        <button type="button" class="btn btn-sec btn-peq" id="c-bv">Abrir</button></div>
    </section>

    <section class="card entra" id="sec-estudo">
      <div class="card-cab"><h2>${icone('capelo')} Escola ou faculdade, lembretes e sons</h2></div>
      <div class="alternar"><div><b>Onde você estuda?</b><small>Faculdade mostra a página Provas e notas: semestre, P1/P2, peso, média e ADOs</small></div>
        ${N.logado()
          ? `<div class="ensino-conta"><b>${p.ensino === 'faculdade' ? 'Faculdade ou universidade' : 'Escola ou cursinho'}</b><a class="btn btn-sec btn-peq" href="#perfil">Mudar no Meu perfil</a></div>`
          : `<div class="segmentos" id="c-ensino">${[['escola', 'Escola ou cursinho'], ['faculdade', 'Faculdade ou universidade']].map(([v, r]) => `<button type="button" data-v="${v}" aria-pressed="${p.ensino === v}" class="${p.ensino === v ? 'ativo' : ''}">${r}</button>`).join('')}</div>`}</div>
      <div class="alternar"><div><b>Lembrar das provas</b><small>Uma mensagem antes da prova e no dia (também das ADOs), enquanto o site estiver aberto</small></div>
        <label class="interruptor"><input type="checkbox" id="c-lembretes" ${p.lembretes ? 'checked' : ''} aria-label="Lembrar das provas"><span></span></label></div>
      <div class="alternar"><div><b>Avisar com quanto tempo antes</b><small>Além disso, sempre avisa 1 dia antes e no dia da prova</small></div>
        ${segmento('c-ant', [['0', 'Só no dia'], ['1', '1 dia antes (padrão)'], ['3', '3 dias antes'], ['7', '7 dias antes'], ['outro', 'Outro']], [0, 1, 3, 7].includes(A.antecedenciaAviso()) ? String(A.antecedenciaAviso()) : 'outro')}</div>
      <div class="c-extra" id="c-ant-extra" ${[0, 1, 3, 7].includes(A.antecedenciaAviso()) ? 'hidden' : ''}><label for="c-ant-dias">Quantos dias antes?</label><input type="number" id="c-ant-dias" min="1" max="60" inputmode="numeric" value="${A.antecedenciaAviso() || ''}"><span class="mini">de 1 a 60 dias</span></div>
      <div class="alternar"><div><b>Som suave nos lembretes</b><small>Um toque curto, como de mensagem</small></div>
        <label class="interruptor"><input type="checkbox" id="c-som-lembrete" ${p.somLembrete ? 'checked' : ''} aria-label="Som suave nos lembretes"><span></span></label></div>
      ${linhaVolume('aviso', 'Volume do aviso de prova', p.volAviso)}
      ${linhaVolume('timer', 'Volume do som do timer', p.volTimer)}
      <div class="alternar" id="c-linha-avisos"><div><b>Avisos no celular ou computador</b><small id="c-avisos-txt"></small></div>
        <button type="button" class="btn btn-sec btn-peq" id="c-avisos">Permitir avisos</button></div>
    </section>

    <section class="card entra">
      <div class="card-cab"><h2>${icone('livro')} Registros</h2><span class="pilula">${pl(regs.length, 'sessão', 'sessões')}</span></div>
      <p class="mini">${regs.length ? `De ${D.fmtData(regs[0].data)} a ${D.fmtData(regs[regs.length - 1].data)}.` : 'Nenhuma sessão registrada ainda.'} ${A.temDemonstracao() ? `<b>${regs.filter((r) => r.demo).length.toLocaleString('pt-BR')}</b> são de demonstração.` : ''}</p>
      <div class="botoes-col">
        <a class="btn btn-sec" href="#registrar">${icone('editar')} Gerenciar sessões (editar e excluir)</a>
        <button class="btn btn-sec" id="exportar-csv">${icone('estatisticas')} Baixar planilha dos estudos (Excel)</button>
        ${A.temDemonstracao() ? `<button class="btn btn-sec" id="demo-rem">${icone('lixo')} Remover sessões de demonstração antigas</button>` : ''}
      </div>
    </section>

    <section class="card entra" id="c-demo">
      <div class="card-cab"><h2>${icone('brilho')} Demonstração</h2>${A.emDemo() ? '<span class="pilula">Ligada</span>' : ''}</div>
      <p class="mini">Veja como o site fica cheio de estudos, sem digitar nada. As sessões são de exemplo, ficam <b>só nesta aba</b> e <b>não vão para a sua conta</b>. Suas sessões de verdade continuam guardadas e voltam quando você sair.</p>
      <div class="demo-ops">${DM.OPCOES_DEMO.map(([n], i) => { const at = A.emDemo() && A.infoDemo().i === i; return `<button type="button" class="btn ${at ? 'btn-primario' : 'btn-sec'} btn-peq" data-demo="${i}" aria-pressed="${at}">${n}</button>`; }).join('')}</div>
      ${A.emDemo() ? `<button type="button" class="btn btn-perigo demo-sair" id="demo-sair">${icone('sair')} Sair da demonstração</button>` : ''}
    </section>

${A.emDemo() ? '<section class="card entra"><p class="mini">A limpeza dos dados fica escondida durante a demonstração, para você não apagar suas sessões de verdade sem querer.</p></section>' : `    <section class="card entra zona-perigo">
      <div class="card-cab"><h2>${icone('alerta')} Limpeza dos dados</h2></div>
      <p class="mini">${conta.usuario ? 'Apaga todas as sessões, matérias, metas, provas e preferências <b>da sua conta</b> (em todos os aparelhos). A conta continua existindo.' : 'Apaga todas as sessões, matérias, metas, provas e preferências deste aparelho.'} Não pode ser desfeito.</p>
      <button class="btn btn-perigo" id="apagar">${icone('lixo')} Apagar todos os dados</button>
    </section>`}

  </div>`;

  ligarFormMetas(el, render);

  $('#c-bv', el).addEventListener('click', async () => (await import('../boasVindas.js')).abrirBoasVindas());
  $('#c-nome', el).addEventListener('change', (e) => { A.salvarPrefs({ nome: e.target.value.trim() }); aviso('Nome salvo.'); });
  const seg = (id, chave, msg) => $(id, el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    $(id, el).querySelectorAll('[data-v]').forEach((x) => { x.classList.toggle('ativo', x === b); x.setAttribute('aria-pressed', x === b); });
    A.salvarPrefs({ [chave]: b.dataset.v }); aviso(msg);
  });
  seg('#c-tema', 'tema', 'Tema atualizado.');
  seg('#c-anim', 'animacoes', 'Preferência de animações salva.');
  seg('#c-texto', 'texto', 'Tamanho do texto atualizado.');
  $('#c-ensino', el)?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    $('#c-ensino', el).querySelectorAll('[data-v]').forEach((x) => { x.classList.toggle('ativo', x === b); x.setAttribute('aria-pressed', x === b); });
    A.salvarPrefs({ ensino: b.dataset.v });
    aviso(b.dataset.v === 'faculdade' ? 'Pronto! "Provas e notas" apareceu no menu, com semestre, notas, peso e ADOs.' : 'Modo escola: as coisas de faculdade ficaram escondidas (nada foi apagado).'); });
  $('#c-lembretes', el).addEventListener('change', (e) => { A.salvarPrefs({ lembretes: e.target.checked }); aviso(e.target.checked ? 'Lembretes de prova ligados.' : 'Lembretes de prova desligados.'); });
  $('#c-som-lembrete', el).addEventListener('change', (e) => { A.salvarPrefs({ somLembrete: e.target.checked }); if (e.target.checked) AV.somSuave(); aviso(e.target.checked ? 'Som suave ligado.' : 'Lembretes sem som.'); });
  const ativar = (seg, v) => seg.querySelectorAll('[data-v]').forEach((x) => { x.classList.toggle('ativo', x.dataset.v === v); x.setAttribute('aria-pressed', x.dataset.v === v); });
  /* Antecedência do aviso */
  $('#c-ant', el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    ativar($('#c-ant', el), b.dataset.v);
    const extra = $('#c-ant-extra', el);
    if (b.dataset.v === 'outro') { extra.hidden = false; $('#c-ant-dias', el).focus(); return; }
    extra.hidden = true; A.salvarPrefs({ antecedencia: +b.dataset.v });
    aviso(+b.dataset.v === 0 ? 'Vai avisar só no dia da prova.' : `Vai avisar ${b.dataset.v === '1' ? '1 dia' : b.dataset.v + ' dias'} antes e no dia da prova.`);
  });
  $('#c-ant-dias', el).addEventListener('change', (e) => {
    const n = Number(e.target.value);
    if (!Number.isInteger(n) || n < 1 || n > 60) { aviso('Digite um número de dias de 1 a 60.', 'erro'); e.target.value = A.antecedenciaAviso() || ''; return; }
    A.salvarPrefs({ antecedencia: n }); aviso(`Vai avisar ${n} dia${n > 1 ? 's' : ''} antes, 1 dia antes e no dia da prova.`);
  });
  /* Volumes */
  const ouvir = async (tipo) => { if (tipo === 'aviso') AV.somSuave(); else { const T = await import('../timer.js'); T.tocarSom(A.configFoco().somTipo, { forcar: true }); } };
  for (const tipo of ['aviso', 'timer']) {
    const chave = tipo === 'timer' ? 'volTimer' : 'volAviso';
    const seg = $(`#c-vol-${tipo}`, el), extra = $(`#c-vol-${tipo}-extra`, el), faixa = $(`#c-vol-${tipo}-faixa`, el), num = $(`#c-vol-${tipo}-num`, el);
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      ativar(seg, b.dataset.v);
      if (b.dataset.v === 'pers') { extra.hidden = false; faixa.focus(); return; }
      extra.hidden = true; A.salvarPrefs({ [chave]: +b.dataset.v }); faixa.value = b.dataset.v; num.textContent = b.dataset.v + '%'; ouvir(tipo);
    });
    faixa.addEventListener('input', () => { num.textContent = faixa.value + '%'; });
    faixa.addEventListener('change', () => { A.salvarPrefs({ [chave]: +faixa.value }); ouvir(tipo); aviso(+faixa.value === 0 ? 'Som desligado (volume 0%).' : `Volume em ${faixa.value}%.`); });
  }
  el.querySelectorAll('[data-ouvir]').forEach((b) => b.addEventListener('click', () => ouvir(b.dataset.ouvir)));
  const estadoAvisos = () => {
    const st = AV.permissao(), bt = $('#c-avisos', el), tx = $('#c-avisos-txt', el);
    if (st === 'indisponivel') { $('#c-linha-avisos', el).hidden = true; return; }
    bt.hidden = st !== 'default';
    tx.textContent = st === 'granted' ? 'Permitidos: os lembretes e o fim do timer aparecem mesmo com o site em segundo plano.'
      : st === 'denied' ? 'Bloqueados pelo navegador. Para liberar, toque no cadeado ao lado do endereço do site e permita notificações.'
      : 'Para receber a mensagem mesmo com o site em segundo plano.';
  };
  estadoAvisos();
  $('#c-avisos', el).addEventListener('click', async () => { const st = await AV.pedirPermissao(); estadoAvisos(); aviso(st === 'granted' ? 'Avisos permitidos.' : 'O navegador não permitiu os avisos.', st === 'granted' ? 'ok' : 'erro'); });
  $('#c-mascote', el).addEventListener('change', (e) => { A.salvarPrefs({ mascote: e.target.checked }); aviso(e.target.checked ? 'Lumi flutuante ativada.' : 'Lumi flutuante oculta.'); });

  el.querySelectorAll('[data-demo]').forEach((b) => b.addEventListener('click', () => {
    b.disabled = true; b.textContent = 'Gerando…';
    setTimeout(() => {
      const t0 = performance.now();
      const n = DM.entrar(+b.dataset.demo);
      aviso(`Demonstração aberta: ${pl(n, 'sessão', 'sessões')} de exemplo em ${Math.round(performance.now() - t0)} ms. Suas sessões continuam guardadas.`);
      location.hash = '#dashboard';
    }, 30);
  }));
  $('#demo-sair', el)?.addEventListener('click', () => { DM.sair(); aviso('Pronto, voltaram as suas sessões.'); render(); });
  $('#demo-rem', el)?.addEventListener('click', async () => {
    if (!(await confirmar({ titulo: 'Remover demonstração?', texto: 'Apenas as sessões marcadas como demonstração serão apagadas.', ok: 'Remover', perigo: true }))) return;
    const n = A.removerDemonstracao(); aviso(`${pl(n, 'sessão', 'sessões')} de demonstração ${n === 1 ? 'removida' : 'removidas'}.`); render();
  });

  $('#exportar-csv', el).addEventListener('click', async () => {
    if (!A.registros().length) { aviso('Ainda não há sessões registradas para a planilha.', 'info'); return; }
    const n = await baixarPlanilha(); aviso(`Planilha baixada: ${n}`);
  });
  $('#c-lembrete-conta', el)?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    $('#c-lembrete-conta', el).querySelectorAll('[data-v]').forEach((x) => { x.classList.toggle('ativo', x === b); x.setAttribute('aria-pressed', x === b); });
    A.salvarPrefs({ lembreteConta: +b.dataset.v });
    aviso(+b.dataset.v ? `O site vai lembrar a cada ${b.dataset.v} dias.` : 'O site não vai mais lembrar de criar conta.');
  });

  $('#apagar', el)?.addEventListener('click', async () => {
    if (!(await confirmar({ titulo: 'Apagar todos os dados?', texto: conta.usuario ? 'Todas as sessões, matérias, metas, provas e preferências serão apagadas da sua conta, em todos os aparelhos. Essa ação não pode ser desfeita.' : 'Todas as sessões, matérias, metas, provas e preferências serão apagadas deste aparelho. Essa ação não pode ser desfeita.', ok: 'Apagar tudo', perigo: true }))) return;
    if (!(await confirmar({ titulo: 'Tem certeza?', texto: 'Última confirmação: os dados serão apagados permanentemente.', ok: 'Sim, apagar', perigo: true }))) return;
    if (conta.usuario) {
      const r = await N.apagarDadosDaConta();
      if (!r.ok) { aviso(r.erro, 'erro', 7000); return; }
    }
    A.apagarTudo();
    const chat = await import('../chatbot/motor.js'); chat.limparHistorico();
    aviso('Todos os dados foram apagados.'); render();
  });
}
