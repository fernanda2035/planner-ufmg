import { describe, expect, it } from 'vitest';
import { authErrorFromUrl, authHint, isAuthReturn, tabFromHash } from '../url';

describe('endereço e retorno do login', () => {
  it('abre a aba do hash; retorno do login cai no Painel', () => {
    expect(tabFromHash('#grade')).toBe('grade');
    expect(tabFromHash('#estudar')).toBe('estudar');
    expect(tabFromHash('#mais')).toBe('mais');
    expect(tabFromHash('')).toBe('painel');
    expect(tabFromHash('#')).toBe('painel');
    expect(tabFromHash('#access_token=abc&refresh_token=x')).toBe('painel');
    expect(tabFromHash('#error=access_denied')).toBe('painel');
  });

  it('lê o erro do login no hash ou na query', () => {
    expect(authErrorFromUrl('http://localhost:5173/#error=access_denied&error_code=access_denied&error_description=User+denied+access')).toEqual({ code: 'access_denied', message: 'User denied access' });
    expect(authErrorFromUrl('http://localhost:5173/?error=server_error&error_description=Unable+to+exchange+external+code')).toEqual({ code: 'server_error', message: 'Unable to exchange external code' });
    expect(authErrorFromUrl('http://localhost:5173/#grade')).toBeNull();
    expect(authErrorFromUrl('http://localhost:5173/#access_token=abc')).toBeNull();
  });

  it('dá dicas em português para os erros comuns', () => {
    expect(authHint({ code: 'validation_failed', message: 'Unsupported provider: provider is not enabled' })).toMatch(/não está ativado/);
    expect(authHint({ code: 'access_denied', message: 'x' })).toMatch(/usuários de teste/);
    expect(authHint({ code: 'server_error', message: 'Unable to exchange external code' })).toMatch(/Client Secret/);
  });
});

describe('isAuthReturn', () => {
  it('reconhece a volta do login e ignora visitas comuns', () => {
    expect(isAuthReturn('https://x.app/#access_token=abc&token_type=bearer')).toBe(true);
    expect(isAuthReturn('https://x.app/?code=123')).toBe(true);
    expect(isAuthReturn('https://x.app/#painel')).toBe(false);
    expect(isAuthReturn('https://x.app/')).toBe(false);
  });
});
