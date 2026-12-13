// Testes do leitor de frases da Lumi. Rode com: node --test testes/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interpretarEstudo, corrigir, montarSessoes, rotuloHorario } from '../js/chatbot/frases.js';

const materias = ['Inglês', 'Matemática', 'Física', 'Tecnologia', 'História'];
const as = (hora, data = '2026-12-13') => ({ materias, agora: { data, hora } }); // 13/12/2026 é domingo
const ler = (f, hora = '18:00') => interpretarEstudo(f, as(hora));
const sessoes = (f, hora, escolha = 0) => montarSessoes(ler(f, hora), escolha).map((s) => [s.data, s.inicio, s.minutos, s.materia]);

test('duração por extenso e com números', () => {
  assert.deepEqual(sessoes('eu estudei duas horas de ingles'), [['2026-12-13', null, 120, 'Inglês']]);
  assert.deepEqual(sessoes('estudei uma hora e meia de história'), [['2026-12-13', null, 90, 'História']]);
  assert.deepEqual(sessoes('estudei hora e meia de inglês'), [['2026-12-13', null, 90, 'Inglês']]);
  assert.deepEqual(sessoes('estudei 1h30 de matemática'), [['2026-12-13', null, 90, 'Matemática']]);
  assert.deepEqual(sessoes('estudei 2h 30min de ingles'), [['2026-12-13', null, 150, 'Inglês']]);
  assert.deepEqual(sessoes('estudei 2 horas e 30 minutos de ingles'), [['2026-12-13', null, 150, 'Inglês']]);
  assert.deepEqual(sessoes('estudei meia hora de inglês'), [['2026-12-13', null, 30, 'Inglês']]);
  assert.deepEqual(sessoes('estudei vinte e cinco minutos de tecnologia'), [['2026-12-13', null, 25, 'Tecnologia']]);
  assert.deepEqual(sessoes('estudei 1,5h de física'), [['2026-12-13', null, 90, 'Física']]);
});

test('intervalo de horário', () => {
  assert.deepEqual(sessoes('estudei das 14h às 16h de inglês'), [['2026-12-13', '14:00', 120, 'Inglês']]);
  assert.deepEqual(sessoes('estudei das 14 as 16 de ingles'), [['2026-12-13', '14:00', 120, 'Inglês']]);
  assert.deepEqual(sessoes('estudei 14h-16h inglês'), [['2026-12-13', '14:00', 120, 'Inglês']]);
  assert.deepEqual(sessoes('estudei de 14:30 até 16h inglês ontem'), [['2026-12-12', '14:30', 90, 'Inglês']]);
  assert.deepEqual(sessoes('estudei das 2 às 4 da tarde de física'), [['2026-12-13', '14:00', 120, 'Física']]);
  assert.deepEqual(sessoes('ontem à noite estudei das 8 às 10 de inglês'), [['2026-12-12', '20:00', 120, 'Inglês']]);
  assert.deepEqual(sessoes('estudei das 10 da manhã ao meio dia de inglês'), [['2026-12-13', '10:00', 120, 'Inglês']]);
  assert.deepEqual(sessoes('estudei 2h de inglês às 14h'), [['2026-12-13', '14:00', 120, 'Inglês']]);
  assert.deepEqual(sessoes('estudei 2 horas de inglês até as 16h'), [['2026-12-13', '14:00', 120, 'Inglês']]);
});

test('horário ambíguo mostra a outra opção', () => {
  const r = ler('estudei das 2 às 4 de inglês');
  assert.equal(r.itens[0].opcoes.length, 2);
  assert.equal(rotuloHorario(r.itens[0].opcoes[0]), 'das 14:00 às 16:00');
  assert.equal(rotuloHorario(r.itens[0].opcoes[1]), 'das 02:00 às 04:00');
  const m = ler('estudei das 8 às 10 de matemática');
  assert.equal(rotuloHorario(m.itens[0].opcoes[0]), 'das 08:00 às 10:00');
  assert.equal(rotuloHorario(m.itens[0].opcoes[1]), 'das 20:00 às 22:00');
  assert.equal(ler('estudei das 14h às 16h de inglês').itens[0].opcoes.length, 1);
});

test('meia-noite vira duas sessões, uma por dia', () => {
  assert.deepEqual(sessoes('estudei das 23h à 1h de física ontem', '10:00'), [['2026-12-12', '23:00', 60, 'Física'], ['2026-12-13', '00:00', 60, 'Física']]);
  // sem dia, dito à 1h30: começou ontem
  assert.deepEqual(sessoes('estudei das 23h a 1h de física', '01:30'), [['2026-12-12', '23:00', 60, 'Física'], ['2026-12-13', '00:00', 60, 'Física']]);
  assert.deepEqual(sessoes('estudei das 22h até meia-noite de física ontem'), [['2026-12-12', '22:00', 120, 'Física']]);
});

test('dias', () => {
  assert.equal(ler('estudei 1h de inglês anteontem').dia.data, '2026-12-11');
  assert.equal(ler('estudei 1h de inglês na sexta').dia.data, '2026-12-11');
  assert.equal(ler('registrar 1h de inglês 05/12').dia.data, '2026-12-05');
  assert.equal(ler('estudei 1h de inglês dia 20').dia.data, '2026-11-20');
  assert.ok(ler('estudei das 19h às 21h de inglês hoje', '18:00').erro, 'futuro é recusado');
});

test('várias matérias numa frase', () => {
  assert.deepEqual(sessoes('estudei 1h30 de matemática e 45 min de física'), [['2026-12-13', null, 90, 'Matemática'], ['2026-12-13', null, 45, 'Física']]);
  assert.deepEqual(sessoes('estudei 1h de inglês e depois 30 min de física'), [['2026-12-13', null, 60, 'Inglês'], ['2026-12-13', null, 30, 'Física']]);
  assert.deepEqual(sessoes('estudei 2h de inglês ontem e 1h de física hoje'), [['2026-12-12', null, 120, 'Inglês'], ['2026-12-13', null, 60, 'Física']]);
});

test('matéria nova, erro de digitação e faltando dados', () => {
  assert.equal(ler('estudei espanhol por 2 horas').itens[0].nova, 'espanhol');
  assert.equal(ler('estudei 2h de inglex').itens[0].materia, 'Inglês');
  const t = ler('estudei 2h de matematca').itens[0];
  assert.equal(t.materia, 'Matemática'); assert.equal(t.escrita, 'matematca');
  assert.ok(ler('estudei inglês ontem').faltaTempo);
  assert.equal(ler('estudei química ontem').itens[0].nova, 'química');
  assert.ok(ler('foram 2h').faltaMateria);
  assert.equal(ler('estudei demais hoje'), null);
  assert.ok(ler('estudei duas horas').faltaMateria);
  assert.deepEqual(ler('estudei 40 minutos de inglês e matemática').itens[0].varias.sort(), ['Inglês', 'Matemática']);
  assert.ok(ler('estudei 20h de inglês').erro);
  assert.ok(ler('estudei das 13h às 13h de inglês').erro);
});

test('o que não é registro', () => {
  for (const f of ['estudei bem essa semana', 'estudei bem essa semana?', 'quanto estudei de inglês?', 'meta de inglês 40 min', 'iniciar foco de inglês 25 min',
    'vou estudar 2h de inglês amanhã', 'estudei de 2 a 4 exercícios', 'como registro um estudo?']) assert.equal(ler(f), null, f);
  assert.ok(ler('2h de inglês')); assert.ok(ler('inglês: 2h'));
});

test('correções depois do "não"', () => {
  const opc = as('18:00');
  const base = ler('estudei 2h de inglês');
  assert.equal(corrigir(base, 'foram 3h', opc).itens[0].minutos, 180);
  assert.equal(corrigir(base, 'era matemática', opc).itens[0].materia, 'Matemática');
  assert.equal(corrigir(base, 'ontem', opc).dia.data, '2026-12-12');
  assert.equal(corrigir(base, 'quanto estudei essa semana?', opc), null);
  const amb = ler('estudei das 8 às 10 de inglês');
  assert.equal(rotuloHorario(corrigir(amb, 'foi à noite', opc).itens[0].opcoes[0]), 'das 20:00 às 22:00');
  const falta = ler('estudei inglês ontem');
  const ok = corrigir(falta, '2 horas', opc);
  assert.deepEqual(montarSessoes(ok).map((s) => [s.data, s.minutos, s.materia]), [['2026-12-12', 120, 'Inglês']]);
  const semMat = ler('estudei das 14h às 16h');
  assert.deepEqual(montarSessoes(corrigir(semMat, 'Física', opc)).map((s) => [s.inicio, s.materia]), [['14:00', 'Física']]);
});
