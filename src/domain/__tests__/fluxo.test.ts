import { describe, expect, it } from 'vitest';
import { directUnlocks, flowColumns, flowNode, flowSummary } from '../fluxo';
import { newAttempt } from '../state';
import { emptyState } from '../types';

// Histórico fictício sobre o currículo N-20242.
describe('fluxograma', () => {
  it('o que cada disciplina destrava diretamente', () => {
    expect(directUnlocks('DCC203')).toEqual(['DCC204', 'EST008']);
    expect(directUnlocks('MAT039')).toEqual(expect.arrayContaining(['FIS069']));
    expect(directUnlocks('XXX000')).toEqual([]);
  });

  it('situação: sem pré-requisito é liberada; com pré-requisito pendente é trancada', () => {
    const S = emptyState();
    expect(flowNode(S, 'DCC203')).toMatchObject({ st: 'livre', missing: [] });
    expect(flowNode(S, 'MAT039')).toMatchObject({ st: 'trancada', missing: ['MAT001', 'MAT038'] });
    expect(flowNode(S, 'NAOEXISTE')).toBeNull();
  });

  it('quase liberada quando o que falta está em curso ou planejado; aprovada e cursando vencem', () => {
    const S = emptyState();
    newAttempt(S, 'MAT001', '2027/1', 'ap', { nota: 70 });
    newAttempt(S, 'MAT038', '2027/2', 'cur');
    expect(flowNode(S, 'MAT039')).toMatchObject({ st: 'quase', missing: ['MAT038'] });
    newAttempt(S, 'MAT039', '2028/1', 'pl');
    expect(flowNode(S, 'MAT039')).toMatchObject({ st: 'pl', sem: '2028/1' });
    newAttempt(S, 'MAT038', '2026/2', 'rp', { nota: 30 });
    newAttempt(S, 'DCC203', '2027/2', 'cur');
    expect(flowNode(S, 'DCC203')).toMatchObject({ st: 'cur', sem: '2027/2' });
    newAttempt(S, 'DCC203', '2026/2', 'ap', { nota: 90 });
    expect(flowNode(S, 'DCC203')?.st).toBe('ap');
  });

  it('peso: quantas disciplinas dependem dela (direta ou indiretamente)', () => {
    const S = emptyState();
    const dcc203 = flowNode(S, 'DCC203')!, dcc204 = flowNode(S, 'DCC204')!;
    expect(dcc203.weight).toBeGreaterThan(dcc204.weight);
    expect(dcc204.weight).toBeGreaterThanOrEqual(directUnlocks('DCC204').length);
  });

  it('colunas: 12 períodos só com obrigatórias, mais pesadas primeiro', () => {
    const cols = flowColumns(emptyState());
    expect(cols).toHaveLength(12);
    expect(cols.flat().every((n) => n.c.grupo === 3 || n.c.grupo === 4)).toBe(true);
    expect(cols.flat().length).toBe(46);
    for (const col of cols) for (let i = 1; i < col.length; i++) expect(col[i - 1].weight).toBeGreaterThanOrEqual(col[i].weight);
  });

  it('resumo: contagem e as que mais travam (pendentes)', () => {
    const S = emptyState();
    newAttempt(S, 'DCC203', '2026/2', 'ap', { nota: 80 });
    const r = flowSummary(S);
    expect(r.total).toBe(46);
    expect(r.counts.ap).toBe(1);
    expect(Object.values(r.counts).reduce((a, b) => a + b, 0)).toBe(46);
    expect(r.blockers).toHaveLength(3);
    expect(r.blockers.some((n) => n.c.codigo === 'DCC203')).toBe(false);
    expect(r.blockers[0].weight).toBeGreaterThanOrEqual(r.blockers[2].weight);
  });
});
