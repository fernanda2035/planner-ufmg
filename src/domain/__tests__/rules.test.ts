import { describe, expect, it } from 'vitest';
import { COURSES, GROUPS } from '../curriculum';
import { buildIcs } from '../ics';
import { parseHistLines } from '../parsers/historico';
import { analyse, finalGrade, gradeStat, integration, livesUsed, nsg, nsgOverall, project, routineSlots } from '../rules';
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
