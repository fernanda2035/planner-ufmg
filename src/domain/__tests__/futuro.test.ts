import { describe, expect, it } from 'vitest';
import { checklistDue, interByDeadline, levelsShort, meetsLevel, newId, progress, titlesScore } from '../futuro';
import { defaultFuturo, emptyState } from '../types';

describe('aba Futuro', () => {
  it('valores iniciais são exemplos editáveis', () => {
    const f = defaultFuturo();
    expect(f.pos.map((p) => p.tipo)).toEqual(['Especialização', 'Mestrado acadêmico', 'Mestrado profissional', 'Doutorado']);
    expect(f.pos.every((p) => [p.dur, p.custo, p.ded, p.peso].every((v) => v.startsWith('ex.:')))).toBe(true);
    expect(f.tit.map((t) => t.cat)).toEqual(['ic', 'art', 'evt', 'tcc']);
  });

  it('compara nível de idioma', () => {
    expect(meetsLevel('B2', 'C1')).toBe(true);
    expect(meetsLevel('B2', 'B2')).toBe(true);
    expect(meetsLevel('C1', 'B1')).toBe(false);
    expect(meetsLevel('', 'B1')).toBeNull();
    expect(levelsShort('C1', 'B1')).toBe(2);
    expect(levelsShort('B1', 'C2')).toBe(0);
  });

  it('soma títulos marcados e respeita o teto do edital', () => {
    const f = defaultFuturo();
    f.tit[0].pts = 1.5; f.tit[0].ok = true;
    f.tit[1].pts = 2; f.tit[1].ok = true;
    f.tit[2].pts = 0.5;
    f.tit[3].pts = '';
    expect(titlesScore(f)).toEqual({ done: 3.5, planned: 4, max: null, capped: 3.5 });
    f.titMax = 3;
    expect(titlesScore(f).capped).toBe(3);
    f.tit[0].pts = -5; // negativo não desconta
    expect(titlesScore(f).done).toBe(2);
  });

  it('ordena intercâmbio por prazo e conta checklist', () => {
    const f = defaultFuturo();
    f.inter = [
      { id: 'i1', edital: 'Sem prazo', pais: 'Portugal', idioma: 'Português', req: '', prazo: '', link: '' },
      { id: 'i2', edital: 'Depois', pais: 'Canadá', idioma: 'Inglês', req: 'B2', prazo: '2027-05-01', link: '' },
      { id: 'i3', edital: 'Antes', pais: 'Irlanda', idioma: 'Inglês', req: 'B2', prazo: '2027-03-10', link: '' },
    ];
    expect(interByDeadline(f, '2027-03-01').map((x) => [x.edital, x.days])).toEqual([['Antes', 9], ['Depois', 61], ['Sem prazo', null]]);
    f.fump[0].ok = true;
    expect(progress(f.fump)).toEqual({ done: 1, total: 3 });
    f.fump[1].d = '2027-03-05'; f.fump[2].d = '2027-04-01';
    expect(checklistDue(f.fump, '2027-03-01').map((x) => x.id)).toEqual(['f2']);
  });

  it('gera ids únicos pelo contador do estado', () => {
    const S = emptyState();
    expect([newId(S), newId(S, 'i')]).toEqual(['u1', 'i2']);
  });
});
