import { describe, expect, it } from 'vitest';
import { newConcurso } from '../concursos';
import { absenceLimit, concursoFocus, inDays, semesterCards } from '../inicio';
import { newAttempt } from '../state';
import { emptyState } from '../types';

// Concursos, matérias e notas fictícios.
const HOJE = '2027-03-01';

describe('concursoFocus', () => {
  it('sem concursos: nada', () => {
    expect(concursoFocus(emptyState(), HOJE)).toEqual({ alvo: null, treino: null });
  });

  it('separa alvo e treino e pega a próxima data de cada um', () => {
    const S = emptyState();
    newConcurso(S, { org: 'Perícia Exemplo', alvo: true, insF: '2027-04-10', prova: '2027-06-20' });
    newConcurso(S, { org: 'Treino Exemplo', alvo: false, isen: '2027-03-03', prova: '2027-04-04' });
    const f = concursoFocus(S, HOJE);
    expect(f.alvo?.c.org).toBe('Perícia Exemplo');
    expect(f.alvo?.prova).toBe(111);
    expect(f.alvo?.next).toMatchObject({ k: 'insF', days: 40 });
    expect(f.treino?.c.org).toBe('Treino Exemplo');
    expect(f.treino?.next).toMatchObject({ k: 'isen', days: 2 });
  });

  it('ignora concurso que já passou e escolhe o alvo mais urgente', () => {
    const S = emptyState();
    newConcurso(S, { org: 'Antigo', alvo: true, prova: '2026-10-10', st: 'prova' });
    newConcurso(S, { org: 'Longe', alvo: true, prova: '2027-12-01' });
    newConcurso(S, { org: 'Perto', alvo: true, prova: '2027-05-01' });
    expect(concursoFocus(S, HOJE).alvo?.c.org).toBe('Perto');
  });

  it('alvo ainda sem datas continua aparecendo (sem contagem)', () => {
    const S = emptyState();
    newConcurso(S, { org: 'Autorizado sem edital', alvo: true, st: 'aut' });
    const f = concursoFocus(S, HOJE);
    expect(f.alvo?.c.org).toBe('Autorizado sem edital');
    expect(f.alvo?.prova).toBeNull();
    expect(f.alvo?.next).toBeNull();
  });

  it('texto dos dias', () => {
    expect([inDays(0), inDays(1), inDays(9)]).toEqual(['hoje', 'amanhã', 'em 9 dias']);
  });
});

describe('semesterCards', () => {
  it('limite de faltas: 25% da CH em encontros', () => {
    const S = emptyState();
    // 60h, aulas de 100 min → 15h ÷ 1,67h = 9 encontros
    expect(absenceLimit(newAttempt(S, 'DCC205', '2027/1', 'cur'))).toBe(9);
    // 60h, uma aula de 3h30 por semana → 15h ÷ 3,5h = 4
    expect(absenceLimit(newAttempt(S, 'DCC205', '2027/1', 'cur', { h: [{ d: 4, i: '19:00', f: '22:30' }] }))).toBe(4);
  });

  it('só as cursando do semestre atual, mais apertadas primeiro, com o motivo', () => {
    const S = emptyState();
    newAttempt(S, 'MAT040', '2026/2', 'ap', { nota: 80 });
    newAttempt(S, 'FIS069', '2027/1', 'cur', { av: [{ nm: 'P1', v: 30, n: 27 }] });
    newAttempt(S, 'EST773', '2027/1', 'cur', { falt: 9 });
    newAttempt(S, 'DCC205', '2027/1', 'cur', { av: [{ nm: 'P1', v: 40, n: 16 }], it: [{ t: 'Lista 2', d: '2027-03-02', ok: false }, { t: 'Lista 1', d: '2027-02-20', ok: false }] });
    const { sem, cards } = semesterCards(S, HOJE);
    expect(sem).toBe('2027/1');
    expect(cards.map((c) => c.code)).toEqual(['DCC205', 'EST773', 'FIS069']);
    expect(cards[0]).toMatchObject({ risk: 'bad', media: 40, next: { t: 'Lista 2', days: 1 } });
    expect(cards[0].why).toEqual(['média abaixo de 60', 'entrega amanhã']);
    expect(cards[1]).toMatchObject({ risk: 'bad', falt: 9, lim: 9, why: ['faltas no limite'] });
    expect(cards[2]).toMatchObject({ risk: 'ok', media: 90, next: null });
  });

  it('sem nada cursando, mostra as planejadas do próximo semestre', () => {
    const S = emptyState();
    newAttempt(S, 'DCC205', '2027/1', 'pl');
    const { sem, cards } = semesterCards(S, HOJE);
    expect(sem).toBe('2027/1');
    expect(cards.map((c) => c.code)).toEqual(['DCC205']);
  });
});
