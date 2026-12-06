import type { Slot, Weekday } from '../types';
import { readPages, type PdfItem, type PdfJsLike } from './pdf';

/** Turma do "Mapa de oferta por departamento" do SIGA. */
export interface Offer {
  c: string; t: string; ch: number; cur: string; oft: string; tu: string;
  vg: number; h: Slot[]; pr: string; st: string; sem: string; dep: string;
}

const DIAS: Record<string, Weekday> = { Seg: 1, Ter: 2, Qua: 3, Qui: 4, Sex: 5, 'Sáb': 6, Sab: 6, Dom: 0 };
const HDR = new Set(['Código', 'Título', 'CH', 'Cursos demandantes', 'Oft.', 'Id.', 'Nº de', 'vagas', 'Horário', 'Professores', '(nome, nº de inscrição, encargo)', 'Sit.', 'Atividade acadêmica']);

/** Faixas de coluna medidas nos PDFs do SIGA (página em paisagem, A4). */
function colOf(c: number) {
  if (c < 60) return 'cod'; if (c < 193) return 'tit'; if (c < 208) return 'ch'; if (c < 355) return 'cur';
  if (c < 395) return 'oft'; if (c < 425) return 'id'; if (c < 465) return 'vag'; if (c < 565) return 'hor';
  if (c < 735) return 'prof'; return 'sit';
}

export function parseOfferPages(pages: PdfItem[][]): Offer[] {
  let semestre = '', depto = '';
  const out: Offer[] = [];
  for (const items of pages) {
    const it = items.filter((i) => i.s.trim());
    if (!semestre) { const s = it.find((i) => /^\d{4}\/\d$/.test(i.s.trim())); if (s) semestre = s.s.trim(); }
    if (!depto) {
      const d = it.find((i) => i.s.trim() === 'Departamento:');
      if (d) { const n = it.filter((i) => Math.abs(i.row - d.row) < 3 && i.col > d.col).sort((a, b) => a.col - b.col)[0]; if (n) depto = n.s.trim(); }
    }
    const hdr = it.find((i) => i.s === 'Código');
    if (!hdr) continue;
    const footRows = it.filter((i) => /^MAPA DE OFERTA POR DEPARTAMENTO$|^Emitido por:|^Página \d+ de/.test(i.s.trim())).map((i) => i.row);
    const foot = Math.min(...footRows, 1e9);
    const body = it.filter((i) => i.row > hdr.row - 12 && i.row < foot - 4 && !HDR.has(i.s.trim()));
    const codes = body.filter((i) => i.col < 60 && /^[A-Z]{3}\d{3}$/.test(i.s.trim())).sort((a, b) => a.row - b.row);
    codes.forEach((c, k) => {
      const top = c.row - 5, bot = k + 1 < codes.length ? codes[k + 1].row - 5 : foot;
      const band = body.filter((i) => i.row >= top && i.row < bot && i !== c).sort((a, b) => a.row - b.row || a.col - b.col);
      const f: Record<string, string[]> = {};
      band.forEach((i) => (f[colOf(i.col)] ||= []).push(i.s.trim()));
      const j = (k2: string) => (f[k2] || []).join(' ').replace(/\s+/g, ' ').trim();
      const h: Slot[] = []; const seen = new Set<string>();
      const re = /(\d{1,2}:\d{2})\s+(\d{1,2}:\d{2})\s*\(([^)]+)\)/g; let m: RegExpExecArray | null;
      while ((m = re.exec(j('hor')))) {
        const d = DIAS[m[3].trim()]; const key = `${d}${m[1]}${m[2]}`;
        if (d != null && !seen.has(key)) { seen.add(key); h.push({ d, i: m[1].padStart(5, '0'), f: m[2].padStart(5, '0') }); }
      }
      h.sort((a, b) => a.d - b.d || a.i.localeCompare(b.i));
      let oft = j('oft'), tu = j('id');
      if (oft.includes(' ')) { // turma longa invade a coluna do departamento
        const p = oft.split(' ');
        const idx = p.findIndex((x) => /^[A-Z]{3}$/.test(x) && x !== tu);
        const dep3 = idx >= 0 ? p.splice(idx, 1)[0] : p.shift()!;
        oft = dep3; tu = p.join('') + tu;
      }
      out.push({
        c: c.s.trim(), t: j('tit'), ch: parseInt(j('ch')) || 0, cur: j('cur'), oft, tu, vg: parseInt(j('vag')) || 0, h,
        pr: j('prof').replace(/,?\s*[\dX]{5,7},\s*\d+/g, ';').replace(/[;\s]+$/, '').replace(/\s*;\s*/g, '; '),
        st: j('sit'), sem: semestre, dep: depto,
      });
    });
  }
  const u = new Map<string, Offer>();
  out.forEach((o) => { const k = `${o.c}|${o.tu}|${o.sem}`; if (!u.has(k)) u.set(k, o); });
  return [...u.values()];
}

export async function parseOfferPdf(pdfjs: PdfJsLike, data: Uint8Array, onProgress?: (n: number, t: number) => void) {
  return parseOfferPages(await readPages(pdfjs, data, onProgress));
}
