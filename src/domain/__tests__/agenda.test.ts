import { describe, expect, it } from 'vitest';
import { addDays, agendaHash, classesUntil, googleEvents, semesterOn, semesterReady, weekLabel, weekStart, weekView } from '../agenda';
import { saveRoutine } from '../routine';
import { newAttempt } from '../state';
import { emptyState } from '../types';

// Dados fictícios.
function base() {
  const S = emptyState();
  newAttempt(S, 'MAT001', '2027/1', 'pl', { tu: 'TF2', h: [{ d: 1, i: '20:55', f: '22:35' }, { d: 3, i: '19:00', f: '20:40' }] });
  S.cal['2027/1'] = { ini: '2027-03-08', fim: '2027-07-10' };
  return S;
}

describe('datas da semana', () => {
  it('semana começa na segunda', () => {
    expect(weekStart('2026-12-11')).toBe('2026-12-07'); // sexta
    expect(weekStart('2026-12-13')).toBe('2026-12-07'); // domingo
    expect(weekStart('2026-12-07')).toBe('2026-12-07');
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
  });
  it('rótulo em português', () => {
    expect(weekLabel('2026-12-07')).toBe('7 a 13 de dez. de 2026');
    expect(weekLabel('2026-12-28')).toBe('28 de dez. de 2026 a 3 de jan. de 2027');
    expect(weekLabel('2027-03-29')).toBe('29 de mar. a 4 de abr. de 2027');
  });
});

describe('semana na tela', () => {
  it('mostra as aulas só dentro do semestre, com a data de cada dia', () => {
    const S = base();
    const w = weekView(S, '2027-03-08');
    const aulas = w.timed.filter((x) => x.src === 'aula');
    expect(aulas.map((x) => [x.date, x.label, x.i])).toEqual([['2027-03-08', 'MAT001', 1255], ['2027-03-10', 'MAT001', 1140]]);
    expect(w.sems).toEqual(['2027/1']);
    expect(weekView(S, '2027-07-12').timed.filter((x) => x.src === 'aula')).toEqual([]); // depois do fim
  });
  it('semestre atual sem datas: mostra as aulas e avisa', () => {
    const S = emptyState();
    newAttempt(S, 'MAT038', '2026/2', 'cur', { h: [{ d: 5, i: '17:00', f: '18:40' }] });
    expect(semesterOn(S, '2026-12-11')).toBe('2026/2');
    const w = weekView(S, '2026-12-07');
    expect(w.timed.map((x) => x.date)).toEqual(['2026-12-11']);
    expect(w.undated).toBe(true);
  });
  it('rotina vale em qualquer semana; turno que passa da meia-noite continua no dia seguinte', () => {
    const S = base();
    saveRoutine(S, { n: 'Turno', t: 'c99', d: [6], i: '22:00', f: '02:00' });
    const r = weekView(S, '2027-08-02').timed.filter((x) => x.src === 'rotina');
    expect(r.map((x) => [x.date, x.i, x.f])).toEqual([['2027-08-07', 1320, 1440], ['2027-08-08', 0, 120]]);
  });
  it('tarefas e datas de concurso da semana viram itens do dia', () => {
    const S = base();
    S.at[0].it.push({ t: 'Lista 1', d: '2027-03-12', ok: false }, { t: 'Fora', d: '2027-04-01', ok: false });
    S.conc.push({ id: 'c1', org: 'Órgão X', cargo: 'Cargo Y', prova: '2027-03-14' } as never);
    const w = weekView(S, '2027-03-08');
    expect(w.allDay.map((x) => [x.date, x.src])).toEqual([['2027-03-12', 'tarefa'], ['2027-03-14', 'concurso']]);
  });
});

describe('agenda do semestre para o Google', () => {
  it('só fica pronta com datas e aulas com horário', () => {
    const S = emptyState();
    expect(semesterReady(S, '2027/1')).toMatch(/início e o fim/);
    S.cal['2027/1'] = { ini: '2027-03-08', fim: '2027-07-10' };
    expect(semesterReady(S, '2027/1')).toMatch(/grade/);
    expect(semesterReady(base(), '2027/1')).toBeNull();
  });
  it('aula semanal começa no primeiro dia certo e vai até 23:59 do último dia em Brasília', () => {
    const ev = googleEvents(base(), '2027/1');
    expect(ev[0]).toMatchObject({
      summary: expect.stringMatching(/^MAT001 /),
      start: { dateTime: '2027-03-08T20:55:00', timeZone: 'America/Sao_Paulo' },
      end: { dateTime: '2027-03-08T22:35:00', timeZone: 'America/Sao_Paulo' },
      recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20270711T025959Z'],
      description: 'Turma TF2',
    });
    expect(ev[1].start).toEqual({ dateTime: '2027-03-10T19:00:00', timeZone: 'America/Sao_Paulo' });
  });
  it('bloco que passa da meia-noite termina no dia seguinte; tarefa vira evento de dia inteiro', () => {
    const S = base();
    saveRoutine(S, { n: 'Turno', t: 'c99', d: [6], i: '22:00', f: '06:00' });
    S.at[0].it.push({ t: 'Prova 1', d: '2027-04-05', ok: false });
    const ev = googleEvents(S, '2027/1');
    const turno = ev.find((e) => e.summary === 'Turno')!;
    expect(turno.start).toMatchObject({ dateTime: '2027-03-13T22:00:00' });
    expect(turno.end).toMatchObject({ dateTime: '2027-03-14T06:00:00' });
    expect(ev.find((e) => e.summary === 'MAT001: Prova 1')).toMatchObject({ start: { date: '2027-04-05' }, end: { date: '2027-04-06' } });
  });
  it('a impressão digital muda quando a grade muda', () => {
    const S = base();
    const a = agendaHash(googleEvents(S, '2027/1'));
    expect(agendaHash(googleEvents(S, '2027/1'))).toBe(a);
    S.at[0].h![0].i = '19:00';
    expect(agendaHash(googleEvents(S, '2027/1'))).not.toBe(a);
  });
});

describe('até quando vão as aulas', () => {
  it('conta as semanas que faltam até o fim do semestre', () => {
    const S = base();
    expect(classesUntil(S, '2027/1', '2027-07-10')).toEqual({ fim: '2027-07-10', weeks: 1, over: false }); // último dia
    expect(classesUntil(S, '2027/1', '2027-07-01')).toEqual({ fim: '2027-07-10', weeks: 2, over: false });
    expect(classesUntil(S, '2027/1', '2027-07-11')).toMatchObject({ weeks: 0, over: true });
    expect(classesUntil(S, '2026/2', '2026-12-11')).toBeNull(); // sem datas
  });
});
