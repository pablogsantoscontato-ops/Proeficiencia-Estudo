/* Planilha dos estudos (Excel / Google Planilhas). */
import * as A from './armazenamento.js';
import { hojeISO } from './datas.js';

export function baixar(nome, conteudo, tipo = 'text/csv') {
  const blob = new Blob(Array.isArray(conteudo) ? conteudo : [conteudo], { type: tipo + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function baixarPlanilha() {
  const nome = `proficiency-study-estudos-${hojeISO()}.csv`;
  baixar(nome, await A.exportarCSV());
  return nome;
}
