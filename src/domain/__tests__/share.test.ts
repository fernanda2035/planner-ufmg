import { describe, expect, it } from 'vitest';
import { decodeShare, encodeShare, shareFromHash, shareGrade, sharedName, shareUrl } from '../share';
import { newAttempt } from '../state';
import { emptyState } from '../types';

// Grade fictícia.
function sample() {
  const S = emptyState();
  newAttempt(S, 'DCC203', '2027/1', 'pl', { tu: 'TN', h: [{ d: 1, i: '19:00', f: '20:40' }, { d: 3, i: '19:00', f: '20:40' }], nota: 95, falt: 3,
    av: [{ nm: 'Prova', v: 30, n: 28 }], it: [{ t: 'Lista', d: '2027-04-01', ok: false }] });
  newAttempt(S, 'DIT001', '2027/1', 'cur', { tu: 'A', h: [{ d: 5, i: '19:00', f: '20:40' }], campus: 'Centro' });
  newAttempt(S, 'XYZ123', '2027/1', 'pl', { tu: 'B', h: [], t: 'Tópico Livre — Ação', ch: 30, g: 16 });
  newAttempt(S, 'MAT001', '2026/2', 'ap', { nota: 80 });
  return S;
}

describe('grade compartilhável', () => {
  it('ida e volta pelo link, só com o semestre escolhido', () => {
    const g = shareGrade(sample(), '2027/1');
    const back = decodeShare(encodeShare(g))!;
    expect(back).toEqual(g);
    expect(back.items.map((x) => x.c)).toEqual(['DCC203', 'DIT001', 'XYZ123']);
    expect(back.items[1].campus).toBe('Centro');
    expect(sharedName(back.items[2])).toBe('Tópico Livre — Ação'); // acentos e travessão sobrevivem
  });

  it('o link não leva notas, faltas, parciais nem tarefas', () => {
    const code = encodeShare(shareGrade(sample(), '2027/1'));
    const text = new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
    for (const bad of ['95', 'Prova', 'Lista', '2027-04-01', 'MAT001', 'nota', 'falt']) expect(text).not.toContain(bad);
  });

  it('link com lixo ou dado estranho é ignorado', () => {
    expect(decodeShare('não é base64!')).toBeNull();
    expect(decodeShare(btoa('[1,2]'))).toBeNull();
    const evil = btoa(JSON.stringify(['2027/1', [['<script>', 'A', ''], ['DCC203', 'TN', '1,19:00,20:40;9,25:00,26:00;2,20:00,19:00', 'Marte']]]));
    const g = decodeShare(evil)!;
    expect(g.items).toEqual([{ c: 'DCC203', tu: 'TN', h: [{ d: 1, i: '19:00', f: '20:40' }] }]);
  });

  it('url e leitura pelo hash', () => {
    const g = shareGrade(sample(), '2027/1');
    const url = shareUrl('https://exemplo.app', g);
    expect(url.startsWith('https://exemplo.app/#ver=')).toBe(true);
    expect(shareFromHash(new URL(url).hash)).toEqual(g);
    expect(shareFromHash('#grade')).toBeNull();
  });
});
