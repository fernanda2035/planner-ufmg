import type { Status } from '../types';
import { readPages, toLines, type PdfJsLike } from './pdf';

export interface HistRow { c: string; t: string; ch: number; cl: string; sem: string; st: Status; nota: number | '' }
export interface Hist { at: HistRow[]; nsg: Record<string, string> }

/**
 * Histórico escolar do SIGA → semestres, disciplinas, notas e NSG.
 * PRIVACIDADE: ignora de propósito CPF, RG, título, filiação, nascimento e endereço.
 */
export function parseHistLines(lines: string[]): Hist {
  const at: HistRow[] = [], nsg: Record<string, string> = {};
  let sem: string | null = null;
  const SIT: Record<string, Status> = { APROVADA: 'ap', REPROVADA: 'rp', TRANCADA: 'tr', DISPENSADA: 'ap', 'EM CURSO': 'cur', MATRICULADA: 'cur' };
  for (const l of lines) {
    let m = /Semestre letivo:\s*(\d{4}\/\d)/.exec(l);
    if (m) { sem = m[1]; continue; }
    if (/NSG|^\s*\d{4}\/\d:\s*\d/.test(l)) {
      const re = /(\d{4}\/\d):\s*(\d+,\d+)/g; let k: RegExpExecArray | null;
      while ((k = re.exec(l))) nsg[k[1]] = k[2].replace(',', '.');
    }
    m = /^([A-Z]{3}\d{3}) (DIG|PJG|ETG|PGG|EVG) (.+?) (\d+) (\d+) ([A-Z]{2,3}) (SUFICIENTE|INSUFICIENTE|-) (\d+,\d+|-) ([A-F]|-) (APROVADA|REPROVADA|TRANCADA|DISPENSADA|MATRICULADA|EM CURSO|[A-ZÇÃ ]+)$/.exec(l);
    if (m && sem) {
      const base = SIT[m[10]] || 'cur';
      at.push({
        c: m[1], t: m[3], ch: +m[4], cl: m[6], sem,
        st: base === 'rp' && m[7] === 'INSUFICIENTE' ? 'rf' : base,
        nota: m[8] === '-' ? '' : +m[8].replace(',', '.'),
      });
    }
  }
  return { at, nsg };
}

export async function parseHistPdf(pdfjs: PdfJsLike, data: Uint8Array) {
  return parseHistLines(toLines(await readPages(pdfjs, data)));
}
