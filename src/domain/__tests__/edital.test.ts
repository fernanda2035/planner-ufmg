import { describe, expect, it } from 'vitest';
import {
  EDITAL, TOTAL_Q, addQuestions, discStats, dueReviews, editalSummary, edId, markReviewed, markStudied,
  nextReview, suggestNext, topicKey,
} from '../edital';
import { topicCat, topicName } from '../estudo';
import { newAttempt, normalize } from '../state';
import { emptyState } from '../types';

describe('edital PCMG (Área II)', () => {
  it('cobre as 80 questões da prova, com 20 de informática', () => {
    expect(TOTAL_Q).toBe(80);
    expect(EDITAL.disc.find((d) => d.id === 'info')?.q).toBe(20);
    expect(new Set(EDITAL.disc.map((d) => d.id)).size).toBe(EDITAL.disc.length);
  });

  it('revisão em 1, 7 e 30 dias depois de estudar; refazer adia', () => {
    const S = emptyState();
    const k = topicKey('info', 0);
    markStudied(S, k, '2027-01-10');
    expect(nextReview(S.est.ed[k])).toBe('2027-01-11');
    expect(dueReviews(S, '2027-01-10')).toEqual([]);
    expect(dueReviews(S, '2027-01-12')).toMatchObject([{ key: k, late: 1, n: 0 }]);
    markReviewed(S, k, '2027-01-12');
    expect(nextReview(S.est.ed[k])).toBe('2027-01-19');
    markReviewed(S, k, '2027-01-19');
    expect(nextReview(S.est.ed[k])).toBe('2027-02-18');
    markReviewed(S, k, '2027-02-18');
    expect(nextReview(S.est.ed[k])).toBeNull();
    expect(dueReviews(S, '2028-01-01')).toEqual([]);
    // tópico que não existe é ignorado
    markStudied(S, 'info:999', '2027-01-10');
    expect(S.est.ed['info:999']).toBeUndefined();
  });

  it('registra questões só com números válidos', () => {
    const S = emptyState();
    expect(addQuestions(S, 'info', '2027-01-10', 20, 15)).toMatchObject({ f: 20, c: 15 });
    expect(addQuestions(S, 'info', '2027-01-10', 10, 11)).toBeNull();
    expect(addQuestions(S, 'info', '2027-01-10', 0, 0)).toBeNull();
    expect(addQuestions(S, 'nada', '2027-01-10', 5, 3)).toBeNull();
    const st = discStats(S, '2027-01-12').find((x) => x.d.id === 'info')!;
    expect([st.f, st.c, st.acc, st.idle]).toEqual([20, 15, 0.75, 2]);
  });

  it('resumo pondera os tópicos pelo número de questões', () => {
    const S = emptyState();
    const info = EDITAL.disc.find((d) => d.id === 'info')!;
    info.t.forEach((_, k) => markStudied(S, topicKey('info', k), '2027-01-10'));
    const r = editalSummary(S, '2027-01-10');
    expect(r.done).toBe(info.t.length);
    expect(r.weighted).toBeCloseTo(20 / 80);
  });

  it('o que estudar: prova perto, depois revisão, depois o que mais pesa', () => {
    const S = emptyState();
    S.cal['2027/1'] = { ini: '2027-03-01', fim: '2027-07-10' };
    newAttempt(S, 'DCC203', '2027/1', 'cur', { av: [{ nm: 'Prova 1', v: 30, n: '', d: '2027-03-16' }] });
    markStudied(S, topicKey('port', 0), '2027-03-10');
    const s = suggestNext(S, '2027-03-14');
    expect(s.map((x) => x.kind)).toEqual(['prova', 'revisao', 'edital']);
    expect(s[0]).toMatchObject({ t: 'ufmg:DCC203', why: 'Prova 1 em 2 dias' });
    expect(s[2]).toMatchObject({ t: edId('info'), why: '20 questões na prova, nada visto ainda' });
  });

  it('acerto baixo puxa a disciplina para cima', () => {
    const S = emptyState();
    EDITAL.disc.find((d) => d.id === 'info')!.t.forEach((_, k) => markStudied(S, topicKey('info', k), '2027-03-01'));
    EDITAL.disc.find((d) => d.id === 'info')!.t.forEach((_, k) => markReviewed(S, topicKey('info', k), '2027-03-01'));
    addQuestions(S, 'lopc', '2027-03-01', 20, 6);
    const s = suggestNext(S, '2027-03-02', 3);
    expect(s.some((x) => x.t === edId('lopc') && x.why === 'acerto de 30%')).toBe(true);
    expect(s.some((x) => x.t === edId('info'))).toBe(false);
  });

  it('cronômetro reconhece a disciplina do edital e o estado antigo ganha os campos novos', () => {
    const S = emptyState();
    expect(topicName(S, edId('crim'))).toBe('Noções de Criminalística');
    expect(topicCat(S, edId('crim'))).toBe('conc');
    const old = normalize({ est: { temas: [], ses: [], meta: 600 } });
    expect([old.est.ed, old.est.q]).toEqual([{}, []]);
  });
});
