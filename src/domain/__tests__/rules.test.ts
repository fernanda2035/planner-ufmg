import { describe, expect, it } from 'vitest';
import { COURSES, GROUPS } from '../curriculum';
import { buildIcs } from '../ics';
import { parseHistLines } from '../parsers/historico';
import { analyse, cursandoSem, finalGrade, gradeStat, integration, livesUsed, nsg, nsgOverall, project, routineSlots, simulateNsg } from '../rules';
import { applyHistory, newAttempt } from '../state';
import { emptyState } from '../types';

// Linhas no formato do histórico do SIGA (dados fictícios de exemplo, sem dados pessoais).
const HIST = [
  'Semestre letivo: 2025/2',
  'DCC203 DIG PROGRAMACAO E DESENVOLVIMENTO DE SOFTWARE I 4 60 OB SUFICIENTE 50,00 F REPROVADA',
  'ELE630 DIG INTRODUCAO A ENGENHARIA DE SISTEMAS 2 30 OB SUFICIENTE 90,00 A APROVADA',
  'MAT001 DIG CALCULO DIFERENCIAL E INTEGRAL I 6 90 OB SUFICIENTE 30,00 F REPROVADA',
  'MAT038 DIG GEOMETRIA ANALITICA E ALGEBRA LINEAR 4 60 OB INSUFICIENTE 10,00 F REPROVADA',
  'QUI628 DIG QUIMICA GERAL E 4 60 OB SUFICIENTE 70,00 C APROVADA',
  'Semestre letivo: 2026/1',
  'DCC203 DIG PROGRAMACAO E DESENVOLVIMENTO DE SOFTWARE I 4 60 OB SUFICIENTE 95,00 A APROVADA',
  'DCC217 DIG MATEMATICA DISCRETA PARA ENGENHARIA 4 60 OB SUFICIENTE 20,00 F REPROVADA',
  'MAT001 DIG CALCULO DIFERENCIAL E INTEGRAL I 6 90 OB INSUFICIENTE 55,00 F REPROVADA',
  'ELT124 DIG SISTEMAS DIGITAIS 4 60 OB - - - TRANCADA',
  'MAT038 DIG GEOMETRIA ANALITICA E ALGEBRA LINEAR 4 60 OB INSUFICIENTE 5,00 F REPROVADA',
  'UNI001 DIG INGLES INSTRUMENTAL I 4 60 OP SUFICIENTE 100,00 A APROVADA',
  'NSG 2025/2: 44,00 2026/1: 55,00',
];

describe('currículo N-20242', () => {
  it('obrigatórias somam 2.460h e estágio 165h', () => {
    const sum = (g: number) => Object.values(COURSES).filter((c) => c.grupo === g).reduce((s, c) => s + c.ch, 0);
    expect(sum(3)).toBe(2460);
    expect(sum(4)).toBe(165);
    expect(GROUPS[12].max_h).toBe(60);
  });
});

describe('histórico e NSG', () => {
  const S = emptyState();
  const H = parseHistLines(HIST);
  applyHistory(S, H);

  it('lê disciplinas, situação e NSG do SIGA', () => {
    expect(H.at).toHaveLength(11);
    expect(H.at.find((a) => a.c === 'MAT038' && a.sem === '2025/2')?.st).toBe('rf');
    expect(H.at.find((a) => a.c === 'ELT124')?.st).toBe('tr');
    expect(H.nsg).toEqual({ '2025/2': '44.00', '2026/1': '55.00' });
  });

  it('NSG calculado bate com o do SIGA (trancada fora, infrequência dentro)', () => {
    expect(nsg(S, '2025/2')!.toFixed(2)).toBe('44.00');
    expect(nsg(S, '2026/1')!.toFixed(2)).toBe('55.00');
    expect(nsgOverall(S)!.toFixed(2)).toBe('49.76');
  });

  it('conta vidas usadas (NSG < 50)', () => {
    expect(livesUsed(S)).toEqual(['2025/2']);
  });

  it('aproveitamento sem nota não entra no NSG, mas integraliza', () => {
    newAttempt(S, 'ENG282', '2026/1', 'ap');
    expect(nsg(S, '2026/1')!.toFixed(2)).toBe('55.00');
    expect(integration(S).by[12]).toBe(60);
  });
});

describe('parciais', () => {
  it('converte para 100 quando os valores não somam 100', () => {
    const S = emptyState();
    const a = newAttempt(S, 'ESA019', '2026/2', 'cur', { av: [{ nm: 'P1', v: 10, n: 7 }, { nm: 'P2', v: 10, n: 8 }, { nm: 'P3', v: 10, n: 9 }] });
    expect(gradeStat(a).pct).toBe(80);
    expect(finalGrade(a)).toBe(80);
  });
  it('sem valores, faz média simples de notas 0–100', () => {
    const S = emptyState();
    const a = newAttempt(S, 'ESA019', '2026/2', 'cur', { av: [{ nm: 'P1', v: '', n: 70 }, { nm: 'P2', v: '', n: 90 }] });
    expect(finalGrade(a)).toBe(80);
  });
  it('nota digitada vence as parciais', () => {
    const S = emptyState();
    const a = newAttempt(S, 'ESA019', '2026/2', 'cur', { nota: 55, av: [{ nm: 'P1', v: 100, n: 90 }] });
    expect(finalGrade(a)).toBe(55);
  });
});

describe('grade e plano', () => {
  it('acusa choque de horário e limite de 420h', () => {
    const S = emptyState();
    newAttempt(S, 'MAT001', '2027/1', 'pl', { h: [{ d: 1, i: '19:00', f: '20:40' }] });
    newAttempt(S, 'DIT001', '2027/1', 'pl', { h: [{ d: 1, i: '20:00', f: '21:40' }] });
    const r = analyse(S, '2027/1');
    expect(r.alerts.some(([k, t]) => k === 'err' && t.includes('Choque'))).toBe(true);
    expect(r.alerts.some(([, t]) => t.includes('trajeto'))).toBe(false); // sobreposição não vira alerta de trajeto
  });
  it('avisa quando não dá tempo de ir de um campus a outro', () => {
    const S = emptyState();
    newAttempt(S, 'MAT001', '2027/1', 'pl', { h: [{ d: 2, i: '19:00', f: '20:40' }], campus: 'Pampulha' });
    newAttempt(S, 'DIT001', '2027/1', 'pl', { h: [{ d: 2, i: '20:50', f: '22:30' }], campus: 'Centro' });
    expect(analyse(S, '2027/1').alerts.some(([k, t]) => k === 'warn' && t.includes('tem 10 min'))).toBe(true);
  });
  it('projeta até a formatura sem deixar obrigatória de fora', () => {
    const S = emptyState();
    const { out, left } = project(S);
    expect(left).toHaveLength(0);
    expect(out.length).toBeGreaterThan(8);
  });
  it('rotina que passa da meia-noite vira dois pedaços', () => {
    const r = routineSlots([{ id: 'r1', n: '99', t: 'c99', d: [6], i: '22:00', f: '01:00' }]);
    expect(r.map((x) => [x.d, x.i, x.f])).toEqual([[6, 1320, 1440], [0, 0, 60]]);
  });
});

describe('calendário', () => {
  it('gera aulas semanais com UID estável', () => {
    const S = emptyState();
    newAttempt(S, 'MAT001', '2027/1', 'pl', { tu: 'TF2', h: [{ d: 1, i: '20:55', f: '22:35' }] });
    S.cal['2027/1'] = { ini: '2027-03-08', fim: '2027-07-10' };
    const ics = buildIcs(S, '2027/1', new Date('2026-12-06T12:00:00Z'));
    expect(ics).toContain('DTSTART;TZID=America/Sao_Paulo:20270308T205500');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20270710T235959Z');
    expect(ics).toContain('UID:2027-1-a1-0@planner-ufmg');
  });
});

describe('simulador do NSG', () => {
  // Notas fictícias.
  it('projeta com todas as notas; trancada e aproveitamento ficam fora, infrequência entra', () => {
    const S = emptyState();
    newAttempt(S, 'MAT001', '2026/2', 'cur', { prev: 60 });             // 90h
    newAttempt(S, 'DCC204', '2026/2', 'cur', { prev: 40 });             // 60h
    newAttempt(S, 'FIS065', '2026/2', 'rf', { nota: 20 });              // 60h, entra
    newAttempt(S, 'ELT124', '2026/2', 'tr');                            // fora
    newAttempt(S, 'ENG282', '2026/2', 'ap');                            // aproveitamento sem nota, fora
    const r = simulateNsg(S, '2026/2');
    expect(r.rows.map((x) => x.a.c)).toEqual(['MAT001', 'DCC204', 'FIS065']);
    expect(r.projected!.toFixed(2)).toBe('42.86');                     // (60·90 + 40·60 + 20·60) ÷ 210
    expect(r.missingCh).toBe(0);
    expect(r.need).toBeNull();
    expect(r.impossible).toBe(true);                                    // abaixo de 50 sem nada a mudar
    S.at.find((a) => a.c === 'DCC204')!.prev = 100;
    expect(simulateNsg(S, '2026/2').impossible).toBe(false);            // (5400 + 6000 + 1200) ÷ 210 = 60
  });

  it('com nota faltando, calcula a média necessária e sugere a média das parciais', () => {
    const S = emptyState();
    newAttempt(S, 'MAT001', '2026/2', 'cur', { prev: 70 });
    newAttempt(S, 'DCC204', '2026/2', 'cur', { av: [{ nm: 'P1', v: 30, n: 24 }, { nm: 'P2', v: 70, n: '' }] });
    const r = simulateNsg(S, '2026/2');
    expect(r.projected).toBe(70);
    expect(r.missingCh).toBe(60);
    expect(r.need).toBe(20);                                            // (50·150 − 70·90) ÷ 60
    expect(r.rows[1]).toMatchObject({ val: null, src: null, sug: 80 });
    expect(r.impossible).toBe(false);
    S.cfg.corte = 60;
    expect(simulateNsg(S, '2026/2').need).toBe(45);                     // (60·150 − 6300) ÷ 60
    S.at[0].prev = 100;
    expect(simulateNsg(S, '2026/2').need).toBe(0);                      // já garantido
  });

  it('avisa quando nem 100 nas restantes resolve', () => {
    const S = emptyState();
    newAttempt(S, 'MAT001', '2026/2', 'cur', { prev: 10 });
    newAttempt(S, 'DCC204', '2026/2', 'cur');
    const r = simulateNsg(S, '2026/2');
    expect(r.need).toBe(110);                                           // (7500 − 900) ÷ 60
    expect(r.impossible).toBe(true);
  });

  it('nota final já lançada conta; a esperada vence', () => {
    const S = emptyState();
    const a = newAttempt(S, 'MAT001', '2026/2', 'cur', { nota: 55 });
    expect(simulateNsg(S, '2026/2').rows[0]).toMatchObject({ val: 55, src: 'final' });
    a.prev = 80;
    expect(simulateNsg(S, '2026/2').rows[0]).toMatchObject({ val: 80, src: 'prev' });
  });

  it('acha o semestre em curso mais recente', () => {
    const S = emptyState();
    expect(cursandoSem(S)).toBeNull();
    newAttempt(S, 'MAT001', '2026/1', 'cur');
    newAttempt(S, 'DCC204', '2026/2', 'cur');
    newAttempt(S, 'DCC205', '2027/1', 'pl');
    expect(cursandoSem(S)).toBe('2026/2');
  });
});
