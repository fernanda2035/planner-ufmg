import { describe, expect, it } from 'vitest';
import { PDF_LIMITS, PdfRejected, checkPdf, readPages, toLines, type PdfJsLike, type PdfOptions } from '../parsers/pdf';
import { parseOfferPdf } from '../parsers/oferta';

const PDF = (extra = 0) => { const b = new Uint8Array(16 + extra); b.set(new TextEncoder().encode('%PDF-1.7\n')); return b; };

/** pdf.js de mentira: páginas com itens de texto, guardando as opções recebidas. */
function fake(pages: any[][], log: { opts?: PdfOptions; destroyed?: boolean } = {}): PdfJsLike {
  return {
    getDocument(o) {
      log.opts = o;
      return { promise: Promise.resolve({
        numPages: pages.length,
        getPage: async (n: number) => ({ rotate: 0, view: [0, 0, 600, 800], getTextContent: async () => ({ items: pages[n - 1] }) }),
        destroy: async () => { log.destroyed = true; },
      }) };
    },
  };
}
const it_ = (s: unknown, x: number, y: number) => ({ str: s, transform: [1, 0, 0, 1, x, y] });

describe('leitura segura de PDF', () => {
  it('desliga eval, fontes embutidas e XFA no pdf.js e fecha o documento', async () => {
    const log: { opts?: PdfOptions; destroyed?: boolean } = {};
    const pages = await readPages(fake([[it_('Olá', 10, 700)]], log), PDF());
    expect(log.opts).toMatchObject({ isEvalSupported: false, disableFontFace: true, enableXfa: false });
    expect(log.destroyed).toBe(true);
    expect(toLines(pages)).toEqual(['Olá']);
  });

  it('recusa o que não é PDF e arquivos grandes demais', () => {
    expect(() => checkPdf(new TextEncoder().encode('<html><script>alert(1)</script>'))).toThrow(PdfRejected);
    expect(() => checkPdf(PDF(PDF_LIMITS.bytes))).toThrow(/grande demais/);
    expect(() => checkPdf(PDF())).not.toThrow();
  });

  it('recusa PDF com páginas ou texto demais, e fecha o documento mesmo assim', async () => {
    const log: { destroyed?: boolean } = {};
    await expect(readPages(fake(Array.from({ length: PDF_LIMITS.pages + 1 }, () => []), log), PDF())).rejects.toThrow(/páginas demais/);
    expect(log.destroyed).toBe(true);
    const big = Array.from({ length: PDF_LIMITS.itemsPerPage + 1 }, () => it_('x', 1, 1));
    await expect(readPages(fake([big]), PDF())).rejects.toThrow(/texto demais/);
  });

  it('ignora itens malformados e corta textos gigantes', async () => {
    const pages = await readPages(fake([[{ str: 5 }, { transform: [1, 0, 0, 1, 0, 0] }, null, it_('a'.repeat(5000), 10, 700)]]), PDF());
    expect(pages[0]).toHaveLength(1);
    expect(pages[0][0].s).toHaveLength(500);
  });

  it('texto com HTML continua sendo só texto no resultado do parser', async () => {
    // Página no formato do mapa de oferta, com "HTML" no título: vira string comum.
    const page = [it_('Código', 20, 700), it_('DCC999', 20, 680), it_('<img src=x onerror=alert(1)>', 70, 680), it_('60', 195, 680)];
    const r = await parseOfferPdf(fake([page]), PDF());
    expect(r[0]).toMatchObject({ c: 'DCC999', t: '<img src=x onerror=alert(1)>', ch: 60 });
  });
});
