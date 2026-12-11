/* ==========================================================
   Motor do timer de foco (estilo Pomodoro).
   - Baseado em horário de término (Date.now), não em contagem de ticks:
     não atrasa com aba em segundo plano nem com o celular bloqueado.
   - O estado fica salvo: recarregar a página não perde o bloco.
   - Ao terminar um bloco de foco, registra a sessão de estudo (se ativado).
   ========================================================== */
import { configFoco, fatorVolume, lerBruto, gravarBruto, removerBruto, nomeMateria, materias } from './armazenamento.js';
import { hojeISO, paraHora, somarDias } from './datas.js';
import { salvarSessao } from './registroRapido.js';
import { mensagem } from './avisos.js';

const CHAVE = 'foco-estado';
export const MODOS = { foco: 'Foco', curta: 'Pausa curta', longa: 'Pausa longa' };
const ouvintes = new Set();
let intervalo = null;

function padrao() {
  const c = configFoco();
  return { modo: 'foco', rodando: false, fimEm: null, restanteMs: c.foco * 60000, totalMs: c.foco * 60000, ciclo: 1, feitosHoje: 0, diaFeitos: hojeISO(), materia: materias()[0]?.nome || '', inicioEm: null, focadoMs: 0 };
}
let estado = carregar();

function carregar() {
  try {
    const e = JSON.parse(lerBruto(CHAVE) || 'null');
    if (!e || typeof e !== 'object' || !MODOS[e.modo]) return padrao();
    const p = padrao();
    const num = (v, d) => (Number.isFinite(+v) && +v >= 0 ? +v : d);
    const out = { ...p, modo: e.modo, rodando: !!e.rodando, fimEm: e.fimEm ? num(e.fimEm, null) : null, restanteMs: num(e.restanteMs, p.restanteMs), totalMs: num(e.totalMs, p.totalMs) || p.totalMs, ciclo: Math.max(1, Math.min(99, num(e.ciclo, 1))), feitosHoje: num(e.feitosHoje, 0), diaFeitos: typeof e.diaFeitos === 'string' ? e.diaFeitos : p.diaFeitos, materia: nomeMateria(e.materia) || p.materia, inicioEm: e.inicioEm ? num(e.inicioEm, null) : null, focadoMs: num(e.focadoMs, 0) };
    if (out.rodando && !out.fimEm) out.rodando = false;
    if (out.restanteMs > 4 * 3600000) out.restanteMs = p.restanteMs;
    return out;
  } catch { return padrao(); }
}
function salvar() { try { gravarBruto(CHAVE, JSON.stringify(estado)); } catch { /* sem espaço: segue só na memória */ } }
function emitir(evento) { const e = obter(); ouvintes.forEach((fn) => { try { fn(e, evento); } catch (err) { console.error(err); } }); }

export function assinar(fn) { ouvintes.add(fn); fn(obter()); return () => ouvintes.delete(fn); }

/** Estado atual com o tempo restante calculado agora. */
export function obter() {
  if (estado.diaFeitos !== hojeISO()) { estado.diaFeitos = hojeISO(); estado.feitosHoje = 0; }
  const restante = estado.rodando ? Math.max(0, estado.fimEm - Date.now()) : estado.restanteMs;
  return { ...estado, restanteMs: restante, progresso: estado.totalMs ? 1 - restante / estado.totalMs : 0, config: configFoco() };
}

function duracao(modo) { const c = configFoco(); return (modo === 'foco' ? c.foco : modo === 'curta' ? c.curta : c.longa) * 60000; }

export function definirMateria(nome) { estado.materia = nomeMateria(nome); salvar(); emitir('materia'); }

export function trocarModo(modo, { manterCiclo = true } = {}) {
  if (!MODOS[modo]) return;
  estado.modo = modo; estado.rodando = false; estado.fimEm = null;
  estado.totalMs = estado.restanteMs = duracao(modo);
  estado.inicioEm = null;
  if (!manterCiclo) estado.ciclo = 1;
  salvar(); parar(); emitir('modo');
}

export function iniciar() {
  if (estado.rodando) return;
  if (estado.restanteMs <= 0) estado.restanteMs = estado.totalMs = duracao(estado.modo);
  estado.rodando = true;
  estado.fimEm = Date.now() + estado.restanteMs;
  if (estado.modo === 'foco' && !estado.inicioEm) estado.inicioEm = Date.now();
  salvar(); ligar(); emitir('iniciar');
}

export function pausar() {
  if (!estado.rodando) return;
  estado.restanteMs = Math.max(0, estado.fimEm - Date.now());
  estado.rodando = false; estado.fimEm = null;
  salvar(); parar(); emitir('pausar');
}
export function alternar() { if (estado.rodando) pausar(); else iniciar(); }

export function reiniciar() {
  estado.rodando = false; estado.fimEm = null; estado.inicioEm = null;
  estado.totalMs = estado.restanteMs = duracao(estado.modo);
  salvar(); parar(); emitir('reiniciar');
}

/** Encerra o bloco agora. Em foco, registra o tempo já estudado (se ≥ 1 min). */
export function pular() {
  const r = estado.modo === 'foco' ? concluir(true) : (avancar(), null);
  return r;
}

function avancar() {
  const c = configFoco();
  let prox;
  if (estado.modo === 'foco') { prox = estado.ciclo % c.ciclos === 0 ? 'longa' : 'curta'; }
  else { if (estado.modo === 'longa') estado.ciclo = 1; else estado.ciclo++; prox = 'foco'; }
  estado.modo = prox; estado.rodando = false; estado.fimEm = null; estado.inicioEm = null;
  estado.totalMs = estado.restanteMs = duracao(prox);
  salvar(); parar();
}

/** Finaliza um bloco de foco; retorna o resultado do registro (ou null). */
function concluir(antecipado) {
  const c = configFoco();
  const decorrido = estado.rodando ? estado.totalMs - Math.max(0, estado.fimEm - Date.now()) : estado.totalMs - estado.restanteMs;
  const minutos = Math.min(Math.round(decorrido / 60000), c.foco);
  let reg = null;
  if (minutos >= 1 && c.autoRegistrar && estado.materia) {
    // dia/horário de início real (pode ter começado ontem, perto da meia-noite)
    const ini = new Date(estado.inicioEm || Date.now() - decorrido);
    const pad = (n) => String(n).padStart(2, '0');
    const dataIni = `${ini.getFullYear()}-${pad(ini.getMonth() + 1)}-${pad(ini.getDate())}`;
    const data = dataIni <= hojeISO() && dataIni >= somarDias(hojeISO(), -1) ? dataIni : hojeISO();
    reg = salvarSessao({ data, materia: estado.materia, minutos, inicio: paraHora(ini.getHours() * 60 + ini.getMinutes()), foco: null, obs: `Bloco de foco (${minutos} min) pelo timer.` });
  }
  if (!antecipado || minutos >= 1) estado.feitosHoje++;
  ultimoResultado = { minutos, reg };
  avancar();
  emitir(antecipado ? 'pulou' : 'fim');
  if (!antecipado) avisarFim('foco');
  return { minutos, reg };
}

function tick() {
  if (!estado.rodando) { parar(); return; }
  if (Date.now() >= estado.fimEm) {
    if (estado.modo === 'foco') concluir(false);
    else { const m = estado.modo; avancar(); emitir('fim'); avisarFim(m); }
    return;
  }
  emitir('tick');
}
export let ultimoResultado = null;

function ligar() { if (!intervalo) intervalo = setInterval(tick, 250); }
function parar() { if (intervalo) { clearInterval(intervalo); intervalo = null; } }

/* ---------- Som e notificação ---------- */
/** Os 3 sons do fim do timer — todos gerados no próprio navegador (sem arquivos). */
export const SONS = {
  sino: { nome: 'Sino', desc: 'Badalada suave, duas vezes' },
  digital: { nome: 'Digital', desc: 'Bipes curtos, como um relógio' },
  marimba: { nome: 'Marimba', desc: 'Melodia curta que sobe' },
};
let audio = null;
function contexto() {
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
  return audio;
}
/** Uma nota com ataque rápido e decaimento exponencial. */
let fator = 1; // volume escolhido em Configurações (1 = padrão)
function nota(ctx, { freq, inicio, dur, vol = 0.22, onda = 'sine' }) {
  vol = Math.max(0.0002, vol * fator);
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = onda; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(vol, inicio + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  o.connect(g).connect(ctx.destination); o.start(inicio); o.stop(inicio + dur + 0.05);
}
const PADROES = {
  sino(ctx, t) {
    for (const d of [0, 0.55]) {
      nota(ctx, { freq: 880, inicio: t + d, dur: 1.6, vol: 0.2 });
      nota(ctx, { freq: 880 * 2.76, inicio: t + d, dur: 0.7, vol: 0.05 }); // parcial de sino
      nota(ctx, { freq: 440, inicio: t + d, dur: 1.2, vol: 0.06 });
    }
  },
  digital(ctx, t) {
    [0, 0.16, 0.6, 0.76].forEach((d) => nota(ctx, { freq: 1175, inicio: t + d, dur: 0.11, vol: 0.13, onda: 'triangle' }));
  },
  marimba(ctx, t) {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => {
      nota(ctx, { freq: f, inicio: t + k * 0.14, dur: 0.55, vol: 0.2, onda: 'triangle' });
      nota(ctx, { freq: f * 4, inicio: t + k * 0.14, dur: 0.08, vol: 0.025 }); // batida da baqueta
    });
  },
};
/** Toca um dos sons. `forcar` toca mesmo com o som desligado (prévia). */
export function tocarSom(tipo, { forcar = false } = {}) {
  const c = configFoco();
  if (!c.som && !forcar) return;
  fator = fatorVolume('timer'); if (!fator) return;
  try { const ctx = contexto(); (PADROES[tipo] || PADROES[c.somTipo] || PADROES.sino)(ctx, ctx.currentTime + 0.02); } catch { /* sem áudio */ }
}
/** bip(0) só destrava o áudio (celular exige um toque); bip(n>0) toca o som escolhido. */
export function bip(vezes = 1) {
  if (!configFoco().som) return;
  try { contexto(); } catch { return; }
  if (vezes) tocarSom(configFoco().somTipo);
}
function avisarFim(modo) {
  bip(1); // som do timer (o escolhido em Timer de foco)
  // Mensagem: aviso do aparelho se a aba estiver escondida; na tela se estiver em outra página
  // (na página do timer ela já mostra o próprio aviso, então não repete).
  mensagem(modo === 'foco' ? 'Bloco de foco concluído! Hora de uma pausa.' : 'Pausa encerrada. Bora voltar ao foco?',
    { titulo: 'Timer de foco', tag: 'timer', naTela: !location.hash.startsWith('#foco') });
}

/** Chamado na inicialização do app: retoma um bloco em andamento (ou conclui se já passou do horário). */
export function retomar() {
  if (estado.rodando) { ligar(); tick(); }
}
export function zerarEstado() { removerBruto(CHAVE); estado = padrao(); parar(); emitir('reiniciar'); }
/** Aplica nova configuração de tempos ao bloco parado. */
export function aplicarConfig() { if (!estado.rodando) { estado.totalMs = estado.restanteMs = duracao(estado.modo); salvar(); emitir('modo'); } }

export function fmtRelogio(ms) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0');
}
