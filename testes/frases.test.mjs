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
  assert.equal(ler('estudei espanhol por 2 horas').itens[0].nova, 'Espanhol');
  assert.equal(ler('estudei 2h de inglex').itens[0].materia, 'Inglês');
  const t = ler('estudei 2h de matematca').itens[0];
  assert.equal(t.materia, 'Matemática'); assert.equal(t.escrita, 'matematca');
  assert.ok(ler('estudei inglês ontem').faltaTempo);
  assert.equal(ler('estudei química ontem').itens[0].nova, 'Química');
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

test('frases dos prints do Pablo e variações', () => {
  const noite = (f) => interpretarEstudo(f, as('23:40', '2026-12-12'));
  const rot = (r) => r.itens[0].opcoes.map(rotuloHorario);
  assert.deepEqual(rot(noite('Eu estudei das 17 ate as 20 matematica')), ['das 17:00 às 20:00']);
  assert.deepEqual(rot(noite('Eu estudei matematica hoje das 15 as 18')), ['das 15:00 às 18:00']);
  assert.ok(noite('eu estudei matematica hoje').faltaTempo);
  assert.ok(noite('estudei matemática').faltaTempo);
  assert.ok(noite('treinei inglês hoje').faltaTempo);
  assert.deepEqual(rot(noite('matemática hoje das 15 às 18')), ['das 15:00 às 18:00']);
  assert.deepEqual(rot(noite('fiz matemática de 15 a 18')), ['das 15:00 às 18:00']);
  assert.deepEqual(rot(noite('estudei matemática das 21h até agora')), ['das 21:00 às 23:40']);
  assert.deepEqual(rot(noite('estudando matemática desde as 22h')), ['das 22:00 às 23:40']);
  assert.deepEqual(rot(noite('comecei às 20h e terminei às 22h de inglês')), ['das 20:00 às 22:00']);
  // respondendo a pergunta "que horas?"
  const opc = as('23:40', '2026-12-12');
  const base = noite('eu estudei matematica hoje');
  for (const [resp, esperado] of [['15 as 18', 'das 15:00 às 18:00'], ['das 15 às 18', 'das 15:00 às 18:00'], ['de 3 da tarde até 6', 'das 15:00 às 18:00'], ['desde as 22h', 'das 22:00 às 23:40'], ['às 21h', 'das 21:00 às 23:40']]) {
    assert.deepEqual(corrigir(base, resp, opc).itens[0].opcoes.map(rotuloHorario).slice(0, 1), [esperado], resp);
  }
  assert.equal(corrigir(base, '3 horas', opc).itens[0].minutos, 180);
  // corrigir só o horário mantém "ontem"
  const ontem = corrigir(noite('treinei inglês ontem'), 'foi de 14 a 16', opc);
  assert.deepEqual(montarSessoes(ontem).map((x) => [x.data, x.inicio, x.minutos]), [['2026-12-11', '14:00', 120]]);
});

test('prints da madrugada (00:52): "hoje" vira ontem e apelidos de matéria', () => {
  const o = { materias: ['Inglês', 'Tecnologia', 'Matemática'], agora: { data: '2026-12-13', hora: '00:52' } };
  const s = (f) => montarSessoes(interpretarEstudo(f, o)).map((x) => [x.data, x.inicio, x.minutos, x.materia]);
  assert.deepEqual(s('estudei hoje matematica das 17 ate as 23'), [['2026-12-12', '17:00', 360, 'Matemática']]);
  assert.deepEqual(s('estudei hoje portugues das 17 ate as 21'), [['2026-12-12', '17:00', 240, 'Português']]);
  assert.ok(interpretarEstudo('estudei hoje matematica das 17 ate as 23', o).dia.ajustado);
  const semMat = interpretarEstudo('estudei hoje das 17 ate as 20', o);
  assert.ok(semMat.faltaMateria);
  assert.deepEqual(montarSessoes(corrigir(semMat, 'Matemática', o)).map((x) => [x.data, x.inicio, x.minutos, x.materia]), [['2026-12-12', '17:00', 180, 'Matemática']]);
  const ontem = interpretarEstudo('eu estudei ontem das 15 ate as 20 da noite', o);
  assert.deepEqual(montarSessoes(corrigir(ontem, 'Inglês', o)).map((x) => [x.data, x.inicio, x.minutos, x.materia]), [['2026-12-12', '15:00', 300, 'Inglês']]);
  assert.deepEqual(s('estudei mat das 17 as 18 ontem'), [['2026-12-12', '17:00', 60, 'Matemática']]);
  assert.deepEqual(s('estudei port 2h ontem'), [['2026-12-12', null, 120, 'Português']]);
  assert.deepEqual(s('das 14 as 16 estudei matemática ontem'), [['2026-12-12', '14:00', 120, 'Matemática']]);
});

test('qualquer ordem e palavras grudadas', () => {
  const o = (hora) => ({ materias: ['Inglês', 'Tecnologia', 'Matemática'], agora: { data: '2026-12-13', hora } });
  const s = (f, hora = '23:00') => montarSessoes(interpretarEstudo(f, o(hora))).map((x) => [x.data, x.inicio, x.minutos, x.materia]);
  assert.deepEqual(s('estudei das 17 as20 hoje matematica'), [['2026-12-13', '17:00', 180, 'Matemática']]);
  assert.deepEqual(s('estudei 17as20 matematica ontem'), [['2026-12-12', '17:00', 180, 'Matemática']]);
  assert.deepEqual(s('matemática, 17 às 20, por duas horas'), [['2026-12-13', '17:00', 120, 'Matemática']]);
  assert.deepEqual(s('matematica das 17 as 20 por 2 horas ontem'), [['2026-12-12', '17:00', 120, 'Matemática']]);
  assert.deepEqual(s('17 as 20 matematica'), [['2026-12-13', '17:00', 180, 'Matemática']]);
  assert.deepEqual(s('das 17 as 20 ontem estudei matematica'), [['2026-12-12', '17:00', 180, 'Matemática']]);
  assert.deepEqual(s('por duas horas matematica ontem'), [['2026-12-12', null, 120, 'Matemática']]);
  assert.deepEqual(s('ontem matematica 2h'), [['2026-12-12', null, 120, 'Matemática']]);
  assert.deepEqual(s('inglês 30 minutos ontem'), [['2026-12-12', null, 30, 'Inglês']]);
  // o dia vai de 00h a 00h: passou da meia-noite, divide
  assert.deepEqual(s('das 22 às 2 matemática ontem', '15:00'), [['2026-12-12', '22:00', 120, 'Matemática'], ['2026-12-13', '00:00', 120, 'Matemática']]);
  assert.equal(interpretarEstudo('matematica de 2 a 4 exercicios', o('15:00')), null);
});

test('matéria nova sem verbo, data vaga e correção de data', () => {
  const o = { materias: ['Inglês', 'Tecnologia', 'Matemática'], agora: { data: '2026-12-13', hora: '01:11' } };
  const r = interpretarEstudo('geografia 17 as 23 hoje', o);
  assert.equal(r.itens[0].nova, 'Geografia');
  assert.equal(interpretarEstudo('17 as 23 hoje geografia', o).itens[0].nova, 'Geografia');
  assert.equal(interpretarEstudo('matematica das 17 as 18 hoje', o).itens[0].materia, 'Matemática');
  assert.ok(interpretarEstudo('estudei 2h de inglês semana passada', o).faltaData);
  assert.equal(interpretarEstudo('estudei 2h de inglês em 5 de dezembro', o).dia.data, '2026-12-05');
  assert.ok(interpretarEstudo('estudei 2h de inglês 32/13/2026', o).erro);
  const c = corrigir(r, '10/12/2026', o);
  assert.deepEqual(montarSessoes(c).map((x) => [x.data, x.inicio, x.minutos]), [['2026-12-10', '17:00', 360]]);
  assert.ok(!c.itens[0].dia);
  assert.ok(corrigir(r, '32/13/2026', o).erro);
});

test('madrugada: "ontem das 23 às 04" dito à 01:30 é de 12 para 13, ainda em curso', () => {
  const o = { materias: ['Inglês', 'Matemática'], agora: { data: '2026-12-13', hora: '01:30' } };
  const r = interpretarEstudo('estudei ontem das 23 as 04 historia', o);
  const linha = (s) => s.map((x) => [x.data, x.inicio, x.minutos, x.materia]);
  assert.deepEqual(linha(montarSessoes(r)), [['2026-12-12', '23:00', 60, 'História'], ['2026-12-13', '00:00', 240, 'História']]);
  assert.ok(r.itens[0].emCurso, 'avisa que parte ainda não chegou');
  // a outra leitura (noite de 11 para 12) fica como opção
  assert.deepEqual(montarSessoes(r, 1).map((x) => x.data), ['2026-12-11', '2026-12-12']);
  // às 05:00 já terminou: sem aviso
  const r2 = interpretarEstudo('estudei ontem das 23 as 04 historia', { ...o, agora: { data: '2026-12-13', hora: '05:00' } });
  assert.deepEqual(montarSessoes(r2).map((x) => x.data), ['2026-12-12', '2026-12-13']);
  assert.ok(!r2.itens[0].emCurso);
  // "hoje das 17 às 23" à 00:30 continua sendo ontem
  const r3 = interpretarEstudo('estudei hoje das 17 as 23 matematica', { ...o, agora: { data: '2026-12-13', hora: '00:30' } });
  assert.deepEqual(linha(montarSessoes(r3)), [['2026-12-12', '17:00', 360, 'Matemática']]);
});

test('matéria nova entre a data e o horário ("estudei ontem medicina 18 as 20")', () => {
  const o = { materias: ['Inglês', 'Tecnologia', 'Matemática', 'História'], agora: { data: '2026-12-13', hora: '01:45' } };
  const r = interpretarEstudo('estudei ontem medicina 18 as 20', o);
  assert.equal(r.itens[0].nova, 'medicina');
  assert.deepEqual(montarSessoes(r).map((x) => [x.data, x.inicio, x.minutos, x.materia]), [['2026-12-12', '18:00', 120, 'Medicina']]);
  assert.ok(interpretarEstudo('estudei ontem 18 as 20', o).faltaMateria);
});
