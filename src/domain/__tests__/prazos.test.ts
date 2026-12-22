import { describe, expect, it } from 'vitest';
import { googleEvents, weekView } from '../agenda';
import { semesterCards } from '../inicio';
import { buildIcs } from '../ics';
import { prazosOf, reminderMinutes, upcomingPrazos } from '../prazos';
import { newAttempt } from '../state';
import { emptyState } from '../types';

// Semestre e avaliações fictícios.
function sample() {
  const S = emptyState();
  S.cal['2027/1'] = { ini: '2027-03-01', fim: '2027-07-10' };
  newAttempt(S, 'DCC203', '2027/1', 'cur', {
    h: [{ d: 1, i: '19:00', f: '20:40' }],
    av: [
      { nm: 'Prova 1', v: 30, n: '', d: '2027-03-15', hr: '19:00' },
      { nm: 'Prova 2', v: 30, n: '', d: '2027-04-20' },
      { nm: 'Trabalho', v: 40, n: 35, d: '2027-03-10' }, // já tem nota
      { nm: 'Sem data', v: 0, n: '' },
    ],
    it: [{ t: 'Lista 1', d: '2027-03-12', ok: false }, { t: 'Lista 0', d: '2027-03-05', ok: true }, { t: 'Ler cap. 2', d: '', ok: false }],
  });
  return S;
}

describe('prazos de provas e entregas', () => {
  it('junta provas e entregas com data, em ordem, marcando o que já foi feito', () => {
    const S = sample();
    const p = prazosOf(S.at);
    expect(p.map((x) => [x.kind, x.label, x.date, x.done])).toEqual([
      ['entrega', 'Lista 0', '2027-03-05', true],
      ['prova', 'Trabalho', '2027-03-10', true],
      ['entrega', 'Lista 1', '2027-03-12', false],
      ['prova', 'Prova 1', '2027-03-15', false],
      ['prova', 'Prova 2', '2027-04-20', false],
    ]);
    expect(p[3].hr).toBe('19:00');
  });

  it('próximos: só o que falta fazer, de hoje até o horizonte', () => {
    const up = upcomingPrazos(sample(), '2027-03-11', 21);
    expect(up.map((x) => [x.label, x.days])).toEqual([['Lista 1', 1], ['Prova 1', 4]]);
  });

  it('minutos dos lembretes: véspera às 19h e às 7h do dia', () => {
    const cfg = { lv: '19:00', ld: true };
    expect(reminderMinutes(cfg)).toEqual([300]);                // dia inteiro: 5h antes da meia-noite
    expect(reminderMinutes(cfg, '19:00')).toEqual([1440, 720]); // véspera 19h e 7h do dia
    expect(reminderMinutes(cfg, '07:30')).toEqual([750, 60]);   // prova cedo: 1h antes
    expect(reminderMinutes({ lv: '', ld: false }, '19:00')).toEqual([]);
    expect(reminderMinutes({ lv: '', ld: false })).toEqual([]);
    expect(reminderMinutes({ lv: '21:30', ld: false })).toEqual([150]);
  });

  it('Google Agenda: provas e entregas com lembrete; concursos também', () => {
    const S = sample();
    S.conc.push({ id: 'k1', org: 'Órgão Exemplo', cargo: 'Cargo Exemplo', area: '', banca: '', uf: 'MG', nivel: '', edital: '', alvo: true, st: 'ab', isen: '2027-03-20', notas: [], total: '', corte: '', pos: '' });
    const ev = googleEvents(S, '2027/1');
    const prova1 = ev.find((e) => e.summary.includes('Prova 1'))!;
    expect(prova1.start).toEqual({ dateTime: '2027-03-15T19:00:00', timeZone: 'America/Sao_Paulo' });
    expect(prova1.end).toEqual({ dateTime: '2027-03-15T21:00:00', timeZone: 'America/Sao_Paulo' });
    expect(prova1.reminders!.overrides.map((o) => o.minutes)).toEqual([1440, 720]);
    const lista = ev.find((e) => e.summary === 'DCC203: Lista 1')!;
    expect(lista.start).toEqual({ date: '2027-03-12' });
    expect(lista.reminders!.overrides).toEqual([{ method: 'popup', minutes: 300 }]);
    expect(ev.find((e) => e.summary.includes('Órgão Exemplo'))!.reminders!.overrides[0].minutes).toBe(300);
    expect(ev.find((e) => e.recurrence)!.reminders).toBeUndefined(); // aulas seguem o padrão do Google
    S.cfg.lv = ''; S.cfg.ld = false;
    expect(googleEvents(S, '2027/1').some((e) => e.reminders)).toBe(false);
  });

  it('.ics leva as provas com alarme', () => {
    const ics = buildIcs(sample(), '2027/1', new Date('2027-01-01T00:00:00Z'));
    expect(ics).toContain('SUMMARY:DCC203: Prova · Prova 1');
    expect(ics).toContain('DTSTART;TZID=America/Sao_Paulo:20270315T190000');
    expect(ics).toContain('TRIGGER:-PT1440M');
    expect(ics).toContain('TRIGGER:-PT300M');
    expect((ics.match(/BEGIN:VALARM/g) || []).length).toBe((ics.match(/END:VALARM/g) || []).length);
  });

  it('semana na tela mostra a prova com a hora', () => {
    const W = weekView(sample(), '2027-03-15');
    expect(W.allDay.find((x) => x.src === 'prova')!.label).toBe('DCC203: Prova 1 19:00');
  });

  it('cartão da matéria no Início avisa prova perto', () => {
    const c = semesterCards(sample(), '2027-03-13').cards[0];
    expect(c.next).toEqual({ t: '📝 Prova 1', d: '2027-03-15', days: 2 });
    expect(c.why).toContain('prova em 2 dias');
  });
});
