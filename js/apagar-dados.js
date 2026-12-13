/* "Apagar todos os dados": um caminho só, usado pelas Configurações e pela Lumi. */
import * as A from './armazenamento.js';
import * as N from './nuvem.js';

/** O que será apagado, no texto da confirmação. */
export function oQueSeraApagado() {
  return N.getEstadoNuvem().usuario
    ? 'Todas as sessões, matérias, metas, provas e preferências serão apagadas da sua conta, em todos os aparelhos.'
    : 'Todas as sessões, matérias, metas, provas e preferências serão apagadas deste aparelho.';
}

/** Apaga tudo: na conta (se entrou numa) e neste aparelho. Retorna {ok} ou {ok:false, erro}. */
export async function apagarTodosOsDados() {
  if (N.getEstadoNuvem().usuario) {
    const r = await N.apagarDadosDaConta();
    if (!r.ok) return r;
  }
  A.apagarTudo();
  return { ok: true };
}
