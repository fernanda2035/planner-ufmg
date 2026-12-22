import { describe, expect, it } from 'vitest';
import { applyMagic, magicGrades, type MagicOpts } from '../magico';
import type { Offer } from '../parsers/oferta';
import { analyse } from '../rules';
import { newAttempt } from '../state';
import { emptyState, type Slot } from '../types';

// Turmas fictícias (sem dados reais), no formato do parser do mapa de oferta.
const off = (c: string, tu: string, h: Slot[], extra: Partial<Offer> = {}): Offer => ({
  c, t: c, ch: 60, cur: 'ENGENHARIA DE SISTEMAS', oft: c.slice(0, 3), tu, vg: 40, h, pr: 'Professora Exemplo', st: 'A', sem: '2027/1', dep: 'Depto', ...extra,
});
const H = (d: 1 | 2 | 3 | 4 | 5 | 6, i = '19:00', f = '20:40'): Slot => ({ d, i, f });
const SEM = '2027/1';
const base: MagicOpts = { alvo: 300, must: [], rotina: true, manter: true, foco: 'dias' };

const OFFERS = [
  off('DCC203', 'A', [H(1)]),                     // segunda
  off('DCC203', 'B', [H(4)]),                     // quinta
  off('MAT038', 'N', [H(1, '20:50', '22:30')]),   // segunda, depois da DCC203 A
  off('QUI628', 'N', [H(2)]),                     // terça
  off('MAT039', 'N', [H(3)]),                     // pede MAT001 e MAT038
  off('DCC057', 'N', [H(5)]),                     // optativa, sexta
  off('DIT001', 'A', [H(1, '21:00', '22:00')], { cur: 'DIREITO' }), // Centro
  off('ELE630', 'N', []),                         // sem horário
];
const codes = (o: { picks: Offer[] }) => o.picks.map((p) => p.c).sort();

describe('modo mágico', () => {
  it('não passa da carga desejada, sem choque e sem pré-requisito faltando', () => {
    const S = emptyState();
    const r = magicGrades(S, SEM, OFFERS, { ...base, alvo: 180 });
    expect(r.options.length).toBeGreaterThan(0);
    for (const o of r.options) {
      expect(o.ch).toBeLessThanOrEqual(180);
      expect(codes(o)).not.toContain('MAT039');
      const T = emptyState(); applyMagic(T, SEM, o, true);
      expect(analyse(T, SEM).alerts.filter(([k]) => k === 'err')).toEqual([]);
    }
    expect(r.parcial).toBe(false);
  });

  it('prefere menos dias: junta as duas aulas na segunda', () => {
    const r = magicGrades(emptyState(), SEM, OFFERS, { ...base, alvo: 120 });
    const best = r.options[0];
    expect(codes(best)).toEqual(['DCC203', 'MAT038']);
    expect(best.picks.find((p) => p.c === 'DCC203')!.tu).toBe('A');
    expect(best.days).toBe(1);
    expect(best.dayList).toEqual([1]);
  });

  it('respeita a rotina (trabalho), a não ser que você desligue', () => {
    const S = emptyState();
    S.rot.push({ id: 'r1', n: 'Trabalho', t: 'trab', d: [1], i: '18:00', f: '23:00' });
    const on = magicGrades(S, SEM, OFFERS, base);
    for (const o of on.options) expect(o.dayList).not.toContain(1);
    const off_ = magicGrades(S, SEM, OFFERS, { ...base, rotina: false });
    expect(off_.options.some((o) => o.dayList.includes(1))).toBe(true);
  });

  it('bloco de estudo da rotina não impede aula', () => {
    const S = emptyState();
    S.rot.push({ id: 'r1', n: 'Estudo', t: 'est', d: [1], i: '18:00', f: '23:00' });
    expect(magicGrades(S, SEM, OFFERS, { ...base, alvo: 120 }).options[0].dayList).toEqual([1]);
  });

  it('"não pode faltar" entra em todas; o que não dá aparece com o motivo', () => {
    const r = magicGrades(emptyState(), SEM, OFFERS, { ...base, must: ['DCC057', 'MAT039', 'ELE630'] });
    for (const o of r.options) expect(codes(o)).toContain('DCC057');
    expect(r.skipped).toEqual(expect.arrayContaining([
      { c: 'MAT039', why: 'pede MAT001, MAT038' },
      { c: 'ELE630', why: 'sem turma com horário no mapa' },
    ]));
  });

  it('não junta aulas sem tempo de deslocamento entre campi', () => {
    const r = magicGrades(emptyState(), SEM, OFFERS, { ...base, must: ['DIT001'] });
    for (const o of r.options) {
      const mon = o.picks.filter((p) => p.h.some((h) => h.d === 1)).map((p) => p.c);
      if (mon.includes('DIT001')) expect(mon).toEqual(['DIT001']);
    }
  });

  it('manter: o que já está planejado conta na carga e fica', () => {
    const S = emptyState();
    newAttempt(S, 'QUI628', SEM, 'pl', { tu: 'N', h: [H(2)] });
    const r = magicGrades(S, SEM, OFFERS, { ...base, alvo: 180 });
    for (const o of r.options) { expect(codes(o)).not.toContain('QUI628'); expect(o.ch).toBeLessThanOrEqual(180); }
    expect(r.options[0].dayList).toContain(2);
  });

  it('usar uma opção sem manter tira as planejadas que ficaram de fora, nunca as cursando', () => {
    const S = emptyState();
    newAttempt(S, 'QUI628', SEM, 'pl', { tu: 'N', h: [H(2)] });
    newAttempt(S, 'MAT001', SEM, 'cur', { tu: 'X', h: [H(6, '08:00', '11:40')] });
    const r = magicGrades(S, SEM, OFFERS, { ...base, alvo: 210, manter: false });
    const o = r.options.find((x) => !codes(x).includes('QUI628'))!;
    applyMagic(S, SEM, o, false);
    const now = S.at.filter((a) => a.sem === SEM).map((a) => a.c).sort();
    expect(now).toEqual([...codes(o), 'MAT001'].sort());
  });

  it('sem turmas, sem opções', () => {
    expect(magicGrades(emptyState(), SEM, [], base).options).toEqual([]);
  });
});
