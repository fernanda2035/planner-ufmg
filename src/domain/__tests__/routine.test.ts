import { describe, expect, it } from 'vitest';
import { planSemesters } from '../grade';
import { buildIcs } from '../ics';
import { blockMinutes, currentSem, removeRoutine, routineWeekHours, saveRoutine, validateRoutine, type RoutineDraft } from '../routine';
import { analyse, classSlots, routineConflicts, weekLoad } from '../rules';
import { newAttempt } from '../state';
import { emptyState } from '../types';

// Rotina fictícia de exemplo.
const trab = (): RoutineDraft => ({ n: ' Trabalho ', t: 'trab', d: [5, 1, 3, 1], i: '08:00', f: '17:00', l: '' });

describe('blocos da rotina', () => {
  it('valida nome, dias e horários', () => {
    expect(validateRoutine(trab())).toBeNull();
    expect(validateRoutine({ ...trab(), n: '  ' })).toMatch(/nome/);
    expect(validateRoutine({ ...trab(), d: [] })).toMatch(/dia/);
    expect(validateRoutine({ ...trab(), i: '8:00' })).toMatch(/formato/);
    expect(validateRoutine({ ...trab(), i: '25:00' })).toMatch(/formato/);
    expect(validateRoutine({ ...trab(), f: '08:00' })).toMatch(/iguais/);
    expect(validateRoutine({ ...trab(), i: '22:00', f: '06:00' })).toBeNull(); // passa da meia-noite
  });

  it('cria com id novo, dias em ordem e sem local vazio', () => {
    const S = emptyState();
    const b = saveRoutine(S, trab());
    expect(b).toEqual({ id: 'r1', n: 'Trabalho', t: 'trab', d: [1, 3, 5], i: '08:00', f: '17:00' });
    expect(S.rot).toHaveLength(1);
  });

  it('edita mantendo o id e apaga', () => {
    const S = emptyState();
    const b = saveRoutine(S, { ...trab(), l: 'Escritório' });
    saveRoutine(S, { ...b, n: 'Plantão', t: 'c99', d: [6], i: '22:00', f: '06:00', l: '' });
    expect(S.rot).toEqual([{ id: 'r1', n: 'Plantão', t: 'c99', d: [6], i: '22:00', f: '06:00' }]);
    saveRoutine(S, { ...trab(), n: 'Academia', t: 'pes' });
    expect(S.rot.map((x) => x.id)).toEqual(['r1', 'r2']);
    removeRoutine(S, 'r1');
    expect(S.rot.map((x) => x.n)).toEqual(['Academia']);
  });

  it('conta horas por semana, inclusive passando da meia-noite', () => {
    const S = emptyState();
    expect(routineWeekHours(saveRoutine(S, trab()))).toBe(27);
    expect(routineWeekHours(saveRoutine(S, { ...trab(), d: [6, 0], i: '22:00', f: '06:00' }))).toBe(16);
    expect(blockMinutes('22:00', '01:30')).toBe(210);
    expect(blockMinutes('08:00', '17:00')).toBe(540);
  });
});

describe('rotina × aulas', () => {
  it('aula em cima do trabalho é conflito; em cima de estudo não', () => {
    const S = emptyState();
    saveRoutine(S, { ...trab(), d: [1], i: '08:00', f: '19:30' });
    saveRoutine(S, { n: 'Biblioteca', t: 'est', d: [3], i: '18:00', f: '22:00' });
    newAttempt(S, 'MAT001', '2027/1', 'pl', { h: [{ d: 1, i: '19:00', f: '20:40' }, { d: 3, i: '19:00', f: '20:40' }] });
    const c = routineConflicts(S.rot, classSlots(S.at));
    expect(c.map((x) => [x.a.c, x.b.n, x.d])).toEqual([['MAT001', 'Trabalho', 1]]);
    expect(analyse(S, '2027/1').alerts).toContainEqual(['warn', 'Seg: MAT001 cai em cima de “Trabalho” (08:00–19:30).']);
  });

  it('turno que passa da meia-noite pega a aula da manhã seguinte', () => {
    const S = emptyState();
    saveRoutine(S, { n: '99', t: 'c99', d: [1], i: '22:00', f: '08:00' });
    newAttempt(S, 'MAT001', '2027/1', 'pl', { h: [{ d: 2, i: '07:30', f: '09:10' }] });
    expect(routineConflicts(S.rot, classSlots(S.at))).toHaveLength(1);
  });

  it('as 168h somam sono, cada tipo, aulas e deslocamento', () => {
    const S = emptyState();
    saveRoutine(S, { ...trab(), d: [1, 2, 3, 4, 5] });           // 45h
    saveRoutine(S, { n: 'Estudo', t: 'est', d: [6], i: '09:00', f: '13:00' }); // 4h
    newAttempt(S, 'MAT001', '2027/1', 'pl', { campus: 'Pampulha', h: [{ d: 1, i: '19:00', f: '21:00' }] });
    const W = weekLoad(S, '2027/1');
    expect(Object.fromEntries(W.parts)).toEqual({ Sono: 49, Trabalho: 45, Estudo: 4, Aulas: 2, Deslocamento: 70 / 60 });
    expect(W.free).toBeCloseTo(168 - 49 - 45 - 4 - 2 - 70 / 60);
  });

  it('sem rotina usa trabalho, suas coisas e estudo extra dos parâmetros', () => {
    const S = emptyState();
    S.cfg.sono = 8; S.cfg.estudo = 2;
    newAttempt(S, 'MAT001', '2027/1', 'pl', { h: [{ d: 1, i: '19:00', f: '21:00' }] });
    const W = weekLoad(S, '2027/1');
    expect(Object.fromEntries(W.parts)).toMatchObject({ Sono: 56, Trabalho: 40, 'Suas coisas': 21, Aulas: 2, 'Estudo extra': 4 });
  });

  it('semana que estoura fica com horas livres negativas', () => {
    const S = emptyState();
    saveRoutine(S, { n: 'Plantão', t: 'trab', d: [0, 1, 2, 3, 4, 5, 6], i: '06:00', f: '23:30' }); // 122,5h + 49h de sono
    expect(weekLoad(S, '2027/1').free).toBeLessThan(0);
  });
});

describe('rotina no calendário', () => {
  it('bloco que passa da meia-noite termina no dia seguinte; bloco sem dia fica de fora', () => {
    const S = emptyState();
    saveRoutine(S, { n: 'Turno 99', t: 'c99', d: [6], i: '22:00', f: '06:00', l: 'Base' });
    S.rot.push({ id: 'r9', n: 'Sem dia', t: 'out', d: [], i: '10:00', f: '11:00' }); // estado antigo/inválido
    S.cal['2027/1'] = { ini: '2027-03-08', fim: '2027-07-10' };
    const ics = buildIcs(S, '2027/1', new Date('2026-12-06T12:00:00Z'));
    expect(ics).toContain('UID:2027-1-rot-r1@planner-ufmg');
    expect(ics).toContain('DTSTART;TZID=America/Sao_Paulo:20270313T220000');
    expect(ics).toContain('DTEND;TZID=America/Sao_Paulo:20270314T060000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=SA;UNTIL=20270710T235959Z');
    expect(ics).toContain('SUMMARY:Turno 99');
    expect(ics).toContain('LOCATION:Base');
    expect(ics).toContain('DESCRIPTION:Turno 99');
    expect(ics).not.toContain('Sem dia');
    expect(ics).not.toContain('BYDAY=;');
  });

  it('rotina fica de fora quando o semestre desliga a opção', () => {
    const S = emptyState();
    saveRoutine(S, trab());
    S.cal['2027/1'] = { ini: '2027-03-08', fim: '2027-07-10', r: false };
    expect(buildIcs(S, '2027/1')).not.toContain('rot-r1');
  });
});

describe('semestre da rotina', () => {
  it('usa o semestre em curso, senão o primeiro planejado', () => {
    const S = emptyState();
    expect(currentSem(S)).toBe('2027/1');
    newAttempt(S, 'MAT039', '2027/2', 'pl');
    expect(currentSem(S)).toBe('2027/2');
    newAttempt(S, 'MAT001', '2026/2', 'cur');
    expect(currentSem(S)).toBe('2026/2');
  });

  it('lista semestres com matérias e os próximos, sem "Aproveitamento"', () => {
    const S = emptyState();
    newAttempt(S, 'ENG282', 'Aproveitamento', 'ap');
    newAttempt(S, 'MAT001', '2026/2', 'cur');
    expect(planSemesters(S, ['2028/2'])).toEqual(['2026/2', '2027/1', '2027/2', '2028/1', '2028/2']);
  });
});
