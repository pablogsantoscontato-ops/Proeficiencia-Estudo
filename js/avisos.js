/* Mensagens para a pessoa: aviso na tela, aviso do aparelho (notificação) e som suave.
   Usado pelo fim do timer e pelos lembretes de prova/ADO (um dia antes e no dia).
   Funciona enquanto o site estiver aberto em alguma aba (não há servidor). */
import * as D from './datas.js';
import { prefs, provas, nomeProva, ehADO, fatorVolume, antecedenciaAviso } from './armazenamento.js';
import { aviso } from './ui.js';

const CH_ENVIADOS = 'proficiency:lembretes-enviados';
const ICONE = 'assets/favicon.svg';

/* ---------- Som suave de mensagem (duas notas curtas e baixinhas) ---------- */
let audio = null, somPendente = 0;
function tocar() {
  const fator = fatorVolume('aviso'); if (!fator) return;
  const t = audio.currentTime + 0.03;
  [[659.25, 0], [987.77, 0.13]].forEach(([f, d]) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.06 * fator), t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.45);
    o.connect(g).connect(audio.destination); o.start(t + d); o.stop(t + d + 0.5);
  });
}
/** Toca o som de mensagem. Se o navegador ainda não deixa tocar (ninguém tocou na página), toca no primeiro toque em até 20 s. */
export function somSuave() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'running') { tocar(); return; }
    audio.resume().then(() => { if (audio.state === 'running') tocar(); }).catch(() => {});
    if (audio.state !== 'running' && !somPendente) {
      somPendente = Date.now();
      const destravar = () => { if (Date.now() - somPendente < 20000) audio.resume().then(tocar).catch(() => {}); somPendente = 0; };
      window.addEventListener('pointerdown', destravar, { once: true, capture: true });
    }
  } catch { /* sem áudio */ }
}

/* ---------- Aviso do aparelho ---------- */
export const temAvisos = () => 'Notification' in window;
export const permissao = () => (temAvisos() ? Notification.permission : 'indisponivel');
export async function pedirPermissao() {
  if (!temAvisos()) return 'indisponivel';
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}
/** O service worker serve só para mostrar avisos (no Android o navegador exige). Não guarda nada em cache. */
export function registrarAvisos() {
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
async function avisoDoAparelho(titulo, corpo, tag) {
  if (permissao() !== 'granted') return false;
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) { await reg.showNotification(titulo, { body: corpo, tag, icon: ICONE, badge: ICONE }); return true; }
  } catch { /* tenta do jeito simples */ }
  try { new Notification(titulo, { body: corpo, tag, icon: ICONE }); return true; } catch { return false; }
}

/** Mensagem simples: com a página aberta aparece na tela; com a aba escondida, vira aviso do aparelho.
    Nunca as duas ao mesmo tempo, para não repetir. */
export function mensagem(corpo, { titulo = 'Proficiency Study', som = false, tag, naTela = true } = {}) {
  if (document.hidden) avisoDoAparelho(titulo, corpo, tag).then((ok) => { if (!ok && naTela) aviso(corpo, 'ok', 10000); });
  else if (naTela) aviso(corpo, 'ok', 10000);
  if (som) somSuave();
}

/* ---------- Lembretes de prova e ADO ---------- */
function lerEnviados() { try { const o = JSON.parse(localStorage.getItem(CH_ENVIADOS) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }

/** Texto neutro e curto: "Amanhã: P1 de Cálculo às 08:00. Bons estudos!" */
export function textoLembrete(p, quando) {
  const nome = nomeProva(p), h = p.hora ? ` às ${p.hora}` : '';
  const dia = p.data.split('-').reverse().slice(0, 2).join('/');
  if (ehADO(p)) return quando === 0 ? `Hoje vence: ${nome}${h}. Não esqueça de entregar!` : quando === 1 ? `Amanhã vence: ${nome}${h}.` : `Em ${quando} dias (${dia}) vence: ${nome}.`;
  return quando === 0 ? `Hoje: ${nome}${h}. Boa prova!` : quando === 1 ? `Amanhã: ${nome}${h}. Bons estudos hoje!` : `Em ${quando} dias (${dia}): ${nome}. A prova está chegando!`;
}

/** Avisa (uma vez só) as provas de hoje e de amanhã. Retorna os textos enviados. */
export function verificarLembretes() {
  const p = prefs();
  if (!p.lembretes) return [];
  // Aba escondida e sem permissão de aviso do aparelho: espera a pessoa voltar para a aba (aí aparece na tela).
  if (document.hidden && permissao() !== 'granted') return [];
  const hoje = D.hojeISO();
  const ant = antecedenciaAviso();
  // Avisos: com a antecedência escolhida (ex.: 7 dias antes), de novo 1 dia antes e no dia. Cada um uma vez só.
  const marcos = [...new Set([ant, 1, 0])].filter((m) => m <= ant).sort((a, b) => a - b);
  const enviados = lerEnviados();
  const novos = [];
  for (const pv of provas()) {
    const quando = D.diferencaDias(hoje, pv.data);
    if (quando < 0 || quando > ant || (ehADO(pv) && pv.feita)) continue;
    const marco = marcos.find((m) => m >= quando);
    const k = `${pv.id}|${pv.data}|${marco}`;
    if (enviados[k]) continue;
    // Marca este e os marcos maiores (se o site ficou dias fechado, não manda os atrasados).
    marcos.filter((m) => m >= marco).forEach((m) => { enviados[`${pv.id}|${pv.data}|${m}`] = pv.data; });
    novos.push({ pv, quando });
  }
  // Limpa marcas de provas que já passaram, para a lista não crescer para sempre.
  for (const [k, d] of Object.entries(enviados)) if (typeof d !== 'string' || d < hoje) delete enviados[k];
  try { const t = JSON.stringify(enviados); if (localStorage.getItem(CH_ENVIADOS) !== t) localStorage.setItem(CH_ENVIADOS, t); } catch { /* sem espaço: tenta de novo depois */ }
  if (!novos.length) return [];
  novos.sort((a, b) => a.quando - b.quando);
  const textos = novos.map(({ pv, quando }) => textoLembrete(pv, quando));
  mensagem(textos.length === 1 ? textos[0] : `Lembretes: ${textos.join(' · ')}`, { titulo: 'Lembrete de prova', som: p.somLembrete, tag: 'lembrete-prova' });
  return textos;
}

/** Liga os lembretes: ao abrir o site, ao voltar para a aba e a cada 15 minutos (pega a virada do dia). */
export function iniciarLembretes() {
  registrarAvisos();
  setTimeout(verificarLembretes, 2500);
  setInterval(verificarLembretes, 15 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verificarLembretes(); });
}
