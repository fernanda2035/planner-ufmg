import { describe, expect, it } from 'vitest';
import {
  addSession, addTopic, elapsedMin, fmtDur, recentSessions, startTimer, stopTimer, studyStreak, studyTopics, topicName, ufmgId, weekStudy,
} from '../estudo';
import { newAttempt, normalize } from '../state';
import { emptyState } from '../types';

// Dados fictícios. Datas em horário local.
const at = (d: string, h = 19, m = 0) => new Date(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`).getTime();

describe('cronômetro de estudos', () => {
  it('assuntos: matérias do semestre atual entram sozinhas, mais os seus', () => {
    const S = emptyState();
    newAttempt(S, 'DCC203', '2027/1', 'cur');
    newAttempt(S, 'MAT001', '2026/2', 'ap', { nota: 70 });
    addTopic(S, 'Inglês', 'idioma');
    const ts = studyTopics(S);
    expect(ts.map((t) => t.id)).toEqual([ufmgId('DCC203'), expect.stringMatching(/^e\d+$/)]);
    expect(ts[0]).toMatchObject({ cat: 'ufmg', code: 'DCC203' });
    expect(topicName(S, ufmgId('DCC203'))).toMatch(/Programação/);
  });

  it('assunto repetido reaproveita; vazio não entra; arquivado volta', () => {
    const S = emptyState();
    const a = addTopic(S, ' Direito Penal ', 'conc')!;
    expect(a.n).toBe('Direito Penal');
    a.arq = true;
    expect(addTopic(S, 'direito penal', 'conc')).toBe(a);
    expect(a.arq).toBeUndefined();
    expect(addTopic(S, '   ', 'fora')).toBeNull();
    expect(S.est.temas).toHaveLength(1);
  });

  it('liga e desliga: salva no dia em que começou, arredondando minutos', () => {
    const S = emptyState();
    startTimer(S, 'x', at('2027-03-01', 23, 30));
    expect(elapsedMin(S.est.run, at('2027-03-02', 0, 15))).toBe(45);
    const s = stopTimer(S, at('2027-03-02', 0, 15))!;
    expect(s).toMatchObject({ t: 'x', dia: '2027-03-01', min: 45 });
    expect(S.est.run).toBeUndefined();
    expect(stopTimer(S, at('2027-03-02'))).toBeNull();
  });

  it('trocar de assunto salva o anterior; menos de 1 min não conta; dá para corrigir a duração', () => {
    const S = emptyState();
    startTimer(S, 'a', at('2027-03-01', 19));
    const prev = startTimer(S, 'b', at('2027-03-01', 19, 40));
    expect(prev).toMatchObject({ t: 'a', min: 40 });
    expect(S.est.run).toMatchObject({ t: 'b' });
    startTimer(S, 'b', at('2027-03-01', 20)); // mesmo assunto: continua
    expect(S.est.run!.ini).toBe(at('2027-03-01', 19, 40));
    expect(stopTimer(S, at('2027-03-01', 19, 40, ))).toBeNull();
    startTimer(S, 'c', at('2027-03-01', 8));
    expect(stopTimer(S, at('2027-03-01', 23), 90)!.min).toBe(90);
    expect(addSession(S, 'c', '2027-03-01', 9999)!.min).toBe(720);
    expect(addSession(S, 'c', 'ontem', 30)).toBeNull();
  });

  it('semana de segunda a domingo, por dia e por assunto, com meta', () => {
    const S = emptyState();
    const ing = addTopic(S, 'Inglês', 'idioma')!;
    addSession(S, ing.id, '2027-03-01', 30);  // segunda
    addSession(S, ing.id, '2027-03-07', 20);  // domingo
    addSession(S, ufmgId('DCC203'), '2027-03-03', 90);
    addSession(S, ing.id, '2027-02-28', 999); // semana anterior
    const w = weekStudy(S, '2027-03-04');
    expect(w.monday).toBe('2027-03-01');
    expect(w.perDay).toEqual([30, 0, 90, 0, 0, 0, 20]);
    expect(w.total).toBe(140);
    expect(w.meta).toBe(600);
    expect(w.byTopic.map((b) => [b.cat, b.min])).toEqual([['ufmg', 90], ['idioma', 50]]);
  });

  it('dias seguidos contam até hoje, ou até ontem se hoje ainda não estudou', () => {
    const S = emptyState();
    ['2027-03-01', '2027-03-02', '2027-03-03'].forEach((d) => addSession(S, 'x', d, 10));
    expect(studyStreak(S, '2027-03-03')).toBe(3);
    expect(studyStreak(S, '2027-03-04')).toBe(3);
    expect(studyStreak(S, '2027-03-05')).toBe(0);
  });

  it('recentes primeiro e formato de duração', () => {
    const S = emptyState();
    addSession(S, 'x', '2027-03-01', 10); addSession(S, 'y', '2027-03-02', 10); addSession(S, 'z', '2027-03-02', 10);
    expect(recentSessions(S).map((s) => s.t)).toEqual(['z', 'y', 'x']);
    expect([fmtDur(0), fmtDur(45), fmtDur(60), fmtDur(65), fmtDur(605)]).toEqual(['0 min', '45 min', '1h', '1h05', '10h05']);
  });

  it('estado antigo sem estudo ganha os campos', () => {
    const S = normalize({ v: 1, at: [] });
    expect(S.est).toEqual({ temas: [], ses: [], meta: 600, ed: {}, q: [] });
    expect(normalize({ est: { meta: 300 } }).est).toEqual({ temas: [], ses: [], meta: 300, ed: {}, q: [] });
  });
});
