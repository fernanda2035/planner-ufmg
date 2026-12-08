import { describe, expect, it } from 'vitest';
import {
  allDates, concursoIcsEvents, daysUntil, dueSoon, evolution, newConcurso, passedCut, removeConcurso, safeUrl, todayYmd, totalScore, validateConcurso,
} from '../concursos';
import { buildIcs, hasCalendarContent, tx } from '../ics';
import { normalize } from '../state';
import { emptyState } from '../types';

// Concursos e notas fictícios.
describe('cadastro de concursos', () => {
  it('cria com id e padrões, e apaga limpando a escolha da prova de títulos', () => {
    const S = emptyState();
    const c = newConcurso(S, { org: 'Polícia Exemplo', cargo: 'Perita' });
    expect(c).toMatchObject({ id: 'c1', alvo: true, st: 'aut', notas: [] });
    S.fut.titConc = 'c1';
    removeConcurso(S, 'c1');
    expect(S.conc).toHaveLength(0);
    expect(S.fut.titConc).toBe('');
  });

  it('valida órgão/cargo, link e ordem das datas', () => {
    const S = emptyState();
    const c = newConcurso(S);
    expect(validateConcurso(c)).toEqual(['Preencha o órgão ou o cargo.']);
    Object.assign(c, { org: 'X', edital: 'javascript:alert(1)', insI: '2027-03-10', insF: '2027-03-01', prova: '2027-05-01', res: '2027-04-01' });
    expect(validateConcurso(c)).toEqual([
      'O link do edital precisa começar com https://.', 'O fim das inscrições está antes do início.', 'O resultado está antes da prova.',
    ]);
    Object.assign(c, { edital: 'https://exemplo.org/edital.pdf', insF: '2027-03-20', res: '2027-06-01', isen: '03/02/2027' });
    expect(validateConcurso(c)).toEqual(['Data inválida em “Pedido de isenção (CadÚnico)”.']);
  });

  it('só aceita links http e https', () => {
    expect(safeUrl('https://exemplo.org/a b')).toBe('https://exemplo.org/a%20b');
    expect(safeUrl('http://exemplo.org')).toBe('http://exemplo.org/');
    for (const bad of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'data:text/html,<b>x</b>', 'vbscript:x', 'exemplo.org', '', undefined]) expect(safeUrl(bad)).toBeNull();
  });

  it('estado antigo sem concursos ganha listas vazias', () => {
    const S = normalize({ at: [], conc: [{ id: 'c1', org: 'X' }] });
    expect(S.conc[0].notas).toEqual([]);
    expect(normalize({ at: [] }).conc).toEqual([]);
    expect(normalize({ at: [] }).fut.pos).toHaveLength(4);
  });
});

describe('datas', () => {
  const S = emptyState();
  newConcurso(S, { org: 'A', insI: '2027-03-01', insF: '2027-03-15', isen: '2027-03-05', prova: '2027-05-02' });
  newConcurso(S, { org: 'B', prova: '2027-03-08', res: '2027-04-01' });

  it('conta dias corridos sem erro de fuso ou horário de verão', () => {
    expect(daysUntil('2027-03-08', '2027-03-01')).toBe(7);
    expect(daysUntil('2027-02-28', '2027-03-01')).toBe(-1);
    expect(daysUntil('2028-03-01', '2028-02-28')).toBe(2); // ano bissexto
    expect(todayYmd(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });

  it('lista em ordem e destaca o que vence em 7 dias (hoje incluso, passado fora)', () => {
    expect(allDates(S, '2027-03-01').map((x) => `${x.c.org} ${x.k}`)).toEqual(['A insI', 'A isen', 'B prova', 'A insF', 'B res', 'A prova']);
    expect(dueSoon(S, '2027-03-01').map((x) => `${x.c.org} ${x.k} ${x.days}`)).toEqual(['A insI 0', 'A isen 4', 'B prova 7']);
    expect(dueSoon(S, '2027-03-06').map((x) => x.k)).toEqual(['prova']);
  });

  it('entram no .ics como dia inteiro, sem notas', () => {
    const T = emptyState();
    newConcurso(T, { org: 'Polícia, Exemplo', cargo: 'Perita', edital: 'https://exemplo.org/e', prova: '2027-12-31', total: 80, notas: [{ disc: 'Informática', n: 40, max: 50 }] });
    expect(hasCalendarContent(T)).toBe(true);
    const ics = buildIcs(T, [], new Date('2026-12-06T12:00:00Z'));
    expect(ics).toContain('UID:conc-c1-prova@planner-ufmg');
    expect(ics).toContain('DTSTART;VALUE=DATE:20271231');
    expect(ics).toContain('DTEND;VALUE=DATE:20280101');   // virada de ano
    expect(ics).toContain('SUMMARY:Prova: Polícia\\, Exemplo · Perita');
    expect(ics).toContain('URL:https://exemplo.org/e');
    expect(ics).not.toMatch(/Informática|[^0-9]80[^0-9]/);
    expect(hasCalendarContent(emptyState())).toBe(false);
  });

  it('não deixa um nome abrir linha nova no .ics nem levar link perigoso', () => {
    const T = emptyState();
    newConcurso(T, { org: 'X\r\nATTENDEE:mailto:a@b.c', edital: 'javascript:alert(1)', prova: '2027-05-02' });
    const L = concursoIcsEvents(T, '20261206T120000Z', tx);
    expect(L.some((l) => l.startsWith('ATTENDEE'))).toBe(false);
    expect(L.some((l) => l.startsWith('URL'))).toBe(false);
    expect(tx('a\rb\u0007c')).toBe('a\\nbc');
  });
});

describe('resultado e evolução', () => {
  it('total digitado vence a soma; compara com o corte', () => {
    const S = emptyState();
    const c = newConcurso(S, { org: 'X', notas: [{ disc: 'Português', n: 30.5, max: '' }, { disc: 'Informática', n: 42.25, max: '' }, { disc: 'Direito Penal', n: '', max: '' }] });
    expect(totalScore(c)).toBe(72.75);
    expect(passedCut(c)).toBeNull();
    c.corte = 70;
    expect(passedCut(c)).toBe(true);
    c.total = 65;
    expect(totalScore(c)).toBe(65);
    expect(passedCut(c)).toBe(false);
    expect(totalScore(newConcurso(S))).toBeNull();
  });

  it('monta a evolução por disciplina em % e em ordem de prova', () => {
    const S = emptyState();
    newConcurso(S, { org: 'Segunda', prova: '2027-06-01', notas: [{ disc: 'informatica', n: 45, max: 50 }, { disc: 'Português', n: 70, max: '' }] });
    newConcurso(S, { org: 'Primeira', prova: '2027-02-01', notas: [{ disc: 'Informática', n: 30, max: 50 }, { disc: ' ', n: 10, max: '' }] });
    newConcurso(S, { org: 'Sem prova', notas: [{ disc: 'Informática', n: 50, max: 50 }] });
    const e = evolution(S);
    expect(e.map((x) => x.disc)).toEqual(['Informática', 'Português']);
    expect(e[0].points.map((p) => [p.label, p.pct])).toEqual([['Primeira', 60], ['Segunda', 90]]);
  });
});

describe('privacidade do calendário', () => {
  it('aulas no .ics não levam nome de professor nem nota', () => {
    const S = emptyState();
    S.at.push({ id: 'a1', c: 'MAT001', sem: '2027/1', st: 'pl', nota: 87, falt: 0, av: [], it: [], tu: 'TN1', pr: 'Professora Exemplo', h: [{ d: 1, i: '19:00', f: '20:40' }] });
    S.cal['2027/1'] = { ini: '2027-03-08', fim: '2027-07-10' };
    const ics = buildIcs(S, '2027/1');
    expect(ics).toContain('DESCRIPTION:Turma TN1');
    expect(ics).not.toMatch(/Professora|87/);
  });
});
