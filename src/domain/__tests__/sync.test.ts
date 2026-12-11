import { describe, expect, it } from 'vitest';
import { reconcile } from '../sync';

describe('reconcile', () => {
  it('conta vazia: sobe o que está no aparelho', () => {
    expect(reconcile(0, null)).toBe('push');
    expect(reconcile(1700000000000, null)).toBe('push');
  });
  it('conta mais nova: adota a conta (aparelho novo ou outra aba editou)', () => {
    expect(reconcile(0, 1700000000000)).toBe('pull');
    expect(reconcile(1700000000000, 1700000000001)).toBe('pull');
  });
  it('aparelho mais novo: sobe (editou sem internet ou fechou antes de enviar)', () => {
    expect(reconcile(1700000000001, 1700000000000)).toBe('push');
  });
  it('iguais: nada a fazer', () => {
    expect(reconcile(1700000000000, 1700000000000)).toBe('none');
  });
});
