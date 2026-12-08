import { describe, expect, it } from 'vitest';
import { applyOffer, attemptFor, defaultPlanSem, fromEvening, isReleased, mergeOffers, norm, offerRef, searchOffers } from '../grade';
import type { Offer } from '../parsers/oferta';
import { analyse } from '../rules';
import { newAttempt } from '../state';
import { emptyState, type Slot } from '../types';

// Turmas fictícias no formato do parser do mapa de oferta (sem dados reais).
const off = (c: string, t: string, tu: string, h: Slot[], extra: Partial<Offer> = {}): Offer => ({
  c, t, ch: 60, cur: 'ENGENHARIA DE SISTEMAS', oft: c.slice(0, 3), tu, vg: 40, h, pr: 'Professora Exemplo', st: 'A', sem: '2027/1', dep: 'Depto', ...extra,
});
const N = (d: 1 | 2 | 3 | 4 | 5 | 6, i = '19:00', f = '20:40'): Slot => ({ d, i, f });

const OFFERS = [
  off('MAT001', 'CÁLCULO DIFERENCIAL E INTEGRAL I', 'TN1', [N(1), N(3)]),
  off('MAT001', 'CÁLCULO DIFERENCIAL E INTEGRAL I', 'TM1', [N(2, '07:30', '09:10')]),
  off('DCC204', 'PROGRAMAÇÃO E DESENVOLVIMENTO DE SOFTWARE II', 'TN', [N(2)]),
  off('MAT039', 'CÁLCULO DIFERENCIAL E INTEGRAL II', 'TN', [N(4)]),
  off('DIT001', 'DIREITO E LEGISLAÇÃO', 'A', [N(5)], { cur: 'DIREITO' }),
  off('DCC057', 'MINERAÇÃO DE DADOS', 'TN', [N(6, '08:00', '11:40')]),
  off('DCC189', 'ARMAZÉNS DE DADOS', 'TN', []),
  off('XYZ123', 'TÓPICO FORA DO CURRÍCULO', 'A', [N(1, '17:00', '18:40')]),
];

describe('busca no mapa de oferta', () => {
  const S = emptyState();
  newAttempt(S, 'DCC203', '2026/1', 'ap', { nota: 80 });
  const all = { q: '', curriculo: false, pendentes: false, noite: false };

  it('normaliza acentos e caixa', () => {
    expect(norm('  Mineração ')).toBe('mineracao');
  });

  it('acha por código ou nome sem acento', () => {
    expect(searchOffers(S, OFFERS, '2027/1', { ...all, q: 'calculo' }).map((o) => o.c)).toEqual(['MAT001', 'MAT001', 'MAT039']);
    expect(searchOffers(S, OFFERS, '2027/1', { ...all, q: 'dcc2' }).map((o) => o.c)).toEqual(['DCC204']);
    expect(searchOffers(S, OFFERS, '2027/1', { ...all, q: 'armazens' }).map((o) => o.c)).toEqual(['DCC189']);
  });

  it('filtra currículo, não aprovadas e a partir das 17h', () => {
    expect(searchOffers(S, OFFERS, '2027/1', { ...all, q: 'fora', curriculo: true })).toHaveLength(0);
    expect(searchOffers(S, OFFERS, '2027/1', { ...all, q: 'mat001', noite: true }).map((o) => o.tu)).toEqual(['TN1']);
    const T = emptyState();
    newAttempt(T, 'MAT001', '2026/1', 'ap', { nota: 70 });
    expect(searchOffers(T, OFFERS, '2027/1', { ...all, q: 'mat001', pendentes: true })).toHaveLength(0);
  });

  it('turma sem horário passa no filtro da noite', () => {
    expect(fromEvening({ h: [] })).toBe(true);
    expect(fromEvening({ h: [N(1, '17:00', '18:40')] })).toBe(true);
    expect(fromEvening({ h: [N(1, '16:59', '18:40')] })).toBe(false);
  });

  it('sem busca sugere obrigatórias liberadas e optativas ★ perícia', () => {
    const r = searchOffers(S, OFFERS, '2027/1', all).map((o) => `${o.c} ${o.tu}`);
    // MAT039 pede MAT001 e MAT038: não está liberada. XYZ123 não é sugestão.
    expect(r).toEqual(['MAT001 TM1', 'MAT001 TN1', 'DCC204 TN', 'DCC057 TN', 'DCC189 TN', 'DIT001 A']);
  });

  it('pré-requisito planejado num semestre anterior libera', () => {
    const T = emptyState();
    newAttempt(T, 'MAT001', '2027/1', 'pl');
    newAttempt(T, 'MAT038', '2027/1', 'pl');
    expect(isReleased(T, 'MAT039', '2027/1')).toBe(false);
    expect(isReleased(T, 'MAT039', '2027/2')).toBe(true);
    expect(isReleased(T, 'DCC057', '2027/2')).toBe(false); // optativa não conta como "liberada"
  });
});

describe('montar a grade', () => {
  it('adiciona turma com tu, h, pr, campus e ref', () => {
    const S = emptyState();
    const a = applyOffer(S, '2027/1', OFFERS[0]);
    expect(a).toMatchObject({ c: 'MAT001', sem: '2027/1', st: 'pl', tu: 'TN1', pr: 'Professora Exemplo', campus: 'Pampulha', ref: '2027/1|MAT001|TN1' });
    expect(a.h).toEqual([N(1), N(3)]);
    expect(applyOffer(S, '2027/1', OFFERS[4]).campus).toBe('Centro');
  });

  it('trocar turma mantém a mesma tentativa e as parciais', () => {
    const S = emptyState();
    const a = applyOffer(S, '2027/1', OFFERS[0]);
    a.av.push({ nm: 'P1', v: 30, n: 20 });
    const b = applyOffer(S, '2027/1', OFFERS[1]);
    expect(b.id).toBe(a.id);
    expect(S.at).toHaveLength(1);
    expect(b).toMatchObject({ tu: 'TM1', ref: '2027/1|MAT001|TM1', h: [N(2, '07:30', '09:10')] });
    expect(b.av).toHaveLength(1);
  });

  it('disciplina fora do currículo entra com título e carga do mapa', () => {
    const S = emptyState();
    const a = applyOffer(S, '2027/1', OFFERS[7]);
    expect(a).toMatchObject({ t: 'TÓPICO FORA DO CURRÍCULO', ch: 60, g: 16 });
  });

  it('não mexe em tentativa aprovada de outro semestre', () => {
    const S = emptyState();
    newAttempt(S, 'MAT001', '2026/1', 'rp', { nota: 30 });
    applyOffer(S, '2027/1', OFFERS[0]);
    expect(S.at).toHaveLength(2);
    expect(attemptFor(S, 'MAT001', '2026/1')).toBeUndefined();
  });

  it('turmas com choque aparecem na análise', () => {
    const S = emptyState();
    applyOffer(S, '2027/1', OFFERS[0]);
    applyOffer(S, '2027/1', off('ELE630', 'INTRODUÇÃO', 'TN', [N(3, '20:00', '21:40')]));
    expect(analyse(S, '2027/1').clash.size).toBe(2);
  });

  it('autorização do coordenador sobe o limite de carga', () => {
    const S = emptyState();
    ['MAT001', 'MAT038', 'DCC203', 'QUI628', 'ELE630', 'DCC217', 'ELT124', 'FIS065'].forEach((c) => newAttempt(S, c, '2027/1', 'pl'));
    expect(analyse(S, '2027/1').ch).toBe(480);
    expect(analyse(S, '2027/1').alerts.some(([, t]) => t.includes('limite de 420h'))).toBe(true);
    S.cfg.coord = true; S.cfg.max = 480;
    expect(analyse(S, '2027/1').alerts.some(([, t]) => t.includes('limite'))).toBe(false);
  });
});

describe('ofertas e semestre', () => {
  it('juntar PDFs troca a turma repetida e mantém as outras', () => {
    const a = off('MAT001', 'X', 'TN1', [N(1)]);
    const b = off('MAT001', 'X', 'TN1', [N(2)]);
    const c = off('DCC204', 'Y', 'TN', []);
    const m = mergeOffers([a, c], [b]);
    expect(m.map((o) => o.c + o.tu)).toEqual(['DCC204TN', 'MAT001TN1']);
    expect(m[1].h).toEqual([N(2)]);
    expect(offerRef(a)).toBe('2027/1|MAT001|TN1');
  });

  it('sugere o semestre da grade', () => {
    const S = emptyState();
    expect(defaultPlanSem(S)).toBe('2027/1');
    newAttempt(S, 'MAT001', '2026/1', 'ap', { nota: 70 });
    newAttempt(S, 'DCC204', '2026/2', 'cur');
    expect(defaultPlanSem(S)).toBe('2027/1');
    newAttempt(S, 'MAT039', '2027/2', 'pl');
    expect(defaultPlanSem(S)).toBe('2027/2');
  });
});
