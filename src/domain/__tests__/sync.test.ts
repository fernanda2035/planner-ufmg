import { describe, expect, it } from 'vitest';
import { OFFLINE_MSG, reconcile, syncErrorText } from '../sync';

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

describe('syncErrorText', () => {
  it('sem internet: sem conexão', () => {
    expect(syncErrorText(false, new Error('qualquer coisa'))).toBe(OFFLINE_MSG);
  });
  it('falha de rede com internet ligada: também sem conexão', () => {
    expect(syncErrorText(true, new TypeError('Failed to fetch'))).toBe(OFFLINE_MSG);
  });
  it('erro do servidor: mostra o motivo', () => {
    expect(syncErrorText(true, { message: 'permission denied for table planner_state', code: '42501' }))
      .toBe('Não sincronizou (permission denied for table planner_state). Salvo neste aparelho.');
  });
  it('erro sem mensagem: texto genérico, sem dizer que é a rede', () => {
    expect(syncErrorText(true, null)).toBe('Não sincronizou. Salvo neste aparelho.');
  });
});
