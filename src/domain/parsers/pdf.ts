/** Item de texto do PDF já posicionado: linha (de cima para baixo) e coluna. */
export interface PdfItem { s: string; row: number; col: number }

/** Opções que o app sempre passa ao pdf.js (ver readPages). */
export interface PdfOptions {
  data: Uint8Array; verbosity?: number;
  isEvalSupported?: boolean; disableFontFace?: boolean; enableXfa?: boolean; disableAutoFetch?: boolean;
}

/** Mínimo de pdf.js de que os parsers precisam (facilita testar sem o navegador). */
export interface PdfJsLike {
  getDocument(src: PdfOptions): { promise: Promise<{
    numPages: number;
    getPage(n: number): Promise<{ rotate: number; view: number[]; getTextContent(): Promise<{ items: any[] }> }>;
    destroy?(): Promise<void>;
  }> };
}

/** Limites contra arquivos enormes ou malformados (mapas e históricos do SIGA ficam muito abaixo). */
export const PDF_LIMITS = { bytes: 25 * 1024 * 1024, pages: 200, itemsPerPage: 20000 };

export class PdfRejected extends Error {}

/** Confere tamanho e assinatura "%PDF-" antes de entregar o arquivo ao pdf.js. */
export function checkPdf(data: Uint8Array): void {
  if (data.byteLength > PDF_LIMITS.bytes) throw new PdfRejected(`Arquivo grande demais (máx. ${PDF_LIMITS.bytes / 1024 / 1024} MB).`);
  const head = new TextDecoder('latin1').decode(data.subarray(0, 1024));
  if (!head.includes('%PDF-')) throw new PdfRejected('Esse arquivo não é um PDF.');
}

/**
 * Lê todas as páginas; páginas em paisagem (rotate 90) têm eixo trocado.
 * Segurança: isEvalSupported=false (mitiga a CVE-2024-4367 do pdf.js, execução de código por
 * fonte maliciosa), sem fontes embutidas nem XFA, e limites de tamanho, páginas e itens.
 * O texto extraído é só dado: a interface o mostra como texto, nunca como HTML.
 */
export async function readPages(pdfjs: PdfJsLike, data: Uint8Array, onProgress?: (n: number, total: number) => void): Promise<PdfItem[][]> {
  checkPdf(data);
  const doc = await pdfjs.getDocument({ data, verbosity: 0, isEvalSupported: false, disableFontFace: true, enableXfa: false, disableAutoFetch: true }).promise;
  try {
    if (doc.numPages > PDF_LIMITS.pages) throw new PdfRejected(`PDF com páginas demais (${doc.numPages}; máx. ${PDF_LIMITS.pages}).`);
    const pages: PdfItem[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const p = await doc.getPage(n);
      const tc = await p.getTextContent();
      if (tc.items.length > PDF_LIMITS.itemsPerPage) throw new PdfRejected(`Página ${n} com texto demais para um documento do SIGA.`);
      onProgress?.(n, doc.numPages);
      const rot = p.rotate % 180 !== 0;
      pages.push(tc.items.filter((i) => typeof i?.str === 'string' && Array.isArray(i.transform)).map((i) => ({
        s: String(i.str).slice(0, 500),
        row: rot ? +i.transform[4] : p.view[3] - i.transform[5],
        col: rot ? +i.transform[5] : +i.transform[4],
      })));
    }
    return pages;
  } finally {
    await doc.destroy?.().catch(() => undefined);
  }
}

/** Junta itens em linhas de texto, de cima para baixo. */
export function toLines(pages: PdfItem[][]): string[] {
  const out: string[] = [];
  for (const items of pages) {
    const rows: { y: number; it: PdfItem[] }[] = [];
    for (const i of items.filter((x) => x.s.trim())) {
      let r = rows.find((r) => Math.abs(r.y - i.row) < 2.5);
      if (!r) rows.push((r = { y: i.row, it: [] }));
      r.it.push(i);
    }
    rows.sort((a, b) => a.y - b.y).forEach((r) =>
      out.push(r.it.sort((a, b) => a.col - b.col).map((i) => i.s.trim()).join(' ').replace(/\s+/g, ' ')));
  }
  return out;
}
