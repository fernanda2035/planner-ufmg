/** Item de texto do PDF já posicionado: linha (de cima para baixo) e coluna. */
export interface PdfItem { s: string; row: number; col: number }

/** Mínimo de pdf.js de que os parsers precisam (facilita testar sem o navegador). */
export interface PdfJsLike {
  getDocument(src: { data: Uint8Array; verbosity?: number }): { promise: Promise<{
    numPages: number;
    getPage(n: number): Promise<{ rotate: number; view: number[]; getTextContent(): Promise<{ items: any[] }> }>;
  }> };
}

/** Lê todas as páginas; páginas em paisagem (rotate 90) têm eixo trocado. */
export async function readPages(pdfjs: PdfJsLike, data: Uint8Array, onProgress?: (n: number, total: number) => void): Promise<PdfItem[][]> {
  const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
  const pages: PdfItem[][] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const p = await doc.getPage(n);
    const tc = await p.getTextContent();
    onProgress?.(n, doc.numPages);
    const rot = p.rotate % 180 !== 0;
    pages.push(tc.items.filter((i) => 'str' in i).map((i) => ({
      s: i.str as string,
      row: rot ? i.transform[4] : p.view[3] - i.transform[5],
      col: rot ? i.transform[5] : i.transform[4],
    })));
  }
  return pages;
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
