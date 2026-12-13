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

/** O que existe de uma matéria: sessões, minutos, provas e se ela está na lista (com meta). */
export function resumoMateria(nome) {
  const k = A.chaveMateria(nome);
  const sessoes = A.registros().filter((r) => A.chaveMateria(r.materia) === k);
  const provas = A.provas().filter((p) => A.chaveMateria(p.materia) === k);
  const mat = A.acharMateria(nome);
  return { nome: mat ? mat.nome : nome, sessoes: sessoes.length, minutos: sessoes.reduce((t, r) => t + (r.minutos || 0), 0), provas: provas.length, naLista: !!mat, meta: mat ? mat.metaMin || 0 : 0 };
}

/** Apaga tudo de uma matéria com as mesmas funções das telas: sessões (Histórico), provas e a matéria com a meta (Metas). */
export function apagarMateriaToda(nome) {
  const k = A.chaveMateria(nome);
  const ids = A.registros().filter((r) => A.chaveMateria(r.materia) === k).map((r) => r.id);
  const n = ids.length ? A.excluirVarios(ids) : 0;
  if (n < 0) return { ok: false, erro: 'não consegui salvar a exclusão' };
  A.provas().filter((p) => A.chaveMateria(p.materia) === k).forEach((p) => A.excluirProva(p.id));
  A.salvarMaterias(A.materias().filter((m) => A.chaveMateria(m.nome) !== k));
  return { ok: true, sessoes: n };
}

/** Todas as matérias que têm algo para apagar: as da lista e as que só aparecem nas sessões ou provas. */
export function materiasParaApagar() {
  const vistos = new Map();
  const add = (n) => { if (n && !vistos.has(A.chaveMateria(n))) vistos.set(A.chaveMateria(n), n); };
  A.materias().forEach((m) => add(m.nome));
  A.registros().forEach((r) => add(r.materia));
  A.provas().forEach((p) => add(p.materia));
  return [...vistos.values()];
}
